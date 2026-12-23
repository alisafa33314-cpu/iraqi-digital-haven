-- Permanent fix for order-notification auth on Vercel (2026-12-23).
--
-- The store database is Lovable-managed, so the site owner cannot read the
-- store project's service_role key from his own Supabase account, and the
-- SUPABASE_SERVICE_ROLE_KEY on Vercel is a wrong-project key (notify auth
-- fails with read_401 and requests fall back to the legacy deployment).
--
-- These security-definer RPCs validate the existing 64-character internal
-- notify key (public.internal_keys, name = 'order_notify') inside the
-- database -- the same key the triggers already send as X-Notify-Key -- and
-- return exactly the data each notify route needs. The routes call them
-- with the public publishable/anon key, so no valid service_role key is
-- needed on Vercel. Without the correct internal key every RPC returns
-- null/false and exposes nothing. The internal key itself is never
-- returned. Legacy forwarding in the routes stays as fallback.

-- Internal validator. Not granted to anon/authenticated: only the
-- security-definer RPCs below (running as owner) call it.
CREATE OR REPLACE FUNCTION public.notify_key_ok(_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT _key IS NOT NULL
     AND length(_key) BETWEEN 32 AND 256
     AND EXISTS (
       SELECT 1
       FROM public.internal_keys k
       WHERE k.name = 'order_notify'
         AND length(k.value) >= 32
         AND sha256(k.value::bytea) = sha256(_key::bytea)
     );
$$;

REVOKE ALL ON FUNCTION public.notify_key_ok(text) FROM PUBLIC, anon, authenticated;

-- Auth probe for the routes: true only for the real internal key.
CREATE OR REPLACE FUNCTION public.notify_validate_key(_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.notify_key_ok(_key);
$$;

-- Everything the email/telegram/whatsapp routes need for one order.
-- Returns NULL for a wrong key or a missing order (indistinguishable).
CREATE OR REPLACE FUNCTION public.notify_order_bundle(_key text, _order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order jsonb;
  v_items jsonb;
  v_activations jsonb;
BEGIN
  IF NOT public.notify_key_ok(_key) THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
           'id', o.id,
           'customer_name', o.customer_name,
           'customer_phone', o.customer_phone,
           'customer_email', o.customer_email,
           'total', o.total,
           'payment_method_name', o.payment_method_name,
           'payment_proof_url', o.payment_proof_url,
           'created_at', o.created_at,
           'status', o.status,
           'subscription_info', o.subscription_info,
           'delivered_accounts', o.delivered_accounts,
           'subscription_image_urls', o.subscription_image_urls,
           'subscription_image_url', o.subscription_image_url
         )
    INTO v_order
    FROM public.orders o
   WHERE o.id = _order_id;

  IF v_order IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'product_id', i.product_id,
           'product_name', i.product_name,
           'quantity', i.quantity,
           'unit_price', i.unit_price
         ) ORDER BY i.created_at), '[]'::jsonb)
    INTO v_items
    FROM public.order_items i
   WHERE i.order_id = _order_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'name', p.name,
           'steps', COALESCE(p.activation_instructions, ''),
           'images', COALESCE(to_jsonb(p.activation_images), '[]'::jsonb)
         )), '[]'::jsonb)
    INTO v_activations
    FROM public.products p
   WHERE p.id IN (SELECT product_id FROM public.order_items WHERE order_id = _order_id)
     AND (COALESCE(p.activation_instructions, '') <> ''
          OR COALESCE(array_length(p.activation_images, 1), 0) > 0);

  RETURN jsonb_build_object(
    'order', v_order,
    'items', v_items,
    'activations', v_activations
  );
END;
$$;

-- Email enqueue with the same suppression / unsubscribe-token / send-log
-- behaviour as the service-role path in send-internal.server.ts. Sender,
-- domain, purpose and label are forced here; only the rendered subject /
-- html / text and idempotency key come from the caller, and only for the
-- three order templates.
CREATE OR REPLACE FUNCTION public.notify_enqueue_email(
  _key text,
  _message_id uuid,
  _template_name text,
  _recipient_email text,
  _unsubscribe_token text,
  _payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text := lower(trim(COALESCE(_recipient_email, '')));
  v_token text;
  v_used timestamptz;
  v_payload jsonb;
BEGIN
  IF NOT public.notify_key_ok(_key) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'unauthorized');
  END IF;
  IF _template_name NOT IN ('order-received', 'order-delivered', 'new-order-admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'template_not_allowed');
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR _payload IS NULL
     OR pg_column_size(_payload) > 1048576 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_payload');
  END IF;

  IF EXISTS (SELECT 1 FROM public.suppressed_emails WHERE email = v_email) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'email_suppressed');
  END IF;

  SELECT token, used_at INTO v_token, v_used
    FROM public.email_unsubscribe_tokens
   WHERE email = v_email;

  IF v_token IS NOT NULL AND v_used IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'email_suppressed');
  END IF;

  IF v_token IS NULL THEN
    IF COALESCE(_unsubscribe_token, '') !~ '^[0-9a-f]{32,128}$' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_payload');
    END IF;
    INSERT INTO public.email_unsubscribe_tokens (token, email)
    VALUES (_unsubscribe_token, v_email)
    ON CONFLICT (email) DO NOTHING;
    SELECT token, used_at INTO v_token, v_used
      FROM public.email_unsubscribe_tokens
     WHERE email = v_email;
    IF v_token IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', 'token_storage_failed');
    END IF;
    IF v_used IS NOT NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', 'email_suppressed');
    END IF;
  END IF;

  v_payload := _payload || jsonb_build_object(
    'message_id', _message_id,
    'to', _recipient_email,
    'from', 'FPI STORE <noreply@notify.fpistor.com>',
    'sender_domain', 'notify.fpistor.com',
    'purpose', 'transactional',
    'label', _template_name,
    'unsubscribe_token', v_token,
    'idempotency_key', COALESCE(NULLIF(_payload ->> 'idempotency_key', ''), _message_id::text),
    'queued_at', COALESCE(NULLIF(_payload ->> 'queued_at', ''), now()::text)
  );

  INSERT INTO public.email_send_log (message_id, template_name, recipient_email, status)
  VALUES (_message_id, _template_name, _recipient_email, 'pending');

  BEGIN
    PERFORM public.enqueue_email('transactional_emails', v_payload);
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO public.email_send_log (message_id, template_name, recipient_email, status, error_message)
    VALUES (_message_id, _template_name, _recipient_email, 'failed', 'Failed to enqueue email');
    RETURN jsonb_build_object('ok', false, 'error', 'enqueue_failed');
  END;

  RETURN jsonb_build_object('ok', true, 'queued', true);
END;
$$;

-- Push material for one order. _kind = 'admin' returns admin devices only
-- (is_admin and still holding the admin role); _kind = 'status' returns the
-- order owner's devices via the existing order_push_devices function.
-- VAPID keys are included because the route signs the push itself, exactly
-- as admin_push_material already does for admin callers.
CREATE OR REPLACE FUNCTION public.notify_push_material(_key text, _order_id uuid, _kind text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order jsonb;
  v_items jsonb;
  v_devices jsonb;
  v_public text;
  v_private text;
BEGIN
  IF NOT public.notify_key_ok(_key) OR _kind NOT IN ('admin', 'status') THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
           'id', o.id,
           'total', o.total,
           'payment_method_name', o.payment_method_name,
           'created_at', o.created_at,
           'status', o.status
         )
    INTO v_order
    FROM public.orders o
   WHERE o.id = _order_id;

  IF v_order IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'product_name', i.product_name,
           'quantity', i.quantity
         ) ORDER BY i.created_at), '[]'::jsonb)
    INTO v_items
    FROM public.order_items i
   WHERE i.order_id = _order_id;

  SELECT value INTO v_public FROM public.internal_keys WHERE name = 'push_public';
  SELECT value INTO v_private FROM public.internal_keys WHERE name = 'push_private';

  IF _kind = 'admin' THEN
    SELECT COALESCE(jsonb_agg(d), '[]'::jsonb) INTO v_devices
      FROM (
        SELECT jsonb_build_object(
                 'id', ps.id, 'endpoint', ps.endpoint,
                 'p256dh', ps.p256dh, 'auth', ps.auth
               ) AS d
          FROM public.push_subscriptions ps
         WHERE ps.is_admin
           AND ps.user_id IN (SELECT user_id FROM public.user_roles WHERE role = 'admin')
         LIMIT 200
      ) s;
  ELSE
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'id', d.id, 'endpoint', d.endpoint,
             'p256dh', d.p256dh, 'auth', d.auth
           )), '[]'::jsonb)
      INTO v_devices
      FROM public.order_push_devices(_order_id) d;
  END IF;

  RETURN jsonb_build_object(
    'order', v_order,
    'items', v_items,
    'public_key', v_public,
    'private_key', v_private,
    'devices', v_devices
  );
END;
$$;

-- Remove push devices the push service reported as gone (404/410).
CREATE OR REPLACE FUNCTION public.notify_push_remove(_key text, _ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  IF NOT public.notify_key_ok(_key) OR _ids IS NULL OR array_length(_ids, 1) IS NULL THEN
    RETURN 0;
  END IF;
  DELETE FROM public.push_subscriptions WHERE id = ANY (_ids[1:200]);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Telegram / Green API config from site_settings (private rows), allowlisted
-- keys only. Returns NULL for a wrong key.
CREATE OR REPLACE FUNCTION public.notify_private_settings(_key text, _keys text[])
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_out jsonb;
BEGIN
  IF NOT public.notify_key_ok(_key) THEN
    RETURN NULL;
  END IF;
  SELECT COALESCE(jsonb_object_agg(s.key, s.value), '{}'::jsonb)
    INTO v_out
    FROM public.site_settings s
   WHERE s.key = ANY (_keys)
     AND s.key IN (
       'telegram_bot_token', 'telegram_chat_id',
       'greenapi_id_instance', 'greenapi_api_token', 'greenapi_admin_phone'
     )
     AND COALESCE(s.value, '') <> '';
  RETURN v_out;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_validate_key(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_order_bundle(text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_enqueue_email(text, uuid, text, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_push_material(text, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_push_remove(text, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_private_settings(text, text[]) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.notify_validate_key(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_order_bundle(text, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_enqueue_email(text, uuid, text, text, text, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_push_material(text, uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_push_remove(text, uuid[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_private_settings(text, text[]) TO anon, authenticated, service_role;
