# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Client library providing the tunnel SDK. Used by the CLI to establish WebSocket connections to the relay, forward HTTP traffic, capture requests, and serve the inspector.

## Commands

```bash
pnpm build                    # tsup → dual CJS+ESM with .d.ts (ws is external)
pnpm test                     # vitest (15s timeout)
pnpm typecheck                # tsc --noEmit
```

## Architecture

- **TunnelClient**: `src/tunnel-client.ts` — main class. Manages WebSocket connection, tunnel lifecycle, reconnection, and event emission.
- **LocalProxy**: `src/local-proxy.ts` — forwards HTTP requests from the relay to localhost and captures responses
- **CatchProxy**: `src/catch-proxy.ts` — returns static responses without forwarding (webhook catch mode)
- **RequestStore**: `src/request-store.ts` — ring buffer (max 1000 per tunnel) for captured request/response pairs
- **InspectorServer**: `src/inspector-server.ts` — HTTP server at localhost:4040 serving the inspector SPA + API endpoints (/api/requests, /api/events SSE, /api/tunnel)
- **Auth**: `src/auth.ts` — anonymous token + session credential management, persisted to ~/.workslocal/config.json
- **Heartbeat**: `src/connection/heartbeat.ts` — 30s ping/pong keepalive
- **Handlers**: `src/handlers/` — message handlers for HTTP forwarding and WebSocket passthrough
- **ClientContext**: `src/client-context.ts` — internal interface shared between components

### Key Patterns

- Component-based: LocalProxy, RequestStore, InspectorServer, CatchProxy are independent modules composed by TunnelClient
- Event emitter pattern: TunnelClient emits typed events (connected, tunnel:created, request:complete, error, disconnected)
- Auto-reconnect with exponential backoff (1s to 30s, max 10 attempts by default)
- `proxyOverride` option on TunnelClient enables catch mode by swapping in CatchProxy
- Anonymous tokens enable subdomain persistence across CLI restarts without authentication
- CI enforces 80% line coverage, 75% branch coverage, 80% function coverage

### Wire Message Validation

Messages from the relay are validated with `serverMessageSchema.safeParse()` in `src/handlers/message-handler.ts` before dispatch. The discriminated union provides full type narrowing in the `switch` statement — no `as` casts needed in case branches.

Never use `JSON.parse(raw) as ServerMessage` — always go through the schema.
