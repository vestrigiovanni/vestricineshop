import type { Giorno, HomeMovie, HomeShow, Slot } from './programma';

/**
 * «Tutto il programma» in quattro tempi (24 dicembre 2026, chiesto da Giovanni:
 * "3 giorni il muro, 3 giorni il palinsesto, 3 giorni i titoli di coda"). Qui i
 * conti, senza React e senza DOM: chi va dove, e dove si posa ogni locandina.
 *
 * Tutto quello che viene dopo va al fermo immagine, che tiene bene anche tanti
 * giorni: nessuno spettacolo resta fuori dal programma.
 */
export const GIORNI_MURO = 3;
export const GIORNI_PALINSESTO = 3;
export const GIORNI_CODA = 3;

export function dividi<M extends HomeMovie>(giorni: Giorno<M>[]) {
  const b = GIORNI_MURO + GIORNI_PALINSESTO, c = b + GIORNI_CODA;
  return { muro: giorni.slice(0, GIORNI_MURO), palinsesto: giorni.slice(GIORNI_MURO, b), coda: giorni.slice(b, c), fermo: giorni.slice(c) };
}

export interface Voce<M extends HomeMovie = HomeMovie> { movie: M; shows: M['subevents'] }

/** Un film per voce, coi suoi spettacoli, nell'ordine in cui arrivano. */
export function perFilm<M extends HomeMovie>(slots: Slot<M>[]): Voce<M>[] {
  const voci = new Map<number, Voce<M>>();
  for (const { movie, show } of slots) {
    const v = voci.get(movie.id);
    if (v) v.shows.push(show); else voci.set(movie.id, { movie, shows: [show] });
  }
  return [...voci.values()];
}

/** Da qui in su un film ha così tante date che nella fila dei titoli non ci sta: chiude lui, da solo. */
export const DATE_FINALE = 8;

/** I titoli di coda: un film per riga, e in fondo quello che resta in sala più a lungo. */
export function titoliDiCoda<M extends HomeMovie>(giorni: Giorno<M>[]): { voci: Voce<M>[]; finale: Voce<M> | null } {
  const voci = perFilm(giorni.flatMap(g => g.slots));
  const lungo = voci.reduce<Voce<M> | null>((a, v) => (!a || v.shows.length > a.shows.length ? v : a), null);
  const finale = lungo && lungo.shows.length >= DATE_FINALE ? lungo : null;
  return { voci: voci.filter(v => v !== finale), finale };
}

// ─── Le ore ───────────────────────────────────────────────────────────────

/** "20:30" → 1230. Dopo mezzanotte si continua a contare: "00:15" è 1455, in fondo alla sera. */
export function minuti(ora: string): number {
  const [h, m] = ora.split(':').map(Number);
  return (h < 6 ? h + 24 : h) * 60 + m;
}

/** Quanto è lungo un film di cui non si sa la durata: basta per disegnarlo. */
export const DURATA_IGNOTA = 100;

/** L'ora d'inizio e di fine del palinsesto, a ore intere: dal primo film all'ultimo che finisce. */
export function arcoOre(spettacoli: { inizio: number; durata: number }[]): { da: number; a: number } {
  if (!spettacoli.length) return { da: 600, a: 1500 };
  return {
    da: Math.floor(Math.min(...spettacoli.map(s => s.inizio)) / 60) * 60,
    a: Math.ceil(Math.max(...spettacoli.map(s => s.inizio + s.durata)) / 60) * 60,
  };
}

/** L'ora del film della sera: quello che le sta più vicino è il più grande del suo giorno. */
const SERA = 20 * 60 + 30;
export function filmDellaSera<M extends HomeMovie>(voci: Voce<M>[], ora: (s: HomeShow) => string): Voce<M> | null {
  const lontano = (v: Voce<M>) => Math.min(...v.shows.map(s => Math.abs(minuti(ora(s)) - SERA)));
  return voci.reduce<Voce<M> | null>((a, v) => (!a || lontano(v) < lontano(a) ? v : a), null);
}

// ─── Il mosaico ───────────────────────────────────────────────────────────

/** Dove sta una locandina: colonna e riga da 1, e quante caselle per lato (1 o 2). */
export interface Casella { c: number; r: number; lato: 1 | 2 }
export interface Mosaico { colonne: number; caselle: Casella[] }

/** Le colonne da provare, in ordine di preferenza, per larghezza di schermo. */
export const COLONNE = { telefono: [5, 4, 6], tavoletta: [8, 9, 7, 10], schermo: [11, 12, 10, 13, 9] };

/**
 * Un muro pieno, senza buchi: alcune locandine occupano quattro caselle, e
 * quante lo decide il conto che riempie le righe esatte. Grandi sono i film con
 * più spettacoli (`pesi`), sparsi per il muro; gli altri restano in ordine.
 * Se nessun conto torna, tutte uguali.
 */
export function mosaico(pesi: number[], provaColonne: number[]): Mosaico {
  const n = pesi.length;
  let colonne = 0, quanti = 0;
  cerca: for (const c of provaColonne) for (const q of [5, 4, 3, 2, 6, 7]) {
    // Almeno il triplo di piccole: se no il muro è fatto solo di grandi.
    if (n >= q * 4 && (n + 3 * q) % c === 0) { colonne = c; quanti = q; break cerca; }
  }
  if (!colonne) colonne = Math.min(provaColonne[0], Math.max(n, 1));
  const righe = Math.ceil((n + 3 * quanti) / colonne);
  const caselle: Casella[] = new Array(n);
  const piene = new Set<number>();
  const grandi = pesi.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p || a.i - b.i).slice(0, quanti).map(x => x.i).sort((a, b) => a - b);
  const alto = righe > colonne;
  const quattro = (c: number, r: number) => [r * colonne + c, r * colonne + c + 1, (r + 1) * colonne + c, (r + 1) * colonne + c + 1];
  const messi: number[] = [];
  grandi.forEach((i, j) => {
    // Il punto dove vorrebbe stare: spalmati lungo il lato lungo, alternati sull'altro.
    const u = (j + 0.5) / quanti;
    const tc = alto ? (j % 2 ? colonne - 2 : 0) : u * colonne - 1;
    const tr = alto ? u * righe - 1 : (j % 2 ? righe - 2 : 0);
    let m: { c: number; r: number; d: number } | null = null;
    for (let r = 0; r < righe - 1; r++) for (let c = 0; c < colonne - 1; c++) {
      if (quattro(c, r).some(k => piene.has(k))) continue;
      const d = Math.hypot(c - tc, r - tr);
      if (!m || d < m.d) m = { c, r, d };
    }
    if (!m) return;
    quattro(m.c, m.r).forEach(k => piene.add(k));
    caselle[i] = { c: m.c + 1, r: m.r + 1, lato: 2 };
    messi.push(i);
  });
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (messi.includes(i)) continue;
    while (piene.has(k)) k++;
    caselle[i] = { c: (k % colonne) + 1, r: Math.floor(k / colonne) + 1, lato: 1 };
    k++;
  }
  return { colonne, caselle };
}
