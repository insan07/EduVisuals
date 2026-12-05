# LearnPik application audit

Audit date: 4 December 2026. Branch: `improve/application-audit-ui`.

UI restoration: 5 December 2026. At the owner’s request, the previous design from commit `30e519d` is restored. The audit’s backend, security, search, download and migration work is retained; the redesign is no longer the current interface.

## Outcome

The site uses its pre-audit visual design: the original home hero, typography, colours, navigation, cards, library, account and contributor layouts. Functional backports preserve verified authentication, authenticated downloads, safe redirects, checked settings writes, CSV escaping and honest contact handling.
The branch includes application fixes, a tested database hardening migration and repeatable checks. It does **not** change the production database or make paid originals private. Do not merge and release the new download flow before migration `004_account_search_download_hardening.sql` has been applied and checked in staging.

## Findings and solutions

The table records the 4 December audit. Following the 5 December UI restoration, its backend/security solutions remain; redesign-only layout, accessibility and workspace interface changes are superseded by the original UI. Do not interpret the historical UI entries as claims that the rejected redesign is still installed.

| Priority | Finding in the supplied application | Solution and status |
| --- | --- | --- |
| Critical | The registration trigger accepted `role: admin` from user-editable sign-up metadata. | Migration 004 always creates a free account. Staff roles must be assigned through a trusted administrative path. Tested in disposable PostgreSQL; not applied to production. |
| Critical | An account holder could update privileged fields on their own profile, including role, subscription and quota counters. | Migration 004 blocks direct changes to entitlements, permits ordinary profile edits and preserves trusted creator onboarding and administrator management. PostgreSQL tests pass. |
| Critical before charging | Storage is public and original asset URLs are exposed through published image records. API checks and CSS watermarks do not protect those originals. | **Still requires a storage migration.** Use a private bucket for originals, a separate public preview and authenticated short-lived signed downloads. The required rollout is described below. No paid checkout is presented as working. |
| High | Protected routes trusted cookie presence without validating a session; the admin page also had a localStorage fallback. | The proxy now validates the JWT with Supabase and checks staff roles for administrative routes. The localStorage fallback is removed. Forged-cookie and non-staff access checks pass against the HTTP fixture. Database RLS remains the final permission boundary. |
| High | Authentication and password reset could report success with no Supabase configuration. | These paths now fail visibly instead of creating simulated users. Google sign-in is rendered only when its client ID is configured; email sign-in remains independent. |
| High | Download authentication did not pass the request JWT to `getUser`; clients disagreed about `isPremium` versus `isPremiumUser`. | One authenticated API contract and a shared client download helper are used. The client follows the API-approved URLs and reports errors instead of claiming a file downloaded. |
| High | Download quota checks and counter writes were separate, allowing races; write errors were ignored. | Migration 004 records history and updates quota/statistics in one transaction with a profile row lock. It also checks subscription expiry. Quota, rollback/error, entitlement and expiry tests pass; multi-connection load testing in staging is still advisable. |
| High | Contributor writes could bypass publication review or edit published content while keeping it public. | Migration 004 protects approval fields and puts edited published resources back into pending review. Moderators retain approval access. Tested in disposable PostgreSQL. |
| High | The contact form displayed “Message Sent” after a timer without transmitting a message. | Replaced by an explicitly labelled email-draft workflow and a direct support email link. The site never claims delivery. The support mailbox still needs to be verified by the owner. |
| High | Pricing used a checkout alert, hidden paid cards and unsupported billing claims. | Free access is described accurately. Premium/institution access is an enquiry, with a clear statement that online subscriptions are not available. Payment provider and webhook implementation remain future work. |
| High | Syllabus/language filters were ignored, UI sort values did not match the API, the load-more button had no action, and malformed regex input could break search. | Replaced with a server-rendered, indexed search flow, all five tag filters, consistent sorting, page links and validated parameters. Legacy grade/language tags have aliases. No regex is constructed from the user's query. |
| High | Search scanned only a limited sample of images; tag edits did not refresh the indexed search document. | Search now uses the existing PostgreSQL full-text index instead of the limited in-memory sample. Migration 004 backfills vectors and refreshes them after tag edits. It supports words/phrases, rather than promising typo-tolerant autocomplete. |
| Medium | The dashboard included mock billing/invoices and could show success after failed updates. | Rebuilt overview, real download history, collections and profile settings. Added checked mutations, explicit errors, collection deletion confirmation and correctly escaped CSV export of the displayed history page. |
| Medium | Creator pages were client-only and could invent a profile for an unknown account. Portfolio links were not constrained to web URLs. | Contributor names and published resources now render on the server with page-specific SEO. Missing profiles use not-found handling, unsafe portfolio schemes are omitted, and follow/rating controls retain database error feedback. Qualifications are labelled as contributor-provided. |
| Medium | Important titles and actions were hover-only, small controls lacked names, and secondary text was pale. | Resource cards expose their titles and metadata on all screens. Updated contrast, visible focus, labelled search/filters, mobile navigation and modal focus/Escape handling. Formal assistive-technology certification has not been performed. |
| Medium | Tablet navigation could lose links between mobile and desktop breakpoints. | Added a tablet navigation breakpoint and checked 320px, 390px, 820px and desktop layouts for horizontal overflow. |
| Medium | Footer social/guideline links pointed at `#`. | Removed unconfigured social links and created a real contributor guidelines page. |
| Medium | A missing service worker was requested on every load; the manifest referenced remote placeholder icons. | Removed registration of the missing worker and replaced placeholder branding with local assets. Offline help now returns users to the library instead of repeatedly reloading the offline URL. No offline caching feature is claimed. |
| Medium | Review queue selected an email column absent from the supplied profiles schema and removed rows after failed moderation writes. | Corrected the relation selection and keep the queue unchanged when a write fails. Live staff workflows still need a real staging account. |
| Medium | Image proxy allowed more URL forms than required and had unbounded responses. | Enforces HTTPS, trusted hosts/storage paths, no URL credentials/nonstandard ports, no redirects, supported image types, a timeout and a 25 MB limit. Responses carry download/sandbox headers. Negative URL tests pass. |
| Medium | Legal “last updated” dates changed on every render and account-deletion instructions referenced a nonexistent dashboard feature. | Replaced generated dates with the actual edit date and corrected the account-help description. The owner should still review licensing and operational privacy terms before monetisation. |

These are findings from the checked-in application and migrations. They are not proof that every historical SQL script is currently installed in the live Supabase project, or that any vulnerability has been exploited.

## Current UI

- The previous design is restored from commit `30e519d`, before the rejected redesign.
- Original home, library, contributor, collection, account, auth, pricing, contact and footer layouts are used.
- New redesign-only components and styles have been removed.
- Backend fixes and migration 004 remain. Verified authentication and API-approved downloads are backported into the previous UI.
- The browser checks recorded below refer to the audit implementation before the owner requested its visual rollback. Current restoration is checked against the previous source design and revalidated with build/HTTP checks.

## Route and flow coverage

| Area | Review and verification |
| --- | --- |
| `/`, `/visuals`, `/category/[subject]` | Source, actual server HTML, metadata, links, empty states, filtering, pagination and browser layout checks. |
| `/image/[id]` | Source, initial visual HTML, escaped structured data, publication restrictions and API contract tests. Related cards use the shared readable card. Real storage downloads require staging verification. |
| `/creator/[id]` | Server metadata/content, safe portfolio URL handling and published-resource queries tested with fixtures. Follow/rating database operations reviewed; live authenticated moderation was not exercised. |
| `/about`, `/contact`, `/pricing`, `/guidelines`, `/privacy`, `/terms`, `/offline` | Source and public HTTP checks; truthful functionality and navigation. No real support email or payment was sent. |
| `/login`, `/update-password`, `/auth/callback` | Source, safe return path checks, indexing rules and disposable email sign-in in the browser. Real Google OAuth, email confirmation and reset delivery require the owner's configured staging environment. |
| `/dashboard`, `/collections/[id]` | Authentication boundary and source reviewed; new dashboard and collection creation exercised with disposable browser data. No real user's collections were modified. |
| `/uploader`, onboarding and creator dashboard/upload/settings | Source and authentication boundary reviewed. Actual storage uploads, thumbnails and account qualification data require a staging creator account. |
| `/admin`, `/admin-queue` | Source, missing-column/write-error fixes, verified session/staff boundary and SQL permission tests. No production moderation or account-role changes performed. |
| `/api/search`, `/api/download`, `/api/proxy-image` | Positive/negative fixture requests, five filters, malformed parameters, JWT handling, premium/quota responses and untrusted image URL rejection. |
| `/robots.txt`, `/sitemap.xml`, `/manifest.json`, `/social-preview`, legacy `/search`, `/api/health` | Source and relevant HTTP/format checks; 1,001-image fixture verifies sitemap reads beyond the first database response. |

## Before merging or releasing

1. Use a Supabase staging project or backup first. Review and apply `supabase/migrations/004_account_search_download_hardening.sql` after migrations 001–003. The new download endpoint depends on its `record_visual_download` RPC; without it, downloads intentionally return a temporary-unavailability error.
2. Confirm the existing uploader profile and creator-interaction setup has been applied. Do not rerun `setup_uploader_profiles.sql` against production casually: the historical file begins with `DROP TABLE ... CASCADE`. Migration 004 itself does not drop that table.
3. Review existing administrator/moderator accounts in the live project. Closing role-assignment paths does not undo privileges that may already have been assigned incorrectly. Avoid blindly removing legitimate staff access.
4. Set preview environment variables for the intended staging database: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Do not place a service-role secret in a `NEXT_PUBLIC_` variable. Verify row-level policies with free, creator, moderator and administrator accounts.
5. If Google sign-in is offered, configure `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and authorised web origins, including `https://www.learnpik.com` for production. Set Supabase's production Site URL to `https://www.learnpik.com` and allow `https://www.learnpik.com/auth/callback` and `https://www.learnpik.com/update-password`, plus the corresponding preview URLs; test confirmation/reset links with actual mail delivery. Follow [SEO.md](SEO.md) for production domain redirects.
6. Verify the `visuals` bucket, ownership policies, file size/type restrictions and existing asset URLs using a staging creator upload. Cloudinary thumbnail uploads are optional but require the two existing public Cloudinary variables and a restricted unsigned upload preset. Check preset limits before enabling it publicly.
7. Before accepting money, put originals in a private storage bucket. Keep only genuinely watermarked/low-resolution previews public. Remove original URLs from publicly selectable records and client responses, and return short-lived signed originals only after a server-side entitlement check. Migrate existing files/records before removing old access so current previews do not break. Verify anonymous access to an original fails.
8. Verify `support@learnpik.com` receives mail. A direct email draft is currently the supported contact channel. Add a real server-side mail provider only if website form delivery is wanted.
9. Review the branch's Vercel preview, complete real staging workflows, then merge deliberately. The production branch must remain `master`; do not change Vercel's production branch to this audit branch. Preview responses remain `noindex`.
10. After production rollout, inspect representative pages in Search Console, resubmit the sitemap if needed and monitor Page indexing, Core Web Vitals, server errors and support requests. Use actual metrics rather than claims of guaranteed rankings.

## Checks

- `npm run build`: production compilation, route validation and TypeScript. Passed during implementation; run again before merge with staging variables.
- `node scripts/check-seo.mjs`: disposable REST fixture and real Next.js HTTP checks. Includes 1,001 published visuals, SSR/metadata, all five filters, pagination, access boundaries, downloads and image-proxy rejection.
- `node scripts/check-seo.mjs --serve`: keeps the disposable preview running after checks. Use only for local QA; fixture records are deliberately fake.
- `node scripts/check-database.mjs`: executes migrations in disposable PostgreSQL/PGlite. Tests privilege assignment, entitlement writes, contributor onboarding, moderation, search vectors, quota/expiry and legacy counter execution permissions. This is not a multi-connection production load test.
- To install its optional test engine outside the project: `npm install --prefix <temporary-directory>/learnpik-audit-db --no-save --no-package-lock --ignore-scripts @electric-sql/pglite`. Set `PGLITE_PREFIX` if using a different directory. The application dependency lockfile is unchanged.
- `node scripts/check-helpers.mjs`: validates local-only return URLs and spreadsheet-safe CSV export.
- Browser QA used a disposable fixture login to verify email sign-in, account navigation, collection creation, language filtering, mobile navigation and viewport overflow. Real Google OAuth was deliberately not completed with a fake client ID.
- Full-repository ESLint still has legacy errors in retained admin, visual-detail, upload and old discovery components. The rewritten UI/server/helper files were linted separately with no errors. Native resource previews use explicit dimensions, lazy loading and external thumbnails; native-image performance warnings remain for previews and contributor avatars. The full lint check is not represented as passing.

## Next product work

Paid checkout, private-original delivery, instructor/student matching, booking, messaging and tutor verification are separate product features. They are not working features of the current visual library. Keep the interface honest about them until their storage, permissions, payment/refund and operational flows are implemented and verified.

References: [Supabase user data and metadata](https://supabase.com/docs/guides/auth/managing-user-data), [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Authenticating a supplied JWT](https://supabase.com/docs/reference/javascript/auth-getuser), [Full-text search](https://supabase.com/docs/guides/database/full-text-search), [Google SEO guidance](https://developers.google.com/search/docs/fundamentals/seo-starter-guide).
