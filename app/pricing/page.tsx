"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useAuthModal } from "@/store/useAuthModal";

export default function PricingPage() {
  const open = useAuthModal((state) => state.open);
  return <div className="site-container">
    <header className="page-intro"><p className="eyebrow">Plans and access</p><h1>Start with curiosity.</h1><p>Explore the library without an account. Create a free account to save resources and download available free visuals.</p></header>
    <div className="plan-grid">
      <section className="plan-card"><span className="eyebrow">For everyday study</span><h2>Free account</h2><p className="text-brand-muted text-sm leading-7">A place to find and organise useful visual explanations.</p><p className="plan-price">$0 <span className="text-sm text-brand-muted font-normal tracking-normal">to get started</span></p><ul>{["Browse published educational visuals", "Save resources into your own collections", "Up to 5 free visual downloads per day", "Watermarks on free downloads"].map((item) => <li key={item}><Check size={17} className="shrink-0 text-emerald-700" />{item}</li>)}</ul><button className="button" type="button" onClick={() => open("signup")}>Create a free account</button></section>
      <section className="plan-card"><span className="eyebrow">For additional access</span><h2>Premium and institutions</h2><p className="text-brand-muted text-sm leading-7">Have a question about premium resources or using LearnPik with a class?</p><p className="plan-price text-3xl">Let’s talk</p><ul>{["Discuss access to premium resources", "Ask about classroom or institution use", "Confirm formats and permissions before purchase"].map((item) => <li key={item}><Check size={17} className="shrink-0 text-emerald-700" />{item}</li>)}</ul><p className="notice mb-6">Online paid subscriptions are not available yet. Contact us to discuss your requirements.</p><Link className="button-secondary" href="/contact">Enquire about access</Link></section>
    </div>
    <section className="max-w-3xl pb-14"><h2 className="text-xl font-semibold mb-3">Before you download</h2><p className="text-sm leading-7 text-brand-muted">Check each resource’s description and suitability for your syllabus. Access to a file does not transfer copyright or permission to resell it. Read our <Link className="text-link" href="/terms">terms of use</Link> for more information.</p></section>
  </div>;
}
