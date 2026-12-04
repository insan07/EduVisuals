import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function proxy(request: NextRequest) {
  const token = request.cookies.get("sb-access-token")?.value;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const login = () => {
    const target = new URL("/login", request.url);
    target.searchParams.set("return", request.nextUrl.pathname + request.nextUrl.search);
    const response = NextResponse.redirect(target);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  };
  if (!token || !url || !key || url.includes("placeholder")) return login();
  try {
    const database = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error } = await database.auth.getUser(token);
    if (error || !user) return login();
    if (request.nextUrl.pathname.startsWith("/admin")) {
      const { data: profile } = await database.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (!profile || !["admin", "moderator"].includes(profile.role)) {
        const response = NextResponse.redirect(new URL("/dashboard", request.url));
        response.headers.set("X-Robots-Tag", "noindex, nofollow");
        return response;
      }
    }
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  } catch { return login(); }
}

export const config = { matcher: ["/dashboard/:path*", "/admin/:path*", "/admin-queue/:path*", "/uploader/:path*", "/collections/:path*"] };
