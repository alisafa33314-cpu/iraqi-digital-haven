import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Public catalog fields only, using the existing public-read products policy.
export const getProductMetadata = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const viteUrl = process.env["VITE_SUPABASE_URL"];
    const viteKey = process.env["VITE_SUPABASE_ANON_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
    const url = viteUrl && viteKey ? viteUrl : process.env["SUPABASE_URL"];
    const key = viteUrl && viteKey ? viteKey : process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Product catalog unavailable");
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${key}` && key.startsWith("sb_")) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
    const result = await client.from("products").select("id,name,description,image_url,variant_label").eq("id", data.id).maybeSingle();
    if (result.error) throw new Error("Product catalog unavailable");
    return result.data ? { id: result.data.id as string, name: result.data.name as string, description: (result.data.description ?? "") as string, image: (result.data.image_url ?? "") as string, variantLabel: result.data.variant_label as string | null } : null;
  });