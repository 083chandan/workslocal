# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Cloudflare Workers relay server that bridges public internet traffic to connected CLI clients. Uses Durable Objects for per-tunnel state and D1 (SQLite) for persistent storage.

## Commands

```bash
pnpm dev                      # wrangler dev on localhost:8787
pnpm deploy                   # Deploy to production
pnpm test                     # Unit tests (vitest, sequential, 30s timeout)
pnpm test:integration         # Integration tests (needs running wrangler dev, 60s timeout)
pnpm typecheck                # tsc --noEmit
pnpm lint                     # eslint src/
```

### Database

```bash
pnpm db:generate              # Generate migration from Drizzle schema changes
pnpm db:migrate:local         # Apply migrations to local D1
pnpm db:migrate:remote        # Apply migrations to production D1
pnpm db:seed:local            # Seed local DB
pnpm db:reset                 # Reset local DB + re-seed
pnpm db:studio                # Open Drizzle Studio
```

Migration workflow: edit `src/db/schema.ts` → `pnpm db:generate` → `pnpm db:migrate:local` → test → `pnpm db:migrate:remote`.

## Architecture

- **Entry**: `src/index.ts` — Worker fetch handler, route registration
- **Router**: `src/router.ts` — custom pattern-based request router
- **Routes**: `src/routes/` — API endpoints (auth, account, keys, tunnels, health, DO routing)
- **TunnelDO**: `src/tunnel/durable-object.ts` — Durable Object managing WebSocket lifecycle, HTTP request queuing, and WebSocket passthrough
- **Tunnel logic**: `src/tunnel/` — creation, http-handler, ws-passthrough, cleanup, types
- **Database**: `src/db/` — Drizzle ORM schema and query modules
- **Auth**: `src/auth.ts` — Clerk authentication
- **Rate limiter**: `src/rate-limit.ts` — in-memory sliding window (resets on cold start)

### Bindings (wrangler.toml)

- **D1**: `DB` — SQLite database for users, tunnels, api_keys, tunnelDomains
- **KV**: `KV` — fast tunnel lookup (subdomain → connectionName)
- **Durable Objects**: `TUNNEL_DO` — TunnelDO class for per-tunnel state
- **Analytics Engine**: `USAGE` — one data point per request to a tunnel host (dataset `workslocal_usage`, `workslocal_usage_dev` locally)

### Usage tracking

All in `src/usage.ts`; every recorder swallows and logs its own errors so tracking never breaks traffic.

- **Requests** → Analytics Engine `USAGE`. Columns: `index1` = `<subdomain>.<domain>`, `blob1` = `http|websocket`, `blob2` = `tunnel` (forwarded to the CLI) or `relay` (answered by the relay: rate limit, offline, timeout), `blob3` = method, `blob4` = domain, `double1` = status, `double2` = relay time in ms. Keep this order stable. Count with `SUM(_sample_interval)`, not `COUNT()`. Query via `POST https://api.cloudflare.com/client/v4/accounts/<account_id>/analytics_engine/sql` with a token that has Account Analytics Read; data is kept 3 months.
- **Tunnel sessions** → D1 `tunnel_sessions`, one row per tunnel opened (anonymous included), closed on `removeTunnel`. `closed_at` NULL means still open or the relay restarted first. The cron deletes rows older than 90 days.
- **API keys** → `api_keys.last_used_at`, written at most every 15 minutes per key.

### WebSocket Protocol

Client → Server: `create_tunnel`, `close_tunnel`, `http_response`, `ping`, `ws_frame`, `ws_close`
Server → Client: `tunnel_created`, `tunnel_closed`, `http_request`, `pong`, `error`, `domains_updated`, `ws_open`, `ws_frame`, `ws_close`

### API Routes

- `GET /health`, `GET /health/ready` — liveness/readiness
- `GET /auth/login`, `GET /auth/callback` — Clerk auth flow
- `GET /api/v1/account` — authenticated user info
- `POST|GET|DELETE /api/v1/keys` — API key management
- `GET /api/v1/tunnels` — list user's tunnels
- `*.workslocal.exposed/*` — HTTP traffic routed to Durable Object

### Key Patterns

- Durable Objects hibernate between requests — state restored from DO storage on wake
- Anonymous tunnels live only in DO memory (no D1 row). Authenticated tunnels persist in D1.
- KV provides O(1) subdomain→tunnel lookup instead of querying D1
- Rate limits: 1,000 req/hour per tunnel, 200 req/min per IP (anon), 5,000 req/hour per user
- Scheduled cron (0 2 * * *) cleans up stale tunnels daily
- Tests run sequentially due to shared wrangler state
- CI enforces 75% line coverage, 70% branch coverage, 75% function coverage

### Wire Message Validation

Incoming WebSocket messages from the CLI are validated with `clientMessageSchema.safeParse()` from `@workslocal/shared` in `src/tunnel/durable-object.ts` before the `switch (msg.type)` dispatch. Invalid messages are rejected with an `INVALID_MESSAGE` error sent back to the client — they never reach the handler functions.

Never use `JSON.parse(msg) as WireXxx` — always go through the schema.

### Secrets

All secrets (CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY) are set via `wrangler secret put` and must **not** be added to `wrangler.toml`. See `.env.example` for the full list.
