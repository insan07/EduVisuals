-- Apply after 001–003 in a backed-up staging database first.
-- This migration changes account permissions and download accounting, not storage visibility.
BEGIN;

CREATE OR REPLACE FUNCTION public.is_learnpik_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role::text IN ('admin', 'moderator'));
$$;
CREATE OR REPLACE FUNCTION public.is_learnpik_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role::text = 'admin');
$$;
REVOKE ALL ON FUNCTION public.is_learnpik_staff(), public.is_learnpik_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_learnpik_staff(), public.is_learnpik_admin() TO anon, authenticated, service_role;

-- Do not trust a sign-up request's user-editable role metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url, role, subscription_status)
  VALUES (NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''), 'free_user', 'free');
  RETURN NEW;
END;
$$;

-- Avoid a self-referencing profiles RLS policy and retain legitimate admin management.
DROP POLICY IF EXISTS "Admins can view all profiles." ON public.profiles;
CREATE POLICY "Admins can view all profiles." ON public.profiles FOR SELECT USING (public.is_learnpik_admin());
DROP POLICY IF EXISTS "Admins can update profiles." ON public.profiles;
CREATE POLICY "Admins can update profiles." ON public.profiles FOR UPDATE
  USING (public.is_learnpik_admin()) WITH CHECK (public.is_learnpik_admin());

CREATE OR REPLACE FUNCTION public.protect_account_entitlements()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  -- SECURITY DEFINER download/onboarding functions run as their trusted database owner.
  -- Direct API writes run as authenticated/anon and may not self-assign privileges.
  IF current_user IN ('authenticated', 'anon') AND NOT public.is_learnpik_admin() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.role::text <> 'free_user' OR NEW.subscription_status::text <> 'free'
         OR NEW.subscription_expires_at IS NOT NULL OR COALESCE(NEW.downloads_today, 0) <> 0 THEN
        RAISE EXCEPTION 'Account entitlements cannot be assigned by the account holder';
      END IF;
    ELSIF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
       OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at
       OR NEW.downloads_today IS DISTINCT FROM OLD.downloads_today
       OR NEW.last_download_date IS DISTINCT FROM OLD.last_download_date THEN
      RAISE EXCEPTION 'Account entitlements cannot be changed by the account holder';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS protect_account_entitlements ON public.profiles;
CREATE TRIGGER protect_account_entitlements BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_account_entitlements();

DROP POLICY IF EXISTS "Admins/Creators can manage images." ON public.images;
CREATE POLICY "Admins/Creators can manage images." ON public.images FOR ALL
  USING (uploaded_by = auth.uid() OR public.is_learnpik_staff())
  WITH CHECK (uploaded_by = auth.uid() OR public.is_learnpik_staff());

CREATE OR REPLACE FUNCTION public.protect_visual_moderation()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.is_learnpik_staff() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.status::text NOT IN ('draft', 'pending_review') OR NEW.is_published OR NEW.approved_by IS NOT NULL THEN
        RAISE EXCEPTION 'Visuals must be reviewed before publication';
      END IF;
    ELSE
      IF NEW.download_count IS DISTINCT FROM OLD.download_count OR NEW.view_count IS DISTINCT FROM OLD.view_count THEN
        RAISE EXCEPTION 'Visual statistics are maintained by the server';
      END IF;
      IF (NEW.status::text = 'approved' AND OLD.status::text <> 'approved')
         OR (NEW.is_published AND NOT OLD.is_published)
         OR NEW.approved_by IS DISTINCT FROM OLD.approved_by THEN
        RAISE EXCEPTION 'Only staff can approve or publish a visual';
      END IF;
      IF OLD.status::text = 'approved' AND (
        NEW.title IS DISTINCT FROM OLD.title OR NEW.description IS DISTINCT FROM OLD.description
        OR NEW.file_url IS DISTINCT FROM OLD.file_url OR NEW.is_premium IS DISTINCT FROM OLD.is_premium
        OR NEW.alt_text IS DISTINCT FROM OLD.alt_text OR NEW.thumbnail_url IS DISTINCT FROM OLD.thumbnail_url
        OR NEW.watermarked_url IS DISTINCT FROM OLD.watermarked_url) THEN
        NEW.status := 'pending_review'; NEW.is_published := false; NEW.approved_by := NULL;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS protect_visual_moderation ON public.images;
CREATE TRIGGER protect_visual_moderation BEFORE INSERT OR UPDATE ON public.images
  FOR EACH ROW EXECUTE FUNCTION public.protect_visual_moderation();

-- A row lock serialises simultaneous downloads for one account.
CREATE OR REPLACE FUNCTION public.record_visual_download(p_image_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  viewer uuid := auth.uid();
  account public.profiles%ROWTYPE;
  visual public.images%ROWTYPE;
  premium boolean;
  daily_count integer;
  utc_today date := (now() AT TIME ZONE 'UTC')::date;
  asset_url text;
  asset_urls jsonb;
BEGIN
  IF viewer IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  SELECT * INTO account FROM public.profiles WHERE id = viewer FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile_not_found'; END IF;
  SELECT * INTO visual FROM public.images WHERE id = p_image_id AND is_published AND status::text = 'approved';
  IF NOT FOUND THEN RAISE EXCEPTION 'image_not_found'; END IF;
  premium := account.role::text IN ('admin', 'moderator') OR
    (account.subscription_status::text IN ('premium', 'institution') AND
     (account.subscription_expires_at IS NULL OR account.subscription_expires_at > now()));
  IF visual.is_premium AND NOT premium THEN RAISE EXCEPTION 'premium_required'; END IF;
  daily_count := CASE WHEN account.last_download_date = utc_today THEN COALESCE(account.downloads_today, 0) ELSE 0 END;
  IF NOT premium AND daily_count >= 5 THEN RAISE EXCEPTION 'daily_limit'; END IF;
  asset_url := CASE WHEN premium THEN visual.file_url ELSE COALESCE(visual.watermarked_url, visual.file_url) END;
  asset_urls := jsonb_build_array(asset_url);
  IF premium AND jsonb_typeof(to_jsonb(visual)->'additional_urls') = 'array' THEN
    asset_urls := asset_urls || (to_jsonb(visual)->'additional_urls');
  END IF;
  INSERT INTO public.downloads (user_id, image_id, download_type)
    VALUES (viewer, p_image_id, CASE WHEN premium THEN 'premium_hd'::public.download_type_category ELSE 'free_watermarked'::public.download_type_category END);
  UPDATE public.profiles SET downloads_today = daily_count + 1, last_download_date = utc_today WHERE id = viewer;
  UPDATE public.images SET download_count = COALESCE(download_count, 0) + 1 WHERE id = p_image_id;
  RETURN jsonb_build_object('downloadUrl', asset_url, 'downloadUrls', asset_urls, 'isPremium', premium,
    'remainingToday', CASE WHEN premium THEN NULL ELSE 4 - daily_count END);
END;
$$;
REVOKE ALL ON FUNCTION public.record_visual_download(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_visual_download(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.increment_download_count(uuid), public.check_download_limit(uuid), public.reset_daily_downloads() FROM PUBLIC, anon, authenticated;

-- Tag edits must refresh the existing indexed document, including for older visuals.
CREATE OR REPLACE FUNCTION public.images_search_trigger()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE tags_string text;
BEGIN
  SELECT COALESCE(string_agg(tag, ' '), '') INTO tags_string FROM public.image_tags WHERE image_id = NEW.id;
  NEW.search_vector := setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'B') ||
    setweight(to_tsvector('english', tags_string), 'C');
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.refresh_visual_search_from_tags()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN UPDATE public.images SET search_vector = search_vector WHERE id = OLD.image_id; END IF;
  IF TG_OP <> 'DELETE' THEN UPDATE public.images SET search_vector = search_vector WHERE id = NEW.image_id; END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS refresh_visual_search_from_tags ON public.image_tags;
CREATE TRIGGER refresh_visual_search_from_tags AFTER INSERT OR UPDATE OR DELETE ON public.image_tags
  FOR EACH ROW EXECUTE FUNCTION public.refresh_visual_search_from_tags();
DROP POLICY IF EXISTS "Creators can manage their own image tags." ON public.image_tags;
CREATE POLICY "Creators can manage their own image tags." ON public.image_tags FOR ALL
  USING (EXISTS (SELECT 1 FROM public.images WHERE id = image_id AND uploaded_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.images WHERE id = image_id AND uploaded_by = auth.uid()));
UPDATE public.images SET search_vector = search_vector;

COMMIT;
