"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { syncSessionCookie } from "@/lib/session-cookie";
import { safeReturnPath } from "@/lib/navigation";

function Callback() {
  const params = useSearchParams();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const next = safeReturnPath(params.get("next"));
  useEffect(() => {
    let active = true;
    const finish = async () => {
      if (!isSupabaseConfigured()) { if (active) setFailed(true); return; }
      // The browser SDK owns its stored verifier and consumes implicit/PKCE callback data.
      const { data: { session }, error } = await supabase.auth.getSession();
      if (!active) return;
      if (error || !session) { setFailed(true); return; }
      syncSessionCookie(session);
      // Remove callback tokens from browser history before navigating.
      window.history.replaceState({}, "", window.location.pathname);
      router.replace(next); router.refresh();
    };
    void finish().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [next, router]);
  return <div className="max-w-7xl mx-auto w-full px-4 py-16"><section className="max-w-lg mx-auto bg-white rounded-2xl border border-brand-border p-8 shadow-sm"><h1 className="text-2xl font-semibold">{failed ? "We couldn’t complete sign-in." : "Completing your sign-in…"}</h1><p role="status">{failed ? "This link may have expired. Please sign in again or request a new confirmation link." : "Please keep this page open for a moment."}</p>{failed && <Link className="inline-flex mt-5 px-5 py-3 rounded-xl bg-brand text-white font-semibold" href={`/login?return=${encodeURIComponent(next)}`}>Return to sign in</Link>}</section></div>;
}
export default function CallbackPage() { return <Suspense fallback={<p className="m-8 text-brand-muted">Completing sign-in…</p>}><Callback /></Suspense>; }
