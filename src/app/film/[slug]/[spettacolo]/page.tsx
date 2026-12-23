import { ApriFilm, metadati } from '../../apri';

export const dynamic = 'force-dynamic';

interface Props { params: Promise<{ slug: string; spettacolo: string }> }

export const generateMetadata = async ({ params }: Props) => {
  const { slug, spettacolo } = await params;
  return metadati(slug, spettacolo);
};

export default async function Page({ params }: Props) {
  const { slug, spettacolo } = await params;
  return <ApriFilm slug={slug} spettacolo={spettacolo} />;
}
