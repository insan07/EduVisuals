import type { MetadataRoute } from "next";
import { publicDatabase } from "@/lib/public-visuals";
import { absoluteUrl } from "@/lib/seo";
import { SUBJECT_PAGES } from "@/lib/subjects";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes: MetadataRoute.Sitemap = ["/", "/visuals", "/about", "/pricing", "/contact", "/privacy", "/terms", "/guidelines"]
    .map((path) => ({ url: absoluteUrl(path) }));
  const database = publicDatabase();
  if (!database) return routes;
  const subjectsWithResources = new Set<string>();

  // Supabase normally caps each response at 1,000 rows; paginate explicitly.
  for (let offset = 0; offset < 49000; offset += 1000) {
    const { data, error } = await database.from("images")
      .select("id, published_at, created_at, watermarked_url, thumbnail_url, file_url, image_tags(tag, tag_type)")
      .eq("is_published", true).eq("status", "approved").order("id")
      .range(offset, offset + 999);
    // Let ISR retain the previous successful sitemap during a database outage.
    if (error) throw new Error("Unable to generate the visual sitemap.", { cause: error });
    for (const image of data || []) {
      const date = image.published_at || image.created_at;
      const imageUrl = image.watermarked_url || image.thumbnail_url || image.file_url;
      routes.push({
        url: absoluteUrl(`/image/${image.id}`),
        ...(date && !Number.isNaN(Date.parse(date)) ? { lastModified: new Date(date) } : {}),
        ...(imageUrl ? { images: [imageUrl] } : {}),
      });
      for (const tag of image.image_tags || []) {
        if (tag.tag_type === "subject") subjectsWithResources.add(tag.tag);
      }
    }
    if (!data || data.length < 1000) break;
    if (offset === 48000) console.warn("LearnPik sitemap reached 49,000 visuals; split it with generateSitemaps before adding more.");
  }
  for (const subject of SUBJECT_PAGES) {
    if (subject.tags.some((tag) => subjectsWithResources.has(tag))) {
      routes.push({ url: absoluteUrl(`/category/${subject.slug}`) });
    }
  }
  return routes;
}
