# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Shared test utilities for the monorepo. Provides fixtures, mocks, and helpers used by other packages' test suites.

## Commands

```bash
pnpm build                    # tsup → dual CJS+ESM with .d.ts
pnpm typecheck                # tsc --noEmit
```

## Exports

- **Fixtures**: `makeHttpRequest()`, `makeTunnelCreated()` — create minimal test message objects with optional overrides
- **Mocks**: `createMockLogger()` — returns a WLLogger with all methods stubbed via `vi.fn()`
- **HTTP helpers**: `getRandomPort()`, `createTestHttpServer()` — spawn disposable HTTP servers for integration tests
- **Timing**: `delay(ms)` — promise-based sleep

Peer dependency on `vitest >=2.0.0` (for vi.fn() in mocks).
