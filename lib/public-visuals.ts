import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Image as EducationalImage } from "@/types";
import { findSubject } from "@/lib/subjects";

type Tag = { tag: string; tag_type: string };
export type PublishedVisual = Omit<EducationalImage, "rejection_reason" | "approved_by"> & {
  image_tags: Tag[];
  additional_urls?: string[];
  subject: string;
  grade: string;
  type: string;
  syllabus: string;
  medium: string;
  customTags: string[];
};

// A separate anonymous client prevents public HTML from depending on a user's session.
export function publicDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes("placeholder")) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function mapVisual(image: EducationalImage & { image_tags: Tag[] }): PublishedVisual {
  const tags = image.image_tags || [];
  const tag = (type: string, fallback = "") => tags.find((item) => item.tag_type === type)?.tag || fallback;
  const publicImage = { ...image };
  // Moderation notes and approver identity are not part of the public resource payload.
  const { rejection_reason: _reason, approved_by: _approver, ...visible } = publicImage;
  void _reason; void _approver;
  return {
    ...visible,
    image_tags: tags,
    subject: tag("subject", "General"),
    grade: tag("grade", "General"),
    type: tag("type", "Diagram"),
    syllabus: tag("syllabus"),
    medium: tag("medium"),
    customTags: tags.filter((item) => item.tag_type === "custom").map((item) => item.tag),
  };
}

export const getPublishedVisual = cache(async (id: string): Promise<PublishedVisual | null> => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const database = publicDatabase();
  if (!database) return null;
  const { data, error } = await database.from("images")
    .select("*, image_tags(tag, tag_type)")
    .eq("id", id).eq("is_published", true).eq("status", "approved").maybeSingle();
  // Outages must not masquerade as permanent missing pages.
  if (error) throw new Error("Unable to load the published visual.", { cause: error });
  return data ? mapVisual(data) : null;
});

export const getSubjectVisuals = cache(async (slug: string, page: number) => {
  const database = publicDatabase();
  const subject = findSubject(slug);
  if (!database || !subject) return { items: [] as PublishedVisual[], hasMore: false };
  const pageSize = 24;
  const offset = (page - 1) * pageSize;
  const { data, error } = await database.from("images")
    .select("*, image_tags(tag, tag_type), subject_tags:image_tags!inner(tag, tag_type)")
    .eq("is_published", true).eq("status", "approved")
    .eq("subject_tags.tag_type", "subject").in("subject_tags.tag", subject.tags)
    .order("published_at", { ascending: false }).order("id")
    .range(offset, offset + pageSize);
  if (error) throw new Error("Unable to load subject resources.", { cause: error });
  return { items: (data || []).slice(0, pageSize).map(mapVisual), hasMore: (data?.length || 0) > pageSize };
});

export const getLatestVisuals = cache(async () => {
  const database = publicDatabase();
  if (!database) return { items: [] as PublishedVisual[], unavailable: true };
  const { data, error } = await database.from("images")
    .select("*, image_tags(tag, tag_type)")
    .eq("is_published", true).eq("status", "approved")
    .order("published_at", { ascending: false }).order("id").limit(6);
  if (error) return { items: [] as PublishedVisual[], unavailable: true };
  return { items: (data || []).map(mapVisual), unavailable: false };
});
