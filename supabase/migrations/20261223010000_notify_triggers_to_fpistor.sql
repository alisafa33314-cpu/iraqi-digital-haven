-- Order notification triggers must call the production site (Vercel,
-- www.fpistor.com), not the old Lovable deployment, otherwise customer
-- emails render with outdated templates. Applied live 2026-12-23.
-- NOTE: email_queue_dispatch / email_queue_wake intentionally stay on
-- lovable.app: the queue processor needs LOVABLE_API_KEY, which only
-- exists on Lovable hosting. It only sends pre-rendered HTML from the
-- queue, so the design is already baked in at enqueue time.
DO $do$
DECLARE
  r record;
  d text;
BEGIN
  FOR r IN
    SELECT oid FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace
      AND proname IN ('notify_new_order', 'notify_order_delivered', 'notify_order_status_push')
  LOOP
    d := pg_get_functiondef(r.oid);
    d := replace(d, 'https://iraqi-digital-haven.lovable.app', 'https://www.fpistor.com');
    d := replace(d, 'https://project--fd87e337-5eb6-4095-bf49-0a3f52f40e19.lovable.app', 'https://www.fpistor.com');
    EXECUTE d;
  END LOOP;
END $do$;
