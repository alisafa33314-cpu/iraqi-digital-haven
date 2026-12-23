const SITE_NAME = "FPI STORE";
const SENDER_DOMAIN = "notify.fpistor.com";
const FROM_DOMAIN = "notify.fpistor.com";

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Server-side (service-role) transactional send used by public app action routes
 * that authorize the caller themselves.
 */
export async function sendTemplateEmailInternal(opts: {
  templateName: string;
  recipientEmail: string;
  idempotencyKey?: string;
  templateData?: Record<string, any>;
  serviceKey?: string;
  // Trigger X-Notify-Key: enqueue through the notify_enqueue_email RPC,
  // which validates the key in the DB and needs no service-role credential.
  notifyKey?: string;
}) {
  const [{ createElement }, { render }, { TEMPLATES }] = await Promise.all([
    import("react"),
    import("@react-email/render"),
    import("@/lib/email-templates/registry"),
  ]);
  const template = TEMPLATES[opts.templateName];
  if (!template) return { ok: false as const, error: "template_not_found" };

  const recipient = template.to || opts.recipientEmail;
  if (!recipient) return { ok: false as const, error: "recipient_required" };

  if (opts.notifyKey) {
    const element = createElement(template.component, opts.templateData || {});
    const html = await render(element);
    const plainText = await render(element, { plainText: true });
    const subject =
      typeof template.subject === "function"
        ? template.subject(opts.templateData || {})
        : template.subject;
    const messageId = crypto.randomUUID();
    const { enqueueEmailRpc } = await import("@/lib/notify-rpc.server");
    const r = await enqueueEmailRpc({
      key: opts.notifyKey,
      messageId,
      templateName: opts.templateName,
      recipientEmail: recipient,
      unsubscribeToken: generateToken(),
      payload: {
        subject,
        html,
        text: plainText,
        idempotency_key: opts.idempotencyKey || messageId,
        queued_at: new Date().toISOString(),
      },
    });
    return r.ok
      ? { ok: true as const, queued: true }
      : { ok: false as const, error: r.error || "enqueue_failed" };
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseServiceKey = opts.serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseServiceKey) {
    return { ok: false as const, error: "server_configuration_error" };
  }

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: any, init: any) => {
        const headers = new Headers(init?.headers);
        if (
          supabaseServiceKey.startsWith("sb_") &&
          headers.get("Authorization") === `Bearer ${supabaseServiceKey}`
        ) {
          headers.delete("Authorization");
        }
        headers.set("apikey", supabaseServiceKey);
        return fetch(input, { ...init, headers });
      },
    },
  }) as any;
  const messageId = crypto.randomUUID();
  const normalizedEmail = recipient.toLowerCase();

  const { data: suppressed, error: suppressionError } = await supabase
    .from("suppressed_emails")
    .select("id")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (suppressionError) return { ok: false as const, error: "suppression_check_failed" };
  if (suppressed) return { ok: false as const, error: "email_suppressed" };

  let unsubscribeToken: string;
  const { data: existingToken } = await supabase
    .from("email_unsubscribe_tokens")
    .select("token, used_at")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (existingToken && !existingToken.used_at) {
    unsubscribeToken = existingToken.token;
  } else if (!existingToken) {
    unsubscribeToken = generateToken();
    await supabase
      .from("email_unsubscribe_tokens")
      .upsert(
        { token: unsubscribeToken, email: normalizedEmail },
        { onConflict: "email", ignoreDuplicates: true },
      );
    const { data: storedToken } = await supabase
      .from("email_unsubscribe_tokens")
      .select("token")
      .eq("email", normalizedEmail)
      .maybeSingle();
    if (!storedToken) return { ok: false as const, error: "token_storage_failed" };
    unsubscribeToken = storedToken.token;
  } else {
    return { ok: false as const, error: "email_suppressed" };
  }

  const element = createElement(template.component, opts.templateData || {});
  const html = await render(element);
  const plainText = await render(element, { plainText: true });
  const subject =
    typeof template.subject === "function"
      ? template.subject(opts.templateData || {})
      : template.subject;

  await supabase.from("email_send_log").insert({
    message_id: messageId,
    template_name: opts.templateName,
    recipient_email: recipient,
    status: "pending",
  });

  const { error: enqueueError } = await supabase.rpc("enqueue_email", {
    queue_name: "transactional_emails",
    payload: {
      message_id: messageId,
      to: recipient,
      from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
      sender_domain: SENDER_DOMAIN,
      subject,
      html,
      text: plainText,
      purpose: "transactional",
      label: opts.templateName,
      idempotency_key: opts.idempotencyKey || messageId,
      unsubscribe_token: unsubscribeToken,
      queued_at: new Date().toISOString(),
    },
  });

  if (enqueueError) {
    await supabase.from("email_send_log").insert({
      message_id: messageId,
      template_name: opts.templateName,
      recipient_email: recipient,
      status: "failed",
      error_message: "Failed to enqueue email",
    });
    return { ok: false as const, error: "enqueue_failed" };
  }

  return { ok: true as const, queued: true };
}
