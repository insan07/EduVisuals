import { notFound } from "next/navigation";
import { getPublicCreator } from "@/lib/creators";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import CreatorProfileClient from "./CreatorProfileClient";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const result = await getPublicCreator((await params).id);
  if (!result) notFound();
  return pageMetadata({ title: `${result.creator.name} – Educational Visuals`, description: result.creator.bio?.slice(0, 160) || `Explore educational visuals contributed by ${result.creator.name} on LearnPik.`, path: `/creator/${result.creator.id}` });
}
export default async function CreatorPage({ params }: Props) {
  const result = await getPublicCreator((await params).id);
  if (!result) notFound();
  const { creator, library } = result;
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: absoluteUrl(`/creator/${creator.id}`), mainEntity: { "@type": "Person", name: creator.name, ...(creator.bio ? { description: creator.bio } : {}), ...(creator.avatar ? { image: creator.avatar } : {}) } }} />
    <CreatorProfileClient params={params} initialCreator={{ id: creator.id, display_name: creator.name, avatar_url: creator.avatar, short_bio: creator.bio, portfolio_url: creator.portfolio, highest_qualification: creator.qualification }} initialVisuals={library.images} />
  </>;
}
