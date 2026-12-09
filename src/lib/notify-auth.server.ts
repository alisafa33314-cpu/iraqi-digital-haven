// Verifies that a notification request really comes from the store database.
// The database trigger sends a private key (public.internal_keys) in X-Notify-Key.
export async function isTrustedNotifyCaller(request: Request): Promise<boolean> {
  const given = request.headers.get("x-notify-key") || "";
  if (given.length < 32) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("internal_keys")
    .select("value")
    .eq("name", "order_notify")
    .maybeSingle();
  const expected = data?.value || "";
  if (expected.length < 32 || expected.length !== given.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
