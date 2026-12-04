import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ title: "Plans & Pricing", description: "Compare LearnPik plans for students, educators and institutions. Review access to educational visuals and download options.", path: "/pricing" });

export default function PricingLayout({ children }: { children: React.ReactNode }) { return children; }
