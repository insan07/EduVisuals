import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useAuthModal } from "@/store/useAuthModal";
import { downloadWithWatermark } from "@/lib/watermark";

type Options = { imageId: string; title: string; index?: number; all?: boolean };

export async function downloadVisual(options: Options): Promise<string> {
  if (!isSupabaseConfigured()) throw new Error("Downloads are temporarily unavailable. Please try again later.");
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    useAuthModal.getState().open("signin", options.imageId);
    return "Sign in, then select Download again.";
  }
  const response = await fetch("/api/download", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ imageId: options.imageId }),
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401) useAuthModal.getState().open("signin", options.imageId);
    throw new Error(result.error || "Your download could not be prepared.");
  }
  const allowedUrls: string[] = Array.isArray(result.downloadUrls) ? result.downloadUrls : [result.downloadUrl];
  const urls = options.all && result.isPremium ? allowedUrls : [allowedUrls[options.index || 0] || allowedUrls[0]];
  if (urls.some((url) => typeof url !== "string" || !url)) throw new Error("No download file is available for this resource.");
  for (let index = 0; index < urls.length; index++) {
    const filename = `${options.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").slice(0, 100) || "learnpik-visual"}${urls.length > 1 ? `-${index + 1}` : ""}`;
    if (!result.isPremium) {
      await downloadWithWatermark(urls[index], filename);
    } else {
      const file = await fetch(`/api/proxy-image?url=${encodeURIComponent(urls[index])}`);
      if (!file.ok) throw new Error("The download file could not be retrieved. Please try again.");
      const blob = await file.blob();
      const extension = ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg", "image/gif": "gif", "image/avif": "avif" } as Record<string, string>)[blob.type] || "png";
      const localUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = localUrl; link.download = `${filename}.${extension}`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(localUrl), 1000);
    }
  }
  return `Download prepared.${typeof result.remainingToday === "number" ? ` ${result.remainingToday} free downloads remaining today.` : ""}`;
}
