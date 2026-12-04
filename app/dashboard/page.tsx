"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bookmark, Download, Folder, LayoutDashboard, Settings, Trash2 } from "lucide-react";
import { useRequireAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import Dialog from "@/components/Dialog";
import { serializeCsv } from "@/lib/csv";

type SavedCollection = { id: string; name: string; created_at: string };
type DownloadRow = { id: string; created_at: string; download_type: string; images: { id: string; title: string; thumbnail_url: string | null } | null };
const tabs = [{ id: "overview", label: "Overview", icon: LayoutDashboard }, { id: "downloads", label: "Downloads", icon: Download }, { id: "collections", label: "Collections", icon: Bookmark }, { id: "settings", label: "Account settings", icon: Settings }];

function DashboardContent() {
  const params = useSearchParams();
  const tab = tabs.some((item) => item.id === params.get("tab")) ? params.get("tab") : "overview";
  const { user, loading } = useRequireAuth();
  const [collections, setCollections] = useState<SavedCollection[]>([]);
  const [downloads, setDownloads] = useState<DownloadRow[]>([]);
  const [downloadCount, setDownloadCount] = useState(0);
  const [downloadPage, setDownloadPage] = useState(1);
  const [dailyCount, setDailyCount] = useState(0);
  const [name, setName] = useState<string | null>(null);
  const [newCollection, setNewCollection] = useState("");
  const [busy, setBusy] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [deleting, setDeleting] = useState<SavedCollection | null>(null);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void Promise.all([
      supabase.from("saved_collections").select("id,name,created_at").eq("user_id", userId).order("created_at", { ascending: false }),
      supabase.from("downloads").select("id,created_at,download_type,images:image_id(id,title,thumbnail_url)", { count: "exact" }).eq("user_id", userId).order("created_at", { ascending: false }).range((downloadPage - 1) * 24, downloadPage * 24 - 1),
      supabase.from("profiles").select("downloads_today,last_download_date").eq("id", userId).maybeSingle(),
    ]).then(([saved, history, profile]) => {
      if (!active) return;
      if (saved.error || history.error || profile.error) { setFailed(true); setNotice("Some account information could not be loaded. Please try again."); }
      else { setFailed(false); setCollections(saved.data || []); setDownloads((history.data || []) as unknown as DownloadRow[]); setDownloadCount(history.count || 0); setDailyCount(profile.data?.last_download_date === new Date().toISOString().slice(0, 10) ? profile.data.downloads_today || 0 : 0); }
    }).catch(() => { if (active) { setFailed(true); setNotice("Account information could not be loaded."); } }).finally(() => { if (active) setDataLoading(false); });
    return () => { active = false; };
  }, [userId, downloadPage, refresh]);
  const notify = (message: string, error = false) => { setNotice(message); setFailed(error); };
  const closeDelete = () => { if (!busy) setDeleting(null); };
  if (loading || !user) return <div className="site-container py-16"><p className="notice" role="status">Loading your account…</p></div>;
  const unlimited = user.isPremium || user.isAdmin;
  const collectionList = <div className="grid sm:grid-cols-2 gap-4">{collections.map((collection) => <article className="contact-card relative" key={collection.id}><Folder size={22} aria-hidden="true" /><h3 className="text-lg font-semibold mt-4 mb-2 pr-8"><Link href={`/collections/${collection.id}`}>{collection.name}</Link></h3><p>Created {new Date(collection.created_at).toLocaleDateString("en-GB")}</p><button className="icon-button absolute top-4 right-4" type="button" aria-label={`Delete ${collection.name}`} onClick={() => setDeleting(collection)}><Trash2 size={16} /></button><Link className="text-link text-sm" href={`/collections/${collection.id}`}>Open collection</Link></article>)}</div>;
  return <div className="site-container pb-16">
    <header className="page-intro"><p className="eyebrow">Your workspace</p><h1>Welcome, {user.name}.</h1><p>Your saved resources, downloads and account details in one place.</p></header>
    <div className="grid md:grid-cols-[210px_1fr] gap-8">
      <aside><nav aria-label="Account sections" className="account-nav-links">{tabs.map((item) => <Link key={item.id} href={`/dashboard?tab=${item.id}`} aria-current={tab === item.id ? "page" : undefined} className={`flex items-center gap-3 p-3 rounded-md text-sm ${tab === item.id ? "bg-[#eaf2ed] font-semibold" : "text-brand-muted"}`}><item.icon size={17} />{item.label}</Link>)}<Link className="creator-workspace-link text-link text-sm p-3 mt-3" href="/uploader">Creator portal</Link></nav></aside>
      <section className="min-w-0">
        {notice && <div className={`notice mb-5${failed ? " notice-error" : ""}`} role={failed ? "alert" : "status"}>{notice}{failed && <button type="button" className="text-link ml-3" onClick={() => { setDataLoading(true); setRefresh(refresh + 1); }}>Try again</button>}</div>}
        {dataLoading && <p className="text-sm text-brand-muted mb-5" role="status">Loading workspace data…</p>}
        {tab === "overview" && <><div className="grid sm:grid-cols-3 gap-4 mb-8">{[["Saved collections", collections.length], ["Downloads recorded", downloadCount], ["Free downloads left today", unlimited ? "Unlimited" : Math.max(0, 5 - dailyCount)]].map(([label, value]) => <div key={label} className="contact-card"><p className="!mt-0">{label}</p><strong className="text-3xl font-semibold">{dataLoading ? "—" : value}</strong></div>)}</div><div className="section-heading"><div><h2>Your collections</h2><p>Keep the resources you want to revisit.</p></div><Link className="text-link text-sm" href="/dashboard?tab=collections">Manage collections</Link></div>{collections.length ? collectionList : <div className="empty-panel"><h3>Your first collection starts with a useful idea.</h3><p>Browse the library and select Save on a resource.</p><Link className="button-secondary mt-4" href="/visuals">Browse visuals</Link></div>}</>}
        {tab === "collections" && <><div className="section-heading"><div><h2>Saved collections</h2><p>Organise resources around a subject, class or exam.</p></div></div><form className="flex flex-wrap gap-3 mb-7" onSubmit={async (event) => {
          event.preventDefault(); if (!newCollection.trim()) return; setBusy(true);
          const { data, error } = await supabase.from("saved_collections").insert({ name: newCollection.trim(), user_id: user.id }).select("id,name,created_at").single();
          if (error || !data) notify("Your collection could not be created.", true); else { setCollections([data, ...collections]); setNewCollection(""); notify("Collection created."); } setBusy(false);
        }}><label className="sr-only" htmlFor="new-collection">New collection name</label><input className="form-control flex-1 min-w-48" id="new-collection" placeholder="New collection name" value={newCollection} onChange={(event) => setNewCollection(event.target.value)} maxLength={100} required /><button className="button" type="submit" disabled={busy}>Create collection</button></form>{collections.length ? collectionList : <div className="empty-panel">No saved collections yet. Create one above or save a resource from the library.</div>}</>}
        {tab === "downloads" && <><div className="section-heading"><div><h2>Download history</h2><p>Resources prepared for download through your account.</p></div>{downloads.length > 0 && <button className="button-secondary" type="button" onClick={() => {
  const text = serializeCsv([["Resource", "Date", "Access"], ...downloads.map((row) => [row.images?.title || "Unavailable resource", row.created_at, row.download_type])]);
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "learnpik-downloads-page.csv";
  document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}}>Export this page</button>}</div>{downloads.length ? <div className="contact-card !p-0 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-brand-border"><tr><th className="p-4 font-semibold">Resource</th><th className="p-4 font-semibold">Date</th><th className="p-4 font-semibold">Format</th></tr></thead><tbody>{downloads.map((download) => <tr className="border-b border-brand-border last:border-0" key={download.id}><td className="p-4">{download.images ? <Link className="text-link" href={`/image/${download.images.id}`}>{download.images.title}</Link> : "Resource no longer available"}</td><td className="p-4 whitespace-nowrap">{new Date(download.created_at).toLocaleDateString("en-GB")}</td><td className="p-4">{download.download_type === "free_watermarked" ? "Watermarked" : "Premium"}</td></tr>)}</tbody></table></div> : <div className="empty-panel">No downloads yet. Browse the library to find a visual for your studies.</div>}<nav aria-label="Download history pages" className="flex gap-3 items-center mt-5"><button className="button-secondary" disabled={downloadPage === 1 || dataLoading} onClick={() => { setDataLoading(true); setDownloadPage(downloadPage - 1); }} type="button">Previous</button><span className="text-sm">Page {downloadPage}</span><button className="button-secondary" disabled={downloadPage * 24 >= downloadCount || dataLoading} onClick={() => { setDataLoading(true); setDownloadPage(downloadPage + 1); }} type="button">Next</button></nav></>}
        {tab === "settings" && <section className="contact-card max-w-xl"><h2>Account details</h2><p>Your email address: {user.email}</p><form className="auth-form mt-5" onSubmit={async (event) => {
          event.preventDefault(); const displayName = (name ?? user.name).trim(); if (!displayName) return; setBusy(true);
          const { error } = await supabase.from("profiles").update({ full_name: displayName }).eq("id", user.id);
          notify(error ? "Your account details could not be saved." : "Your account details have been saved.", Boolean(error));
          if (!error) window.dispatchEvent(new Event("profile-updated")); setBusy(false);
        }}><div><label className="field-label" htmlFor="display-name">Display name</label><input className="form-control" id="display-name" autoComplete="name" value={name ?? user.name} onChange={(event) => setName(event.target.value)} maxLength={100} required /></div><button className="button" disabled={busy} type="submit">{busy ? "Saving…" : "Save changes"}</button></form><p>For email changes or account deletion, <Link className="text-link" href="/contact">contact support</Link>. Never share your password.</p></section>}
      </section>
    </div>
    <Dialog open={Boolean(deleting)} onClose={closeDelete} titleId="delete-collection-title"><h2 id="delete-collection-title">Delete this collection?</h2><p className="dialog-description">“{deleting?.name}” and its saved links will be removed. The original visuals will stay in the library.</p><div className="flex gap-3"><button className="button-secondary" type="button" disabled={busy} onClick={closeDelete}>Keep collection</button><button className="button" type="button" disabled={busy} onClick={async () => {
      if (!deleting) return; setBusy(true);
      const { error } = await supabase.from("saved_collections").delete().eq("id", deleting.id).eq("user_id", user.id);
      if (error) notify("The collection could not be deleted.", true); else { setCollections(collections.filter((item) => item.id !== deleting.id)); notify("Collection deleted."); }
      setBusy(false); setDeleting(null);
    }}>{busy ? "Deleting…" : "Delete collection"}</button></div></Dialog>
  </div>;
}

export default function DashboardPage() { return <Suspense fallback={<p className="notice m-8">Loading workspace…</p>}><DashboardContent /></Suspense>; }
