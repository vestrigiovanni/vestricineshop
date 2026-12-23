import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { nomeSala } from '@/components/Film/dati';
import type { Show } from '@/components/Home/metadati';
import { formatShowDayLong, formatShowTime } from '@/utils/cinemaDate';
import { maiuscola } from '@/components/Home/metadati';
import { logoPronto } from './logoFilm';
import type { DatiPagina } from './paginaFilm';

/**
 * L'immagine che si vede quando si manda un link su WhatsApp: il fotogramma del
 * film, il suo logo con l'aura e, se il link è di una proiezione, giorno e ora.
 *
 * Esce in JPEG e non nel PNG di `ImageResponse`: un fotogramma in PNG pesa più
 * di un megabyte, e WhatsApp oltre qualche centinaio di KB non mostra niente.
 * Le immagini le monta sharp; `ImageResponse` scrive solo le parole. Il giorno è
 * sempre per esteso, mai "Oggi": l'anteprima resta nella chat anche domani.
 */
export const ANTEPRIMA = { width: 1200, height: 630 };
const { width: W, height: H } = ANTEPRIMA;

const intero = (n: number) => Math.max(1, Math.round(n));

async function fotogramma(path: string): Promise<Buffer> {
  const nero = sharp({ create: { width: W, height: H, channels: 3, background: '#000' } }).png().toBuffer();
  if (!path) return nero;
  try {
    const res = await fetch(`https://image.tmdb.org/t/p/w1280${path}`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (!res.ok) return nero;
    // Il buio sta al centro, dietro al logo, e in basso, dietro alla data.
    const ombra = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="r" cx=".5" cy=".5" r=".72"><stop offset="0" stop-opacity=".74"/><stop offset=".55" stop-opacity=".56"/><stop offset="1" stop-opacity=".3"/></radialGradient><linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-opacity="0"/><stop offset="1" stop-opacity=".78"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#r)"/><rect width="100%" height="100%" fill="url(#l)"/></svg>`);
    return await sharp(Buffer.from(await res.arrayBuffer())).resize(W, H, { fit: 'cover', position: 'attention' }).composite([{ input: ombra }]).png().toBuffer();
  } catch { return nero; }
}

/** Una luce più grande della tela si taglia ai bordi: sharp non accetta pezzi che escono. */
async function dentroLaTela(src: string, larga: number, alta: number, cx: number, cy: number) {
  const intera = await sharp(Buffer.from(src.split(',')[1], 'base64')).resize(intero(larga), intero(alta), { fit: 'fill' }).png().toBuffer();
  const left = intero(cx - larga / 2 + 1e4) - 1e4, top = intero(cy - alta / 2 + 1e4) - 1e4;
  const x = Math.max(0, -left), y = Math.max(0, -top);
  const w = Math.min(intero(larga) - x, W - Math.max(0, left)), h = Math.min(intero(alta) - y, H - Math.max(0, top));
  return { input: await sharp(intera).extract({ left: x, top: y, width: w, height: h }).toBuffer(), left: Math.max(0, left), top: Math.max(0, top) };
}

export async function anteprima(dati: DatiPagina, show: Show | null): Promise<Buffer> {
  const { film, luce } = dati;
  const pezzi: sharp.OverlayOptions[] = [];
  const cy = show ? 236 : 315;

  let titoloScritto = true;
  let larga = 760, alta = 150;
  if (luce.logo) {
    const alto = show ? 236 : 320;
    larga = Math.min(860, alto * luce.logo.forma, 420 * Math.sqrt(luce.logo.forma) * (show ? 0.9 : 1));
    alta = larga / luce.logo.forma;
    const logo = await logoPronto(luce.logo.file, 1000).then(b => sharp(b).resize(intero(larga), intero(alta), { fit: 'fill' }).png().toBuffer()).catch(() => null);
    if (logo) {
      titoloScritto = false;
      pezzi.push({ input: logo, left: intero(W / 2 - larga / 2), top: intero(cy - alta / 2) });
    }
  }
  if (luce.aura) {
    const { src, fuoriX, fuoriY } = luce.aura;
    pezzi.unshift(await dentroLaTela(src, larga * (1 + 2 * fuoriX), alta * (1 + 2 * fuoriY), W / 2, cy));
  }

  if (titoloScritto || show) {
    const parole = await new ImageResponse(
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', color: '#f5f5f7' }}>
        {titoloScritto && (
          <div style={{ position: 'absolute', left: 80, right: 80, top: cy - 160, height: 320, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: film.title.length > 26 ? 76 : 108, lineHeight: 1.04, letterSpacing: '-0.04em' }}>{film.title}</div>
        )}
        {show && (
          <div style={{ position: 'absolute', left: 60, right: 60, bottom: 54, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ display: 'flex', fontSize: 66, letterSpacing: '-0.035em', lineHeight: 1.1 }}>{`${maiuscola(formatShowDayLong(show.date))}, ore ${formatShowTime(show.date)}`}</div>
            <div style={{ display: 'flex', marginTop: 12, fontSize: 32, letterSpacing: '-0.015em', color: 'rgba(245,245,247,.74)' }}>{['Vestri Cinema', nomeSala(show)].filter(Boolean).join(', ')}</div>
          </div>
        )}
      </div>,
      ANTEPRIMA,
    ).arrayBuffer();
    pezzi.push({ input: Buffer.from(parole), left: 0, top: 0 });
  }

  return sharp(await fotogramma(film.backdrop_path || '')).composite(pezzi).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

/** La risposta delle rotte `opengraph-image`: un'ora in cache, perché gli orari possono cambiare. */
export const rispostaAnteprima = (jpeg: Buffer) => new Response(new Uint8Array(jpeg), {
  headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400' },
});
