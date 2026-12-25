import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import type { Film } from '@/components/Home/metadati';
import { trailersOf } from '@/components/Home/programma';
import { tramaBreve } from '@/utils/trama';
import { bandeTrailer, type Bande } from './bandeTrailer';
import { fotogrammi, withTaglines } from './filmImagery';
import { luceDi, trovaLogo, type LuceFilm } from './logoFilm';
import { filmConSpettacoli } from './programmazione';
import { TMDB_API_KEY, TMDB_BASE_URL } from './tmdb';
import { withTrailerVisibili } from './trailerVisibile';
import { isNonLatin } from './tmdb.utils';

/**
 * Tutto quello che serve alla pagina di un film (23 dicembre 2026): la scheda e
 * gli spettacoli dal database, il logo con la sua aura e i colori. Le anteprime di WhatsApp leggono da qui le stesse cose.
 */

export interface DatiPagina {
  film: Film;
  /** L'istante del server: la pagina lo riusa, così l'HTML e il browser dicono lo stesso "Oggi". */
  adesso: string;
  trama: string;
  regia: string[];
  cast: string[];
  /** I fotogrammi che prendono il posto del trailer quando finisce o non c'è, il principale per primo. */
  fondali: string[];
  /** I trailer, in ordine: se il primo fuori da YouTube non si vede si passa al prossimo. */
  trailers: string[];
  /** Le bande nere già dentro a ogni trailer, da mandare fuori dallo schermo. */
  bande: Bande[];
  luce: LuceFilm;
}

interface Crediti { regia: string[]; cast: string[] }

const chiediCrediti = unstable_cache(async (tmdbId: string): Promise<Crediti> => {
  const res = await fetch(`${TMDB_BASE_URL}/movie/${tmdbId}/credits?language=it-IT&api_key=${TMDB_API_KEY}`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`TMDB credits ${tmdbId}: ${res.status}`);
  const d = await res.json() as { cast?: { name: string }[]; crew?: { name: string; job: string }[] };
  return {
    regia: (d.crew ?? []).filter(p => p.job === 'Director').map(p => p.name),
    cast: (d.cast ?? []).slice(0, 14).map(p => p.name),
  };
}, ['film-crediti-v2'], { revalidate: 60 * 60 * 24 });

/** I nomi della scheda (li sceglie la sala); se non ne ha, i primi di TMDB che si leggono. */
export function nomi(scheda: string[], daTmdb: string[], quanti: number): string[] {
  const scritti = scheda.map(n => n.trim()).filter(Boolean);
  return (scritti.length ? scritti : daTmdb.filter(n => !isNonLatin(n))).slice(0, quanti);
}

/** Per richiesta una volta sola: la chiedono i metadati, la pagina e l'anteprima. */
export const datiPagina = cache(async (tmdbId: number): Promise<DatiPagina | null> => {
  const adesso = new Date();
  const scheda = await filmConSpettacoli(tmdbId, adesso);
  if (!scheda) return null;

  const [[film], crediti, logo, fondali] = await Promise.all([
    withTaglines([scheda]).then(withTrailerVisibili),
    chiediCrediti(String(tmdbId)).catch((err): Crediti => {
      console.warn('[crediti] TMDB non risponde per', tmdbId, (err as Error).message);
      return { regia: [], cast: [] };
    }),
    scheda.senzaLogo ? '' : trovaLogo(tmdbId, scheda.logo_path || '', scheda.title),
    fotogrammi(tmdbId, scheda.backdrop_path || '', scheda.extraBackdrops),
  ]);
  const trailers = trailersOf(film as Film);
  const [luce, bande] = await Promise.all([luceDi(logo, film.backdrop_path || ''), Promise.all(trailers.map(bandeTrailer))]);

  return {
    film: { ...film, logo_path: logo } as Film,
    adesso: adesso.toISOString(),
    trama: tramaBreve(film.overview),
    regia: nomi((film.director || '').split(','), crediti.regia, 3),
    cast: nomi(film.cast ?? [], crediti.cast, 6),
    fondali,
    trailers,
    bande,
    luce,
  };
});
