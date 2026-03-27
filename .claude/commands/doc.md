# Doc Writer

You are a technical writer for WorksLocal. Write or update documentation as described in `$ARGUMENTS`.

## Steps

1. **Understand the request.** Parse `$ARGUMENTS` to determine what documentation to write or update. Examples: a new docs page topic, a CLI command help update, a README section, or a package README.

2. **Read the source code first.** Before writing any documentation:
   - Read the actual implementation of the feature being documented.
   - Read `packages/shared/src/constants.ts` for authoritative values (limits, timeouts, domains).
   - Verify behavior by reading the code path — do not guess or assume.
   - If documenting a CLI command, read the command file in `apps/cli/src/commands/`.

3. **Read existing docs for style.** Read at least 2 existing docs in the same location to match voice, structure, and formatting exactly.

4. **Write the documentation** following the patterns below.

---

## Voice

- Developer-to-developer. No marketing fluff, no "simply", no "easily", no "just".
- Lead with the command or code, explain after.
- Include limitations honestly — document what doesn't work or isn't built yet.
- Show real terminal output from the source code, not hypothetical output.
- Use present tense ("creates a tunnel", not "will create a tunnel").
- Be specific about numbers — pull from `packages/shared/src/constants.ts`, not memory.

---

## Doc Locations & Patterns

### Website Docs Pages (`apps/web/src/app/docs/*/page.tsx`)

These are React components with inline JSX content (NOT markdown files).

```tsx
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page Title',
  description: 'One sentence describing this page for SEO.',
  alternates: { canonical: '/docs/page-slug' },
  openGraph: {
    title: 'Page Title | WorksLocal',
    description: 'Same one sentence.',
    url: '/docs/page-slug',
  },
};

const code = 'font-mono text-sm bg-surface-container px-1.5 py-0.5 text-primary';

export default function PageNamePage() {
  return (
    <article className="w-full px-4 py-6 md:px-8 md:py-8">
      <h1 className="font-headline text-3xl font-black text-on-surface">Page Title</h1>
      <p className="mt-2 font-mono text-sm tracking-wide text-muted">
        One-line description of what this page covers.
      </p>

      <hr className="my-8 border-outline" />

      <section className="space-y-4">
        <h2 className="font-headline text-2xl font-bold text-on-surface">Section Title</h2>
        <p className="leading-relaxed text-on-surface-variant">
          Explanation text with <code className={code}>inline code</code>.
        </p>
        <pre className="overflow-x-auto border border-outline bg-surface p-4 font-mono text-sm">
{`$ workslocal http 3000
✔ Tunnel ready: https://myapp.workslocal.exposed`}
        </pre>
      </section>

      {/* More sections follow the same pattern */}
    </article>
  );
}
```

**Tailwind class reference for docs:**
- h1: `font-headline text-3xl font-black text-on-surface`
- h2: `font-headline text-2xl font-bold text-on-surface`
- h3: `font-headline text-lg font-bold text-on-surface`
- h4: `font-headline text-base font-bold text-on-surface`
- Body text: `leading-relaxed text-on-surface-variant`
- Subtitle: `font-mono text-sm tracking-wide text-muted`
- Code inline: use the `code` constant defined at top of file
- Code block: `overflow-x-auto border border-outline bg-surface p-4 font-mono text-sm`
- Divider: `<hr className="my-8 border-outline" />`
- Links: `<Link href="/docs/..." className="text-primary transition-colors hover:text-on-surface">`
- Lists: `<ul className="list-disc space-y-2 pl-6 text-on-surface-variant">`
- Tables: `<div className="overflow-x-auto border border-outline"><table className="w-full font-mono text-sm">`

**When adding a new docs page:**
1. Create `apps/web/src/app/docs/<slug>/page.tsx`
2. Update the sidebar navigation array in `apps/web/src/components/DocsSidebar.tsx` — add an entry to the appropriate section with `{ title, href: '/docs/<slug>', icon: LucideIcon }`
3. Update the sitemap in `apps/web/src/app/sitemap.ts` if it exists

### CLI Help Text (`apps/cli/src/commands/*.ts`)

Commander.js auto-generates help from these methods:

```typescript
program
  .command('http')
  .description('Create a tunnel forwarding to localhost:<port>')
  .argument('<port>', 'Local port to forward to')
  .option('-n, --name <subdomain>', 'Custom subdomain (e.g., myapp)')
  .option('-d, --domain <domain>', 'Tunnel domain (default: workslocal.exposed)')
  .option('--verbose', 'Show debug-level logs')
  .action(httpCommand);
```

- `.description()` — one sentence, starts with a verb, no period
- `.argument()` — second arg is a short description
- `.option()` — short flag + long flag, description in parenthetical for defaults/examples
- No custom `.addHelpText()` or `.helpText()` — keep it auto-generated

### Root README.md

Structure:
1. Centered logo/title header
2. Quick Start (one command)
3. Features (bullet list with code examples)
4. Why WorksLocal? (comparison table)
5. Commands (table: command | description)
6. Options (formatted flag list)
7. How It Works (ASCII diagram)
8. Contributing
9. License

When updating the README, preserve the existing structure. Only modify sections relevant to the change.

### Package READMEs (`packages/*/README.md`)

Currently none exist. If asked to create one:
- Keep it short — these are internal packages
- Document: what it exports, how to import it, basic usage example
- Link to the main README for project context

---

## Content Requirements

Every docs page or section must include:

1. **What it does** — one sentence at the top
2. **How to use it** — commands with realistic terminal output
3. **How it works internally** — brief explanation for advanced users (reference the architecture: CLI → WebSocket → Cloudflare Worker → Durable Object)
4. **Limitations** — what doesn't work, what's planned, known issues. Be honest.

---

## Accuracy Rules

These are non-negotiable:

- **Check source before documenting.** Read the implementation. If a command accepts `--name`, verify it in the Commander setup, not from memory.
- **Pull constants from source.** Read `packages/shared/src/constants.ts` for:
  - `MAX_PAYLOAD_BYTES` (10 MB)
  - `MAX_TUNNELS_PER_USER` (5)
  - `MAX_TUNNELS_ANONYMOUS` (2)
  - `HEARTBEAT_INTERVAL_MS` (30,000)
  - `SUBDOMAIN_RESERVATION_MS` (30 min for anonymous)
  - `ANONYMOUS_TUNNEL_TTL_MS` (2 hours)
  - `STALE_THRESHOLD_DAYS` (30)
  - `MAX_REQUESTS_PER_TUNNEL` (1,000)
  - `TUNNEL_DOMAINS` (workslocal.exposed, workslocal.io, workslocal.run)
  - `RESERVED_SUBDOMAINS` (www, api, app, admin, etc.)
  If the constant value has changed since this list was written, use the value from the file.
- **Don't document planned features as shipped.** If a feature is in a TODO, issue, or commented-out code, say "Planned" or omit it.
- **Verify error messages.** Read `packages/shared/src/errors.ts` for the actual error codes and messages users will see.
