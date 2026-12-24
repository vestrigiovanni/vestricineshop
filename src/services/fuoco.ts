import { unstable_cache } from 'next/cache';
import { after } from 'next/server';
import sharp from 'sharp';
import type { ProiezioneSpeciale } from '@/components/Home/proiezioneSpeciale';
import prisma from '@/lib/prisma';
import { scarica } from './pareti';

/**
 * Dove sta il soggetto nella foto d'apertura di una proiezione speciale. Sul
 * telefono se ne vede solo una fetta: col taglio fisso di prima (scelto a mano
 * per il primo speciale) nel film dopo i protagonisti erano fuori centro.
 */

/** La fetta che si vede sul telefono, larghezza su altezza (vedi `.fondale` in Speciale.module.css). */
const FETTA = 0.84;
/** Oltre questo tempo la home esce con la foto al centro: la misura la trova chi arriva dopo. */
const PAZIENZA = 1500;

const CARICATA = /^\/api\/speciale\/immagine\/([\w-]+)$/;

async function leggi(ref: string): Promise<Buffer | null> {
  const id = ref.match(CARICATA)?.[1];
  if (id) return prisma.immagineSpeciale.findUnique({ where: { id }, select: { dati: true } }).then(r => (r ? Buffer.from(r.dati) : null));
  return /^\/[\w-]+\.\w+$/.test(ref) ? scarica('w300', ref) : null;
}

/**
 * Da 0 (sinistra) a 100. Un criterio cerca pelle e colori vivi, l'altro il
 * dettaglio: con due persone il primo ne sceglie una sola, a metà strada fra i
 * due ci stanno tutte e due.
 */
export async function soggettoDi(immagine: Buffer): Promise<number> {
  const { data, info: { width, height } } = await sharp(immagine).resize({ width: 300 }).toBuffer({ resolveWithObject: true });
  const largo = Math.round(height * FETTA);
  if (largo >= width) return 50;
  const tagli = await Promise.all(['attention', 'entropy'].map(position =>
    sharp(data).resize(largo, height, { fit: 'cover', position }).toBuffer({ resolveWithObject: true })));
  const media = tagli.reduce((t, { info }) => t - (info.cropOffsetLeft ?? 0), 0) / tagli.length;
  return Math.min(100, Math.max(0, Math.round((100 * media) / (width - largo))));
}

const cerca = unstable_cache(async (ref: string): Promise<number> => {
  const b = await leggi(ref);
  return b ? soggettoDi(b) : 50;
}, ['speciale-fuoco-v1'], { revalidate: 60 * 60 * 24 * 30 });

/** Le proiezioni speciali, ognuna col punto da tenere al centro della sua foto. */
export async function conFuoco(speciali: ProiezioneSpeciale[]): Promise<ProiezioneSpeciale[]> {
  return Promise.all(speciali.map(async x => {
    const lavoro = cerca(x.fondale).catch(err => { console.warn('[fuoco]', x.fondale, (err as Error).message); return 50; });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const basta = new Promise<null>(ok => { timer = setTimeout(() => ok(null), PAZIENZA); });
    const fuoco = await Promise.race([lavoro, basta]);
    clearTimeout(timer);
    if (fuoco === null) after(() => lavoro.then(() => undefined));
    return { ...x, fuoco: fuoco ?? 50 };
  }));
}
