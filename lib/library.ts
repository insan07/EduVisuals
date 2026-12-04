import { publicDatabase } from "@/lib/public-visuals";
import type { Visual } from "@/components/VisualCard";

type TaggedVisual = Visual & { image_tags: { tag: string; tag_type: string }[] };
export type LibraryResults = { images: Visual[]; total: number; page: number; pageSize: number; hasMore: boolean; available: boolean };

export function searchParameters(values: Record<string, string | string[] | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else if (value !== undefined) params.set(key, value);
  });
  return params;
}

export async function searchLibrary(params: URLSearchParams): Promise<LibraryResults> {
  const rawPage = params.get("page") || "1";
  if (!/^[1-9]\d{0,5}$/.test(rawPage)) throw new RangeError("Choose a valid results page.");
  const page = Number(rawPage);
  const requestedLimit = Number(params.get("limit") || 24);
  const pageSize = Number.isInteger(requestedLimit) ? Math.min(48, Math.max(1, requestedLimit)) : 24;
  const database = publicDatabase();
  const empty = { images: [], total: 0, page, pageSize, hasMore: false, available: Boolean(database) };
  if (!database) return empty;
  const filters = ["subject", "grade", "type", "syllabus", "medium"]
    .map((type) => ({ type, values: [...new Set(params.getAll(type).filter(Boolean))].slice(0, 20) }))
    .filter(({ values }) => values.length > 0);
  const aliases: Record<string, string[]> = {
    "O/L (Ordinary Level)": ["O/L (Ordinary Level)", "OL", "O/L"],
    "A/L (Advanced Level)": ["A/L (Advanced Level)", "AL", "A/L"],
    Undergraduate: ["Undergraduate", "University"],
    "Mathematics & Statistics": ["Mathematics & Statistics", "Mathematics"],
    English: ["English", "English Medium"], Sinhala: ["Sinhala", "Sinhala Medium"], Tamil: ["Tamil", "Tamil Medium"],
  };
  for (const filter of filters) filter.values = [...new Set(filter.values.flatMap((value) => aliases[value] || [value]))];
  const selection = `id,title,description,alt_text,thumbnail_url,watermarked_url,file_url,is_premium,download_count,view_count,created_at,image_tags(tag,tag_type)${filters.map(({ type }) => `,filter_${type}:image_tags!inner(tag,tag_type)`).join("")}`;
  let query = database.from("images").select(selection, { count: "exact" })
    .eq("is_published", true).eq("status", "approved");
  const creator = params.get("creator");
  if (creator) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(creator)) throw new RangeError("Choose a valid contributor.");
    query = query.eq("uploaded_by", creator);
  }
  for (const { type, values } of filters) {
    query = query.eq(`filter_${type}.tag_type`, type).in(`filter_${type}.tag`, values);
  }
  const premium = params.get("premium") || (params.get("content") === "premium" ? "true" : params.get("content") === "free" ? "false" : null);
  if (premium === "true" || premium === "false") query = query.eq("is_premium", premium === "true");
  const term = (params.get("q") || "").trim().slice(0, 200);
  if (term) query = query.textSearch("search_vector", term, { type: "websearch", config: "english" });
  const popular = ["popular", "downloaded"].includes(params.get("sort") || "");
  query = popular ? query.order("download_count", { ascending: false }) : query.order("created_at", { ascending: false });
  const offset = (page - 1) * pageSize;
  const { data, count, error } = await query.order("id").range(offset, offset + pageSize - 1);
  if (error) throw new Error("The visual library could not be loaded. Please try again.", { cause: error });
  const images = ((data || []) as unknown as TaggedVisual[]).map((image) => {
    const tag = (type: string) => image.image_tags?.find((item) => item.tag_type === type)?.tag;
    return {
      id: image.id, title: image.title, description: image.description, alt_text: image.alt_text,
      thumbnail_url: image.thumbnail_url || image.watermarked_url,
      // Search and cards only need a preview; downloads go through the authenticated endpoint.
      file_url: image.thumbnail_url || image.watermarked_url || image.file_url,
      is_premium: image.is_premium, download_count: image.download_count, view_count: image.view_count,
      subject: tag("subject"), grade: tag("grade"), type: tag("type"), syllabus: tag("syllabus"), medium: tag("medium"),
    };
  });
  return { images, total: count || 0, page, pageSize, hasMore: offset + pageSize < (count || 0), available: true };
}
