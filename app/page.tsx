import HomeClient from "./HomeClient";
import JsonLd from "@/components/JsonLd";
import { absoluteUrl, pageMetadata, SITE_NAME, SITE_TITLE, SITE_DESCRIPTION } from "@/lib/seo";

export const metadata = pageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" });

export default function HomePage() {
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
    </>
  );
}
