import type { Metadata } from "next";

export const metadata: Metadata = { title: "Creator Portal", robots: { index: false, follow: false } };

export default function UploaderLayout({ children }: { children: React.ReactNode }) { return children; }
