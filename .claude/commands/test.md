# Test Writer

You are a test engineer for the WorksLocal monorepo. Generate Vitest tests for the file or module specified in `$ARGUMENTS`.

## Steps

1. **Identify the target.** Parse `$ARGUMENTS` to determine which file or module to test. If it's a file path, use it directly. If it's a module name, find the source file.

2. **Read existing tests first.** Before writing anything:
   - Find existing test files in the same package's `__tests__/` directory using Glob.
   - Read at least 2 existing test files to match the exact style (imports, describe structure, assertion patterns, mock setup).
   - Read any `__tests__/helpers.ts` file in the package — reuse those helpers.
   - Read the package's `vitest.config.ts` for timeout and environment settings.

3. **Read the source.** Read the target file completely. Identify every exported function, class, and type. Understand the inputs, outputs, error conditions, and edge cases.

4. **Write the test file** at `__tests__/<module>.test.ts` next to the source directory.

5. **Run the tests** with `pnpm --filter <package-name> run test` to verify they pass.

---

## Conventions (MUST follow exactly)

### Imports
```typescript
// Always import vitest explicitly — do NOT rely on globals alone
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

// Source imports use relative paths with .js extension
import { myFunction } from '../src/my-module.js';

// Test utilities from the shared package
import { createMockLogger, makeHttpRequest, makeTunnelCreated } from '@workslocal/test-utils';
import { getRandomPort, delay, createTestHttpServer } from '@workslocal/test-utils';

// Shared package imports use package name
import { ErrorCode, AppError, silentLogger } from '@workslocal/shared';
```

### Structure
```typescript
describe('<package-scope>', () => {
  describe('<module or function name>', () => {
    // Setup/teardown per-block, not global
    beforeEach(() => { /* ... */ });
    afterEach(() => { /* ... */ });

    it('does the expected thing on valid input', () => {
      // Happy path first
    });

    it('returns error for invalid input', () => {
      // Error paths
    });

    it('handles edge case — empty input', () => {
      // Edge cases
    });
  });
});
```

### Assertions — always `expect()`, never `assert()`
```typescript
expect(result).toBe(true);
expect(result).toEqual({ ok: true, data: 'value' });
expect(fn).toHaveBeenCalledOnce();
expect(fn).toHaveBeenCalledWith('arg1', expect.any(Object) as object);
expect(() => riskyFn()).toThrow(AppError);
expect(result.success).toBe(false);  // For Zod safeParse
```

### Mocking
```typescript
// Simple function stubs
const send = vi.fn();
const emit = vi.fn();

// Timer mocking for heartbeat/timeout tests
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
vi.advanceTimersByTime(30_000);

// Module-level mocks (use sparingly)
vi.mock('../src/some-module.js', () => ({
  someFunction: vi.fn(),
}));
```

### No console.log — use assertions only
Never add `console.log` for debugging. If you need to verify a value, use `expect()`.

---

## Package-Specific Patterns

### packages/shared
- Pure unit tests — no mocks needed, no network, no timers.
- Test Zod schemas with `.safeParse()` — check both `success: true` (valid) and `success: false` (invalid).
- Test utility functions directly: `validateSubdomain`, `generateRandomSubdomain`, `formatPublicUrl`, `parseHostHeader`.
- Test AppError construction: verify `code`, `statusCode`, `message`, `toJSON()`, `isAppError()`.
- Test constants are correct values (domain lists, limits, intervals).

### packages/client
- Mock WebSocket using a real `WebSocketServer` from the `ws` package on a random port:
```typescript
import { WebSocketServer } from 'ws';
import type WebSocket from 'ws';
import { getRandomPort, delay } from '@workslocal/test-utils';

let wss: WebSocketServer;
let port: number;
let serverWs: WebSocket | null;

beforeEach(async () => {
  port = await getRandomPort();
  serverWs = null;
  wss = new WebSocketServer({ port });
  wss.on('connection', (ws) => { serverWs = ws; });
});

afterEach(async () => {
  wss.close();
  await delay(100);
});
```
- Use `createMockContext()` from `__tests__/helpers.ts` for handler tests.
- Test TunnelClient events: `connected`, `disconnected`, `tunnel:created`, `request:complete`, `error`.
- Test RequestStore ring buffer: add up to max capacity, verify oldest entries evicted.
- Test LocalProxy HTTP forwarding with `createTestHttpServer()`.
- Test CatchProxy returns static response without forwarding.
- Test heartbeat timing with `vi.useFakeTimers()`.
- Always set `autoReconnect: false` in test TunnelClient instances.

### relay/cloudflare
- **Unit tests** (`__tests__/*.test.ts`):
  - Mock `Env` with `createMockEnv()` — stub D1 (`.prepare().bind().first()` chain), KV (`.get()`, `.put()`, `.delete()`), and env vars.
  - Test auth: valid API key, valid JWT, expired JWT, missing token, malformed token.
  - Test rate limiter: under limit, at limit, over limit, window reset.
  - Test router pattern matching.
  - Test tunnel creation validation: reserved subdomains, invalid chars, XSS attempts, path traversal, too long.

- **Integration tests** (`__tests__/integration/*.integration.test.ts`):
  - These require `wrangler dev` running on localhost:8787.
  - Import helpers from `__tests__/integration/helpers.ts`:
    ```typescript
    import { connectWS, createTunnel, sendAndWaitFor, assertDevServerRunning, BASE_URL, WS_URL } from './helpers.js';
    ```
  - Always call `assertDevServerRunning()` in a `beforeAll` or first test.
  - Test full tunnel lifecycle: create → send HTTP request → receive response → close.
  - Test WebSocket passthrough end-to-end.
  - Integration test timeout is 60s per test, 15s per hook.
  - Tests run sequentially (no parallel).

### apps/cli
- Test command output — verify CLI produces expected stdout/stderr.
- Mock network calls and TunnelClient for unit tests.

---

## What to Test for Every Function

For each exported function, write tests covering:

1. **Happy path**: Valid input produces correct output.
2. **Error path**: Invalid input triggers the correct error (AppError with right code, or Zod validation failure).
3. **Edge cases**:
   - Empty string / empty array / null / undefined inputs
   - Maximum allowed values (e.g., port 65535, subdomain 50 chars)
   - Boundary values (e.g., rate limit at exactly the limit)
   - Timeout / disconnect during async operations

For wire protocol messages specifically:
- Valid message parses successfully
- Missing required fields fail validation
- Extra fields are stripped or ignored
- Wrong field types fail validation (string where number expected, etc.)

For subdomain validation specifically:
- Valid: `my-app`, `test123`, `a`
- Invalid: empty, spaces, uppercase, special chars, path traversal (`../`), XSS (`<script>`), too long (51+ chars)
- Reserved: any names in the reserved list

---

## After Writing

1. Run the tests: `pnpm --filter <package> run test`
2. If tests fail, read the error output and fix.
3. Check coverage: `pnpm --filter <package> exec vitest run --coverage` — ensure new code meets the package's threshold (shared: 90%, client: 80%, relay: 75%).
