CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 500),
  url text,
  image_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('sent','draft','scheduled')),
  recipients_count integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notifications TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors read sent notifications" ON public.notifications
  FOR SELECT TO anon USING (status = 'sent');
CREATE POLICY "Sent notifications and admins read" ON public.notifications
  FOR SELECT TO authenticated
  USING (status = 'sent' OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins insert notifications" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins update notifications" ON public.notifications
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete notifications" ON public.notifications
  FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX notifications_sent_idx ON public.notifications (status, sent_at DESC);

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_id uuid,
  device_info text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No direct access to push subscriptions" ON public.push_subscriptions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);