import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { startAuditDatabase, firstId, draftId, creatorId, token } from "./fixtures/audit-database.mjs";

// Exercise actual server HTML against a local public-data fixture, without production credentials.
const root = fileURLToPath(new URL("../", import.meta.url));
const fixture = await startAuditDatabase();
const database = fixture.server;

const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise((resolve) => portProbe.close(resolve));
let logs = "";
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
  cwd: root,
  env: {
    ...process.env, NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${database.address().port}`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "seo-test-public-key",
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: "",
    GOOGLE_SITE_VERIFICATION: "seo-verification-test",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
app.stdout.on("data", (chunk) => { logs += chunk; });
app.stderr.on("data", (chunk) => { logs += chunk; });
const base = `http://127.0.0.1:${port}`;
const canonical = (html) => html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
const robots = (html) => html.match(/<meta name="robots" content="([^"]+)"/)?.[1];
function assertMissing({ response, html }) {
  // Next.js can send 200 when the ancestor loading boundary has already streamed.
  assert.ok([200, 404].includes(response.status));
  assert.match(html, /Page not found/);
  assert.match(robots(html), /noindex/);
}
async function page(path, extraHeaders = {}) {
  const response = await fetch(`${base}${path}`, { redirect: "manual", headers: { "User-Agent": "Twitterbot/1.0", ...extraHeaders }, signal: AbortSignal.timeout(60000) });
  return { response, html: await response.text() };
}
// Native HTTP is required here: Node's fetch ignores a custom Host header.
async function hostPage(path, host) {
  return new Promise((resolve, reject) => {
    const req = request(`${base}${path}`, { headers: { Host: host, "User-Agent": "Twitterbot/1.0" }, signal: AbortSignal.timeout(60000) }, async (res) => {
      try {
        const chunks = [];
        for await (const chunk of res) chunks.push(chunk);
        const response = new Response(Buffer.concat(chunks), { status: res.statusCode, headers: res.headers });
        resolve({ response, html: await response.text() });
      } catch (error) { reject(error); }
    });
    req.on("error", reject);
    req.end();
  });
}

try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Next.js did not start")), 30000);
    const ready = (chunk) => { if (String(chunk).includes("Ready in")) { clearTimeout(timeout); resolve(); } };
    app.stdout.on("data", ready);
    app.once("exit", (code) => { clearTimeout(timeout); reject(new Error(`Next.js exited: ${code}`)); });
  });
  const home = await page("/");
  assert.equal(home.response.status, 200);
  assert.equal(new URL(canonical(home.html)).href, "https://www.learnpik.com/");
  assert.match(home.html, /property="og:url" content="https:\/\/www\.learnpik\.com\/?"/);
  assert.match(home.html, /property="og:image" content="https:\/\/www\.learnpik\.com\/social-preview"/);
  assert.match(home.html, /name="twitter:image" content="https:\/\/www\.learnpik\.com\/social-preview"/);
  const homeSchemas = [...home.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
  const organization = homeSchemas.flatMap((schema) => schema["@graph"] || []).find((item) => item["@type"] === "Organization");
  const website = homeSchemas.flatMap((schema) => schema["@graph"] || []).find((item) => item["@type"] === "WebSite");
  assert.equal(organization.url, "https://www.learnpik.com/");
  assert.equal(organization.logo, "https://www.learnpik.com/logo.png");
  assert.equal(website.url, "https://www.learnpik.com/");
  assert.equal(website.publisher["@id"], "https://www.learnpik.com/#organization");
  assert.match(home.html, /name="google-site-verification" content="seo-verification-test"/);
  assert.match(home.html, /href="\/category\/biology"/);
  console.log("PASS: homepage metadata, verification and crawlable subject links");

  const library = await page("/visuals");
  assert.equal(canonical(library.html), "https://www.learnpik.com/visuals");
  assert.match(robots(library.html), /^index/);
  const filtered = await page("/visuals?q=cell");
  assert.match(robots(filtered.html), /noindex/);
  assert.equal(canonical(filtered.html), "https://www.learnpik.com/visuals");
  console.log("PASS: library indexing and duplicate search exclusion");

  const image = await page(`/image/${firstId}`);
  assert.equal(image.response.status, 200);
  assert.equal(canonical(image.html), `https://www.learnpik.com/image/${firstId}`);
  assert.match(image.html, /<h1[^>]*>Plant Cell Structure Diagram<\/h1>/);
  assert.match(image.html, /alt="Labelled plant cell showing the nucleus and chloroplasts"/);
  const schemas = [...image.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
  assert.ok(schemas.some((schema) => schema["@graph"]?.some((item) => item["@type"] === "ImageObject")));
  assert.ok(!image.html.includes("</script><script>unsafe()"), "Structured data must escape injected script tags");
  console.log("PASS: visual title, image and safe structured data in initial HTML");

  const draft = await page(`/image/${draftId}`);
  assertMissing(draft);
  const preview = await page(`/image/${draftId}?preview=1`);
  assert.equal(preview.response.status, 200);
  assert.match(robots(preview.html), /noindex/);
  console.log("PASS: missing/unpublished visuals show noindex not-found pages; previews are noindex");

  const category = await page("/category/biology");
  assert.equal(category.response.status, 200);
  assert.match(category.html, /href="\/image\/00000000-0000-4000-8000-000000000001"/);
  assert.match(category.html, /href="\/category\/biology\?page=2"/);
  assertMissing(await page("/category/unknown-subject"));
  assertMissing(await page("/category/biology?page=999"));
  assert.match(robots((await page("/category/chemistry")).html), /noindex/);
  console.log("PASS: real subject resources, pagination, empty pages and invalid categories");

  const redirect = await page("/search?q=cell&grade=OL&grade=AL");
  assert.equal(redirect.response.status, 308);
  assert.equal(redirect.response.headers.get("location"), "/visuals?q=cell&grade=OL&grade=AL");
  for (const path of ["/", "/category/biology?page=2", "/search?q=plant%20cell&grade=OL&grade=AL", "/sitemap.xml", "/robots.txt"]) {
    const result = await hostPage(path, "learnpik.com");
    assert.equal(result.response.status, 308);
    assert.equal(new URL(result.response.headers.get("location")).href, `https://www.learnpik.com${path}`);
  }
  const primaryHost = await hostPage("/about", "www.learnpik.com");
  assert.equal(primaryHost.response.status, 200, "The primary host must not redirect back to the bare domain");
  assert.equal(canonical(primaryHost.html), "https://www.learnpik.com/about");
  assert.equal((await hostPage("/about", "learnpikXcom")).response.status, 200, "Domain redirect must match the exact bare host");
  for (const path of ["/login", "/offline", "/auth/callback", "/update-password"]) assert.match(robots((await page(path)).html), /noindex/);
  for (const path of ["/uploader", "/collections/test", "/dashboard", "/admin", "/admin-queue"]) {
    const result = await page(path);
    assert.equal(result.response.status, 307);
    assert.match(result.response.headers.get("location"), /\/login\?return=/);
    assert.match(result.response.headers.get("x-robots-tag"), /noindex/);
  }
  console.log("PASS: permanent bare-domain and legacy redirects, primary host without loops and private page indexing rules");

  const sitemap = await page("/sitemap.xml");
  assert.equal(sitemap.response.status, 200);
  assert.equal((sitemap.html.match(/<image:image>/g) || []).length, 1001);
  assert.ok(fixture.state.sitemapBatches >= 2, "Sitemap must read past Supabase's first 1,000 rows");
  assert.ok(sitemap.html.includes("https://www.learnpik.com/category/biology"));
  assert.ok(!sitemap.html.includes("https://www.learnpik.com/category/chemistry"));
  const sitemapUrls = [...sitemap.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.ok(sitemapUrls.length > 1001);
  assert.ok(sitemapUrls.every((url) => new URL(url).origin === "https://www.learnpik.com"));
  assert.ok(!sitemap.html.includes(draftId));
  const rules = await page("/robots.txt");
  assert.match(rules.html, /Sitemap: https:\/\/www\.learnpik\.com\/sitemap\.xml/);
  const social = await page("/social-preview");
  assert.equal(social.response.status, 200);
  assert.match(social.response.headers.get("content-type"), /image\/png/);
  console.log("PASS: paginated image sitemap, canonical host, robots.txt and social preview");

  const creator = await page('/creator/' + creatorId);
  assert.equal(creator.response.status, 200);
  assert.match(creator.html, /Alex Perera/);
  assert.equal(canonical(creator.html), 'https://www.learnpik.com/creator/' + creatorId);
  assert.ok(!creator.html.includes('href="javascript:'));
  for (const path of ['/about', '/pricing', '/contact', '/privacy', '/terms', '/guidelines']) {
    const result = await page(path);
    assert.equal(result.response.status, 200);
    assert.equal(canonical(result.html), 'https://www.learnpik.com' + path);
    assert.ok(!result.html.includes('href="#"'));
  }
  console.log('PASS: contributor SEO, unsafe portfolio links and public page canonicals');

  for (const key of ['subject','grade','type','syllabus','medium']) {
    const response = await fetch(base + '/api/search?' + key + '=not-a-matching-tag');
    assert.equal(response.status, 200);
    assert.equal((await response.json()).images.length, 0);
  }
  const results = await fetch(base + '/api/search?subject=Biology&medium=English&grade=High%20School&page=2');
  const secondPage = await results.json();
  assert.equal(results.status, 200);
  assert.equal(secondPage.images.length, 24);
  assert.equal(secondPage.images[0].id, '00000000-0000-4000-8000-000000000025');
  assert.equal(secondPage.total, 1001);
  assert.equal((await fetch(base + '/api/search?page=-1')).status, 400);
  assert.equal((await fetch(base + '/api/search?page=NaN')).status, 400);
  assert.equal((await fetch(base + '/api/search?q=(')).status, 200);
  console.log('PASS: all five filters, result totals, pagination and malformed search input');

  const fakeCookie = await page('/dashboard', { Cookie: 'sb-access-token=forged' });
  assert.equal(fakeCookie.response.status, 307);
  assert.match(fakeCookie.response.headers.get('location'), /login/);
  const staffOnly = await page('/admin', { Cookie: 'sb-access-token=' + token });
  assert.equal(staffOnly.response.status, 307);
  assert.match(staffOnly.response.headers.get('location'), /dashboard$/);
  console.log('PASS: forged session cookies and non-staff administration access rejected');

  const download = async (id, bearer = token) => {
    const response = await fetch(base + '/api/download', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) }, body: JSON.stringify({ imageId: id }) });
    return { response, data: await response.json() };
  };
  assert.equal((await download(firstId, '')).response.status, 401);
  assert.equal((await download('not-a-resource')).response.status, 400);
  assert.equal((await download(firstId, 'forged')).response.status, 401);
  const firstDownload = await download(firstId);
  assert.equal(firstDownload.response.status, 200);
  assert.equal(firstDownload.data.isPremium, false);
  assert.equal(firstDownload.data.remainingToday, 4);
  assert.ok(firstDownload.data.downloadUrl);
  const premium = await download('00000000-0000-4000-8000-000000000002');
  assert.equal(premium.response.status, 403);
  assert.equal(premium.data.requiresPremium, true);
  assert.equal((await download(draftId)).response.status, 404);
  for (let attempt = 0; attempt < 4; attempt++) assert.equal((await download(firstId)).response.status, 200);
  const limited = await download(firstId);
  assert.equal(limited.response.status, 403);
  assert.equal(limited.data.limitReached, true);
  console.log('PASS: download JWT validation, response contract, premium and daily-limit errors');

  for (const url of ['http://res.cloudinary.com/test', 'https://example.com/test', 'https://user:pass@res.cloudinary.com/test', 'ftp://res.cloudinary.com/test']) {
    assert.equal((await fetch(base + '/api/proxy-image?url=' + encodeURIComponent(url))).status, 403);
  }
  console.log('PASS: image proxy rejects untrusted schemes, hosts and credentials');

  const manifest = await fetch(base + '/manifest.json');
  assert.equal(manifest.status, 200);
  const appManifest = await manifest.json();
  assert.equal(appManifest.short_name, 'LearnPik');
  assert.ok(appManifest.icons.every((icon) => icon.src.startsWith('/')));
  assert.equal((await fetch(base + '/api/health')).status, 200);
  console.log('PASS: local manifest assets and application health response');

  if (process.argv.includes('--serve')) {
    fixture.state.downloads = 0;
    console.log('AUDIT_PREVIEW_URL=' + base);
    console.log('Disposable fixture login: learner@example.test / audit-password');
    await new Promise((resolve) => { process.once('SIGINT', resolve); process.once('SIGTERM', resolve); });
  }

} catch (error) {
  console.error(logs.slice(-5000));
  throw error;
} finally {
  if (app.exitCode === null && app.pid) {
    if (process.platform === "win32") {
      const result = spawnSync("taskkill", ["/PID", String(app.pid), "/T", "/F"], { stdio: "ignore" });
      if (result.status !== 0) app.kill();
    } else app.kill();
  }
  app.stdout.destroy();
  app.stderr.destroy();
  app.unref();
  database.closeAllConnections();
  await new Promise((resolve) => database.close(resolve));
}
