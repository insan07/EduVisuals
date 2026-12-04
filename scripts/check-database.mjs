import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { tmpdir } from "node:os";

// Optional test dependency is kept outside application/package-lock dependencies.
const require = createRequire(join(process.env.PGLITE_PREFIX || join(tmpdir(), "learnpik-audit-db"), "package.json"));
const { PGlite } = require("@electric-sql/pglite");
const database = await PGlite.create();
const load = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const learner = "22222222-2222-4222-8222-222222222222";
const admin = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const moderator = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const premium = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const visual = "00000000-0000-4000-8000-000000000001";
const paidVisual = "00000000-0000-4000-8000-000000000002";
const draft = "00000000-0000-4000-8000-000000000003";

async function asUser(id, sql, values = []) {
  await database.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [id]);
  await database.exec("SET ROLE authenticated");
  try { return await database.query(sql, values); }
  finally { await database.exec("RESET ROLE"); }
}

try {
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  `);
  await database.exec(await load("supabase/migrations/001_initial_schema.sql"));
  const second = await load("supabase/migrations/002_storage_and_fixes.sql");
  await database.exec(second.slice(0, second.indexOf("-- 5. STORAGE")));
  await database.exec(await load("supabase/migrations/003_public_profiles_policy.sql"));
  await database.exec(await load("supabase/setup_uploader_profiles.sql"));
  await database.exec(await load("supabase/migrations/004_account_search_download_hardening.sql"));
  await database.exec("GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role; GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;");

  for (const [id, email] of [[learner, "learner@example.test"], [admin, "admin@example.test"], [moderator, "moderator@example.test"], [premium, "premium@example.test"]]) {
    await database.query("INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ($1,$2,$3::jsonb)", [id, email, JSON.stringify({ name: "Test account", role: "admin" })]);
  }
  assert.equal((await database.query("SELECT role::text FROM public.profiles WHERE id=$1", [learner])).rows[0].role, "free_user");
  console.log("PASS: sign-up metadata cannot assign administrator privileges");
  await database.query("UPDATE public.profiles SET role='admin' WHERE id=$1", [admin]);
  await database.query("UPDATE public.profiles SET role='moderator' WHERE id=$1", [moderator]);
  await database.query("UPDATE public.profiles SET subscription_status='premium' WHERE id=$1", [premium]);

  await asUser(learner, "UPDATE public.profiles SET full_name='A learner' WHERE id=$1", [learner]);
  for (const expression of ["role='admin'", "subscription_status='premium'", "downloads_today=100", "subscription_expires_at=now()+interval '1 year'"]) {
    await assert.rejects(asUser(learner, `UPDATE public.profiles SET ${expression} WHERE id=$1`, [learner]), /entitlements/, expression);
  }
  await assert.rejects(asUser(moderator, "UPDATE public.profiles SET role='admin' WHERE id=$1", [moderator]), /entitlements/);
  await asUser(admin, "UPDATE public.profiles SET full_name='Managed by admin' WHERE id=$1", [learner]);
  console.log("PASS: ordinary profile edits work; role, subscription and quota self-assignment is rejected");

  await asUser(learner, "INSERT INTO public.uploader_profiles(id,display_name) VALUES($1,'Test contributor')", [learner]);
  assert.equal((await database.query("SELECT role::text FROM public.profiles WHERE id=$1", [learner])).rows[0].role, "team_creator");
  console.log("PASS: legitimate contributor onboarding still assigns the creator role");

  for (const [id, paid, status] of [[visual, false, "approved"], [paidVisual, true, "approved"], [draft, false, "pending_review"]]) {
    await database.query("INSERT INTO public.images(id,title,description,file_url,thumbnail_url,is_premium,is_published,status,uploaded_by) VALUES($1,'Plant cell diagram','A labelled cell','https://example.test/file.png','https://example.test/preview.png',$2,$3,$4::image_status,$5)", [id, paid, status === "approved", status, learner]);
  }
  await assert.rejects(asUser(learner, "UPDATE public.images SET status='approved',is_published=true WHERE id=$1", [draft]), /Only staff/);
  await assert.rejects(asUser(learner, "UPDATE public.images SET download_count=999999 WHERE id=$1", [visual]), /statistics/);
  await asUser(moderator, "UPDATE public.images SET status='approved',is_published=true WHERE id=$1", [draft]);
  console.log("PASS: contributors cannot publish or forge statistics; moderators can approve content");

  await asUser(learner, "INSERT INTO public.image_tags(image_id,tag,tag_type) VALUES($1,'Photosynthesis','topic')", [visual]);
  const searchable = await database.query("SELECT search_vector @@ websearch_to_tsquery('english','Photosynthesis') AS matched FROM public.images WHERE id=$1", [visual]);
  assert.equal(searchable.rows[0].matched, true);
  await asUser(learner, "UPDATE public.image_tags SET tag='Chloroplast' WHERE image_id=$1 AND tag_type='topic'", [visual]);
  assert.equal((await database.query("SELECT search_vector @@ websearch_to_tsquery('english','Chloroplast') AS matched FROM public.images WHERE id=$1", [visual])).rows[0].matched, true);
  console.log("PASS: inserting and editing tags refreshes indexed search content");

  await assert.rejects(asUser(learner, "SELECT public.record_visual_download($1)", [paidVisual]), /premium_required/);
  for (let count = 0; count < 5; count++) {
    const result = await asUser(learner, "SELECT public.record_visual_download($1) AS result", [visual]);
    assert.equal(result.rows[0].result.remainingToday, 4 - count);
    assert.equal(result.rows[0].result.isPremium, false);
  }
  await assert.rejects(asUser(learner, "SELECT public.record_visual_download($1)", [visual]), /daily_limit/);
  assert.equal((await database.query("SELECT COUNT(*)::int AS count FROM public.downloads WHERE user_id=$1", [learner])).rows[0].count, 5);
  assert.equal((await database.query("SELECT downloads_today FROM public.profiles WHERE id=$1", [learner])).rows[0].downloads_today, 5);
  await assert.rejects(asUser(learner, "UPDATE public.profiles SET downloads_today=0 WHERE id=$1", [learner]), /entitlements/);
  const paid = await asUser(premium, "SELECT public.record_visual_download($1) AS result", [paidVisual]);
  assert.equal(paid.rows[0].result.isPremium, true);
  await database.query("UPDATE public.profiles SET subscription_expires_at=now()-interval '1 day' WHERE id=$1", [premium]);
  await assert.rejects(asUser(premium, "SELECT public.record_visual_download($1)", [paidVisual]), /premium_required/);
  console.log("PASS: download recording, daily quota, premium access and expired subscriptions");

  await asUser(learner, "UPDATE public.images SET title='Updated cell diagram' WHERE id=$1", [visual]);
  const changed = (await database.query("SELECT status::text,is_published FROM public.images WHERE id=$1", [visual])).rows[0];
  assert.equal(changed.status, "pending_review");
  assert.equal(changed.is_published, false);
  await assert.rejects(asUser(premium, "SELECT public.record_visual_download($1)", [visual]), /image_not_found/);
  await assert.rejects(asUser(learner, "SELECT public.reset_daily_downloads()"), /permission denied/);
  console.log("PASS: edited published resources return to review; legacy counter bypass is denied");
} finally {
  await database.close();
}
