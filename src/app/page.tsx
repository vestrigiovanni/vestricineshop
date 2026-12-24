import { redirect } from 'next/navigation';
import { unstable_noStore as noStore } from 'next/cache';
import type { GroupedMovie } from '@/components/Home/types';
import HomePage from '@/components/Home/HomePage';
import { specialiAttive } from '@/services/speciali';
import { conFuoco } from '@/services/fuoco';
import { filmInProgramma, proiezioniInProgramma, sincronizzaInSottofondo } from '@/services/programmazione';
import { withExtraBackdrops, withTaglines } from '@/services/filmImagery';
import { withLoghiInSala } from '@/services/logoFilm';
import { paretiDi } from '@/services/pareti';
import { withTrailerVisibili } from '@/services/trailerVisibile';
import { daVecchioLink } from '@/utils/linkFilm';
import styles from './page.module.css';

// SSR puro: legge i dati sincronizzati dal database Neon.
export const dynamic = 'force-dynamic';

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  noStore();
  const { film, subevent, giorno } = await searchParams;

  console.log('[SSR] Caricamento homepage dal Database Neon...');
  const startTime = Date.now();

  // I link già condivisi prima della pagina del film (`/?film=334&subevent=1`,
  // dove arrivava anche `/movie/334`) aprono la pagina di quel film.
  const vecchio = daVecchioLink(film, subevent);
  if (vecchio) redirect(vecchio);

  sincronizzaInSottofondo();

  // Le etichette di data e ora si calcolano sul server, una volta, sul fuso di sala:
  // così arrivano già scritte nell'HTML invece di comparire dopo l'hydration.
  const now = new Date();
  const projections = await proiezioniInProgramma(now);
  const catalogMovies = await filmInProgramma(projections, now);

  // Fondali extra da TMDB (in cache per un giorno) per i film che nel catalogo
  // non ne hanno: sono la materia dei disegni che cambiano coi film in sala.
  // Lo stesso per il motto, che nel catalogo manca: letto da TMDB, in cache, senza scrivere.
  // E via i trailer che YouTube non lascia vedere fuori da YouTube.
  // E i loghi per i titoli di coda, in italiano o nella lingua del film.
  const movies = await withLoghiInSala(await withTrailerVisibili(await withTaglines(await withExtraBackdrops(catalogMovies))));

  // Ordinamento: Film disponibili prima, poi per data prossima proiezione
  movies.sort((a, b) => {
    if (!a.isSoldOut && b.isSoldOut) return -1;
    if (a.isSoldOut && !b.isSoldOut) return 1;

    const getNextShowDate = (m: GroupedMovie) => {
      const shows = m.isSoldOut ? m.subevents : m.subevents.filter((se: any) => !se.isSoldOut);
      if (shows.length === 0) return Infinity;
      return Math.min(...shows.map((s: any) => new Date(s.date).getTime()));
    };

    return getNextShowDate(a) - getNextShowDate(b);
  });

  // La disponibilità di partenza: poi la aggiorna `/api/availability`.
  const availabilityMap: Record<number, boolean> = {};
  projections.forEach(p => {
    availabilityMap[p.pretixId] = p.movie?.manualSoldOut || p.isSoldOut;
  });

  // Le proiezioni speciali accese nel gestionale (stanza Speciale).
  const speciali = await conFuoco(await specialiAttive());

  // `?giorno=2026-10-21` (solo in sviluppo): la regia di un altro giorno, per provarla.
  const regiaNow = process.env.NODE_ENV !== 'production' && typeof giorno === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(giorno)
    ? new Date(`${giorno}T07:00:00Z`)
    : now;

  // Le pareti di «Più avanti»: volti, foto e colori dei film scelti.
  const pareti = await paretiDi(movies, speciali, regiaNow);

  const endTime = Date.now();
  console.log(`[SSR] Homepage caricata dal DB in ${endTime - startTime}ms`);

  return (
    <main className={`cabina pubblico ${styles.main}`}>
      <HomePage
        movies={movies}
        speciali={speciali}
        pareti={pareti}
        nowIso={regiaNow.toISOString()}
        initialAvailability={availabilityMap}
      />
    </main>
  );
}
