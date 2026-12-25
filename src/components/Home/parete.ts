import { WON_WEIGHT, premioDi, trailerOf, weighAward, type HomeMovie, type Slot } from './programma';

/**
 * «Più avanti» dal 24 dicembre 2026: si entra nella foto di un film, dietro si
 * apre la sua parete, e da una foto della parete si entra nel film dopo. Qui
 * si decide quali film hanno la parete e di che colore è; come si disegna sta
 * in `Lontani.tsx`, i dati li prepara `services/pareti.ts`.
 *
 * Solo conti, niente React e niente rete: si prova coi test (`parete.test.ts`).
 */

export interface Volto { nome: string; ruolo: string; foto: string }
/** Una foto di scena, col punto (in percento) da tenere in vista quando si taglia stretta. */
export interface Foto { path: string; x: number }
export interface Parete {
  id: number;
  /** La prima è quella in cui si entra. */
  foto: Foto[];
  volti: Volto[];
  colori: { campo: string; uno: string };
  /** Di quanto va ingrandito ogni trailer (`trailersOf`) per mandare fuori le sue bande nere. */
  ingrandisci: number[];
}

/** Quante pareti, e il minimo perché una parete sia piena. */
export const PARETI = 4;
export const FOTO_MINIME = 5;
export const VOLTI_MINIMI = 4;

interface Candidato extends HomeMovie { logo_path?: string | null; tagline?: string; extraBackdrops?: string[] }

export const fotoDi = (m: { backdrop_path?: string | null; extraBackdrops?: string[] }): string[] =>
  [...new Set([m.backdrop_path, ...(m.extraBackdrops || [])].filter((x): x is string => !!x))];

/**
 * I film della parete: chi ha tutto (logo, motto, trailer, un premio vinto, i
 * volti) viene prima, a parità chi ha il premio più importante. Chi non ha
 * abbastanza foto o volti resta fuori: la sua parete avrebbe dei buchi. Tornano
 * in ordine di data.
 */
export function scegliPareti<M extends Candidato>(lontani: Slot<M>[], volti: Record<number, Volto[]>, quante = PARETI): Slot<M>[] {
  const peso = (m: M) => Math.max(0, ...(m.awards || []).map(a => weighAward(a).weight));
  const manca = (m: M) => [
    m.logo_path && m.logo_path !== 'none', m.tagline?.trim(), trailerOf(m), peso(m) >= WON_WEIGHT && premioDi(m), (volti[m.id]?.length ?? 0) > VOLTI_MINIMI,
  ].filter(x => !x).length;
  return lontani
    .filter(({ movie: m }) => m.backdrop_path && m.poster_path && fotoDi(m).length >= FOTO_MINIME && (volti[m.id]?.length ?? 0) >= VOLTI_MINIMI)
    .sort((a, b) => manca(a.movie) - manca(b.movie) || peso(b.movie) - peso(a.movie) || a.show.date.localeCompare(b.show.date))
    .slice(0, quante)
    .sort((a, b) => a.show.date.localeCompare(b.show.date));
}

// ─── I colori ─────────────────────────────────────────────────────────────

/** Tono in gradi e saturazione HSL. */
export type Tono = [number, number];
/** I pixel RGBA di un'immagine già rimpicciolita, e quanto conta. */
export interface Campione { rgba: ArrayLike<number>; peso: number }

const hsl = (r: number, g: number, b: number): [number, number, number] => {
  r /= 255; g /= 255; b /= 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l];
  const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
};

/** I toni di un film, il più forte per primo, da locandina, logo e foto insieme: al massimo tre, ben diversi. */
export function toniDi(campioni: Campione[]): Tono[] {
  const somma = Array.from({ length: 24 }, () => ({ p: 0, h: 0, s: 0 }));
  for (const { rgba, peso } of campioni) {
    const qui = Array.from({ length: 24 }, () => ({ p: 0, h: 0, s: 0 }));
    let tot = 0;
    for (let i = 0; i + 3 < rgba.length; i += 4) {
      if (rgba[i + 3] < 140) continue;
      const [h, s, l] = hsl(rgba[i], rgba[i + 1], rgba[i + 2]);
      if (l < 0.13 || l > 0.9 || s < 0.18) continue;
      const w = s * s * (1 - Math.abs(l - 0.5) * 1.4), c = qui[Math.floor(h / 15) % 24];
      c.p += w; c.h += w * (h % 15); c.s += w * s; tot += w;
    }
    if (!tot) continue;
    // Un'immagine quasi grigia pesa poco: il suo mezzo pixel colorato non decide il film.
    const forza = peso * Math.min(1, tot / 90);
    qui.forEach((c, i) => { if (c.p) { const k = (forza * c.p) / tot; somma[i].p += k; somma[i].h += (k * c.h) / c.p; somma[i].s += (k * c.s) / c.p; } });
  }
  const ordine = somma.map((c, i) => ({ p: c.p, h: i * 15 + c.h / (c.p || 1), s: c.s / (c.p || 1) })).filter(c => c.p > 0).sort((a, b) => b.p - a.p);
  const scelti: typeof ordine = [];
  for (const c of ordine) {
    if (scelti.length === 3) break;
    const lontano = scelti.every(x => { const d = Math.abs(x.h - c.h); return Math.min(d, 360 - d) > 28; });
    if (lontano && c.p > ordine[0].p * 0.12) scelti.push(c);
  }
  return scelti.map(c => [Math.round(c.h) % 360, Math.round(c.s * 100) / 100]);
}

const rgbDa = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map(x => { const q = (x + h / 30) % 12; return l - a * Math.max(-1, Math.min(q - 3, 9 - q, 1)); });
};
/** La luminanza WCAG di un colore HSL. */
export const luminanza = (h: number, s: number, l: number) =>
  rgbDa(h, s, l).reduce((t, v, i) => t + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i], 0);

/** Un campo scuro di quel tono: scende finché il bianco ci si legge (5,5:1). */
function campo([h, s]: Tono, chiaro: number): string {
  const sat = Math.min(0.72, Math.max(Math.min(0.4, s * 2), s * 0.9));
  let l = chiaro;
  while (l > 0.02 && 1.05 / (luminanza(h, sat, l) + 0.05) < 5.5) l -= 0.01;
  return `hsl(${h} ${Math.round(sat * 100)}% ${Math.round(l * 100)}%)`;
}

/** I due colori della parete. Un arancio o un giallo scuriti diventano marrone: allora si prende l'altro tono più vivo del film. */
export function coloriDi(toni: Tono[]): Parete['colori'] {
  const freddi = toni.filter(([h]) => h < 14 || h > 78);
  const t = !toni.length ? [30, 0.03] as Tono : !freddi.length || freddi[0] === toni[0] ? toni[0] : [...freddi].sort((a, b) => b[1] - a[1])[0];
  return { campo: campo(t, 0.15), uno: campo(t, 0.31) };
}
