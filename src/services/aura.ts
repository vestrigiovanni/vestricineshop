import { oklab, oklchHex, tintaDa, type Tinta } from '@/components/Home/tinta';

/**
 * L'aura del logo: la luce del suo stesso colore che gli sta dietro nella
 * pagina del film e si spegne nel nero. Qui c'è solo la matematica (pixel in
 * ingresso, pixel in uscita), così si prova coi test: le immagini le apre e le
 * chiude `logoFilm.ts`.
 *
 * È una copia sfocata del logo, non una macchia tonda: segue la sua forma e
 * tiene i suoi colori, anche quando sono più di uno. La sfocatura si fa qui, una
 * volta, e non col `filter: blur()` del CSS: quello Firefox lo rifà a ogni passo
 * dello scorrimento.
 */

/** Com'è fatto un logo: decide come si accende sul nero. */
export type Tono =
  /** Si legge già sul nero: resta com'è. */
  | 'chiaro'
  /** Nero o grigio scuro, fatto per la carta: diventa bianco. */
  | 'spento'
  /** Colorato ma troppo scuro: tiene il suo colore, più luminoso. */
  | 'cupo';

export interface Misura { tono: Tono; tinta: Tinta; /** Luminosità OKLab media, 0–1. */ luce: number }

export function misuraLogo(rgba: ArrayLike<number>): Misura {
  let luce = 0, croma = 0, n = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const [L, a, b] = oklab(rgba[i], rgba[i + 1], rgba[i + 2]);
    luce += L; croma += Math.hypot(a, b); n++;
  }
  if (!n) return { tono: 'chiaro', tinta: { h: 0, c: 0 }, luce: 1 };
  luce /= n; croma /= n;
  const tono: Tono = luce >= 0.52 ? 'chiaro' : croma < 0.035 ? 'spento' : 'cupo';
  return { tono, tinta: tono === 'spento' ? { h: 0, c: 0 } : tintaDa(rgba), luce };
}

/**
 * Accende un logo perché si legga sul nero, sui suoi stessi pixel. Quello nero
 * diventa bianco; quello colorato ma cupo sale di luminosità tenendo le
 * differenze fra una parte e l'altra.
 */
export function accendi(rgba: Uint8Array | Uint8ClampedArray, { tono, luce }: Misura): void {
  if (tono === 'chiaro') return;
  if (tono === 'spento') {
    for (let i = 0; i + 3 < rgba.length; i += 4) { rgba[i] = 245; rgba[i + 1] = 245; rgba[i + 2] = 247; }
    return;
  }
  // Da `luce` a 0.62 in OKLab: la luminosità lineare va col cubo.
  const k = (0.62 / Math.max(luce, 0.2)) ** 3;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue;
    for (let j = 0; j < 3; j++) {
      const v = (rgba[i + j] / 255) ** 2.2 * k;
      rgba[i + j] = Math.round(Math.min(1, v) ** (1 / 2.2) * 255);
    }
  }
}

/** Quanto è forte l'aura: piena se il logo è colorato, a metà se è bianco o grigio. */
export const forzaAura = ({ tinta }: Misura) => (tinta.c > 0.05 ? 0.95 : 0.52);

/** Una passata di media mobile su righe o colonne: tre passate fanno una gaussiana. */
function passata(da: Float32Array, a: Float32Array, w: number, h: number, r: number, orizzontale: boolean) {
  const [righe, lungo, passo, salto] = orizzontale ? [h, w, 1, w] : [w, h, w, 1];
  const n = 2 * r + 1;
  for (let y = 0; y < righe; y++) {
    const base = y * salto;
    let somma = 0;
    for (let x = 0; x <= Math.min(r, lungo - 1); x++) somma += da[base + x * passo];
    for (let x = 0; x < lungo; x++) {
      a[base + x * passo] = somma / n;
      const entra = x + r + 1, esce = x - r;
      if (entra < lungo) somma += da[base + entra * passo];
      if (esce >= 0) somma -= da[base + esce * passo];
    }
  }
}

function sfoca(canale: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  let a = canale.slice(), b = new Float32Array(canale.length);
  for (let i = 0; i < 3; i++) {
    passata(a, b, w, h, r, true); [a, b] = [b, a];
    passata(a, b, w, h, r, false); [a, b] = [b, a];
  }
  return a;
}

export interface Aura {
  rgba: Uint8ClampedArray;
  w: number;
  h: number;
  /** Quanto l'aura esce dal logo, in frazioni della larghezza e dell'altezza del logo. */
  fuoriX: number;
  fuoriY: number;
}

/**
 * L'aura di un logo di w × h pixel (senza bordi vuoti intorno). Due luci
 * sommate: una stretta, che fa brillare i bordi delle lettere, e una larga, che
 * riempie il buio dietro. Ai margini è zero: nessun bordo si vede mai. `forza`
 * la abbassa: dietro un logo bianco una luce piena mangerebbe le lettere.
 */
export function auraDi(rgba: ArrayLike<number>, w: number, h: number, forza = 1): Aura {
  const lato = Math.max(w, h * 1.6);
  const margine = Math.round(lato * 0.46);
  const W = w + margine * 2, H = h + margine * 2;
  // Colore già moltiplicato per l'opacità: sfocando, il trasparente non sporca di nero.
  const canali = [0, 1, 2, 3].map(() => new Float32Array(W * H));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = (y + margine) * W + x + margine, op = rgba[i + 3] / 255;
    if (!op) continue;
    canali[0][o] = rgba[i] * op; canali[1][o] = rgba[i + 1] * op; canali[2][o] = rgba[i + 2] * op; canali[3][o] = op;
  }
  const stretta = canali.map(c => sfoca(c, W, H, lato * 0.022));
  const larga = canali.map(c => sfoca(c, W, H, lato * 0.12));
  let picco = 1e-6;
  for (const v of larga[3]) if (v > picco) picco = v;

  const uscita = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    // La luce larga si misura sul suo picco: un titolo sottile brilla quanto uno pieno.
    const l = larga[3][i] / picco;
    const op = Math.min(0.86, 0.66 * l ** 1.2 + 0.42 * stretta[3][i]) * forza;
    if (op < 0.002) continue;
    const pesoL = larga[3][i], pesoS = stretta[3][i] * 0.5, peso = pesoL + pesoS || 1;
    let r = (larga[0][i] + stretta[0][i] * 0.5) / peso, g = (larga[1][i] + stretta[1][i] * 0.5) / peso, b = (larga[2][i] + stretta[2][i] * 0.5) / peso;
    // Sfocando i colori si spengono un po': qui tornano pieni.
    const grigio = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = grigio + (r - grigio) * 1.25; g = grigio + (g - grigio) * 1.25; b = grigio + (b - grigio) * 1.25;
    // Un filo di grana, più fine di un livello: spezza le righe delle sfumature lunghe.
    const grana = ((i * 73856093) ^ (i >> 7) * 19349663) & 255;
    uscita[i * 4] = r; uscita[i * 4 + 1] = g; uscita[i * 4 + 2] = b;
    uscita[i * 4 + 3] = Math.floor(op * 255 + grana / 256);
  }
  return { rgba: uscita, w: W, h: H, fuoriX: margine / w, fuoriY: margine / h };
}

/**
 * Senza logo il titolo è scritto, e la sua aura è una luce della tinta del film:
 * i pixel di una riga di testo immaginaria, larga e bassa, che si consuma verso
 * i bordi (piena, si vedeva il rettangolo).
 */
export function rigaDiLuce(tinta: Tinta, w = 200, h = 40): Uint8ClampedArray {
  const hex = oklchHex(0.72, Math.min(tinta.c, 0.14), tinta.h);
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const pixel = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = 1 - ((2 * (y + 0.5)) / h - 1) ** 2;
    for (let x = 0; x < w; x++) {
      const o = Math.min(1, (1 - Math.abs((2 * (x + 0.5)) / w - 1)) * 3);
      pixel.set([rgb[0], rgb[1], rgb[2], Math.round(255 * v * o * o * (3 - 2 * o))], (y * w + x) * 4);
    }
  }
  return pixel;
}
