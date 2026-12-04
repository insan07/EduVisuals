"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRequireAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import VisualCard, { type Visual } from "@/components/VisualCard";
import Dialog from "@/components/Dialog";

type SavedRow = { image_id: string; images: (Visual & { image_tags: { tag: string; tag_type: string }[] }) | null };
export default function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading: authLoading } = useRequireAuth();
  const router = useRouter();
  const [collection, setCollection] = useState<{ name: string } | null>(null);
  const [items, setItems] = useState<Visual[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void Promise.all([
      supabase.from("saved_collections").select("name").eq("id", id).eq("user_id", userId).maybeSingle(),
      supabase.from("saved_items").select("image_id,images:image_id(id,title,alt_text,thumbnail_url,file_url,is_premium,image_tags(tag,tag_type))", { count: "exact" }).eq("collection_id", id).order("id").range((page - 1) * 24, page * 24 - 1),
    ]).then(([saved, entries]) => {
      if (!active) return;
      if (saved.error || entries.error) { setError("This collection could not be loaded. Please try again."); return; }
      setError(""); setCollection(saved.data); setTotal(entries.count || 0);
      setItems(((entries.data || []) as unknown as SavedRow[]).flatMap((entry) => {
        if (!entry.images) return [];
        const image = entry.images;
        const tag = (type: string) => image.image_tags?.find((item) => item.tag_type === type)?.tag;
        return [{ ...image, subject: tag("subject"), grade: tag("grade"), type: tag("type"), medium: tag("medium") }];
      }));
    }).catch(() => { if (active) setError("This collection could not be loaded."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, userId, page, refresh]);
  if (authLoading || !user || loading) return <div className="site-container py-16"><p className="notice" role="status">Loading your collection…</p></div>;
  return <div className="site-container pb-16">
    <header className="page-intro"><Link className="text-link text-sm" href="/dashboard?tab=collections">Your collections</Link><h1>{collection?.name || "Collection unavailable"}</h1><p>{collection ? `${total} saved resource${total === 1 ? "" : "s"}. Only your account can access this collection.` : "This collection does not exist or is not available to your account."}</p></header>
    {error && <p role="alert" className="notice notice-error mb-6">{error}<button className="text-link ml-3" type="button" onClick={() => { setLoading(true); setRefresh(refresh + 1); }}>Try again</button></p>}
    {collection && <><div className="flex justify-between flex-wrap gap-4 mb-6"><Link className="button-secondary" href="/visuals">Find more visuals</Link><button className="text-sm text-brand-muted underline" type="button" onClick={() => setConfirmDelete(true)}>Delete collection</button></div>{items.length ? <div className="resource-grid">{items.map((item) => <div key={item.id}><VisualCard visual={item} /><button className="text-sm text-brand-muted underline mt-3" type="button" disabled={busy} onClick={async () => {
      setBusy(true); const { error: removeError } = await supabase.from("saved_items").delete().eq("collection_id", id).eq("image_id", item.id);
      if (removeError) setError("The saved resource could not be removed."); else { setLoading(true); setRefresh(refresh + 1); } setBusy(false);
    }} aria-label={`Remove ${item.title} from collection`}>Remove from collection</button></div>)}</div> : <div className="empty-panel"><h2>{total ? "No available visuals on this page" : "Your collection is ready for its first idea."}</h2><p>Open the library and save a resource to this collection. Removed or unpublished visuals may no longer be available.</p></div>}<nav aria-label="Collection pages" className="flex gap-4 items-center mt-8"><button className="button-secondary" disabled={page === 1} onClick={() => { setLoading(true); setPage(page - 1); }} type="button">Previous</button><span className="text-sm">Page {page}</span><button className="button-secondary" disabled={page * 24 >= total} onClick={() => { setLoading(true); setPage(page + 1); }} type="button">Next</button></nav></>}
    <Dialog open={confirmDelete} onClose={() => { if (!busy) setConfirmDelete(false); }} titleId="collection-delete-title"><h2 id="collection-delete-title">Delete this collection?</h2><p className="dialog-description">Your saved links in “{collection?.name}” will be removed. The original resources will stay in the library.</p><div className="flex gap-3"><button className="button-secondary" disabled={busy} type="button" onClick={() => setConfirmDelete(false)}>Keep collection</button><button className="button" disabled={busy} type="button" onClick={async () => {
      setBusy(true); const { error: deleteError } = await supabase.from("saved_collections").delete().eq("id", id).eq("user_id", user.id);
      if (deleteError) { setError("The collection could not be deleted."); setBusy(false); setConfirmDelete(false); } else router.push("/dashboard?tab=collections");
    }}>{busy ? "Deleting…" : "Delete collection"}</button></div></Dialog>
  </div>;
}
