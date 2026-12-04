import { cache } from "react";
import { publicDatabase } from "@/lib/public-visuals";
import { searchLibrary } from "@/lib/library";

export type PublicCreator = { id: string; name: string; avatar: string | null; bio: string | null; portfolio: string | null; qualification: string | null };
export const getPublicCreator = cache(async (id: string) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const database = publicDatabase();
  if (!database) return null;
  const [uploader, profile, library] = await Promise.all([
    database.from("uploader_profiles").select("display_name,short_bio,portfolio_url,highest_qualification").eq("id", id).maybeSingle(),
    database.from("profiles").select("full_name,avatar_url").eq("id", id).maybeSingle(),
    searchLibrary(new URLSearchParams({ creator: id })),
  ]);
  if (!uploader.data && (!profile.data || library.total === 0)) return null;
  let portfolio: string | null = null;
  try { const url = new URL(uploader.data?.portfolio_url || ""); if (["https:", "http:"].includes(url.protocol)) portfolio = url.toString(); } catch { /* Invalid external links are omitted. */ }
  const creator: PublicCreator = { id, name: uploader.data?.display_name || profile.data?.full_name || "LearnPik contributor", avatar: profile.data?.avatar_url || null, bio: uploader.data?.short_bio || null, portfolio, qualification: uploader.data?.highest_qualification || null };
  return { creator, library };
});
