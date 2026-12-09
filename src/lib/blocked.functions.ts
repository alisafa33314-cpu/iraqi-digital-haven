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

/** يرجع عنوان IP الزائر، وهل هذا العنوان نفسه محظور. فحص الهاتف والإيميل يتم داخل قاعدة البيانات عند إرسال الطلب. */
export const checkBlocked = createServerFn({ method: "POST" }).handler(async () => {
  const ip = clientIp(getRequest());
  if (!ip) return { ip: null, blocked: false };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: rows } = await supabaseAdmin
    .from("blocked_entities")
    .select("value")
    .eq("type", "ip")
    .limit(2000);
  const blocked = (rows || []).some((r) => (r.value || "").trim().toLowerCase() === ip.toLowerCase());
  return { ip, blocked };
});
