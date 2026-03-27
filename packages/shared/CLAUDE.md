# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Shared library used by all other packages. Contains types, Zod validation schemas, constants, error codes, and a logger interface. Pure library with no side effects.

## Commands

```bash
pnpm build                    # tsup → dual CJS+ESM with .d.ts
pnpm test                     # vitest
pnpm typecheck                # tsc --noEmit (uses tsconfig.check.json)
```

## Architecture

- **Types**: `src/types/` — domain types organized by concern (user, tunnel, auth, api, ws, ws-passthrough)
- **Schemas**: `src/schemas/` — Zod schemas for request/response validation (createTunnel, apiKey, tunnelConfig, WS messages)
- **Constants**: `src/constants.ts` — tunnel domains, limits (MAX_TUNNELS_PER_USER), intervals (HEARTBEAT_INTERVAL_MS), TTLs, regex patterns
- **Errors**: `src/errors.ts` — error codes enum mapping to HTTP status codes + user messages, AppError class
- **Logger**: `src/logger.ts` — WLLogger interface with `silentLogger` and `createConsoleLogger` implementations. Each consumer provides its own logger.
- **Utils**: `src/utils/index.ts` — validateSubdomain, generateRandomSubdomain, formatPublicUrl, parseHostHeader, isValidTunnelDomain, getDefaultDomain

### Key Patterns

- All exports go through `src/index.ts` barrel file
- Zod schemas are the source of truth for **runtime** message validation — both client→server (`clientMessageSchema`) and server→client (`serverMessageSchema`) are enforced at parse time, not just typed
- Adding a new message type: add schema to `src/schemas/ws.ts`, add to the appropriate discriminated union, export from `schemas/index.ts` and `index.ts`
- WLLogger is a dependency injection interface — consumers pass their own logger to avoid coupling
- Constants like TUNNEL_DOMAINS define the set of valid domains (workslocal.exposed, workslocal.io, workslocal.run)
- CI enforces 90% line coverage, 85% branch coverage, 90% function coverage
