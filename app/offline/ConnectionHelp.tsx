import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function ConnectionHelp() {
  return <div className="site-container py-16"><section className="contact-card max-w-lg mx-auto"><WifiOff size={28} aria-hidden="true" /><h1 className="text-3xl font-semibold tracking-tight mt-5 mb-4">Having trouble connecting?</h1><p>LearnPik needs an internet connection to search and download resources. Check your connection, then try the library again.</p><div className="flex flex-wrap gap-3 mt-6"><Link className="button" href="/visuals">Try the library again</Link><Link className="button-secondary" href="/">Return home</Link></div></section></div>;
}
