// POST /api/rfq — Cloudflare Pages Function.
//
// Mirrors the contract of src/server.ts (the Node reference impl) so the
// frontend in public/rfq.js works unchanged: 201 {ok,id} on success, 422
// {ok,errors} on validation failure. Serverless filesystems are ephemeral, so
// durability here is email forwarding (primary) plus an optional KV store that
// powers the token-guarded leads view.
import { buildLead, serializeLead, validateRfq } from "../../src/rfq";
import type { RfqInput } from "../../src/rfq";
import { forwardLead } from "../_lib/email";
import { json, type PagesContext } from "../_lib/types";

export const onRequestPost = async (ctx: PagesContext): Promise<Response> => {
  const { request, env } = ctx;

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return json(400, { ok: false, errors: ["body must be valid JSON"] });
  }
  if (typeof parsed !== "object" || parsed === null) {
    return json(400, { ok: false, errors: ["body must be a JSON object"] });
  }

  const result = validateRfq(parsed as RfqInput);
  if (!result.ok) {
    return json(422, { ok: false, errors: result.errors });
  }

  const lead = buildLead(result.value, crypto.randomUUID(), new Date().toISOString());

  // Durable store if a KV binding is present (powers the leads view).
  const stored = Boolean(env.LEADS);
  if (env.LEADS) {
    // Key sorts chronologically so the leads view lists newest predictably.
    await env.LEADS.put(`lead:${lead.receivedAt}:${lead.id}`, serializeLead(lead).trimEnd());
  }

  const fwd = await forwardLead(env, lead);
  // Structured log so leads are visible in Cloudflare logs regardless of sinks.
  console.log(
    `[rfq] lead id=${lead.id} org=${JSON.stringify(lead.organization)} ` +
      `stored=${stored} forwarded=${fwd.forwarded}${fwd.reason ? ` (${fwd.reason})` : ""}`,
  );

  // Don't report success if the lead landed nowhere durable — be honest so the
  // prospect knows to retry rather than silently dropping the lead.
  if (!stored && !fwd.forwarded) {
    return json(500, {
      ok: false,
      errors: ["could not capture request; please email me@pkinney.dev directly"],
    });
  }

  return json(201, { ok: true, id: lead.id });
};
