"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import Dialog from "@/components/Dialog";
import { useAuthModal } from "@/store/useAuthModal";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { safeReturnPath } from "@/lib/navigation";
import { syncSessionCookie } from "@/lib/session-cookie";

export default function AuthModal() {
  const { isOpen, initialTab } = useAuthModal();
  return isOpen ? <AuthDialog key={initialTab} initialTab={initialTab} /> : null;
}

function AuthDialog({ initialTab }: { initialTab: "signin" | "signup" }) {
  const { isOpen, nextUrl, intendedDownload, close, triggerSuccess } = useAuthModal();
  const [tab, setTab] = useState<"signin" | "signup" | "forgot">(initialTab);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const complete = () => { triggerSuccess(); router.refresh(); };
  const google = async ({ credential }: CredentialResponse) => {
    if (!configured || !credential) { setError(true); setMessage("Google sign-in is unavailable. Please use email instead."); return; }
    setBusy(true); setMessage("");
    try {
      const { data, error: authError } = await supabase.auth.signInWithIdToken({ provider: "google", token: credential });
      if (authError) throw authError;
      syncSessionCookie(data.session); complete();
    } catch (cause) { setError(true); setMessage(cause instanceof Error ? cause.message : "Sign-in failed. Please try again."); }
    finally { setBusy(false); }
  };
  return <Dialog open={isOpen} onClose={close} titleId="auth-title">
    <p className="eyebrow mt-3">Your LearnPik account</p>
    <h2 id="auth-title">{tab === "signup" ? "Make space for learning." : tab === "forgot" ? "Reset your password." : "Welcome back."}</h2>
    <p className="dialog-description">{tab === "signup" ? "Save useful explanations and keep your study resources together." : tab === "forgot" ? "We’ll send a reset link to your email address." : intendedDownload ? "Sign in to download this resource." : "Sign in to your saved visuals and collections."}</p>
    {!configured && <p className="notice notice-error mb-5" role="alert">Account services are temporarily unavailable. You can still browse the library.</p>}
    {message && <p className={`notice mb-5${error ? " notice-error" : ""}`} role={error ? "alert" : "status"}>{message}</p>}
    <form className="auth-form" key={tab} onSubmit={async (event) => {
      event.preventDefault();
      if (!configured || busy) return;
      const fields = new FormData(event.currentTarget);
      const email = String(fields.get("email") || "").trim();
      const password = String(fields.get("password") || "");
      const next = safeReturnPath(nextUrl, window.location.pathname + window.location.search);
      setBusy(true); setMessage(""); setError(false);
      try {
        if (tab === "forgot") {
          const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/update-password` });
          if (resetError) throw resetError;
          setMessage("If an account exists for that address, you’ll receive a password reset email.");
        } else if (tab === "signup") {
          const { data, error: signupError } = await supabase.auth.signUp({ email, password, options: { data: { name: String(fields.get("name") || "").trim() }, emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
          if (signupError) throw signupError;
          if (data.session) { syncSessionCookie(data.session); complete(); }
          else { setTab("signin"); setMessage("Check your email to confirm your account, then sign in."); }
        } else {
          const { data, error: signinError } = await supabase.auth.signInWithPassword({ email, password });
          if (signinError) throw signinError;
          syncSessionCookie(data.session); complete();
        }
      } catch (cause) { setError(true); setMessage(cause instanceof Error ? cause.message : "We could not complete that request. Please try again."); }
      finally { setBusy(false); }
    }}>
      {tab === "signup" && <div><label className="field-label" htmlFor="auth-name">Your name</label><input id="auth-name" className="form-control" name="name" autoComplete="name" required maxLength={100} /></div>}
      <div><label className="field-label" htmlFor="auth-email">Email address</label><input id="auth-email" className="form-control" type="email" name="email" autoComplete="email" required maxLength={254} /></div>
      {tab !== "forgot" && <div><label className="field-label" htmlFor="auth-password">Password</label><input id="auth-password" className="form-control" type="password" name="password" autoComplete={tab === "signup" ? "new-password" : "current-password"} minLength={tab === "signup" ? 8 : undefined} required />{tab === "signup" && <p className="text-xs text-brand-muted mt-2">Use at least 8 characters.</p>}</div>}
      {tab === "signin" && <button className="text-link text-sm text-left" type="button" onClick={() => { setTab("forgot"); setMessage(""); }}>Forgot password?</button>}
      <button className="button" type="submit" disabled={busy || !configured}>{busy ? "Please wait…" : tab === "signup" ? "Create account" : tab === "forgot" ? "Send reset link" : "Sign in"}</button>
    </form>
    {tab !== "forgot" && configured && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && <><div className="auth-divider">or continue with Google</div><div className="flex justify-center"><GoogleLogin onSuccess={google} onError={() => { setError(true); setMessage("Google sign-in failed. Please try email sign-in."); }} /></div></>}
    <div className="auth-switch">{tab === "signin" ? <>New to LearnPik? <button className="text-link" type="button" onClick={() => { setTab("signup"); setMessage(""); }}>Create an account</button></> : <button className="text-link" type="button" onClick={() => { setTab("signin"); setMessage(""); }}>Back to sign in</button>}</div>
    {tab === "signup" && <p className="auth-switch">By creating an account, you agree to the <Link className="text-link" href="/terms" onClick={close}>terms of use</Link> and acknowledge the <Link className="text-link" href="/privacy" onClick={close}>privacy policy</Link>.</p>}
  </Dialog>;
}
