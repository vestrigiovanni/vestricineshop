import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import Capodanno from '@/components/Capodanno/Capodanno';
import Scomparsa from '@/components/Capodanno/Scomparsa';
import { ALTRE_DATE, FILM, INDIRIZZO, SPARISCE, SPETTACOLO, oraPer } from '@/components/Capodanno/notte';
import { checkAdminSession } from '@/actions/authActions';
import { choicesFromShowcase } from '@/components/BookingDrawer/showChoices';
import { datiPagina } from '@/services/paginaFilm';
import { formatShowDayLong, formatShowTime } from '@/utils/cinemaDate';
import { linkFilm } from '@/utils/linkFilm';

/**
 * La notte di Capodanno 2026, a un indirizzo tutto suo. Ci porta anche il link
 * della proiezione (`/film/la-bola-negra-1422041/5328086`). Dall'una di notte
 * del 1° gennaio 2027 qui c'è scritto solo che è scomparsa, e la pagina dal
 * server non parte più: la rivede solo Giovanni, dal gestionale (`oraPer`).
 */
export const dynamic = 'force-dynamic';

// `preload: false` come gli altri caratteri del sito: il manifest li elenca su ogni pagina.
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-capodanno', display: 'swap', preload: false });

const TITOLO = 'La bola negra, notte di Capodanno al Vestri Cinema';
const TESTO = 'Stanotte alle 21:50, tre poltrone in Sala Niccolini. Comincia nel 2026 e finisce nel 2027. All’una questa pagina scompare.';

type Indirizzo = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function orologio(searchParams: Indirizzo['searchParams']) {
  const { ora } = await searchParams;
  const chiesta = Array.isArray(ora) ? ora[0] : ora;
  return oraPer(chiesta, !!chiesta && await checkAdminSession());
}

export async function generateMetadata({ searchParams }: Indirizzo): Promise<Metadata> {
  const finita = (await orologio(searchParams)).server >= SPARISCE;
  const titolo = finita ? 'Questa pagina è scomparsa' : 'La bola negra, notte di Capodanno';
  const testo = finita ? 'Era quella della notte di Capodanno al Vestri Cinema.' : TESTO;
  return {
    title: finita ? `${titolo} | Vestri Cinema` : TITOLO,
    description: testo,
    alternates: { canonical: INDIRIZZO },
    // Vive una sera: non serve che i motori la tengano.
    robots: { index: false, follow: true },
    openGraph: { title: titolo, description: testo, url: INDIRIZZO, siteName: 'Vestri Cinema', locale: 'it_IT', type: 'website' },
  };
}

export const viewport: Viewport = { themeColor: '#cff2ea' };

export default async function Pagina({ searchParams }: Indirizzo) {
  const { prova, server, ricordo } = await orologio(searchParams);
  const dati = await datiPagina(FILM);
  const film = dati?.film ?? { id: FILM, title: 'La bola negra' };
  const spettacoli = dati?.film.subevents ?? [];
  const altre = ricordo ? ALTRE_DATE.map(a => ({ ...a, link: linkFilm(film) })) : spettacoli.filter(s => s.id !== SPETTACOLO && Date.parse(s.date) > server && !s.isSoldOut).slice(0, 2)
    .map(s => ({ id: s.id, quando: `${formatShowDayLong(s.date).toLowerCase()} alle ${formatShowTime(s.date)}`, link: linkFilm(film, s.id) }));
  return (
    <div className={archivo.variable}>
      {server >= SPARISCE ? <Scomparsa link={linkFilm(film)} altre={altre.length > 0} /> : (
        <Capodanno server={server} prova={prova} ricordo={ricordo} trailers={dati?.trailers ?? []} scelte={choicesFromShowcase(spettacoli)} altre={altre} fondale={dati?.film.backdrop_path ?? null} linkFilm={linkFilm(film)} />
      )}
    </div>
  );
}
