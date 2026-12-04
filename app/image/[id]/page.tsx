import { notFound } from "next/navigation";
import ImageDetailClient from "./ImageDetailClient";
import JsonLd from "@/components/JsonLd";
import { getPublishedVisual } from "@/lib/public-visuals";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: Props) {
  const { id } = await params;
  if ((await searchParams).preview === "1") {
    return pageMetadata({ title: "Visual Preview", description: "Preview your LearnPik visual.", path: `/image/${id}`, noIndex: true });
  }
  const image = await getPublishedVisual(id);
  if (!image) notFound();
  const description = image.description?.replace(/\s+/g, " ").trim().slice(0, 160)
    || `Explore ${image.title}, a ${image.subject.toLowerCase()} ${image.type.toLowerCase()} for lessons and revision on LearnPik.`;
  const metadata = pageMetadata({ title: image.title, description, path: `/image/${id}` });
  const imageUrl = image.watermarked_url || image.thumbnail_url || image.file_url;
  return {
    ...metadata,
    openGraph: { ...metadata.openGraph, images: [{ url: imageUrl, alt: image.alt_text || image.title }] },
    twitter: { ...metadata.twitter, images: [imageUrl] },
  };
}

export default async function ImagePage({ params, searchParams }: Props) {
  const { id } = await params;
  // Draft previews retain the existing client-side authorization checks and stay out of search.
  if ((await searchParams).preview === "1") return <ImageDetailClient id={id} />;
  const image = await getPublishedVisual(id);
  if (!image) notFound();
  const url = absoluteUrl(`/image/${id}`);
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "ImageObject", "@id": `${url}#visual`, name: image.title,
            description: image.description || image.title, url,
            contentUrl: image.watermarked_url || image.thumbnail_url || image.file_url,
            thumbnailUrl: image.thumbnail_url,
            datePublished: image.published_at || image.created_at,
            ...(image.width && image.height ? { width: image.width, height: image.height } : {}),
            ...(image.medium ? { inLanguage: image.medium } : {}),
          },
          { "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl() },
            { "@type": "ListItem", position: 2, name: "Visual Library", item: absoluteUrl("/visuals") },
            { "@type": "ListItem", position: 3, name: image.title, item: url },
          ] },
        ],
      }} />
      <ImageDetailClient key={id} id={id} initialVisual={image} />
    </>
  );
}
