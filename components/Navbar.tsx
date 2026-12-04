"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, UserRound, Search } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useAuthModal } from "@/store/useAuthModal";
import { supabase } from "@/lib/supabase";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const openAuth = useAuthModal((state) => state.open);
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccount(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setMenu(false); setAccount(false); } };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, []);
  const closeMenus = () => { setMenu(false); setAccount(false); };
  if (pathname.startsWith("/uploader")) return null;
  const links = [{ href: "/visuals", label: "Visual library" }, { href: "/#subjects", label: "Subjects" }, { href: "/about", label: "About" }];
  return (
    <header className="site-header">
      <div className="site-container header-row">
        <Link href="/" aria-label="LearnPik home" onClick={closeMenus}><Image src="/logo.png" alt="LearnPik" className="brand-logo" width={140} height={34} /></Link>
        <nav className="header-links" aria-label="Main navigation">
          {links.map((link) => <Link key={link.href} href={link.href} onClick={closeMenus} aria-current={pathname === link.href ? "page" : undefined}>{link.label}</Link>)}
        </nav>
        <div className="header-actions">
          <Link className="creator-nav-link text-sm font-semibold" href={user ? "/uploader" : "/login?return=%2Fuploader"}>For educators</Link>
          <Link className="icon-button" href="/visuals" aria-label="Search the visual library" onClick={closeMenus}><Search size={18} /></Link>
          {user ? <div className="account-nav" ref={accountRef}>
            <button type="button" className="icon-button" aria-label="Your account" aria-expanded={account} aria-controls="account-navigation" onClick={() => setAccount(!account)}><UserRound size={19} /></button>
            {account && <nav id="account-navigation" className="account-menu" aria-label="Your account">
              <span className="px-3 py-2 text-sm font-semibold">{user.name}</span>
              <Link href="/dashboard" onClick={closeMenus}>Dashboard</Link>
              <Link href="/dashboard?tab=collections" onClick={closeMenus}>Saved collections</Link>
              <Link href="/dashboard?tab=settings" onClick={closeMenus}>Account settings</Link>
              <Link href="/uploader" onClick={closeMenus}>Creator portal</Link>
              {user.isAdmin && <Link href="/admin" onClick={closeMenus}>Administration</Link>}
              <button type="button" onClick={async () => { const { error } = await supabase.auth.signOut(); if (!error) { closeMenus(); router.push("/"); router.refresh(); } }}>Sign out</button>
            </nav>}
          </div> : <div className="desktop-auth flex items-center gap-5">
            <button type="button" className="text-sm font-semibold" onClick={() => openAuth("signin")}>Sign in</button>
            <button type="button" className="button" onClick={() => openAuth("signup")}>Create account</button>
          </div>}
          <button type="button" className="icon-button mobile-nav-trigger" aria-label={menu ? "Close navigation" : "Open navigation"} aria-expanded={menu} aria-controls="mobile-navigation" onClick={() => setMenu(!menu)}>{menu ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </div>
      {menu && <nav id="mobile-navigation" className="mobile-nav" aria-label="Mobile navigation">
        {links.map((link) => <Link key={link.href} href={link.href} onClick={closeMenus}>{link.label}</Link>)}
        <Link href="/pricing" onClick={closeMenus}>Plans and access</Link>
        <Link href="/uploader" onClick={closeMenus}>Creator portal</Link>
        <Link href="/contact" onClick={closeMenus}>Contact</Link>
        {!user && <><button type="button" onClick={() => { closeMenus(); openAuth("signin"); }}>Sign in</button><button type="button" className="button" onClick={() => { closeMenus(); openAuth("signup"); }}>Create account</button></>}
      </nav>}
    </header>
  );
}
