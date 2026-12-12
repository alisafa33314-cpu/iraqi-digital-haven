import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

function clientIp(req: Request | undefined): string | null {
  if (!req) return null;
  const h = req.headers;
  const ip =
    h.get("cf-connecting-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "";
  return ip || null;
}

/** Network eligibility without privileged credentials or exposing block entries. */
export const checkBlocked = createServerFn({ method: "POST" }).handler(async () => {
  const ip = clientIp(getRequest());
  if (!ip) return { ip: null, blocked: false };
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env["VITE_SUPABASE_URL"] ?? process.env["SUPABASE_URL"];
  const key = process.env["VITE_SUPABASE_ANON_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("checkout_check_unavailable");
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data: blocked, error } = await client.rpc("my_checkout_blocked", { _ip: ip });
  if (error) throw new Error("checkout_check_unavailable");
  return { ip, blocked };
});
