# Ship Checklist

Run the full pre-ship checklist before merging to main. Report results as a checklist.

## Steps

Run each check below **sequentially**. Do not skip checks even if earlier ones fail — run all of them so the developer sees the full picture.

### 1. Typecheck

Run:
```bash
pnpm typecheck
```

Report `✓ Typecheck` if exit code 0. Otherwise `✗ Typecheck` with the error output (first 30 lines if long).

### 2. Lint

Run:
```bash
pnpm lint
```

Report `✓ Lint` if exit code 0. Otherwise `✗ Lint` with the error output (first 30 lines if long).

### 3. Tests

Run:
```bash
pnpm test
```

Report `✓ Tests` if exit code 0. Otherwise `✗ Tests` with failed test names and the assertion errors.

### 4. Build

Run:
```bash
pnpm build
```

Report `✓ Build` if exit code 0. Otherwise `✗ Build` with the error output (first 30 lines if long).

### 5. Console.log audit

Search for `console.log` in production source files that should not have them:
- `packages/shared/src/` — excluding `logger.ts`
- `packages/client/src/`
- `relay/cloudflare/src/`

Exclude from the search:
- `**/__tests__/**` (test files can use console)
- `**/logger.ts`, `**/logger/*.ts` (loggers are allowed)
- `*.test.ts`, `*.spec.ts`

Use Grep to search. Report `✓ No stray console.log` if none found. Otherwise `✗ console.log found` with file paths and line numbers.

### 6. Hardcoded secrets

Search **all tracked files** (use `git ls-files` to get the list) for these patterns:
- `sk_live_` — Stripe live secret key
- `sk_test_` — Stripe test secret key
- `pk_live_` — Stripe live publishable key
- `wl_k_[a-zA-Z0-9]` — WorksLocal API key (real value, not the prefix constant `API_KEY_PREFIX = 'wl_k_'`)
- `password\s*[:=]\s*['"][^'"]+['"]` — hardcoded passwords (skip test fixtures and mock data)
- `AKIA[0-9A-Z]{16}` — AWS access key ID
- `ghp_[a-zA-Z0-9]{36}` — GitHub personal access token
- `CLOUDFLARE_API_TOKEN\s*[:=]\s*['"][^'"]+['"]` — Cloudflare API token value
- `CF_API_KEY\s*[:=]\s*['"][^'"]+['"]` — Cloudflare global API key value
- `cf_[a-zA-Z0-9]{37}` — Cloudflare token format
- `[0-9a-f]{37}` in wrangler.toml or .dev.vars — raw Cloudflare credentials (skip known IDs like D1 database IDs and KV namespace IDs already in wrangler.toml)

Exclude from the search:
- `pnpm-lock.yaml`
- `*.md` files (documentation may reference patterns)
- `**/__tests__/**` and `*.test.ts` (test fixtures with fake keys are fine)
- Lines that define the prefix constant itself (e.g., `API_KEY_PREFIX = 'wl_k_'`)
- `.github/workflows/*.yml` referencing `${{ secrets.* }}` (these are GitHub secret references, not actual values)

Report `✓ No hardcoded secrets` if none found. Otherwise `✗ Hardcoded secrets found` with file paths, line numbers, and the pattern matched. **Do NOT print the actual secret value in your output — just the pattern name and location.**

### 7. Clean working tree

Run:
```bash
git status --porcelain
```

Report `✓ Working tree clean` if output is empty. Otherwise `✗ Uncommitted changes` with the list of files. Distinguish between untracked, modified, and staged.

### 8. PR suggestion (only if all checks pass)

If **all 7 checks above pass**, generate a PR title and summary:

1. Run `git log main..HEAD --oneline` to see all commits on this branch.
2. Run `git diff main...HEAD --stat` to see changed files.
3. Run `git diff main...HEAD` to read the actual changes.

Then output:

```
## Ready to ship

**Suggested PR title:** <short title under 70 chars>

**Suggested PR body:**
## Summary
- <bullet 1>
- <bullet 2>
- <bullet 3>

## Test plan
- [ ] <test step 1>
- [ ] <test step 2>
```

If any checks failed, skip this step and instead output:

```
## Not ready to ship

Fix the issues above before merging. Re-run `/ship` when ready.
```

---

## Output Format

Always output in this format:

```
## Pre-ship Checklist

✓ Typecheck
✓ Lint
✗ Tests — 2 failed
  - packages/client: request-store.test.ts > evicts oldest entry — expected 999, got 1000
  - relay/cloudflare: auth.test.ts > rejects expired JWT — timeout after 30s
✓ Build
✓ No stray console.log
✓ No hardcoded secrets
✓ Working tree clean

## Not ready to ship

Fix the issues above before merging. Re-run `/ship` when ready.
```

Keep it scannable. No prose between checklist items. Details only on failures.
