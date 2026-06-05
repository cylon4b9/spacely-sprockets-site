# Sprocket

The core service for Spacely Sprockets. This is the **v0 scaffold** — no runtime
features yet; just a working build/lint/test path that CI is happy with.

## Stack

| Concern         | Choice                                     | Why                                                                                  |
| --------------- | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| Language        | TypeScript 5.x                             | Type safety pays for itself the moment a second person touches the code.             |
| Runtime         | Node.js ≥ 22 LTS                           | Boring default with the largest ecosystem; pinned via `engines` + `.nvmrc`.          |
| Package manager | npm                                        | Ships with Node, deterministic via committed `package-lock.json`, no extra install.  |
| Test runner     | `node --test` (built-in `node:test`)       | Zero dependencies, stable since Node 20, exactly enough for hello-world-grade smoke. |
| Linter          | ESLint 9 (flat config) + typescript-eslint | Project standard; flat config is the supported path going forward.                   |
| Formatter       | Prettier                                   | Removes style debates from PR review.                                                |
| CI              | GitHub Actions                             | Where the repo lives; one workflow file, no extra account/billing surface.           |

Each choice applies the **boring tech** lens: pick the proven default unless we have a specific reason not to. We do not have a reason yet.

## Layout

```
src/                application code
  index.ts          v0 entrypoint + greet() helper
test/               node:test specs (mirror src/ layout)
  smoke.test.ts     hello-world smoke test
.github/workflows/  CI pipeline
```

## Requirements

- Node.js ≥ 22 (use `nvm use` if you have nvm — `.nvmrc` is committed)
- npm 10+

## Run locally

```bash
npm install         # one-time, installs dev tooling
npm run build       # tsc → dist/
npm start           # → "Hello from Sprocket, world."
npm start -- Alice  # → "Hello from Sprocket, Alice."
```

## Run tests

```bash
npm test            # compiles TS, then runs node:test against dist/
```

## Lint + format

```bash
npm run lint            # ESLint
npm run format          # rewrite files with Prettier
npm run format:check    # CI-style check, no writes
```

## CI

`.github/workflows/ci.yml` runs format-check → lint → build+test on push to `main`
and on every PR targeting `main`. A green check is required before merge.

## What's next

This issue (SPA-2) intentionally ships no runtime feature. Jobs, queues, and
executors land in R-2+.
