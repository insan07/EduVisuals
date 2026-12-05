# LearnPik SEO setup

The current SEO targets the educational visual library. Tutor pages should get their own titles, descriptions and content when that service launches.

For the `improve/application-audit-ui` branch, first follow the database and preview rollout steps in [APPLICATION_AUDIT.md](APPLICATION_AUDIT.md). Its download endpoint requires migration 004; the SQL has not been applied to the live database by this audit.

## Deploy and connect Google

1. Set `www.learnpik.com` as the primary production domain in Vercel. Canonical URLs use `https://www.learnpik.com`, defined by `SITE_URL` in `lib/seo.ts`. Redirect `learnpik.com` permanently (301/308) to `https://www.learnpik.com`, preserving paths and query parameters, and remove any reverse redirect from `www` to the bare domain to avoid a loop. `next.config.ts` also provides a host-specific 308 redirect for requests that reach the application; configure HTTPS and domain redirects in Vercel as well.
2. Keep the existing Supabase URL and anonymous key configured in Vercel. Public resource pages and the sitemap query only approved, published visuals. Missing configuration produces no dynamic sitemap entries.
3. Add a Domain property for `learnpik.com` (covers the bare domain and `www`) in [Google Search Console](https://search.google.com/search-console/about), then verify ownership using Google's DNS TXT record. Alternatively, use a URL-prefix property for `https://www.learnpik.com/` and set `GOOGLE_SITE_VERIFICATION` in Vercel to the content value of Google's verification meta tag; redeploy before verifying.
4. Deploy these changes, then submit `https://www.learnpik.com/sitemap.xml` in Search Console. Inspect the homepage, a populated subject page and a published visual with URL Inspection. Confirm bare-domain requests redirect to `www` and `www` pages do not redirect back.
5. Use Search Console's Page indexing, Performance and Core Web Vitals reports to find actual indexing, query and mobile performance issues. Recheck after Google recrawls the site; rankings and indexing are not guaranteed.

## Publish resources students can find

- Give each visual a specific, accurate title, such as “Labelled Plant Cell Diagram”, rather than a filename or a list of keywords.
- Write an original explanation: what the visual teaches, its labels and how students can use it. Describe the grade, syllabus and language only when they apply.
- Fill in descriptive alt text and correct subject, grade, type, syllabus and medium tags. Subject pages use exact subject tags; extend `lib/subjects.ts` when adding new landing pages.
- Review AI-generated labels and explanations before publishing. Correct mistakes and remove unsupported accuracy, curriculum or learning-speed claims.
- Link relevant YouTube lessons to the matching resource page and link related resources in educational content.
- Use compressed previews with readable labels. Check mobile image loading and layout stability as the collection grows.
- Prioritize useful original resources over creating many nearly identical keyword pages or buying backlinks.

## Implementation and validation

- Public pages have unique metadata, canonicals and social previews. Canonicals, Open Graph URLs, structured data, share links, sitemap entries and the robots sitemap URL use `https://www.learnpik.com`. Published visual content is present in server HTML.
- Subject pages show real published resources with crawlable pagination. Empty subjects are `noindex`; unknown subjects and missing public visuals render not-found pages with `noindex`. Next.js can send HTTP 200 if the existing loading boundary has already started streaming; non-streamed not-found responses use HTTP 404.
- Account, admin, uploader, saved collection and offline pages are `noindex`. This is an indexing instruction, not access control. Existing authentication and database policies still apply.
- Draft links in admin/upload tools use `?preview=1`, which preserves client authorization checks without exposing draft metadata to search.
- Filtered library URLs are `noindex` and canonical to `/visuals`. `/search` redirects permanently while retaining query parameters.
- The sitemap refreshes hourly, includes public image URLs and populated subject pages, and paginates database reads. Static pages do not get invented modification dates. Split the sitemap using `generateSitemaps` before the library exceeds 49,000 published resources.
- Non-production Vercel deployments send `X-Robots-Tag: noindex, nofollow`.
- Run `npm run build` for production validation. Run `node scripts/check-seo.mjs` for HTTP checks against a local fixture database, including 1,001 published images, initial HTML, JSON-LD escaping, indexing rules and redirects. The smoke check launches a temporary Next.js development server and needs a free port and access to the existing Google font during compilation. It does not access production data.

References: [Google SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), [Google image SEO](https://developers.google.com/search/docs/appearance/google-images), [Sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
