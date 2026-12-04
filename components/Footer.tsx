"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  if (pathname.startsWith("/uploader")) return null;
  return <footer className="site-footer">
    <div className="site-container footer-grid">
      <div className="footer-brand"><Link href="/" aria-label="LearnPik home"><Image className="brand-logo" src="/logo.png" alt="LearnPik" width={140} height={34} /></Link><p className="footer-description">A visual library for curious minds. Find diagrams, mind maps and illustrations that make ideas easier to explore.</p></div>
      <nav className="footer-links" aria-label="Explore"><h2>Explore</h2><Link href="/visuals">Visual library</Link><Link href="/#subjects">Browse subjects</Link><Link href="/pricing">Plans and access</Link></nav>
      <nav className="footer-links" aria-label="Contribute"><h2>For educators</h2><Link href="/uploader">Creator portal</Link><Link href="/guidelines">Content guidelines</Link><Link href="/about">About LearnPik</Link></nav>
      <nav className="footer-links" aria-label="Help"><h2>Help and information</h2><Link href="/contact">Contact</Link><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms of use</Link></nav>
    </div>
    <div className="site-container footer-bottom"><p>© {new Date().getFullYear()} LearnPik</p><p>Made for learning, one idea at a time.</p></div>
  </footer>;
}
