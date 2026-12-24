import { unstable_cache } from 'next/cache';
import { after } from 'next/server';
import sharp from 'sharp';
import { FOTO_MINIME, coloriDi, fotoDi, scegliPareti, toniDi, type Campione, type Foto, type Parete, type Volto } from '@/components/Home/parete';
import { buildProgramma, trailerOf } from '@/components/Home/programma';
import { specialeInSala, type ProiezioneSpeciale } from '@/components/Home/proiezioneSpeciale';
import type { GroupedMovie } from '@/components/Home/types';
import { bandeTrailer } from './bandeTrailer';
import { TMDB_API_KEY, TMDB_BASE_URL } from './tmdb';
import { isNonLatin } from './tmdb.utils';

/**
 * Le pareti di «Più avanti»: per i film scelti, i volti coi loro ruoli, il
 * punto da tenere in vista di ogni foto e i colori. Tutto da TMDB e in cache,
 * niente nel database. Se TMDB non risponde non c'è nessuna parete, e la home
 * mostra la galleria di prima.
 */

const GIORNO = 60 * 60 * 24;
/** Oltre questo tempo la home esce senza misure (grigio, foto al centro): le trova chi arriva dopo. */
const PAZIENZA = 3000;

const chiediVolti = unstable_cache(async (tmdbId: string): Promise<Volto[]> => {
  const res = await fetch(`${TMDB_BASE_URL}/movie/${tmdbId}/credits?language=it-IT&api_key=${TMDB_API_KEY}`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`TMDB credits ${tmdbId}: ${res.status}`);
  const d = await res.json() as { cast?: { name: string; character?: string; profile_path?: string | null }[] };
  return (d.cast ?? [])
    .filter(p => p.profile_path && !isNonLatin(p.name))
    .slice(0, 6)
    .map(p => ({ nome: p.name, ruolo: isNonLatin(p.character || '') ? '' : (p.character || '').replace(/\s*\((voice|voce)\)$/i, ''), foto: p.profile_path as string }));
}, ['film-volti-v1'], { revalidate: GIORNO });

export async function scarica(misura: string, path: string): Promise<Buffer> {
  const res = await fetch(`https://image.tmdb.org/t/p/${misura}${path.replace(/\.svg$/, '.png')}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`TMDB ${misura}${path}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const campione = async (b: Buffer, peso: number): Promise<Campione> => ({ rgba: await sharp(b).ensureAlpha().resize(48, 48, { fit: 'fill' }).raw().toBuffer(), peso });

/** Dove sta il soggetto di una foto, da 0 (sinistra) a 100: serve quando si vede solo una fetta. */
async function soggetto(b: Buffer): Promise<number> {
  const { width = 300, height = 169 } = await sharp(b).metadata();
  const largo = Math.round(height * 0.8);
  if (largo >= width) return 50;
  const { info } = await sharp(b).resize(largo, height, { fit: 'cover', position: 'attention' }).toBuffer({ resolveWithObject: true });
  return Math.min(100, Math.max(0, Math.round((100 * -(info.cropOffsetLeft ?? 0)) / (width - largo))));
}

const misura = unstable_cache(async (foto: string[], locandina: string, logo: string): Promise<{ foto: Foto[]; colori: Parete['colori'] }> => {
  // Logo e locandina dicono il colore del film più delle foto di scena.
  const [scene, grafica] = await Promise.all([
    Promise.all(foto.map(async path => { const b = await scarica('w300', path); return { path, x: await soggetto(b), c: await campione(b, 1) }; })),
    Promise.all([[locandina, 'w185', 2], [logo, 'w300', 2.2]].filter(([p]) => p).map(async ([p, m, peso]) => campione(await scarica(m as string, p as string), peso as number))),
  ]);
  return { foto: scene.map(({ path, x }) => ({ path, x })), colori: coloriDi(toniDi([...grafica, ...scene.map(x => x.c)])) };
}, ['film-parete-v2'], { revalidate: GIORNO * 30 });

async function parete(film: GroupedMovie, volti: Volto[]): Promise<Parete> {
  const foto = fotoDi(film), logo = film.logo_path && film.logo_path !== 'none' ? film.logo_path : '';
  const lavoro = Promise.all([
    misura(foto, film.poster_path || '', logo).catch(err => { console.warn('[pareti] misure', film.id, (err as Error).message); return null; }),
    bandeTrailer(trailerOf(film)),
  ]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const basta = new Promise<null>(ok => { timer = setTimeout(() => ok(null), PAZIENZA); });
  const pronto = await Promise.race([lavoro, basta]);
  clearTimeout(timer);
  // In ritardo: il lavoro finisce dopo la risposta, e la cache serve chi arriva dopo.
  if (!pronto) after(() => lavoro.then(() => undefined));
  const [m, bande] = pronto ?? [null, { sopra: 0, lati: 0 }];
  const nere = Math.max(bande.sopra, bande.lati);
  return {
    id: film.id, volti,
    foto: m?.foto ?? foto.map(path => ({ path, x: 50 })),
    colori: m?.colori ?? coloriDi([]),
    // Un filo in più: l'orlo della banda è sempre sfumato.
    ingrandisci: Math.round((1.03 / (1 - 2 * nere)) * 1000) / 1000,
  };
}

/** Le pareti dei film di «Più avanti», in ordine di data. La stessa regia della home: la proiezione speciale sta da sola. */
export async function paretiDi(movies: GroupedMovie[], speciali: ProiezioneSpeciale[], now: Date): Promise<Parete[]> {
  const speciale = specialeInSala(movies, now, speciali);
  const lontani = buildProgramma(speciale ? movies.filter(m => m.id !== speciale.movie.id) : movies, now)?.lontani ?? [];
  const candidati = lontani.filter(x => fotoDi(x.movie).length >= FOTO_MINIME);
  const volti = Object.fromEntries(await Promise.all(candidati.map(async ({ movie }) => {
    try { return [movie.id, await chiediVolti(String(movie.id))] as const; } catch (err) {
      console.warn('[pareti] volti', movie.id, (err as Error).message);
      return [movie.id, []] as const;
    }
  }))) as Record<number, Volto[]>;
  return Promise.all(scegliPareti(lontani, volti).map(x => parete(x.movie, volti[x.movie.id])));
}
