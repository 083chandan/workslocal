# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

React SPA for inspecting HTTP requests captured by WorksLocal tunnels. In production, the CLI serves the built inspector at `localhost:4040`. During development, Vite serves it at `localhost:4041` with API proxied to `localhost:4040`.

## Commands

```bash
pnpm dev                      # Vite dev server on port 4041
pnpm build                    # tsc --noEmit && vite build → dist/
pnpm test                     # vitest
pnpm typecheck                # tsc --noEmit
```

To develop the inspector UI, you need the CLI running (it provides the API at localhost:4040). Start `pnpm dev:cli` from root, then `pnpm dev:inspector`.

## Architecture

- **Entry**: `src/main.tsx` → `src/App.tsx`
- **Components**: `src/components/` — Header, RequestList, RequestDetail, Filters, JsonViewer, CopyAsCurl, EmptyState
- **Hooks**: `src/hooks/` — useRequests (SSE + fetch), useTunnelInfo (polling), useTheme (dark/light)
- **Lib**: `src/lib/` — curl generation, formatting helpers
- **Types**: `src/types.ts` — CapturedRequest, TunnelInfo, Filters

### Key Patterns

- Two-pane resizable layout using `react-resizable-panels` (35% list / 65% detail)
- Real-time request streaming via EventSource SSE (`/api/events`)
- Fetches stored requests from `/api/requests`, tunnel info from `/api/tunnel`
- Polls tunnel info every 5 seconds for connection status
- Dark mode via CSS variables, toggled in Header
- Path alias: `@/*` maps to `src/*`

### Styling

Tailwind CSS v4 with PostCSS. Custom theme colors defined as CSS variables. Uses `class-variance-authority` (CVA) for component variants.
