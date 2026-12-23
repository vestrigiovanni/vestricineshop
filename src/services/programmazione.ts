import prisma from '@/lib/prisma';
import { Prisma, type MovieAward, type MovieOverride, type PretixSync } from '@prisma/client';
import type { GroupedMovie } from '@/components/Home/types';
import { extractYouTubeId } from '@/utils/youtubeUtils';
import { formatShowDayLabel, formatShowTime, formatYear } from '@/utils/cinemaDate';
import { commonProjectionSpecs, normalizeProjectionSpecs } from '@/constants/projectionSpecs';

/**
 * I film in programma come li leggono le pagine pubbliche (home e pagina del
 * film): una sola lettura del database, così un film ha gli stessi dati
 * dappertutto. Fino al 23 dicembre 2026 stava dentro `src/app/page.tsx`.
 */

/** Una proiezione con addosso i dati del suo film (tutto quello che dà la query). */
export type Proiezione = PretixSync & { movie: (MovieOverride & { awards: MovieAward[] }) | null };

/**
 * Le proiezioni pubbliche da adesso in poi (dieci minuti di tolleranza: chi
 * arriva a film appena cominciato entra ancora), di tutti i film o di uno.
 */
export async function proiezioniInProgramma(now: Date, tmdbId?: string): Promise<Proiezione[]> {
  // Una sola query SQL per recuperare tutto grazie alla relazione definita in Prisma
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const righe: any[] = await prisma.$queryRaw`
    SELECT * FROM "PretixSync" p
    LEFT JOIN "MovieOverride" m ON p."tmdbId" = m."tmdbId"
    WHERE p."active" = true
      AND p."isHidden" = false
      AND p."dateFrom" >= ${new Date(now.getTime() - 10 * 60 * 1000)}
      ${tmdbId ? Prisma.sql`AND p."tmdbId" = ${tmdbId}` : Prisma.empty}
    ORDER BY p."dateFrom" ASC
  `;

  // I premi a parte: la query scritta a mano non li include.
  const premi = await prisma.movieAward.findMany(tmdbId ? { where: { tmdbId } } : undefined);

  return righe.map(p => ({
    ...p,
    movie: p.tmdbId ? {
      ...p,
      customTrailerKeys: p.customTrailerKeys || p.trailerKeys || [],
      awards: premi.filter(a => String(a.tmdbId) === String(p.tmdbId)),
    } : null,
  }));
}

/**
 * L'anno di uscita: la data arriva come "2024-10-18" dal catalogo, ma alcuni
 * record hanno formati liberi. Risolto qui per non far calcolare nulla al client.
 */
function annoDi(raw: string): string {
  if (!raw) return '';
  if (raw.includes('-')) return raw.split('-')[0];
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? '' : formatYear(parsed);
}

/** Uno spettacolo come lo legge la pagina, con giorno e ora già scritti sul fuso di sala. */
function spettacolo(p: Proiezione, movie: MovieOverride, now: Date): GroupedMovie['subevents'][number] {
  return {
    id: p.pretixId,
    date: p.dateFrom.toISOString(),
    dayLabel: formatShowDayLabel(p.dateFrom, now),
    timeLabel: formatShowTime(p.dateFrom),
    // Rispetta l'override del Sold Out manuale o quello di Pretix
    isSoldOut: movie.manualSoldOut || p.isSoldOut,
    language: p.metaLingua || '',
    subtitles: p.metaSottotitoli || '',
    format: p.metaFormat || '',
    // Come si proietta *questo* spettacolo: due repliche dello stesso film
    // possono avere bollini diversi, ed è tutto il senso di tenerli qui.
    specs: normalizeProjectionSpecs(p.projectionSpecs),
    specsNote: p.projectionSpecsNote || '',
    rating: movie.customRating || 'T',
    // Rispetta l'override del nome sala
    roomName: movie.customRoomName || p.roomName || 'Sala',
    // I posti liberi e quelli della sala, quando Pretix li ha detti (sola lettura):
    // la home ci scrive "Ultimo posto" quando ne restano pochi.
    availableSeats: typeof p.availableSeats === 'number' ? p.availableSeats : null,
    totalSeats: typeof p.totalSeats === 'number' ? p.totalSeats : null,
  };
}

/** Quello che manca nella scheda e che il catalogo della libreria sa. */
interface DalCatalogo { genres: string[]; voteAverage: number | null; originalTitle: string | null }

/** La scheda del film e i suoi spettacoli, nella forma che usano le pagine. */
export function filmDaScheda(movie: MovieOverride & { awards?: MovieAward[] }, proiezioni: Proiezione[], now: Date, catalogo?: DalCatalogo): GroupedMovie {
  const subevents = proiezioni.map(p => spettacolo(p, movie, now));
  // I campi della query scritta a mano possono avere forme diverse da quelle di Prisma.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const m = movie as any;

  return {
    id: parseInt(movie.tmdbId),
    title: movie.customTitle || 'Senza Titolo',
    overview: movie.customOverview || '',
    poster_path: movie.customPosterPath || '',
    backdrop_path: movie.customBackdropPath || '',
    logo_path: movie.customLogoPath === 'none' ? '' : (movie.customLogoPath || ''),
    ...(movie.customLogoPath === 'none' ? { senzaLogo: true } : {}),
    release_date: movie.releaseDate || '',
    release_year: annoDi(movie.releaseDate || ''),
    director: movie.customDirector || '',
    runtime: movie.runtime || null,
    subevents,
    // Il film è considerato Sold Out se TUTTE le sue proiezioni future lo sono
    isSoldOut: subevents.length > 0 && subevents.every(se => se.isSoldOut),
    cast: movie.customCast ? movie.customCast.split(',').map(s => s.trim()) : [],
    trailerKey: extractYouTubeId(movie.customTrailerUrl || '') || (Array.isArray(m.customTrailerKeys) ? m.customTrailerKeys[0] : ''),
    trailerKeys: Array.isArray(m.customTrailerKeys) ? m.customTrailerKeys : (typeof m.customTrailerKeys === 'string' ? JSON.parse(m.customTrailerKeys) : []),
    rating: movie.customRating || 'T',
    versionLanguage: movie.versionLanguage || '',
    subtitles: movie.subtitles || '',
    format: movie.customVersion || '',
    // I bollini della *scheda* film sono solo quelli veri per ogni suo
    // spettacolo: le differenze fra una replica e l'altra si leggono sull'orario.
    specs: commonProjectionSpecs(subevents.map(se => se.specs || [])),
    awards: movie.awards || [],
    tagline: (movie.tagline || '').trim(),
    extraBackdrops: Array.isArray(m.extraBackdrops) ? m.extraBackdrops : [],
    genres: Array.isArray(m.genres) && m.genres.length ? m.genres : (catalogo?.genres ?? []),
    voteAverage: typeof m.voteAverage === 'number' && m.voteAverage > 0 ? m.voteAverage : (catalogo?.voteAverage ?? null),
    originalTitle: (catalogo?.originalTitle || '').trim(),
  };
}

/**
 * Generi, voto e titolo originale: nella scheda del film (MovieOverride) il
 * 10 novembre 2026 erano vuoti per tutti i film in sala, mentre il catalogo
 * della libreria (CatalogFilm) li ha per tutti. Li si legge da lì, senza
 * scrivere niente: chi li ha già nella scheda tiene i suoi.
 */
async function dalCatalogo(tmdbIds: string[]): Promise<Map<string, DalCatalogo>> {
  const righe = await prisma.catalogFilm.findMany({
    where: { tmdbId: { in: tmdbIds } },
    select: { tmdbId: true, genres: true, voteAverage: true, originalTitle: true },
  });
  return new Map(righe.map(c => [String(c.tmdbId), c]));
}

/** I film delle proiezioni, ognuno coi suoi spettacoli in ordine di data. */
export async function filmInProgramma(proiezioni: Proiezione[], now: Date): Promise<GroupedMovie[]> {
  const perFilm = new Map<string, { movie: NonNullable<Proiezione['movie']>; proiezioni: Proiezione[] }>();
  for (const p of proiezioni) {
    if (!p.tmdbId || !p.movie) continue;
    const gia = perFilm.get(p.tmdbId);
    if (gia) gia.proiezioni.push(p);
    else perFilm.set(p.tmdbId, { movie: p.movie, proiezioni: [p] });
  }
  const catalogo = await dalCatalogo([...perFilm.keys()]);
  // Per numero TMDB: a parità di orario l'ordine in home resta quello di sempre.
  const inFila = [...perFilm.values()].sort((a, b) => Number(a.movie.tmdbId) - Number(b.movie.tmdbId));
  return inFila.map(({ movie, proiezioni: sue }) => filmDaScheda(movie, sue, now, catalogo.get(String(movie.tmdbId))));
}

/**
 * Un film solo, coi suoi spettacoli. Un film che la sala conosce ma che adesso
 * non è in programma torna senza spettacoli (la sua pagina resta viva, perché
 * il link può essere già in giro); uno mai preparato, o ancora in bozza, è null.
 */
export async function filmConSpettacoli(tmdbId: number, now: Date): Promise<GroupedMovie | null> {
  const id = String(tmdbId);
  const [film] = await filmInProgramma(await proiezioniInProgramma(now, id), now);
  if (film) return film;
  const scheda = await prisma.movieOverride.findUnique({ where: { tmdbId: id }, include: { awards: true } });
  if (!scheda || scheda.isDraft || !scheda.customTitle) return null;
  return filmDaScheda(scheda, [], now, (await dalCatalogo([id])).get(id));
}

/**
 * BACKGROUND SYNC: una sincronizzazione delle proiezioni future in sottofondo.
 * Non è attesa, quindi non rallenta la pagina; la funzione interna si dà da
 * sola un limite (60 secondi) per non sovraccaricare Pretix.
 */
export function sincronizzaInSottofondo(): void {
  (async () => {
    try {
      const { syncFutureSubeventsSurgically } = await import('@/services/sync.service');
      syncFutureSubeventsSurgically().catch(e => console.error('[BG-SYNC] Error:', e));
    } catch { }
  })();
}
