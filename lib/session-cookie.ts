import type { Session } from "@supabase/supabase-js";

export function syncSessionCookie(session: Session | null) {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  const maxAge = session ? Math.max(0, (session.expires_at || 0) - Math.floor(Date.now() / 1000)) : 0;
  document.cookie = `sb-access-token=${session?.access_token || ""}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}
