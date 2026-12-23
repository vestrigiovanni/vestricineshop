import { ANTEPRIMA, anteprima, rispostaAnteprima } from '@/services/anteprima';
import { daIndirizzo } from '../../apri';

export const dynamic = 'force-dynamic';
export const alt = 'La proiezione al Vestri Cinema, con giorno e ora';
export const size = ANTEPRIMA;
export const contentType = 'image/jpeg';

export default async function Image({ params }: { params: Promise<{ slug: string; spettacolo: string }> }) {
  const { slug, spettacolo } = await params;
  const { dati, show } = await daIndirizzo(slug, spettacolo);
  if (!dati) return new Response('Film non trovato', { status: 404 });
  return rispostaAnteprima(await anteprima(dati, show));
}
