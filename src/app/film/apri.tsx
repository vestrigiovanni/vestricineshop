import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import PaginaFilm from '@/components/Film/PaginaFilm';
import { inBreve, periodoInSala, scegliSpettacolo } from '@/components/Film/dati';
import { maiuscola, type Show } from '@/components/Home/metadati';
import { datiPagina, type DatiPagina } from '@/services/paginaFilm';
import { sincronizzaInSottofondo } from '@/services/programmazione';
import { formatShowDayLong, formatShowTime } from '@/utils/cinemaDate';
import { idDaSlug, idSpettacolo, linkFilm } from '@/utils/linkFilm';

/**
 * La pagina di un film e quella di una sua proiezione sono la stessa pagina:
 * cambia solo l'orario già scelto. Le due rotte (`/film/[slug]` e
 * `/film/[slug]/[spettacolo]`) passano tutte da qui.
 */

export async function daIndirizzo(slug: string, spettacolo?: string): Promise<{ dati: DatiPagina | null; show: Show | null; richiesto: number | null }> {
  const id = idDaSlug(slug);
  const dati = id ? await datiPagina(id) : null;
  const richiesto = idSpettacolo(spettacolo);
  return { dati, richiesto, show: dati?.film.subevents.find(s => s.id === richiesto) ?? null };
}

export async function metadati(slug: string, spettacolo?: string): Promise<Metadata> {
  const { dati, show } = await daIndirizzo(slug, spettacolo);
  if (!dati) return {};
  const { film, trama } = dati;
  const titolo = show ? `${film.title}, ${formatShowDayLong(show.date)} alle ${formatShowTime(show.date)}` : film.title;
  const periodo = periodoInSala(film.subevents);
  const testo = show ? `${inBreve(show)}. Scegli il posto e prenota.` : [periodo && `${periodo}.`, trama].filter(Boolean).join(' ');
  const url = linkFilm(film, show?.id);
  return {
    title: `${maiuscola(titolo)} | Vestri Cinema`,
    description: testo,
    alternates: { canonical: linkFilm(film) },
    openGraph: { title: maiuscola(titolo), description: testo, url, siteName: 'Vestri Cinema', locale: 'it_IT', type: 'website' },
  };
}

export async function ApriFilm({ slug, spettacolo, vecchioSpettacolo }: { slug: string; spettacolo?: string; vecchioSpettacolo?: string | string[] }) {
  if (!idDaSlug(slug)) notFound();
  const { dati, richiesto } = await daIndirizzo(slug, spettacolo);
  // Un film che la sala non conosce: la home, come hanno sempre fatto i vecchi link.
  if (!dati) redirect('/');

  // `/film/334?subevent=1` (da un vecchio `/movie/334?subevent=1`) e `/film/334`
  // diventano l'indirizzo intero, quello bello da condividere.
  const daQuery = idSpettacolo(vecchioSpettacolo);
  const giusto = linkFilm(dati.film, richiesto ?? daQuery);
  if (giusto !== [`/film/${slug}`, spettacolo].filter(Boolean).join('/')) redirect(giusto);

  sincronizzaInSottofondo();
  const { scelto, avviso } = scegliSpettacolo(dati.film.subevents, richiesto, new Date(dati.adesso));
  return <PaginaFilm dati={dati} sceltoId={scelto?.id ?? null} avviso={avviso} dalLink={richiesto !== null} />;
}
