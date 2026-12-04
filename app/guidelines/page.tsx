import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ title: "Contributor Content Guidelines", description: "How to prepare original, accurate and accessible educational diagrams, mind maps and illustrations for the LearnPik library.", path: "/guidelines" });

export default function GuidelinesPage() {
  return <div className="site-container max-w-4xl pb-16"><header className="page-intro"><p className="eyebrow">For contributors</p><h1>Good visuals start with good explanations.</h1><p>Help learners understand a topic with original, accurate and clearly labelled educational resources.</p></header><div className="contact-card space-y-8">{[
    ["Share work you have the right to share", "Upload original work or material you have permission to distribute. Do not upload textbook scans, exam papers or someone else’s illustrations without permission."],
    ["Check the educational content", "Review facts, labels, spelling and units. If you use AI to create an image, check every label and diagram carefully before submitting it."],
    ["Make it readable", "Use clear labels, a sensible reading order and sufficient contrast. Check that text is readable on a phone. Include alt text that describes the important content."],
    ["Describe the resource honestly", "Use a specific title and an explanation of what the visual teaches. Apply subject, level, syllabus and language tags accurately. Avoid unsupported claims about results or endorsements."],
    ["Submit it for review", "Complete your creator profile, upload the file and submit it for moderation. Draft and pending resources are not public. Publication depends on review."],
    ["Correct mistakes", "If you notice a factual error after publication, update the resource or contact support. Include the resource link and describe the correction."],
  ].map(([title, description]) => <section key={title}><h2>{title}</h2><p>{description}</p></section>)}<Link className="button" href="/login?return=%2Fuploader">Open the creator portal</Link></div></div>;
}
