import { createServer } from "node:http";
import { once } from "node:events";

export const firstId = "00000000-0000-4000-8000-000000000001";
export const draftId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
export const creatorId = "11111111-1111-4111-8111-111111111111";
export const userId = "22222222-2222-4222-8222-222222222222";
const expiry = Math.floor(Date.now() / 1000) + 3600;
export const token = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ sub: userId, aud: "authenticated", role: "authenticated", exp: expiry })).toString("base64url")}.audit-fixture-signature`;
const user = { id: userId, email: "learner@example.test", aud: "authenticated", role: "authenticated", app_metadata: { provider: "email" }, user_metadata: { name: "Test learner" }, created_at: "2026-01-01T00:00:00Z" };
export const rows = Array.from({ length: 1001 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  title: index === 0 ? "Plant Cell Structure Diagram" : `Biology Study Visual ${index + 1}`,
  description: "Study the cell membrane, nucleus and chloroplasts. </script><script>unsafe()</script>",
  alt_text: "Labelled plant cell showing the nucleus and chloroplasts",
  file_url: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
  thumbnail_url: "https://res.cloudinary.com/demo/image/upload/w_480/sample.jpg",
  watermarked_url: "https://res.cloudinary.com/demo/image/upload/w_800/sample.jpg",
  width: 1200, height: 900, is_premium: index === 1,
  is_published: true, status: "approved", uploaded_by: creatorId, download_count: 0, view_count: 0,
  created_at: "2026-01-01T00:00:00Z", published_at: "2026-01-02T00:00:00Z",
  image_tags: [{ tag: "Biology", tag_type: "subject" }, { tag: "Diagram", tag_type: "type" }, { tag: "High School", tag_type: "grade" }, { tag: "National Syllabus", tag_type: "syllabus" }, { tag: "English", tag_type: "medium" }],
}));

export async function startAuditDatabase() {
  const state = { sitemapBatches: 0, searches: [], downloads: 0, collections: [], saved: [] };
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const authenticated = request.headers.authorization === `Bearer ${token}`;
    if (url.pathname === "/plant-cell.svg") {
      response.writeHead(200, { "Content-Type": "image/svg+xml", "Access-Control-Allow-Origin": "*" });
      response.end('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#f8faf5"/><text x="28" y="40" fill="#234b35" font-size="22" font-family="Georgia">Plant cell structure</text><rect x="90" y="78" width="290" height="220" rx="40" fill="#deebc8" stroke="#91a878" stroke-width="4"/><rect x="186" y="110" width="150" height="150" rx="25" fill="#dfecf2" stroke="#a9c5d0" stroke-width="2"/><ellipse cx="141" cy="193" rx="29" ry="35" fill="#e4d9ec" stroke="#a88cb7" stroke-width="2"/><circle cx="143" cy="194" r="11" fill="#b59ac3"/><ellipse cx="150" cy="118" rx="23" ry="10" fill="#a6c68e"/><ellipse cx="151" cy="267" rx="23" ry="10" fill="#a6c68e"/><text x="202" y="193" fill="#4f6d77" font-size="14" font-family="sans-serif">Central vacuole</text><path d="M140 193H44" stroke="#87977d"/><text x="20" y="181" fill="#4b5c44" font-size="13" font-family="sans-serif">Nucleus</text><text x="28" y="336" fill="#71816b" font-size="12" font-family="sans-serif">Illustrative test resource · Biology</text></svg>'); return;
    }
    const send = (body, status = 200, count) => {
      const accept = request.headers.accept || "";
      let result = body;
      if (Array.isArray(body) && accept.includes("vnd.pgrst.object")) result = body[0] || null;
      response.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", ...(count !== undefined ? { "Content-Range": `0-${Math.max(0, (body?.length || 1) - 1)}/${count}`, "Access-Control-Expose-Headers": "Content-Range" } : {}) });
      response.end(JSON.stringify(result));
    };
    if (request.method === "OPTIONS") { response.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS" }).end(); return; }
    if (url.pathname === "/auth/v1/user") return authenticated ? send(user) : send({ msg: "Invalid token" }, 401);
    if (url.pathname === "/auth/v1/token") return send({ access_token: token, refresh_token: "audit-refresh-token", token_type: "bearer", expires_in: 3600, expires_at: expiry, user });
    if (url.pathname === "/auth/v1/logout") return send({});
    if (url.pathname === "/rest/v1/rpc/get_creator_rating_stats") return send([{ avg_rating: 0, total_ratings: 0 }]);
    if (url.pathname === "/rest/v1/rpc/increment_view_count") return send(null);
    if (url.pathname === "/rest/v1/rpc/record_visual_download") {
      if (!authenticated) return send({ message: "authentication_required" }, 401);
      let raw = ""; for await (const chunk of request) raw += chunk;
      const { p_image_id: id } = JSON.parse(raw || "{}");
      const row = rows.find((item) => item.id === id);
      if (!row) return send({ message: "image_not_found" }, 400);
      if (row.is_premium) return send({ message: "premium_required" }, 400);
      if (state.downloads >= 5) return send({ message: "daily_limit" }, 400);
      state.downloads++;
      return send({ downloadUrl: row.watermarked_url, downloadUrls: [row.watermarked_url], isPremium: false, remainingToday: 5 - state.downloads });
    }
    if (url.pathname === "/rest/v1/images") {
      if (url.searchParams.get("is_published") !== "eq.true" || url.searchParams.get("status") !== "eq.approved") {
        // The existing detail client re-fetches a specific visual after hydration.
        if (!url.searchParams.has("id")) return send({ message: "Fixture rejected an unrestricted public query" }, 400);
      }
      let result = rows;
      const id = url.searchParams.get("id");
      if (id) result = result.filter((row) => `eq.${row.id}` === id);
      const creator = url.searchParams.get("uploaded_by");
      if (creator) result = result.filter((row) => `eq.${row.uploaded_by}` === creator);
      for (const key of ["subject", "grade", "type", "syllabus", "medium"]) {
        const value = url.searchParams.get(`filter_${key}.tag`) || (key === "subject" ? url.searchParams.get("subject_tags.tag") : null);
        if (value) {
          const allowed = value.replace(/^in\.\(/, "").replace(/\)$/, "").split(",").map((item) => item.replace(/^"|"$/g, ""));
          result = result.filter((row) => row.image_tags.some((tag) => tag.tag_type === key && allowed.includes(tag.tag)));
        }
      }
      const term = url.searchParams.get("search_vector");
      if (term) { state.searches.push(term); const text = term.replace(/^wfts\([^)]*\)\./, "").toLowerCase(); result = result.filter((row) => `${row.title} ${row.description} ${row.image_tags.map((tag) => tag.tag).join(" ")}`.toLowerCase().includes(text)); }
      const premium = url.searchParams.get("is_premium");
      if (premium) result = result.filter((row) => row.is_premium === (premium === "eq.true"));
      if ((url.searchParams.get("select") || "").startsWith("id,published_at")) state.sitemapBatches++;
      const offset = Number(url.searchParams.get("offset") || 0), limit = Number(url.searchParams.get("limit") || 1000);
      return send(result.slice(offset, offset + limit), 200, result.length);
    }
    if (url.pathname === "/rest/v1/profiles") {
      const id = url.searchParams.get("id")?.replace(/^eq\./, "");
      return send(id === creatorId ? [{ id, full_name: "Alex Perera", avatar_url: null, role: "team_creator" }] : id === userId ? [{ id, full_name: "Test learner", avatar_url: null, role: "free_user", subscription_status: "free", subscription_expires_at: null, downloads_today: state.downloads, last_download_date: new Date().toISOString().slice(0, 10) }] : []);
    }
    if (url.pathname === "/rest/v1/uploader_profiles") return send(url.searchParams.get("id") === `eq.${creatorId}` ? [{ id: creatorId, display_name: "Alex Perera", short_bio: "Biology learning resources.", portfolio_url: "javascript:alert(1)", highest_qualification: "Science education" }] : []);
    if (url.pathname === "/rest/v1/saved_collections") {
      if (request.method === "POST") { let raw = ""; for await (const chunk of request) raw += chunk; const data = JSON.parse(raw); const entry = { ...data, id: "33333333-3333-4333-8333-333333333333", created_at: new Date().toISOString() }; state.collections.push(entry); return send([entry]); }
      if (request.method === "DELETE") { state.collections = []; return send(null); }
      return send(state.collections);
    }
    if (url.pathname === "/rest/v1/downloads") return send([], 200, 0);
    if (["/rest/v1/follows", "/rest/v1/creator_ratings", "/rest/v1/saved_items"].includes(url.pathname)) return send([]);
    return send({ message: `Fixture route not implemented: ${url.pathname}` }, 404);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  for (const row of rows) { row.thumbnail_url = `http://127.0.0.1:${server.address().port}/plant-cell.svg`; }
  return { server, state, url: `http://127.0.0.1:${server.address().port}` };
}
