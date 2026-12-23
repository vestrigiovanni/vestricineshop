import type { Giorno, HomeMovie } from './programma';

/** Un giorno, o una fila di giorni in cui si dà sempre e solo lo stesso film. */
export interface Gruppo<M extends HomeMovie = HomeMovie> {
  chiave: string;
  giorni: Giorno<M>[];
  /** Il film della serie; `null` se è un giorno come gli altri. */
  serie: M | null;
}

/** Da quanti giorni di fila in su un film solo diventa una voce sola. */
export const GIORNI_SERIE = 3;

/**
 * I giorni di seguito con un film solo, sempre lo stesso, diventano una voce:
 * tredici righe uguali non dicono niente più di una (24 dicembre 2026).
 */
export function raggruppa<M extends HomeMovie>(giorni: Giorno<M>[]): Gruppo<M>[] {
  const file: { film: M | null; giorni: Giorno<M>[] }[] = [];
  for (const g of giorni) {
    const primo = g.slots[0]?.movie;
    if (!primo) continue;
    const film = g.slots.every(x => x.movie.id === primo.id) ? primo : null;
    const ultima = file[file.length - 1];
    if (film && ultima?.film?.id === film.id) ultima.giorni.push(g);
    else file.push({ film, giorni: [g] });
  }
  return file.flatMap(({ film, giorni: gg }): Gruppo<M>[] => film && gg.length >= GIORNI_SERIE
    ? [{ chiave: gg[0].dayKey, giorni: gg, serie: film }]
    : gg.map(g => ({ chiave: g.dayKey, giorni: [g], serie: null })));
}

/** Le foto di un film senza doppioni: il fondale, poi le altre. Senza foto, la locandina. */
export function fotoDi(m: HomeMovie): string[] {
  const foto = [...new Set([m.backdrop_path, ...(m.extraBackdrops || [])].filter((x): x is string => !!x))];
  return foto.length ? foto : m.poster_path ? [m.poster_path] : [];
}
