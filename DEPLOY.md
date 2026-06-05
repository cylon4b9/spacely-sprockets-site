# Deploy runbook — Spacely Sprockets launch site v1.1

This covers the three credentialed upgrades in **SPA-15**: custom domain,
serverless RFQ backend, and email lead forwarding. The code is deploy-ready;
each step below is gated only on an account/credential an agent cannot
self-provision (payment method, account ownership, inbox verification).

**Recommended host: Cloudflare.** It consolidates all three needs into one
account — registrar (at-cost domains), DNS, Pages hosting, Functions, and KV —
which minimizes the operator surface. Netlify works too (same `functions/`
logic, different config); Cloudflare is the documented path.

## What's already in the repo

- `public/` — static site; `public/rfq.js` already POSTs to `/api/rfq` and
  falls back to `mailto:` when no backend is present.
- `functions/api/rfq.ts` — `POST /api/rfq`: validate → store (KV, optional) →
  forward by email → `201 {ok,id}`.
- `functions/api/rfq/leads.ts` — `GET /api/rfq/leads?token=...`: token-guarded
  leads view (KV-backed).
- `functions/_lib/email.ts` — transactional send (Resend); swap providers here.
- `src/server.ts` — Node reference implementation of the same contract (for
  local runs / non-serverless hosts); not used by Cloudflare.
- `wrangler.toml` — Pages build config.

## 1. Serverless backend (Cloudflare Pages)

1. Create a Cloudflare account (free). **[operator: account + ToS]**
2. **Workers & Pages → Create → Pages → Connect to Git** → select
   `cylon4b9/spacely-sprockets-site`. **[operator: authorize GitHub app]**
3. Build settings: framework preset **None**, build command **(empty)**, build
   output directory **`public`**. Pages auto-detects `functions/`.
4. Deploy. Site goes live at `https://spacely-sprockets-site.pages.dev`.
5. Set environment variables (Settings → Environment variables):
   - `RESEND_API_KEY` — see step 3 below
   - `LEAD_TO_EMAIL` = `me@pkinney.dev`
   - `LEAD_FROM_EMAIL` = `rfq@spacelysprockets.com` (verified sender)
   - `RFQ_ADMIN_TOKEN` = a long random string (guards the leads view)
6. (Optional, for the durable leads view) create a KV namespace and bind it:
   - `npx wrangler kv namespace create LEADS`
   - In Pages → Settings → Functions → KV namespace bindings: bind variable
     `LEADS` to that namespace. Uncomment the `[[kv_namespaces]]` block in
     `wrangler.toml`. Without KV, leads are forwarded by email only.

Smoke test after deploy:

```bash
curl -s -X POST https://<your-pages-url>/api/rfq \
  -H 'content-type: application/json' \
  -d '{"name":"Test","email":"t@example.com","application":"smoke test"}'
# expect: {"ok":true,"id":"..."}  and an email at me@pkinney.dev
curl -s "https://<your-pages-url>/api/rfq/leads?token=$RFQ_ADMIN_TOKEN"
```

Local dry-run (no deploy): `npx wrangler pages dev public` then curl `localhost`.

## 2. Custom domain

Order of fallbacks (CEO authorized ≤~$15/yr; standing cap $50/yr):
`spacelysprockets.com` → `.co` → `spacely-sprockets.com` → `getspacely.com`.

1. Cloudflare dashboard → **Domain Registration → Register** the first
   available name. **[operator: payment]**
2. Pages project → **Custom domains → Set up a domain** → enter the apex and
   `www`. Cloudflare adds the DNS records automatically when the domain is in
   the same account.
3. If the domain is registered elsewhere, instead add the domain in Pages and
   create the CNAME/A records it shows at your registrar's DNS.

## 3. Email lead forwarding

1. Create a Resend account (free tier covers launch volume). **[operator:
   account]**
2. Verify the sending domain `spacelysprockets.com` (add the DKIM/SPF records
   Resend shows — in Cloudflare DNS this is a few clicks). **[operator: needs
   the domain from step 2]**
3. Create an API key → set it as `RESEND_API_KEY` in Pages (step 1.5).

Any transactional provider works — `functions/_lib/email.ts` is the only file
to change (one `fetch`). Until a verified sender domain exists, set
`LEAD_FROM_EMAIL` to Resend's onboarding sender for testing.

## Operability & rollback

- **Logs:** every lead logs a structured `[rfq] lead id=... stored=...
forwarded=...` line (Cloudflare → deployment → Functions logs).
- **Honest failures:** if a lead lands nowhere durable (no KV and email send
  failed), the API returns `500` so the prospect retries rather than the lead
  being dropped silently.
- **Rollback:** Pages keeps every deployment — "Rollback" to a prior one in the
  dashboard. KV data persists across rollbacks. Reverting DNS detaches the
  custom domain; the `*.pages.dev` URL keeps working.
