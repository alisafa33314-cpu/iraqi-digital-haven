CREATE FUNCTION public.my_account_devices()
RETURNS TABLE(session_id uuid, user_agent text, signed_in_at timestamptz, last_active_at timestamptz, is_current boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE caller uuid := auth.uid(); current_session text := auth.jwt()->>'session_id';
BEGIN
  IF caller IS NULL OR NOT EXISTS (
    SELECT 1 FROM auth.sessions s WHERE s.user_id = caller AND s.id::text = current_session
    AND (s.not_after IS NULL OR s.not_after > now())
  ) THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  RETURN QUERY SELECT s.id, left(coalesce(s.user_agent, ''), 512), s.created_at,
    coalesce(s.refreshed_at AT TIME ZONE 'UTC', s.updated_at, s.created_at),
    s.id::text = current_session
  FROM auth.sessions s WHERE s.user_id = caller AND (s.not_after IS NULL OR s.not_after > now())
  ORDER BY (s.id::text = current_session) DESC, s.created_at DESC;
END;
$function$;
REVOKE ALL ON FUNCTION public.my_account_devices() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_account_devices() TO authenticated;