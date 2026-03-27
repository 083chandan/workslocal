# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

The CLI is the main user-facing entry point for WorksLocal. Published to npm as `workslocal`. Built with Commander.js.

## Commands

```bash
pnpm dev                      # Run CLI directly via tsx (uses local relay if WORKSLOCAL_SERVER_URL set)
pnpm build                    # Build with tsup + copy inspector dist into dist/inspector/
pnpm test                     # Run tests (vitest, passWithNoTests)
pnpm typecheck                # tsc --noEmit
pnpm lint                     # eslint src/
```

To develop against the local relay: run from monorepo root with `pnpm dev:cli` (sets `WORKSLOCAL_SERVER_URL=ws://localhost:8787/ws`).

## Architecture

- **Entry**: `src/index.ts` — Commander program definition with 8 subcommands
- **Commands**: `src/commands/` — one file per command (http, catch, login, logout, whoami, list, status, stop)
- **Lib**: `src/lib/` — display helpers, logger setup, API client
- **Utils**: `src/utils/` — config management (`~/.workslocal/config.json`), inspector path resolution

### Key Patterns

- Creates a `TunnelClient` from `@workslocal/client` for all tunnel operations
- The CLI bundles `@workslocal/client` and `@workslocal/shared` into the dist (not external)
- External runtime deps (chalk, commander, ora, ws) are NOT bundled
- On build, inspector's compiled React app is copied into `dist/inspector/` so the CLI can serve it at localhost:4040
- User config (session token, email) persists at `~/.workslocal/config.json`
- Default server URL: `wss://api.workslocal.dev/ws` (override with `WORKSLOCAL_SERVER_URL` env var)

### Build Details

tsup config: ESM-only, target node20, shebang added to output, CLI_VERSION injected from package.json.
