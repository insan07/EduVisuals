import HomeClient from "./HomeClient";
import JsonLd from "@/components/JsonLd";
import { absoluteUrl, pageMetadata, SITE_NAME, SITE_TITLE, SITE_DESCRIPTION } from "@/lib/seo";
import Link from "next/link";
import { Atom, BookOpen, Dna, FlaskConical, Globe2, Calculator, HeartPulse, Orbit } from "lucide-react";
import SearchBar from "@/components/SearchBar";
import PlantCellPreview from "@/components/PlantCellPreview";
import VisualCard from "@/components/VisualCard";
import { SUBJECT_PAGES } from "@/lib/subjects";
import { getLatestVisuals } from "@/lib/public-visuals";

export const revalidate = 300;

export const metadata = pageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" });

export default async function HomePage() {
  const { items, unavailable } = await getLatestVisuals();
  const icons = [Dna, FlaskConical, Atom, Calculator, BookOpen, Globe2, HeartPulse, Orbit];
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": absoluteUrl("/#organization"), name: SITE_NAME, url: absoluteUrl(), logo: absoluteUrl("/logo.png") },
          { "@type": "WebSite", "@id": absoluteUrl("/#website"), name: SITE_NAME, url: absoluteUrl(), description: SITE_DESCRIPTION, publisher: { "@id": absoluteUrl("/#organization") } },
        ],
      }} />
      <HomeClient />
      <div className="site-container">
        <section className="home-hero" aria-labelledby="home-heading">
          <div>
            <p className="eyebrow">The visual study library</p>
            <h1 id="home-heading">A clearer way<br />to <em>understand.</em></h1>
            <p className="hero-copy">Explore diagrams, mind maps and illustrations that bring your subjects into focus. For your next lesson, revision session or moment of curiosity.</p>
            <div className="hero-search"><p className="search-label">What are you learning?</p><SearchBar /></div>
            <div className="search-examples"><span>Try:</span>{["Plant cells", "Electric circuits", "Organic chemistry"].map((term) => <Link key={term} href={`/visuals?q=${encodeURIComponent(term)}`}>{term}</Link>)}</div>
          </div>
          <PlantCellPreview />
        </section>
        <section id="subjects" className="content-section section-line" aria-labelledby="subject-heading">
          <div className="section-heading"><div><p className="eyebrow">Start with a subject</p><h2 id="subject-heading">Browse your subjects.</h2><p>Diagrams and visual explanations, organised around what you study.</p></div><Link className="text-link text-sm" href="/visuals">Explore the library</Link></div>
          <div className="subject-grid">{SUBJECT_PAGES.map((subject, index) => { const Icon = icons[index]; return <Link key={subject.slug} href={`/category/${subject.slug}`} className="subject-link"><span className="subject-icon"><Icon size={19} aria-hidden="true" /></span>{subject.name}</Link>; })}</div>
        </section>
        <section className="content-section section-line" aria-labelledby="latest-heading">
          <div className="section-heading"><div><p className="eyebrow">From the library</p><h2 id="latest-heading">Recently added to the library.</h2><p>Recently published resources from the LearnPik community.</p></div><Link className="text-link text-sm" href="/visuals">View all visuals</Link></div>
          {items.length ? <div className="resource-grid">{items.map((visual) => <VisualCard key={visual.id} visual={visual} />)}</div> : <div className="empty-panel"><h3>{unavailable ? "The library is temporarily unavailable" : "The library is growing"}</h3><p>{unavailable ? "Please try the library again shortly. You can still explore our subject pages." : "Published resources will appear here. Educators can contribute an original visual for review."}</p><Link href={unavailable ? "/visuals" : "/guidelines"} className="text-link">{unavailable ? "Open the library" : "Read the contributor guidelines"}</Link></div>}
        </section>
        <section className="content-section section-line" aria-labelledby="how-heading">
          <div className="section-heading"><div><p className="eyebrow">How to use LearnPik</p><h2 id="how-heading">Find it. Understand it. Keep it.</h2></div></div>
          <div className="study-guide">{[
            ["01", "Find the right explanation", "Search a topic or narrow the library by subject, level, syllabus and language."],
            ["02", "Look closer", "Explore the labels and accompanying explanation. Check that each resource fits your lesson or syllabus."],
            ["03", "Keep it for later", "Sign in to organise visuals into collections and download resources for your own study."],
          ].map(([number, title, description]) => <div key={number}><span className="guide-number">{number}</span><h3>{title}</h3><p>{description}</p></div>)}</div>
        </section>
        <section className="content-section"><div className="creator-callout"><div><p className="eyebrow">Made clearer by educators</p><h2>Have a helpful way to explain something?</h2><p>Share an original diagram, mind map or illustration. Help another learner see a familiar topic in a new way.</p></div><Link href="/login?return=%2Fuploader" className="button-secondary shrink-0">Become a contributor</Link></div></section>
      </div>
    </>
  );
}
