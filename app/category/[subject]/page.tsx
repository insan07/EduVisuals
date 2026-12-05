import Link from "next/link";
import { notFound } from "next/navigation";
import VisualCard from "@/components/VisualCard";
import JsonLd from "@/components/JsonLd";
import { getSubjectVisuals } from "@/lib/public-visuals";
import { findSubject, SUBJECT_PAGES } from "@/lib/subjects";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ subject: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

function pageNumber(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^[1-9]\d{0,5}$/.test(value)) return 1;
  return Number(value);
}

export async function generateMetadata({ params, searchParams }: Props) {
  const subject = findSubject((await params).subject);
  if (!subject) notFound();
  const page = pageNumber((await searchParams).page);
  const { items } = await getSubjectVisuals(subject.slug, page);
  return pageMetadata({
    title: `${subject.name} Diagrams & Study Visuals${page > 1 ? ` – Page ${page}` : ""}`,
    description: subject.description,
    path: `/category/${subject.slug}${page > 1 ? `?page=${page}` : ""}`,
    noIndex: items.length === 0,
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const subject = findSubject((await params).subject);
  if (!subject) notFound();
  const page = pageNumber((await searchParams).page);
  const { items, hasMore } = await getSubjectVisuals(subject.slug, page);
  if (page > 1 && items.length === 0) notFound();
  const path = `/category/${subject.slug}`;
  const currentUrl = absoluteUrl(`${path}${page > 1 ? `?page=${page}` : ""}`);

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-16 pb-20">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "CollectionPage", name: `${subject.name} Diagrams & Study Visuals`, description: subject.description, url: currentUrl, mainEntity: { "@type": "ItemList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: (page - 1) * 24 + index + 1, name: item.title, url: absoluteUrl(`/image/${item.id}`) })) } },
          { "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl() },
            { "@type": "ListItem", position: 2, name: "Visual Library", item: absoluteUrl("/visuals") },
            { "@type": "ListItem", position: 3, name: subject.name, item: absoluteUrl(path) },
          ] },
        ],
      }} />
      <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-sm text-brand-muted mb-6">
        <Link href="/">Home</Link><span>/</span><Link href="/visuals">Visual Library</Link><span>/</span><span aria-current="page">{subject.name}</span>
      </nav>
      <h1 className="text-3xl md:text-4xl font-black text-brand mb-4">{subject.name} diagrams and study visuals</h1>
      <p className="text-brand-muted text-lg max-w-3xl mb-6">{subject.description}</p>
      <Link href={`/visuals?subject=${encodeURIComponent(subject.tags[0])}`} className="inline-block font-semibold underline mb-10">Filter by grade, syllabus, resource type or language</Link>
      {items.length ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-brand-border bg-white overflow-hidden">
              <VisualCard visual={item} />
              <div className="p-4">
                <h2 className="font-bold text-lg"><Link href={`/image/${item.id}`}>{item.title}</Link></h2>
                <p className="text-sm text-brand-muted mt-2">{[item.grade, item.type, item.medium].filter(Boolean).join(" · ")}</p>
              </div>
            </article>
          ))}
        </div>
      ) : <p className="rounded-2xl bg-white border border-brand-border p-8 text-brand-muted">No published resources in this subject yet. <Link className="underline" href="/visuals">Explore the visual library.</Link></p>}
      <nav aria-label="Resource pages" className="flex gap-6 mt-10 font-semibold">
        {page > 1 && <Link rel="prev" href={`${path}${page > 2 ? `?page=${page - 1}` : ""}`}>Previous page</Link>}
        {hasMore && <Link rel="next" href={`${path}?page=${page + 1}`}>Next page</Link>}
      </nav>
      <section className="border-t border-brand-border mt-12 pt-8">
        <h2 className="text-xl font-bold mb-4">Explore other subjects</h2>
        <div className="flex flex-wrap gap-4">{SUBJECT_PAGES.filter((item) => item.slug !== subject.slug).map((item) => <Link key={item.slug} className="underline" href={`/category/${item.slug}`}>{item.name}</Link>)}</div>
      </section>
    </div>
  );
}
