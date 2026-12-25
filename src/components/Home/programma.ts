import { toCinemaDayKey } from '@/utils/cinemaDate';
import { resolveFestival, FESTIVAL_PRESTIGE } from './festivals';

/**
 * La regia della home (26 ottobre 2026, con la skill scroll-craft): dai film in
 * sala decide che cosa va in ciascun atto della pagina. Il percorso è quello
 * di Giovanni: "i film più prossimi in sala fino a quelli più lontani", calmo
 * all'inizio e intenso alla fine. Dal 24 dicembre 2026 le locandine di domani e
 * il trailer a tutto schermo non ci sono più: al loro posto ci sono «Più
 * avanti» e il programma in quattro tempi.
 * Funzione pura: niente fetch, niente DOM, stessa data → stessa pagina.
 * Vedi docs/scrollcraft/builds/vestri-sala/BRIEF.md.
 */

export interface HomeShow {
  id: number;
  date: string;
  isSoldOut?: boolean;
  language?: string;
  subtitles?: string;
  specs?: string[];
  roomName?: string;
}

export interface HomeAward {
  type: string;
  year?: number | null;
  details?: string | null;
}

export interface HomeMovie {
  id: number;
  title: string;
  overview?: string;
  tagline?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  logo_path?: string | null;
  extraBackdrops?: string[];
  trailerKeys?: string[];
  trailerKey?: string | null;
  awards?: HomeAward[];
  subevents: HomeShow[];
}

export interface Slot<M extends HomeMovie = HomeMovie> { movie: M; show: HomeShow }

export interface Giorno<M extends HomeMovie = HomeMovie> { dayKey: string; slots: Slot<M>[] }

export interface Programma<M extends HomeMovie = HomeMovie> {
  /** Atto 1: il primo spettacolo, a tutto schermo. */
  primo: Slot<M>;
  /** Atto 2: gli altri film del giorno del primo (o del giorno dopo), uno che sfuma nell'altro. */
  oggi: Slot<M>[];
  /** Atto 3, «Più avanti»: tutti i film che vengono dopo quelli di Oggi. */
  lontani: Slot<M>[];
  /** Atto 4: tutto il programma, giorno per giorno. */
  giorni: Giorno<M>[];
  /** Tutti i film, nell'ordine in cui arrivano in sala. */
  film: Slot<M>[];
}

// ─── Premi ────────────────────────────────────────────────────────────────

export interface WeighedAward {
  type: string;
  year: number | null;
  festival: string;
  prize: string;
  won: string[];
  nominated: string[];
  selection: boolean;
  weight: number;
}

/** I premi che valgono da soli una pagina intera. */
const SUPREME = /palma d'oro|palme d'or|leone d'oro|golden lion|orso d'oro|golden bear|^miglior film$|^best picture$/i;
export const SUPREME_WEIGHT = 100;
/** Da qui in su è un premio vinto, e va sulla scheda del film. */
export const WON_WEIGHT = 40;

function festivalRank(type: string): number {
  const key = resolveFestival(type).key;
  const i = FESTIVAL_PRESTIGE.indexOf(key);
  return i < 0 ? 1 : FESTIVAL_PRESTIGE.length - i;
}

const splitList = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean);

/** Legge "Vincitore: … · Candidatura: … " oppure "Selezione Ufficiale". */
export function weighAward(a: HomeAward): WeighedAward {
  const won: string[] = [], nominated: string[] = [];
  let selection = false;
  for (const part of (a.details || '').split(' · ')) {
    if (/^Vincitore:/i.test(part)) won.push(...splitList(part.replace(/^Vincitore:/i, '')));
    else if (/^Candidatura:/i.test(part)) nominated.push(...splitList(part.replace(/^Candidatura:/i, '')));
    else if (/selezione/i.test(part)) selection = true;
  }
  const rank = festivalRank(a.type);
  const base = { type: a.type, year: a.year ?? null, festival: resolveFestival(a.type).key, won, nominated, selection };
  const supreme = won.find(w => SUPREME.test(w));
  if (supreme) return { ...base, prize: supreme, weight: SUPREME_WEIGHT + rank };
  if (won.length) return { ...base, prize: won[0], weight: WON_WEIGHT + rank * 3 + won.length };
  if (nominated.length) return { ...base, prize: nominated[0], weight: 15 + rank };
  return { ...base, prize: 'Selezione ufficiale', weight: rank };
}

/** Il premio più importante vinto dal film, se ne ha vinto uno. */
export function premioDi(m: HomeMovie): WeighedAward | null {
  const best = (m.awards || []).map(weighAward).sort((x, y) => y.weight - x.weight)[0];
  return best && best.weight >= WON_WEIGHT ? best : null;
}

/** Quanti trailer si provano, al massimo, prima di restare sulla foto. */
const PROVE = 3;
/** I trailer di un film, quello scelto per primo: se uno fuori da YouTube non parte si passa al prossimo. */
export const trailersOf = (m: HomeMovie): string[] =>
  [...new Set([m.trailerKey, ...(m.trailerKeys || [])].filter((k): k is string => !!k))].slice(0, PROVE);
export const trailerOf = (m: HomeMovie): string => trailersOf(m)[0] ?? '';

// ─── La pagina ────────────────────────────────────────────────────────────

/** Il primo spettacolo ancora prenotabile di un film (o il primo, se sono tutti esauriti). */
export function nextShow<M extends HomeMovie>(m: M, now: Date): HomeShow | null {
  const future = m.subevents.filter(s => new Date(s.date) >= now).sort((a, b) => a.date.localeCompare(b.date));
  return future.find(s => !s.isSoldOut) || future[0] || null;
}

export function buildProgramma<M extends HomeMovie>(movies: M[], now: Date = new Date()): Programma<M> | null {
  // Un film per riga, col suo prossimo spettacolo, in ordine di tempo.
  const film: Slot<M>[] = movies
    .map(movie => ({ movie, show: nextShow(movie, now) }))
    .filter((s): s is Slot<M> => !!s.show)
    .sort((a, b) => a.show.date.localeCompare(b.show.date));
  if (!film.length) return null;

  const [primo, ...dopo] = film;
  const giornoPrimo = toCinemaDayKey(primo.show.date);

  // Oggi: tutti gli altri film del giorno del primo, senza tetto ("visualizzi tutti i film
  // del giorno e non solo due", Giovanni, 26 ottobre 2026). Il primo no: si è appena visto
  // nell'apertura. Se quel giorno non ha altro (il primo è l'ultimo della sera), tutti i
  // film del primo giorno che ne ha, mattina e sera ("vorrei vederli tutti quelli di
  // domani", 30 ottobre). Anche gli esauriti di quel giorno: si vedono, con "Esaurito",
  // invece di sparire verso la loro data successiva.
  const futuri = (movie: M) => movie.subevents
    .filter(s => new Date(s.date) >= now)
    .sort((a, b) => a.date.localeCompare(b.date));
  const altri = movies.filter(m => m.id !== primo.movie.id);
  const giornoOggi = altri
    .flatMap(m => futuri(m).map(s => toCinemaDayKey(s.date)))
    .filter(d => d >= giornoPrimo)
    .sort()[0];
  const oggi = altri
    .map(movie => {
      const quel = futuri(movie).filter(s => toCinemaDayKey(s.date) === giornoOggi);
      const show = quel.find(s => !s.isSoldOut) || quel[0];
      return show ? { movie, show } : null;
    })
    .filter((s): s is Slot<M> => !!s)
    .sort((a, b) => a.show.date.localeCompare(b.show.date));
  const inOggi = new Set(oggi.map(s => s.movie.id));
  const lontani = dopo.filter(s => !inOggi.has(s.movie.id));

  // Il programma intero: tutti gli spettacoli futuri, giorno per giorno.
  const tutti: Slot<M>[] = movies
    .flatMap(movie => movie.subevents.filter(s => new Date(s.date) >= now).map(show => ({ movie, show })))
    .sort((a, b) => a.show.date.localeCompare(b.show.date));
  const giorni: Giorno<M>[] = [];
  for (const s of tutti) {
    const dayKey = toCinemaDayKey(s.show.date);
    const g = giorni[giorni.length - 1];
    if (g && g.dayKey === dayKey) g.slots.push(s);
    else giorni.push({ dayKey, slots: [s] });
  }

  return { primo, oggi, lontani, giorni, film };
}
