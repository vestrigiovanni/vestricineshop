import { unstable_cache } from 'next/cache';
import sharp from 'sharp';

/**
 * Le bande nere dentro al trailer. Un film in 2.39:1 su YouTube sta in un video
 * 16:9 con due strisce nere già dentro, uno in 1.66:1 o in 4:3 le ha ai lati: a
 * tutto schermo resterebbero, e lo schermo non sarebbe pieno. Il video non si può leggere da qui, ma YouTube ne
 * pubblica tre fotogrammi: si misurano su quelli, e la pagina ingrandisce il
 * giusto per mandarle fuori.
 */

/** Sotto questa luce (0-255) una riga è nera: la compressione non lascia mai lo zero esatto. */
const NERO = 26;
/** Oltre un 2.76:1 (o, ai lati, un 4:3) non è una banda, è una scena buia. */
const MASSIMO = 0.18;

export interface Bande {
  /** Quanto è alta ogni banda sopra e sotto, come parte dell'altezza del video. */
  sopra: number;
  /** Quanto è larga ogni banda ai lati, come parte della larghezza. */
  lati: number;
}
export const SENZA_BANDE: Bande = { sopra: 0, lati: 0 };

/** Le bande di un fotogramma; null se è tutto buio e non si può dire. */
export function bandeNere(grigi: Uint8Array | Buffer, w: number, h: number): Bande | null {
  // Una linea nera può avere qualche pixel sporco: contano quasi tutti, non tutti.
  const nera = (da: number, passo: number, quanti: number) => {
    let accesi = 0;
    for (let i = 0; i < quanti; i++) if (grigi[da + i * passo] > NERO) accesi++;
    return accesi <= quanti * 0.01;
  };
  const conta = (lungo: number, linea: (i: number) => boolean) => {
    let prima = 0, dopo = 0;
    while (prima < lungo / 2 && linea(prima)) prima++;
    while (dopo < lungo / 2 && linea(lungo - 1 - dopo)) dopo++;
    return prima >= lungo * 0.4 || dopo >= lungo * 0.4 ? null : Math.min(prima, dopo) / lungo;
  };
  const sopra = conta(h, y => nera(y * w, 1, w)), lati = conta(w, x => nera(x, w, h));
  return sopra === null || lati === null ? null : { sopra, lati };
}

async function misura(key: string, n: number): Promise<Bande | null> {
  for (const nome of [`maxres${n}`, `hq${n}`]) {
    const res = await fetch(`https://i.ytimg.com/vi/${key}/${nome}.jpg`, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    if (!res.ok) continue;
    const foto = sharp(Buffer.from(await res.arrayBuffer())).greyscale();
    const { width = 0, height = 0 } = await foto.metadata();
    if (width < 200) continue;
    // I fotogrammi "hq" sono in 4:3, col 16:9 in mezzo: il resto non è del video.
    const alto = Math.min(height, Math.round((width * 9) / 16));
    const { data, info } = await foto.extract({ left: 0, top: Math.floor((height - alto) / 2), width, height: alto }).raw().toBuffer({ resolveWithObject: true });
    return bandeNere(data, info.width, info.height);
  }
  throw new Error(`nessun fotogramma per ${key}`);
}

const chiedi = unstable_cache(async (key: string): Promise<Bande> => {
  const tre = (await Promise.allSettled([1, 2, 3].map(n => misura(key, n)))).flatMap(r => (r.status === 'fulfilled' && r.value !== null ? [r.value] : []));
  if (!tre.length) throw new Error(`bande non misurabili per ${key}`);
  // La banda vera c'è in ogni fotogramma: la più bassa delle tre non è mai una scena buia.
  const vera = (quale: keyof Bande) => {
    const banda = Math.min(...tre.map(b => b[quale]));
    return banda < 0.008 || banda > MASSIMO ? 0 : Math.round(banda * 1000) / 1000;
  };
  return { sopra: vera('sopra'), lati: vera('lati') };
}, ['trailer-bande-v2'], { revalidate: 60 * 60 * 24 * 30 });

/** Le bande del trailer, da 0 a 0,18. Se non si sa, zero: il trailer resta com'è. */
export async function bandeTrailer(key: string): Promise<Bande> {
  if (!key) return SENZA_BANDE;
  try { return await chiedi(key); } catch (err) {
    console.warn('[trailer] bande:', (err as Error).message);
    return SENZA_BANDE;
  }
}
