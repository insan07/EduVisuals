"use client";

import { useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useAuthModal } from "@/store/useAuthModal";

export default function CreatorActions({ creatorId, creatorName }: { creatorId: string; creatorName: string }) {
  const { user } = useAuth();
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState("");
  const [stats, setStats] = useState<{ average: number; total: number } | null>(null);
  const open = useAuthModal((state) => state.open);
  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured()) return;
    void supabase.rpc("get_creator_rating_stats", { cid: creatorId }).then(({ data }) => { const row = Array.isArray(data) ? data[0] : data; if (active && row) setStats({ average: Number(row.avg_rating || 0), total: Number(row.total_ratings || 0) }); });
    if (user) void supabase.from("follows").select("id").eq("follower_id", user.id).eq("following_id", creatorId).maybeSingle().then(({ data }) => { if (active) setFollowing(Boolean(data)); });
    return () => { active = false; };
  }, [creatorId, user]);
  return <div className="mt-7">
    <div className="flex flex-wrap items-center gap-4">{user?.id !== creatorId && <button className="button-secondary" type="button" disabled={busy} aria-pressed={following} onClick={async () => {
      if (!user) { open("signin"); return; }
      setBusy(true); setMessage("");
      const { error } = following ? await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", creatorId) : await supabase.from("follows").insert({ follower_id: user.id, following_id: creatorId });
      if (error) setMessage("We couldn’t update your follow. Please try again."); else setFollowing(!following);
      setBusy(false);
    }}>{following ? "Following contributor" : "Follow contributor"}</button>}
    {stats && <p className="text-sm text-brand-muted">{stats.total ? `${stats.average.toFixed(1)} / 5 from ${stats.total} rating${stats.total === 1 ? "" : "s"}` : "No ratings yet"}</p>}
    {user?.id !== creatorId && <form className="flex items-center gap-2" onSubmit={async (event) => {
      event.preventDefault(); if (!user) { open("signin"); return; } if (!rating) return;
      setBusy(true);
      const { error } = await supabase.from("creator_ratings").upsert({ rater_id: user.id, creator_id: creatorId, rating: Number(rating) }, { onConflict: "rater_id,creator_id" });
      setMessage(error ? "Your rating could not be saved. Please try again." : "Your rating has been saved.");
      if (!error) { const { data } = await supabase.rpc("get_creator_rating_stats", { cid: creatorId }); const row = Array.isArray(data) ? data[0] : data; if (row) setStats({ average: Number(row.avg_rating || 0), total: Number(row.total_ratings || 0) }); }
      setBusy(false);
    }}><label className="sr-only" htmlFor="creator-rating">Rate {creatorName}</label><select className="form-control w-auto" id="creator-rating" required value={rating} onChange={(event) => setRating(event.target.value)}><option value="">Your rating</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} / 5</option>)}</select><button className="button-secondary" disabled={busy} type="submit">Save rating</button></form>}
    </div>{message && <p className="notice mt-4" role="status">{message}</p>}
  </div>;
}
