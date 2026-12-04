import { NextRequest, NextResponse } from "next/server";

const MAX_SIZE = 25 * 1024 * 1024;
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("url");
  if (!raw) return new NextResponse("Missing image URL", { status: 400 });
  let url: URL;
  try { url = new URL(raw); } catch { return new NextResponse("Invalid image URL", { status: 400 }); }
  let storageHost = "";
  try { storageHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "").hostname; } catch { /* Unconfigured storage is not allowed. */ }
  const trusted = url.hostname === "res.cloudinary.com" || (storageHost && url.hostname === storageHost && /^\/storage\/v1\/object\/(public|sign)\//.test(url.pathname));
  if (!trusted || url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return new NextResponse("Untrusted image source", { status: 403 });
  try {
    const upstream = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!upstream.ok) return new NextResponse("The image is unavailable", { status: 502 });
    const type = (upstream.headers.get("content-type") || "").split(";")[0].trim();
    if (!/^image\/(png|jpeg|webp|gif|avif|svg\+xml)$/.test(type)) return new NextResponse("Unsupported image format", { status: 415 });
    if (Number(upstream.headers.get("content-length") || 0) > MAX_SIZE) return new NextResponse("Image is too large", { status: 413 });
    const reader = upstream.body?.getReader();
    if (!reader) return new NextResponse("Empty image", { status: 502 });
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > MAX_SIZE) { await reader.cancel(); return new NextResponse("Image is too large", { status: 413 }); }
      chunks.push(value);
    }
    return new NextResponse(Buffer.concat(chunks), { headers: { "Content-Type": type, "Content-Disposition": "attachment", "Cache-Control": "private, max-age=300", "Content-Security-Policy": "sandbox; default-src 'none'", "X-Content-Type-Options": "nosniff" } });
  } catch { return new NextResponse("The image could not be retrieved. Please try again.", { status: 502 }); }
}
