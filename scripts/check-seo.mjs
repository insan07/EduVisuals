import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

// Exercise actual server HTML against a local public-data fixture, without production credentials.
const root = fileURLToPath(new URL("../", import.meta.url));
const firstId = "00000000-0000-4000-8000-000000000001";
const draftId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const rows = Array.from({ length: 1001 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  title: index === 0 ? "Plant Cell Structure Diagram" : `Biology Study Visual ${index + 1}`,
  description: "Study the cell membrane, nucleus and chloroplasts. </script><script>unsafe()</script>",
  alt_text: "Labelled plant cell showing the nucleus and chloroplasts",
  file_url: "https://example.com/plant-cell.png",
  thumbnail_url: "https://example.com/plant-cell-preview.png",
  watermarked_url: "https://example.com/plant-cell-watermarked.png",
  width: 1200, height: 900, is_premium: false,
  is_published: true, status: "approved", uploaded_by: null,
  download_count: 0, view_count: 0,
  created_at: "2026-01-01T00:00:00Z", published_at: "2026-01-02T00:00:00Z",
  image_tags: [{ tag: "Biology", tag_type: "subject" }, { tag: "Diagram", tag_type: "type" }],
}));
let sitemapBatches = 0;
const database = createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname !== "/rest/v1/images") { response.writeHead(404).end(); return; }
  assert.equal(url.searchParams.get("is_published"), "eq.true", "Public queries must exclude unpublished resources");
  assert.equal(url.searchParams.get("status"), "eq.approved", "Public queries must exclude unapproved resources");
  let result = rows;
  const id = url.searchParams.get("id");
  if (id) result = result.filter((row) => `eq.${row.id}` === id);
  const subject = url.searchParams.get("subject_tags.tag");
  if (subject && !subject.includes("Biology")) result = [];
  if (!id && !subject) sitemapBatches += 1;
  const offset = Number(url.searchParams.get("offset") || 0);
  const limit = Number(url.searchParams.get("limit") || 1000);
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify(result.slice(offset, offset + limit)));
});
database.listen(0, "127.0.0.1");
await once(database, "listening");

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
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: "seo-test.apps.googleusercontent.com",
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
async function page(path) {
  const response = await fetch(`${base}${path}`, { redirect: "manual", headers: { "User-Agent": "Twitterbot/1.0" }, signal: AbortSignal.timeout(60000) });
  return { response, html: await response.text() };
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
  assert.equal(new URL(canonical(home.html)).href, "https://learnpik.com/");
  assert.match(home.html, /name="google-site-verification" content="seo-verification-test"/);
  assert.match(home.html, /href="\/category\/biology"/);
  console.log("PASS: homepage metadata, verification and crawlable subject links");

  const library = await page("/visuals");
  assert.equal(canonical(library.html), "https://learnpik.com/visuals");
  assert.match(robots(library.html), /^index/);
  const filtered = await page("/visuals?q=cell");
  assert.match(robots(filtered.html), /noindex/);
  assert.equal(canonical(filtered.html), "https://learnpik.com/visuals");
  console.log("PASS: library indexing and duplicate search exclusion");

  const image = await page(`/image/${firstId}`);
  assert.equal(image.response.status, 200);
  assert.equal(canonical(image.html), `https://learnpik.com/image/${firstId}`);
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
  for (const path of ["/login", "/uploader", "/collections/test", "/offline"]) {
    assert.match(robots((await page(path)).html), /noindex/);
  }
  console.log("PASS: permanent legacy redirect and private page indexing rules");

  const sitemap = await page("/sitemap.xml");
  assert.equal(sitemap.response.status, 200);
  assert.equal((sitemap.html.match(/<image:image>/g) || []).length, 1001);
  assert.ok(sitemapBatches >= 2, "Sitemap must read past Supabase's first 1,000 rows");
  assert.ok(sitemap.html.includes("https://learnpik.com/category/biology"));
  assert.ok(!sitemap.html.includes("https://learnpik.com/category/chemistry"));
  assert.ok(!sitemap.html.includes(draftId));
  const rules = await page("/robots.txt");
  assert.match(rules.html, /Sitemap: https:\/\/learnpik\.com\/sitemap\.xml/);
  const social = await page("/social-preview");
  assert.equal(social.response.status, 200);
  assert.match(social.response.headers.get("content-type"), /image\/png/);
  console.log("PASS: paginated image sitemap, canonical host, robots.txt and social preview");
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
