// Spacely Sprockets launch site — static page + RFQ form backend.
//
// Boring-tech lens: Node's built-in `http`/`fs` only, zero runtime deps. The
// page is static files under public/; the one dynamic surface is POST /api/rfq,
// which validates a lead and appends it to a JSON-lines log the CMO can read.
//
// Operability:
//   - Leads persist to $RFQ_LEADS_FILE (default data/rfq-leads.jsonl), append-only.
//   - Every accepted lead is also logged to stdout as a structured line.
//   - GET /api/rfq/leads?token=$RFQ_ADMIN_TOKEN returns the leads as JSON for the
//     CMO. Disabled (404) unless RFQ_ADMIN_TOKEN is set, so leads are never public.
//   - Roll back by reverting the deploy; the leads file is data, keep it.

import http from "node:http";
import { createReadStream } from "node:fs";
import { appendFile, mkdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { buildLead, serializeLead, validateRfq } from "./rfq.js";

const HERE = path.dirname(fileURLToPath(import.meta.url)); // dist/src
const ROOT = path.resolve(HERE, "..", ".."); // project root
const PUBLIC_DIR = path.join(ROOT, "public");
const LEADS_FILE = process.env.RFQ_LEADS_FILE
  ? path.resolve(ROOT, process.env.RFQ_LEADS_FILE)
  : path.join(ROOT, "data", "rfq-leads.jsonl");
const ADMIN_TOKEN = process.env.RFQ_ADMIN_TOKEN ?? "";
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? "0.0.0.0";
const MAX_BODY_BYTES = 64 * 1024;

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

function json(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function handleRfqPost(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  let raw: string;
  try {
    raw = await readBody(req);
  } catch {
    json(res, 413, { ok: false, errors: ["request body too large"] });
    return;
  }

  let parsed: unknown;
  try {
    parsed = raw ? JSON.parse(raw) : {};
  } catch {
    json(res, 400, { ok: false, errors: ["body must be valid JSON"] });
    return;
  }
  if (typeof parsed !== "object" || parsed === null) {
    json(res, 400, { ok: false, errors: ["body must be a JSON object"] });
    return;
  }

  const result = validateRfq(parsed as Record<string, unknown>);
  if (!result.ok) {
    json(res, 422, { ok: false, errors: result.errors });
    return;
  }

  const lead = buildLead(result.value, randomUUID(), new Date().toISOString());
  await mkdir(path.dirname(LEADS_FILE), { recursive: true });
  await appendFile(LEADS_FILE, serializeLead(lead), "utf8");
  // Structured log so leads are visible in ops logs even before anyone opens the file.
  console.log(
    `[rfq] lead id=${lead.id} org=${JSON.stringify(lead.organization)} ` +
      `email=${JSON.stringify(lead.email)} application=${JSON.stringify(lead.application)}`,
  );

  json(res, 201, { ok: true, id: lead.id });
}

async function handleLeadsGet(res: http.ServerResponse, token: string | null): Promise<void> {
  if (!ADMIN_TOKEN || token !== ADMIN_TOKEN) {
    json(res, 404, { ok: false, errors: ["not found"] });
    return;
  }
  let contents = "";
  try {
    contents = await readFile(LEADS_FILE, "utf8");
  } catch {
    contents = "";
  }
  const leads = contents
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as unknown);
  json(res, 200, { ok: true, count: leads.length, leads });
}

async function serveStatic(res: http.ServerResponse, pathname: string): Promise<void> {
  // Map "/" to index.html; resolve and confine within PUBLIC_DIR (no traversal).
  const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.join(PUBLIC_DIR, rel);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    json(res, 403, { ok: false, errors: ["forbidden"] });
    return;
  }
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("not a file");
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "content-type": CONTENT_TYPES[ext] ?? "application/octet-stream",
      "content-length": info.size,
    });
    createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("404 Not Found");
  }
}

export const server = http.createServer((req, res) => {
  const method = req.method ?? "GET";
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

  void (async () => {
    try {
      if (url.pathname === "/healthz") {
        json(res, 200, { ok: true });
        return;
      }
      if (url.pathname === "/api/rfq" && method === "POST") {
        await handleRfqPost(req, res);
        return;
      }
      if (url.pathname === "/api/rfq/leads" && method === "GET") {
        await handleLeadsGet(res, url.searchParams.get("token"));
        return;
      }
      if (method === "GET" || method === "HEAD") {
        await serveStatic(res, url.pathname);
        return;
      }
      json(res, 405, { ok: false, errors: ["method not allowed"] });
    } catch (err) {
      console.error("[server] unhandled error", err);
      if (!res.headersSent) json(res, 500, { ok: false, errors: ["internal error"] });
    }
  })();
});

function main(): void {
  server.listen(PORT, HOST, () => {
    console.log(`[server] Spacely Sprockets site listening on http://${HOST}:${PORT}`);
    console.log(`[server] leads -> ${LEADS_FILE}`);
    console.log(
      `[server] leads view ${ADMIN_TOKEN ? "enabled" : "disabled (set RFQ_ADMIN_TOKEN)"}`,
    );
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
