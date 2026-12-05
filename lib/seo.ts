import type { Metadata } from "next";

export const SITE_URL = "https://www.learnpik.com";
export const SITE_NAME = "LearnPik";
export const SITE_TITLE = "Educational Diagrams, Mind Maps & Study Visuals";
export const SITE_DESCRIPTION =
  "Explore educational diagrams, mind maps, illustrations and study visuals on LearnPik. Find resources by subject, grade, syllabus and language.";

export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE_URL).toString();
}

export function pageMetadata({
  title,
  description,
  path,
  noIndex = false,
}: {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
}): Metadata {
  const brandedTitle = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: {
      title: brandedTitle,
      description,
      url: absoluteUrl(path),
      siteName: SITE_NAME,
      type: "website",
      locale: "en_US",
      images: [{ url: absoluteUrl("/social-preview"), width: 1200, height: 630, alt: brandedTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: brandedTitle,
      description,
      images: [absoluteUrl("/social-preview")],
    },
    robots: noIndex
      ? { index: false, follow: true }
      : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  };
}

// Titles and descriptions can contain user-supplied text.
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
