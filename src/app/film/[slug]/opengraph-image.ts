import { ANTEPRIMA, anteprima, rispostaAnteprima } from '@/services/anteprima';
import { daIndirizzo } from '../apri';

export const dynamic = 'force-dynamic';
export const alt = 'Il film al Vestri Cinema';
export const size = ANTEPRIMA;
export const contentType = 'image/jpeg';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { dati } = await daIndirizzo((await params).slug);
  if (!dati) return new Response('Film non trovato', { status: 404 });
  return rispostaAnteprima(await anteprima(dati, null));
}
