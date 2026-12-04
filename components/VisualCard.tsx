"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, Download, FileImage } from "lucide-react";

export interface Visual {
  id: string; title: string; description?: string | null; alt_text?: string | null;
  thumbnail_url?: string | null; thumbnailUrl?: string | null; watermarked_url?: string | null;
  file_url?: string; is_premium?: boolean; isPremium?: boolean;
  download_count?: number; downloadCount?: number; view_count?: number;
  subject?: string; grade?: string; type?: string; syllabus?: string; medium?: string;
  additional_urls?: string[];
}

export default function VisualCard({ visual, isSaved = false, onSave, onDownload }: {
  visual: Visual; isSaved?: boolean; onSave?: () => void; onDownload?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const src = visual.thumbnailUrl || visual.thumbnail_url || visual.watermarked_url || visual.file_url;
  const premium = visual.isPremium ?? visual.is_premium ?? false;
  return <article className="resource-card">
    <Link href={`/image/${visual.id}`} className="resource-cover" aria-label={`View ${visual.title}`}>
      {src && !failed ? <img src={src} alt={visual.alt_text || visual.title} width={480} height={360} loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <div className="resource-placeholder"><FileImage size={38} aria-hidden="true" /><span className="sr-only">Preview unavailable</span></div>}
    </Link>
    <div className="resource-body">
      <div className="resource-type"><span>{visual.subject || "Educational visual"}{visual.type ? ` / ${visual.type}` : ""}</span>{premium && <span>Premium</span>}</div>
      <h3 className="resource-title"><Link href={`/image/${visual.id}`}>{visual.title}</Link></h3>
      <p className="resource-meta">{[visual.grade && visual.grade !== "General" ? visual.grade : null, visual.medium].filter(Boolean).join(" · ") || "Visual study resource"}</p>
      <div className="resource-actions"><Link href={`/image/${visual.id}`} className="resource-open">View resource</Link>
        {onSave && <button type="button" onClick={onSave} aria-label={`${isSaved ? "Saved" : "Save"} ${visual.title}`} aria-pressed={isSaved}><Bookmark size={16} fill={isSaved ? "currentColor" : "none"} /><span className="sr-only">Save</span></button>}
        {onDownload && <button type="button" onClick={onDownload} aria-label={`Download ${visual.title}`}><Download size={16} /><span className="sr-only">Download</span></button>}
      </div>
    </div>
  </article>;
}
