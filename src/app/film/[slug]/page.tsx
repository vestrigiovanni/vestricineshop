import { ApriFilm, metadati } from '../apri';

// I posti e gli orari cambiano: la pagina si legge ogni volta dal database.
export const dynamic = 'force-dynamic';

interface Props { params: Promise<{ slug: string }>; searchParams: Promise<{ subevent?: string | string[] }> }

export const generateMetadata = async ({ params }: Props) => metadati((await params).slug);

export default async function Page({ params, searchParams }: Props) {
  return <ApriFilm slug={(await params).slug} vecchioSpettacolo={(await searchParams).subevent} />;
}
