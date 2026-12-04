import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkRateLimit } from "@/lib/rateLimiter";

export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return NextResponse.json({ error: "Sign in to download this resource." }, { status: 401 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!checkRateLimit(ip, "download", { limit: 10, windowMs: 60000 }).allowed) return NextResponse.json({ error: "Too many download requests. Please wait a moment." }, { status: 429 });
  let imageId: unknown;
  try { ({ imageId } = await request.json()); } catch { return NextResponse.json({ error: "Invalid download request." }, { status: 400 }); }
  if (typeof imageId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(imageId)) return NextResponse.json({ error: "Choose a valid resource." }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes("placeholder")) return NextResponse.json({ error: "Downloads are temporarily unavailable." }, { status: 503 });
  const database = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user }, error: authError } = await database.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  const { data, error } = await database.rpc("record_visual_download", { p_image_id: imageId });
  if (error) {
    if (error.message.includes("daily_limit")) return NextResponse.json({ error: "You’ve used your 5 free downloads today. Please try again tomorrow (UTC).", limitReached: true }, { status: 403 });
    if (error.message.includes("premium_required")) return NextResponse.json({ error: "This resource requires premium access. Contact us about access options.", requiresPremium: true }, { status: 403 });
    if (error.message.includes("image_not_found")) return NextResponse.json({ error: "This resource is no longer available." }, { status: 404 });
    console.error("Download recording failed", error);
    return NextResponse.json({ error: "Downloads are temporarily unavailable. Please try again later." }, { status: 503 });
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
