"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useAuthModal } from "@/store/useAuthModal";
import { safeReturnPath } from "@/lib/navigation";

function LoginContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, loading } = useAuth();
  const next = safeReturnPath(params.get("return"));
  const open = useAuthModal((state) => state.open);
  useEffect(() => { if (!loading && user) router.replace(next); }, [loading, user, next, router]);
  return <div className="site-container py-16"><section className="contact-card max-w-md mx-auto"><p className="eyebrow">Your LearnPik workspace</p><h1 className="text-3xl font-semibold tracking-tight mt-4 mb-4">A place for your next idea.</h1><p>Sign in to save visuals, organise collections and contribute educational resources.</p><button type="button" className="button mt-5 w-full" onClick={() => open("signin", undefined, undefined, next)}>Sign in</button><button type="button" className="text-link text-sm mt-6" onClick={() => open("signup", undefined, undefined, next)}>Create a free account</button></section></div>;
}

export default function LoginPage() { return <Suspense fallback={<p className="notice m-8">Loading your account…</p>}><LoginContent /></Suspense>; }
