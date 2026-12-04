"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

type Props = { initialValue?: string; onSubmit?: (term: string) => void; darkHero?: boolean; compact?: boolean };

export default function SearchBar({ initialValue = "", onSubmit }: Props) {
  const [query, setQuery] = useState(initialValue);
  const id = useId();
  const router = useRouter();
  return (
    <form role="search" className="search-form" onSubmit={(event) => {
      event.preventDefault();
      const term = query.trim().slice(0, 200);
      if (onSubmit) onSubmit(term);
      else router.push(`/visuals${term ? `?q=${encodeURIComponent(term)}` : ""}`);
    }}>
      <Search size={19} aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>Search educational visuals</label>
      <input id={id} name="q" type="search" value={query} maxLength={200} onChange={(event) => setQuery(event.target.value)} placeholder="Search a topic, subject or diagram" autoComplete="off" />
      <button type="submit" className="button">Search</button>
    </form>
  );
}
