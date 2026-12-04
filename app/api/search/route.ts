import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimiter";
import { searchLibrary } from "@/lib/library";

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!checkRateLimit(ip, "search", { limit: 100, windowMs: 60000 }).allowed) {
    return NextResponse.json({ error: "Too many searches. Please try again shortly." }, { status: 429 });
  }
  try {
    const result = await searchLibrary(request.nextUrl.searchParams);
    if (!result.available) return NextResponse.json({ ...result, error: "The library is temporarily unavailable." }, { status: 503 });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RangeError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("Library search failed", error);
    return NextResponse.json({ error: "The library could not be loaded. Please try again." }, { status: 503 });
  }
}
