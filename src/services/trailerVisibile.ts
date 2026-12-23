import { unstable_cache } from 'next/cache';

/**
 * I trailer che si vedono davvero sul sito. Alcuni video su YouTube ci sono, ma
 * fuori da YouTube non partono: quelli col limite d'età, quelli col divieto di
 * incorporarli, quelli tolti. Sul sito resterebbe un fermo immagine per sempre
 * (23 dicembre 2026, "La donna di sabbia"). Lo dice la pagina `embed` del video.
 */

/** true se parte, false se è di sicuro bloccato, null se YouTube non lo dice. */
export function esitoEmbed(html: string): boolean | null {
  const stato = /previewPlayabilityStatus\\?":\s*\{\\?"status\\?":\s*\\?"([A-Z_]+)/.exec(html)?.[1];
  if (stato === 'OK') return true;
  // LOGIN_REQUIRED no: ai server YouTube può chiedere l'accesso per qualunque video.
  return stato === 'UNPLAYABLE' || stato === 'ERROR' ? false : null;
}

/** Quante domande a YouTube insieme: tutte in una volta (un centinaio) scadevano tutte. */
const INSIEME = 8;
/** Quanto può aspettare la pagina, al massimo: quello che non si sa ancora si saprà alla visita dopo. */
const PAZIENZA = 2500;

let aperte = 0;
const coda: (() => void)[] = [];
async function aTurno<T>(fai: () => Promise<T>): Promise<T> {
  if (aperte >= INSIEME) await new Promise<void>(via => coda.push(via));
  else aperte++;
  try { return await fai(); } finally {
    // Il posto passa a chi aspetta; se non c'è nessuno si libera.
    const prossimo = coda.shift();
    if (prossimo) prossimo(); else aperte--;
  }
}

const chiedi = unstable_cache((key: string): Promise<boolean> => aTurno(async () => {
  const res = await fetch(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}`, {
    // Senza una pagina di provenienza YouTube rifiuta l'incorporamento di tutti i video.
    headers: { Referer: 'https://www.example.com/' },
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`YouTube embed ${key}: ${res.status}`);
  const esito = esitoEmbed(await res.text());
  // Un "non so" non si tiene in cache: si richiede alla prossima visita.
  if (esito === null) throw new Error(`YouTube embed ${key}: esito sconosciuto`);
  return esito;
}), ['trailer-visibile-v1'], { revalidate: 60 * 60 * 24 });

/** Nel dubbio il trailer resta. */
async function siVede(key: string): Promise<boolean> {
  try { return await chiedi(key); } catch (err) {
    console.warn('[trailer]', (err as Error).message);
    return true;
  }
}

/** Toglie da ogni film i trailer che sul sito non partirebbero: per primo resta il primo buono, se c'è. */
export async function withTrailerVisibili<T extends { trailerKey?: string | null; trailerKeys?: string[] }>(movies: T[]): Promise<T[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const basta = new Promise<null>(fine => { timer = setTimeout(() => fine(null), PAZIENZA); });
  const scegli = async (movie: T): Promise<T> => {
    const chiavi = [...new Set([movie.trailerKey, ...(movie.trailerKeys ?? [])].filter((k): k is string => !!k))];
    let i = 0;
    while (i < chiavi.length && !(await siVede(chiavi[i]))) i++;
    return i === 0 ? movie : { ...movie, trailerKey: chiavi[i] ?? null, trailerKeys: chiavi.slice(i) };
  };
  try {
    return await Promise.all(movies.map(async movie => (await Promise.race([scegli(movie), basta])) ?? movie));
  } finally { clearTimeout(timer); }
}
