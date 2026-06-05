// GET /api/rfq/leads?token=... — Cloudflare Pages Function.
//
// Token-guarded leads view for the CMO, mirroring src/server.ts. Returns 404
// (not 401) when disabled or unauthorized so the endpoint's existence isn't
// leaked. Reads from the optional KV store; without it there is nothing durable
// to list (leads are then email-only).
import { json, type PagesContext } from "../../_lib/types";

export const onRequestGet = async (ctx: PagesContext): Promise<Response> => {
  const { request, env } = ctx;
  const token = new URL(request.url).searchParams.get("token");

  if (!env.RFQ_ADMIN_TOKEN || token !== env.RFQ_ADMIN_TOKEN) {
    return json(404, { ok: false, errors: ["not found"] });
  }

  if (!env.LEADS) {
    return json(200, {
      ok: true,
      count: 0,
      leads: [],
      note: "no KV store bound; leads are forwarded by email only",
    });
  }

  const leads: unknown[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.LEADS.list({ prefix: "lead:", limit: 1000, cursor });
    for (const k of page.keys) {
      const v = await env.LEADS.get(k.name, "text");
      if (v) leads.push(JSON.parse(v));
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  return json(200, { ok: true, count: leads.length, leads });
};
