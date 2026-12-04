import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicCreator } from "@/lib/creators";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import VisualCard from "@/components/VisualCard";
import JsonLd from "@/components/JsonLd";
import CreatorActions from "@/components/CreatorActions";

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
  return <div className="site-container pb-16">
    <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: absoluteUrl(`/creator/${creator.id}`), mainEntity: { "@type": "Person", name: creator.name, ...(creator.bio ? { description: creator.bio } : {}), ...(creator.avatar ? { image: creator.avatar } : {}) } }} />
    <header className="page-intro"><Link className="text-link text-sm" href="/visuals">Visual library</Link><div className="flex flex-wrap items-start gap-6 mt-8">{creator.avatar && <img src={creator.avatar} alt="" width={88} height={88} className="rounded-lg object-cover w-22 h-22" />}<div className="flex-1"><p className="eyebrow">Library contributor</p><h1>{creator.name}</h1>{creator.bio && <p>{creator.bio}</p>}{creator.qualification && <p className="text-sm mt-3">Qualification provided by contributor: {creator.qualification}</p>}{creator.portfolio && <a className="text-link text-sm inline-block mt-3" href={creator.portfolio} target="_blank" rel="noopener noreferrer">Visit portfolio</a>}</div></div><CreatorActions creatorId={creator.id} creatorName={creator.name} /></header>
    <section className="section-line content-section"><div className="section-heading"><div><h2>Published visuals</h2><p>{library.total} public resource{library.total === 1 ? "" : "s"} from this contributor.</p></div>{library.hasMore && <Link className="text-link text-sm" href={`/visuals?creator=${creator.id}`}>View all resources</Link>}</div>{library.images.length ? <div className="resource-grid">{library.images.map((visual) => <VisualCard key={visual.id} visual={visual} />)}</div> : <div className="empty-panel">This contributor has no published visuals yet.</div>}</section>
  </div>;
}
