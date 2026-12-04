"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { syncSessionCookie } from "@/lib/session-cookie";

export interface AuthUser {
  id: string; email: string; name: string; avatar: string | null; role: string;
  subscription_status: string; isPremium: boolean; isAdmin: boolean; isTeam: boolean;
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  useEffect(() => {
    let active = true;
    let revision = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const load = async (session: Session | null) => {
      const version = ++revision;
      syncSessionCookie(session);
      if (!session) { if (active) { setUser(null); setLoading(false); } return; }
      try {
        const { data: profile } = await supabase.from("profiles").select("role,full_name,avatar_url,subscription_status,subscription_expires_at").eq("id", session.user.id).maybeSingle();
        if (!active || version !== revision) return;
        const role = profile?.role || "free_user";
        const subscription = profile?.subscription_status || "free";
        const expired = profile?.subscription_expires_at && Date.parse(profile.subscription_expires_at) < Date.now();
        setUser({ id: session.user.id, email: session.user.email || "", name: profile?.full_name || session.user.user_metadata?.full_name || "Learner", avatar: profile?.avatar_url || null, role, subscription_status: subscription, isPremium: !expired && ["premium", "institution"].includes(subscription), isAdmin: ["admin", "moderator"].includes(role), isTeam: ["admin", "moderator", "team_creator"].includes(role) });
      } finally { if (active && version === revision) setLoading(false); }
    };
    if (!isSupabaseConfigured()) return;
    // Defer profile requests outside Supabase's auth callback to avoid auth-lock deadlocks.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const timer = setTimeout(() => { timers.delete(timer); void load(session).catch(() => { if (active) { setUser(null); setLoading(false); } }); }, 0);
      timers.add(timer);
    });
    const updateProfile = () => { void supabase.auth.getSession().then(({ data }) => load(data.session)).catch(() => { if (active) setLoading(false); }); };
    window.addEventListener("profile-updated", updateProfile);
    return () => { active = false; revision++; timers.forEach(clearTimeout); subscription.unsubscribe(); window.removeEventListener("profile-updated", updateProfile); };
  }, []);
  return { user, loading };
}

export function useRequireAuth(allowedRoles?: string[]) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const allowed = !allowedRoles || Boolean(user && allowedRoles.includes(user.role));
  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?return=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    else if (!allowed) router.replace("/dashboard");
  }, [user, loading, allowed, router]);
  return { user: allowed ? user : null, loading: loading || Boolean(user && !allowed) };
}
