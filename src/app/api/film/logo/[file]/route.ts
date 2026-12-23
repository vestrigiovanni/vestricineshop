import { FILE_LOGO, logoPronto } from '@/services/logoFilm';

/** Le larghezze che la pagina chiede: il logo grande e quello piccolo in cima. */
const LARGHEZZE = new Set([480, 1000, 1800]);
/** Un logo di TMDB non cambia mai (uno nuovo ha un altro nome): la cache lo tiene un anno. */
const CACHE = 'public, max-age=31536000, s-maxage=31536000, immutable';

/**
 * GET /api/film/logo/<file>?w=1800 — il logo di un film pronto per il nero della
 * sua pagina: dall'originale di TMDB, senza vuoto intorno, acceso se è scuro.
 * Lo fa il sito con sharp, non l'ottimizzazione di Vercel (tetto al mese).
 */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const w = Number(new URL(request.url).searchParams.get('w'));
  if (!FILE_LOGO.test(file) || !LARGHEZZE.has(w)) return new Response('Logo non valido', { status: 400 });
  try {
    return new Response(new Uint8Array(await logoPronto(file, w)), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': CACHE } });
  } catch (err) {
    console.warn('[logo]', file, (err as Error).message);
    return new Response('Logo non disponibile', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
