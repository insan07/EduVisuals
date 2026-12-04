"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import SearchBar from "@/components/SearchBar";
import VisualCard from "@/components/VisualCard";
import { GRADES, SUBJECTS, TYPES, SYLLABUSES, MEDIUMS } from "@/lib/constants";
import type { LibraryResults } from "@/lib/library";
import { useCollectionModal } from "@/store/useCollectionModal";
import { downloadVisual } from "@/lib/client-download";

function options(values: (string | { group: string; options: string[] })[]) {
  return values.map((value) => typeof value === "string" ? <option key={value} value={value}>{value}</option> : <optgroup key={value.group} label={value.group}>{value.options.map((item) => <option key={item} value={item}>{item}</option>)}</optgroup>);
}

export default function VisualsClient({ initialData }: { initialData: LibraryResults }) {
  const search = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const save = useCollectionModal((state) => state.open);
  const filterKeys = ["subject", "grade", "type", "syllabus", "medium", "content", "creator"];
  const active = filterKeys.flatMap((key) => search.getAll(key).filter(Boolean).map((value) => ({ key, value })));
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(search.toString());
    next.delete(key); next.delete("page"); if (value) next.set(key, value);
    startTransition(() => router.push(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };
  const pageLink = (page: number) => { const next = new URLSearchParams(search.toString()); next.set("page", String(page)); return `${pathname}?${next}`; };
  const filterOptions = [
    { key: "subject", label: "Subject", values: SUBJECTS }, { key: "grade", label: "Level", values: GRADES },
    { key: "type", label: "Resource type", values: TYPES }, { key: "syllabus", label: "Syllabus", values: SYLLABUSES },
    { key: "medium", label: "Language", values: MEDIUMS },
  ];
  return <div className="library-layout" aria-busy={pending}>
    <aside className={`filter-panel${filtersOpen ? " filters-open" : ""}`} id="library-filters" aria-label="Filter resources">
      {filterOptions.map(({ key, label, values }) => <fieldset key={key}><legend>{label}</legend><label className="sr-only" htmlFor={`filter-${key}`}>{label}</label><select className="form-control" id={`filter-${key}`} value={search.get(key) || ""} onChange={(event) => update(key, event.target.value)}><option value="">All {label === "Syllabus" ? "syllabuses" : `${label.toLowerCase()}s`}</option>{options(values)}</select></fieldset>)}
      <fieldset><legend>Access</legend><label className="sr-only" htmlFor="filter-access">Access</label><select id="filter-access" className="form-control" value={search.get("content") || ""} onChange={(event) => update("content", event.target.value)}><option value="">All resources</option><option value="free">Free</option><option value="premium">Premium</option></select></fieldset>
      {active.length > 0 && <button className="text-link text-sm" type="button" onClick={() => { const next = new URLSearchParams(); const q = search.get("q"); if (q) next.set("q", q); startTransition(() => router.push(`/visuals${next.size ? `?${next}` : ""}`, { scroll: false })); }}>Clear filters</button>}
    </aside>
    <section className="library-results min-w-0" aria-label="Library results">
      <h2 className="sr-only">Resource results</h2>
      <SearchBar key={search.get("q") || ""} initialValue={search.get("q") || ""} onSubmit={(term) => update("q", term)} />
      <div className="active-filters">{active.map(({ key, value }) => <button className="filter-chip" type="button" key={`${key}-${value}`} aria-label={`Remove ${value} filter`} onClick={() => { const next = new URLSearchParams(search.toString()); const remaining = next.getAll(key).filter((item) => item !== value); next.delete(key); next.delete("page"); remaining.forEach((item) => next.append(key, item)); startTransition(() => router.push(`/visuals${next.size ? `?${next}` : ""}`, { scroll: false })); }}>{key === "creator" ? "Contributor" : value}<X size={13} /></button>)}</div>
      <div className="library-toolbar"><div className="flex items-center gap-3"><button type="button" className="button-secondary filter-toggle" aria-expanded={filtersOpen} aria-controls="library-filters" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={16} />Filters</button><p role="status">{pending ? "Updating resources…" : initialData.available ? `${initialData.total.toLocaleString()} resource${initialData.total === 1 ? "" : "s"}` : "Library unavailable"}</p></div><label className="flex items-center gap-2"><span className="sr-only">Sort resources</span><select aria-label="Sort resources" className="form-control w-auto" value={search.get("sort") === "popular" ? "popular" : "newest"} onChange={(event) => update("sort", event.target.value)}><option value="newest">Recently added</option><option value="popular">Most downloaded</option></select></label></div>
      {notice && <p className="notice mb-5" role="status">{notice}</p>}
      {!initialData.available ? <div className="empty-panel"><h2>The library is temporarily unavailable</h2><p>Please try again shortly. Your filters have been kept.</p><button type="button" className="button-secondary mt-4" onClick={() => router.refresh()}>Try again</button></div> : initialData.images.length === 0 ? <div className="empty-panel"><h2>{initialData.total ? "This results page is empty" : "No matching visuals yet"}</h2><p>{initialData.total ? "Return to the first page to see resources matching your filters." : "Try a broader topic or remove a filter to see more resources."}</p><Link href={initialData.total ? pageLink(1) : "/visuals"} className="text-link">{initialData.total ? "Return to first page" : "Browse all resources"}</Link></div> : <div className="resource-grid">{initialData.images.map((visual) => <VisualCard key={visual.id} visual={visual} onSave={() => save(visual.id, visual.title)} onDownload={async () => { setNotice("Preparing your download…"); try { setNotice(await downloadVisual({ imageId: visual.id, title: visual.title })); } catch (error) { setNotice(error instanceof Error ? error.message : "Your download could not be prepared."); } }} />)}</div>}
      <nav className="flex justify-between items-center gap-4 mt-8 text-sm" aria-label="Results pages">{initialData.page > 1 ? <Link className="button-secondary" rel="prev" href={pageLink(initialData.page - 1)}>Previous</Link> : <span />}{initialData.total > 0 && <span>Page {initialData.page} of {Math.max(1, Math.ceil(initialData.total / initialData.pageSize))}</span>}{initialData.hasMore ? <Link className="button-secondary" rel="next" href={pageLink(initialData.page + 1)}>Next</Link> : <span />}</nav>
    </section>
  </div>;
}
