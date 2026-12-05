import VisualsClient from "./VisualsClient";
import { pageMetadata } from "@/lib/seo";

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
      <h1 className="sr-only">Visual library</h1>
      <VisualsClient />
    </>
  );
}
