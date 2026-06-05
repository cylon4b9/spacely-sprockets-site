// Shared types + helpers for the Cloudflare Pages Functions adapter.
//
// These functions are built and bundled by Cloudflare (esbuild), not by our
// project tsc (functions/ is excluded from tsconfig.json). We define the small
// slice of the Workers runtime we actually use rather than depend on
// @cloudflare/workers-types, to keep the project zero-dependency.
import type { MailEnv } from "./email";

/** Minimal slice of the Workers KV API used by the leads store. */
export interface KVNamespace {
  put(key: string, value: string): Promise<void>;
  get(key: string, type?: "text"): Promise<string | null>;
  list(opts?: {
    prefix?: string;
    limit?: number;
    cursor?: string;
  }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}

/** Environment bindings configured in the Cloudflare Pages dashboard. */
export interface Env extends MailEnv {
  /** Optional durable leads store; powers the token-guarded leads view. */
  LEADS?: KVNamespace;
  /** When set, GET /api/rfq/leads?token=... returns captured leads. */
  RFQ_ADMIN_TOKEN?: string;
}

/** The handler context Pages passes to onRequest* exports (subset we use). */
export interface PagesContext {
  request: Request;
  env: Env;
}

/** JSON response with the content type the frontend expects. */
export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
