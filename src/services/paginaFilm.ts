import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import type { Film } from '@/components/Home/metadati';
import { trailerOf } from '@/components/Home/programma';
import { tramaBreve } from '@/utils/trama';
import { bandeTrailer, type Bande } from './bandeTrailer';
import { withExtraBackdrops, withTaglines } from './filmImagery';
import { luceDi, trovaLogo, type LuceFilm } from './logoFilm';
import { filmConSpettacoli } from './programmazione';
import { TMDB_API_KEY, TMDB_BASE_URL } from './tmdb';
import { isNonLatin } from './tmdb.utils';

/**
 * Tutto quello che serve alla pagina di un film (23 dicembre 2026): la scheda e
 * gli spettacoli dal database, i volti di regista e cast da TMDB, il logo con la
 * sua aura e i colori. Le anteprime di WhatsApp leggono da qui le stesse cose.
 */

export interface Persona { nome: string; /** Il personaggio, per chi recita. */ ruolo: string; foto: string }

export interface DatiPagina {
  film: Film;
  /** L'istante del server: la pagina lo riusa, così l'HTML e il browser dicono lo stesso "Oggi". */
  adesso: string;
  trama: string;
  regia: Persona[];
  cast: Persona[];
  /** I fotogrammi dietro al racconto, il principale per primo. */
  fondali: string[];
  trailer: string;
  /** Le bande nere già dentro al video, da mandare fuori dallo schermo. */
  bande: Bande;
  luce: LuceFilm;
}

interface Crediti { regia: Persona[]; cast: Persona[] }

const chiediCrediti = unstable_cache(async (tmdbId: string): Promise<Crediti> => {
  const res = await fetch(`${TMDB_BASE_URL}/movie/${tmdbId}/credits?language=it-IT&api_key=${TMDB_API_KEY}`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`TMDB credits ${tmdbId}: ${res.status}`);
  const d = await res.json() as {
    cast?: { name: string; character?: string; profile_path?: string | null }[];
    crew?: { name: string; job: string; profile_path?: string | null }[];
  };
  return {
    regia: (d.crew ?? []).filter(p => p.job === 'Director').map(p => ({ nome: p.name, ruolo: '', foto: p.profile_path ?? '' })),
    cast: (d.cast ?? []).slice(0, 14).map(p => ({ nome: p.name, ruolo: personaggio(p.character), foto: p.profile_path ?? '' })),
  };
}, ['film-crediti-v1'], { revalidate: 60 * 60 * 24 });

/** Il personaggio, senza le note di TMDB: "Self", "(voice)", "(uncredited)", e uno solo se sono tanti. */
export function personaggio(ruolo?: string): string {
  const primo = (ruolo || '').split(' / ')[0].replace(/\s*\((?:voice|uncredited|archive footage|singing voice)\)/gi, '').trim();
  return /^(self|himself|herself|themselves|narrator)\b/i.test(primo) || isNonLatin(primo) ? '' : primo;
}

const piatto = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * I nomi sono quelli della scheda (li sceglie la sala), i volti quelli di TMDB.
 * Se la scheda non ha nomi, si prendono i primi di TMDB.
 */
export function abbina(nomi: string[], daTmdb: Persona[], quanti: number): Persona[] {
  const scritti = nomi.map(n => n.trim()).filter(Boolean);
  if (!scritti.length) return daTmdb.filter(p => !isNonLatin(p.nome)).slice(0, quanti);
  return scritti.slice(0, quanti).map(nome => {
    const suo = daTmdb.find(p => piatto(p.nome) === piatto(nome));
    return { nome, ruolo: suo?.ruolo ?? '', foto: suo?.foto ?? '' };
  });
}

/** Per richiesta una volta sola: la chiedono i metadati, la pagina e l'anteprima. */
export const datiPagina = cache(async (tmdbId: number): Promise<DatiPagina | null> => {
  const adesso = new Date();
  const scheda = await filmConSpettacoli(tmdbId, adesso);
  if (!scheda) return null;

  const [[film], crediti, logo] = await Promise.all([
    withExtraBackdrops([scheda]).then(withTaglines),
    chiediCrediti(String(tmdbId)).catch((err): Crediti => {
      console.warn('[crediti] TMDB non risponde per', tmdbId, (err as Error).message);
      return { regia: [], cast: [] };
    }),
    scheda.senzaLogo ? '' : trovaLogo(tmdbId, scheda.logo_path || ''),
  ]);
  const trailer = trailerOf(film as Film);
  const [luce, bande] = await Promise.all([luceDi(logo, film.backdrop_path || ''), bandeTrailer(trailer)]);
  const fondali = [...new Set([film.backdrop_path || '', ...(film.extraBackdrops ?? [])].filter(Boolean))].slice(0, 5);

  return {
    film: { ...film, logo_path: logo } as Film,
    adesso: adesso.toISOString(),
    trama: tramaBreve(film.overview),
    regia: abbina((film.director || '').split(','), crediti.regia, 3),
    cast: abbina(film.cast ?? [], crediti.cast, 6),
    fondali,
    trailer,
    bande,
    luce,
  };
});
