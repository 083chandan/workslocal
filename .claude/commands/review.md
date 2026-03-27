# Code Review

Review the current changes (staged + unstaged) against the project's established patterns. If a PR number or branch is provided as `$ARGUMENTS`, review that instead.

## Steps

1. **Gather the diff.** Run `git diff HEAD` to see all uncommitted changes. If `$ARGUMENTS` contains a PR number (e.g. `#42` or just `42`), run `gh pr diff $ARGUMENTS` instead. If it names a branch, run `git diff main...$ARGUMENTS`.

2. **For each changed file**, read enough surrounding context (±30 lines around each hunk) to understand what the change does. Read the full file if the hunk is ambiguous.

3. **Check every category below.** Only report actual issues — do not praise code or note things that look fine.

---

## Review Categories

### Security

- **Secrets in code**: Hardcoded API keys, tokens, passwords, or connection strings. Check for `.env` values committed or template strings containing real credentials.
- **SQL injection in D1 queries**: All D1 queries MUST use Drizzle ORM operators (`eq()`, `and()`, `or()`, `lt()`, `isNull()`) — never raw SQL string concatenation. Queries go through `relay/cloudflare/src/db/queries.ts`. If you see `db.run()` or `db.exec()` with template literals or string concatenation, flag it.
- **XSS via subdomains**: Subdomains are user-controlled input. Any place a subdomain appears in HTML output, URLs, or response headers must be validated against `SUBDOMAIN_REGEX` from `packages/shared/src/constants.ts` (lowercase alphanumeric + hyphens, 1-50 chars). The `subdomainSchema` Zod schema in `packages/shared/src/schemas/base.ts` handles this.
- **Missing auth checks**: Authenticated API routes (`/api/v1/*`) in `relay/cloudflare/src/routes/` must call `authenticateRequest()` from `relay/cloudflare/src/auth.ts` and check `result.authenticated` + `result.userId` before proceeding. Anonymous access should only be allowed for tunnel creation and health endpoints.
- **Missing rate limiting**: Public-facing endpoints and tunnel request handlers should apply rate limits via `checkRateLimit()` from `relay/cloudflare/src/rate-limit.ts`.

### Wire Protocol Consistency

- **snake_case in messages**: All WebSocket message fields use snake_case (e.g. `tunnel_id`, `request_id`, `status_code`, `public_url`). Types are in `packages/shared/src/types/ws.ts` and `ws-passthrough.ts`. If new message fields are added, they must be snake_case.
- **Zod validation on inputs**: All incoming WebSocket messages must be validated with `clientMessageSchema.safeParse()` from `packages/shared/src/schemas/ws.ts`. All REST API inputs must use Zod schemas from `packages/shared/src/schemas/`. Never trust raw JSON — always `.safeParse()` first.
- **base64 encoding for bodies**: HTTP request/response bodies in the wire protocol are base64-encoded strings (`body` field in `HttpRequestMessage` and `HttpResponseMessage`). WebSocket frame data is also base64 (`data` field in `WsFrameMessage`). If new message types carry binary data, they must use base64.
- **Schema consistency**: If a new message type is added to `packages/shared/src/types/ws.ts`, there must be a corresponding Zod schema in `packages/shared/src/schemas/ws.ts` and it must be added to the discriminated union (`clientMessageSchema` or `serverMessageSchema`).

### Error Handling

- **AppError usage**: All application errors must use `AppError` from `packages/shared/src/errors.ts` with a code from the `ErrorCode` enum. Never throw raw `Error` objects in relay or client code. Use `AppError.isAppError(err)` for type guards in catch blocks.
- **Graceful degradation**: The relay should return proper HTTP error responses (502, 504) when tunnels are unavailable or clients disconnect — never crash or return unhandled promise rejections. Check that async handlers have try/catch and that WebSocket error events are handled.
- **Timeout handling**: HTTP requests forwarded through tunnels should have timeout handling. Check that pending requests in Durable Objects have cleanup/timeout logic. The relay uses 30s heartbeat intervals (`HEARTBEAT_INTERVAL_MS` from shared constants).
- **Error serialization**: AppError has a `toJSON()` method returning `{ ok: false, error: { code, message } }`. API responses should use this format. WebSocket error messages should use the `ErrorMessage` type with `code` from `ErrorCode`.

### Testing

- **New code has tests**: Any new function, handler, or module in `packages/shared`, `packages/client`, or `relay/cloudflare` should have a corresponding test in `__tests__/`. Test files follow the pattern `__tests__/<module>.test.ts`.
- **Edge cases**: Tests should cover error paths, not just happy paths. For Zod schemas, test invalid inputs. For auth, test missing/malformed tokens. For rate limiting, test at-limit and over-limit.
- **Integration tests for relay**: Changes to relay request handling, tunnel lifecycle, or API routes should have integration tests in `relay/cloudflare/__tests__/integration/`. Integration tests use `vitest.integration.config.ts` with 60s timeout.
- **Test utilities**: Use helpers from `packages/test-utils` — `makeHttpRequest()`, `makeTunnelCreated()`, `createMockLogger()`, `createTestHttpServer()`, `getRandomPort()`. Don't reinvent these in individual test files.
- **Coverage thresholds**: shared requires 90% lines/90% functions/85% branches. client requires 80%/80%/75%. relay requires 75%/75%/70%. New code must not drop coverage below these.

### Monorepo Hygiene

- **Workspace deps**: Internal package dependencies must use `workspace:*` protocol (e.g. `"@workslocal/shared": "workspace:*"`). Check both `dependencies` and `devDependencies` in any modified `package.json`.
- **No duplicate devDependencies**: Shared dev tooling (vitest, typescript, tsup, eslint, prettier) lives in the root `package.json`. Individual packages should NOT duplicate these unless they need a different version.
- **Correct import paths**: Code must import from package names (`@workslocal/shared`, `@workslocal/client`, `@workslocal/test-utils`), never from relative paths crossing package boundaries (e.g. `../../packages/shared/src/`).
- **Export consistency**: If a new public function/type is added to a package's `src/`, it must be re-exported from the package's `src/index.ts` barrel file.

---

## Output Format

For each issue found, output:

```
### [CATEGORY] Brief title

**File:** `path/to/file.ts:LINE`

**Issue:** Description of what's wrong and why it matters.

**Fix:**
\`\`\`typescript
// suggested code fix
\`\`\`
```

Group issues by category. At the end, provide a summary count: `Found N issues: X security, Y protocol, Z error-handling, W testing, V hygiene`.

If no issues are found in a category, skip it entirely. If no issues at all, say "No issues found."

## What to Ignore

- Formatting issues (Prettier handles it)
- Import ordering (ESLint handles it)
- Missing JSDoc/comments (not required by this project)
- Type annotation style preferences
