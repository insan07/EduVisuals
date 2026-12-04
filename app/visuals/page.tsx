import VisualsClient from "./VisualsClient";
import { pageMetadata } from "@/lib/seo";
import { searchLibrary, searchParameters } from "@/lib/library";
import { Suspense } from "react";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props) {
  const params = await searchParams;
  const filters = ["q", "content", "sort", "grade", "subject", "type", "syllabus", "medium", "page", "creator"];
  return pageMetadata({
    title: "Educational Visual Library: Diagrams & Mind Maps",
    description: "Browse educational diagrams, mind maps, graphs and illustrations. Search LearnPik by subject, grade, syllabus, resource type and language.",
    path: "/visuals",
    noIndex: filters.some((key) => Boolean(params[key])),
  });
}

export default async function VisualsPage({ searchParams }: Props) {
  const params = searchParameters(await searchParams);
  // Invalid page parameters recover to the first page in the public UI.
  if (!/^[1-9]\d{0,5}$/.test(params.get("page") || "1")) params.delete("page");
  if (params.has("creator") && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.get("creator") || "")) params.delete("creator");
  const data = await searchLibrary(params);
  return (
    <div className="site-container">
      <section className="page-intro">
        <p className="eyebrow">The LearnPik library</p>
        <h1>Find a clearer explanation.</h1>
        <p>Diagrams, mind maps and illustrations for your next lesson or revision session.</p>
      </section>
      <Suspense fallback={<p className="notice">Loading your library…</p>}><VisualsClient key={params.toString()} initialData={data} /></Suspense>
    </div>
  );
}
