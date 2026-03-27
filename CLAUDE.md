# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

WorksLocal is a free, open-source localhost tunneling solution. Users run `npx workslocal http 3000` to expose local servers via secure HTTPS tunnels through Cloudflare Workers.

## Monorepo Structure

```
apps/cli          → NPM-published CLI (workslocal)
apps/inspector    → React SPA request inspector (served by CLI at localhost:4040)
apps/web          → Next.js marketing/docs site (workslocal.dev)
packages/shared   → Types, schemas, constants, logger, error codes
packages/client   → Tunnel client library (WebSocket, proxy, capture)
packages/test-utils → Test fixtures, mocks, HTTP helpers
relay/cloudflare  → Cloudflare Workers relay (Durable Objects + D1)
```

### Dependency Graph

```
shared ← client ← cli
shared ← relay
shared ← web
shared ← test-utils ← client (dev)
```

## Commands

### Build & Development

```bash
pnpm build                    # Build all packages (turbo)
pnpm dev:relay                # Start relay on localhost:8787
pnpm dev:cli                  # Start CLI pointed at local relay (ws://localhost:8787/ws)
pnpm dev:inspector            # Inspector dev server on localhost:4041
pnpm dev:web                  # Next.js dev on localhost:3001
```

For local end-to-end development, run `dev:relay` first, then `dev:cli`.

### Testing

```bash
pnpm test                     # Run all unit tests (turbo)
pnpm test:integration         # Relay integration tests (needs local wrangler)
pnpm --filter <pkg> run test  # Single package tests
```

Tests use Vitest. Test files live in `__tests__/` directories with `.test.ts` extension.

### Code Quality

```bash
pnpm lint                     # ESLint all packages (turbo)
pnpm typecheck                # TypeScript check all packages (turbo)
pnpm format                   # Prettier format all files
pnpm format:check             # Check formatting without writing
```

### Database (Relay)

```bash
pnpm db:generate              # Generate migrations from Drizzle schema
pnpm db:migrate:local         # Apply migrations to local D1
pnpm db:migrate:remote        # Apply migrations to production D1
pnpm db:studio                # Open Drizzle Studio
```

### Releases

```bash
pnpm changeset                # Create a changeset
pnpm version-packages         # Apply changesets to bump versions
pnpm release                  # Build + publish to npm
```

## Key Conventions

- **Package manager**: pnpm 9.15.0 (enforced). Use `workspace:*` protocol for internal deps.
- **Node**: >=20.0.0
- **TypeScript**: Strict mode with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. Target ES2022, module NodeNext.
- **Module format**: Libraries emit dual CJS+ESM via tsup. CLI is ESM-only.
- **Commits**: Conventional commits enforced by commitlint. Types: feat, fix, chore, docs, test, refactor, style, ci, perf, revert. Lowercase subjects.
- **Pre-commit hooks**: Husky runs lint-staged (eslint --fix + prettier on TS/TSX files).
- **ESLint**: Flat config. `@typescript-eslint/no-explicit-any: error`, `explicit-function-return-type: error` (except in web app), `no-floating-promises: error`. Import ordering enforced.
- **Prettier**: Single quotes, trailing commas, 100 char width, Tailwind plugin.
- **Console**: `no-console` is on by default. Allowed in packages/shared, apps/cli, and relay (they use the logger).

## Wire Protocol Conventions

All incoming WebSocket messages must be validated at runtime with Zod before use — never use `JSON.parse(msg) as Type` alone.

- **Relay (client→server)**: Use `clientMessageSchema.safeParse()` from `@workslocal/shared`. After a successful parse, the discriminated union type-narrows the `msg` in each `switch` case automatically — no `as` casts needed.
- **Client (server→client)**: Use `serverMessageSchema.safeParse()` from `@workslocal/shared`. Same pattern.
- **Adding a new message type**: Add it to `packages/shared/src/schemas/ws.ts`, add it to the relevant discriminated union (`clientMessageSchema` or `serverMessageSchema`), export it from `schemas/index.ts` and `index.ts`, then handle it in the switch statement. TypeScript will enforce exhaustiveness.
- **Error handling in catch blocks**: Always bind the error: `catch (err)` and include `err: err instanceof Error ? err.message : String(err)` in log context. Never use bare `catch {}` without logging.

## Secrets

Relay secrets are **never** stored in `wrangler.toml`. Set them via wrangler CLI:

```bash
cd relay/cloudflare
wrangler secret put CLERK_PUBLISHABLE_KEY
wrangler secret put CLERK_SECRET_KEY
# For production:
wrangler secret put CLERK_PUBLISHABLE_KEY --env production
wrangler secret put CLERK_SECRET_KEY --env production
```

See `relay/cloudflare/.env.example` for the full list of required secrets. Non-secret vars (TUNNEL_DOMAINS, API_VERSION, ENVIRONMENT) remain in `wrangler.toml [vars]`.

## Deployment Targets

- **CLI**: npm registry via changesets (`workslocal` package)
- **Web**: Vercel (auto-deploys, standalone Next.js output)
- **Relay**: Cloudflare Workers (manual deploy via `pnpm deploy`, auto-deploy on push to main for relay/* or shared/* paths)

## CI Coverage Thresholds

- packages/shared: 90% lines, 85% branches, 90% functions
- packages/client: 80% lines, 75% branches, 80% functions
- relay/cloudflare: 75% lines, 70% branches, 75% functions

## Custom Commands

- `/review` — Code review for uncommitted changes (or a PR number/branch). Checks security, wire protocol consistency (Zod validation enforced on all message parsers, no bare `JSON.parse(x) as Type`), error handling (no bare `catch {}`, all errors logged with context), testing, and monorepo hygiene. Usage: `/review` for local changes, `/review 42` for PR #42, `/review feature-branch` for a branch diff.
- `/test` — Generate Vitest tests for a file or module. Reads existing tests first to match style exactly, then writes and runs the tests. Usage: `/test src/utils/validate.ts`, `/test packages/client/src/request-store.ts`.
- `/doc` — Write or update documentation. Reads source code and constants before writing. Covers docs pages, CLI help, README, package READMEs. Usage: `/doc add docs page for authentication`, `/doc update CLI help for catch command`, `/doc update README quick start section`.
- `/ship` — Pre-ship checklist before merging to main. Runs typecheck, lint, tests, build, audits for stray `console.log`, scans for hardcoded secrets (Stripe, AWS, GitHub, Cloudflare, WorksLocal API keys, Clerk keys), checks for bare `catch {}` blocks, and checks for uncommitted changes. If all pass, suggests a PR title and summary from the diff.
- `/component` — Create a new landing page React component. Reads existing components for style, creates the file with correct theme tokens and patterns, adds it to page.tsx. Usage: `/component Pricing`, `/component Testimonials`.
- `/tech-debt` — Identify, categorize, and prioritize technical debt across the monorepo (code, architecture, testing, dependencies, docs, infrastructure). Scores items by impact × risk × effort and produces a phased remediation plan.
