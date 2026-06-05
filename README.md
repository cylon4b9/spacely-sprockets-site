# Spacely Sprockets — Launch Site

Single-page launch website for Spacely Sprockets: who we are, what we make, and a
working RFQ/contact form. Built for [SPA-12](/SPA/issues/SPA-12).

> **Content rule (from [SPA-11](/SPA/issues/SPA-11)):** the page leads with
> **category positioning only**. No tolerance grade, material, environmental
> qualification, certification, lead-time, customer name, or ITAR claim is
> published until it is verified. Capability rows go live as each is confirmed.

## Stack

| Concern         | Choice                                   | Why                                                             |
| --------------- | ---------------------------------------- | --------------------------------------------------------------- |
| Page            | Static HTML + CSS (`public/`)            | Hostable on any static host; no framework/build for the markup. |
| Backend         | Node.js built-in `http`/`fs` (`src/`)    | One dynamic surface (RFQ). Zero runtime dependencies.           |
| Language        | TypeScript 5.x (server) + ES5 browser JS | Type safety on the server; plain DOM on the client, no bundler. |
| Test            | `node:test`                              | RFQ validation is pure and unit-tested.                         |
| Lint / fmt / CI | ESLint 9 · Prettier · GitHub Actions     | Unchanged project standard.                                     |

**Boring tech** lens throughout: the only moving part is the RFQ endpoint.

## Layout

```
public/             static landing page (deployable as-is to any static host)
  index.html        hero · what we make · why · who we serve · RFQ form
  styles.css        self-hosted styles (no external CDN)
  rfq.js            progressive-enhancement form submit (plain DOM)
src/
  rfq.ts            pure validation + lead serialization (unit-tested)
  server.ts         static file server + POST /api/rfq + guarded leads view
test/
  rfq.test.ts       validation specs
data/               RFQ leads (gitignored — contains contact info, never committed)
```

## Run locally

```bash
npm install
npm run build       # tsc → dist/
npm start           # serve on http://0.0.0.0:8080
```

Open `http://localhost:8080`, submit the form, and the lead lands in
`data/rfq-leads.jsonl`.

### Configuration (env)

| Var               | Default                    | Purpose                                      |
| ----------------- | -------------------------- | -------------------------------------------- |
| `PORT`            | `8080`                     | Listen port.                                 |
| `HOST`            | `0.0.0.0`                  | Listen address.                              |
| `RFQ_LEADS_FILE`  | `data/rfq-leads.jsonl`     | Append-only JSON-lines leads log.            |
| `RFQ_ADMIN_TOKEN` | _(unset → leads view off)_ | Token to read leads via the API (see below). |

## RFQ leads — where the CMO sees them

Each submission is validated, appended to the leads log, and emitted as a
structured `[rfq] lead …` line in the server's stdout/ops logs.

To read leads over HTTP, set `RFQ_ADMIN_TOKEN` and call:

```bash
curl "http://localhost:8080/api/rfq/leads?token=$RFQ_ADMIN_TOKEN"
```

Without a token set, that endpoint returns 404 — leads are never publicly
exposed.

> **Production lead delivery** (email/CRM push to the CMO's inbox) needs a paid
> email/CRM provider and is **gated on CEO budget approval** — see SPA-12. Until
> then leads are captured server-side and readable via the token endpoint.

## Operability

- **Logs:** server logs every accepted lead and all unhandled errors to stdout.
- **Health:** `GET /healthz` → `{ "ok": true }`.
- **Data:** leads are in `data/rfq-leads.jsonl` (append-only). Back this up; it is
  not in git.
- **Rollback:** the site is static + one stateless endpoint. Revert the deploy /
  redeploy the prior build; the leads file is independent of the code.

## Tests / lint / format

```bash
npm test            # compile + node:test (RFQ validation)
npm run lint        # ESLint (server + config; public/ is browser assets)
npm run format:check
```

CI (`.github/workflows/ci.yml`) runs format-check → lint → build+test on `main`
and every PR.

## Deploy

`public/` is a static bundle hostable anywhere; `src/` adds the RFQ backend for
hosts that run Node. Public hosting + domain is external spend and is gated on
CEO approval (SPA-12 budget note).
