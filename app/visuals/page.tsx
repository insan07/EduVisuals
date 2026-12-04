import Link from "next/link";
import VisualsClient from "./VisualsClient";
import { pageMetadata } from "@/lib/seo";
import { SUBJECT_PAGES } from "@/lib/subjects";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props) {
  const params = await searchParams;
  const filters = ["q", "content", "sort", "grade", "subject", "type", "syllabus", "medium", "page"];
  return pageMetadata({
    title: "Educational Visual Library: Diagrams & Mind Maps",
    description: "Browse educational diagrams, mind maps, graphs and illustrations. Search LearnPik by subject, grade, syllabus, resource type and language.",
    path: "/visuals",
    noIndex: filters.some((key) => Boolean(params[key])),
  });
}

export default function VisualsPage() {
  return (
    <>
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-12">
        <h1 className="text-3xl md:text-4xl font-black text-brand mb-3">Educational diagrams, mind maps and study visuals</h1>
        <p className="text-brand-muted mb-5">Find visual resources for lessons and revision. Browse a subject or use the filters below.</p>
        <nav aria-label="Browse subjects" className="flex flex-wrap gap-3">
          {SUBJECT_PAGES.map((subject) => <Link key={subject.slug} className="underline font-semibold" href={`/category/${subject.slug}`}>{subject.name}</Link>)}
        </nav>
      </section>
      <VisualsClient />
    </>
  );
}
