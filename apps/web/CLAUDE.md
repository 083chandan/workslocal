# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Next.js marketing and documentation site for WorksLocal, deployed to Vercel at workslocal.dev.

## Commands

```bash
pnpm dev                      # Next.js dev with Turbopack on port 3001
pnpm build                    # next build (standalone output)
pnpm start                    # Serve production build
pnpm typecheck                # tsc --noEmit
pnpm clean                    # rm -rf .next out
```

## Architecture

- **App Router**: All pages under `src/app/` (no pages/ directory)
- **Layout**: `src/app/layout.tsx` — root layout with NavHeader + Footer
- **Home**: `src/app/page.tsx` — landing page sections (Hero, CurrentProblem, Inspector, CatchMode, Comparison, Architecture, DumbPipe)
- **Docs**: `src/app/docs/` — documentation pages with sidebar layout (`docs/layout.tsx` + DocsSidebar)
- **Components**: `src/components/` — page sections and shared UI
- **UI primitives**: `src/components/ui/` — shadcn/ui components (button, input, separator, sheet, sidebar, tooltip, skeleton)

### Key Patterns

- shadcn/ui with Radix primitives. Config at `components.json`. Add components via `npx shadcn@latest add <component>`.
- Tailwind CSS v4 with `cn()` utility for class merging (from `src/lib/utils.ts`)
- Fonts: Space Grotesk (headings), Inter (body), JetBrains Mono (code) — loaded via `next/font/google`
- SEO: JSON-LD structured data (Organization, SoftwareApplication, FAQ), OG image generation (`opengraph-image.tsx`), sitemap (`sitemap.ts`)
- `@workslocal/shared` is transpiled via `next.config.ts` (`transpilePackages`)
- Path alias: `@/*` maps to `src/*`
- React Server Components enabled. `explicit-function-return-type` rule is OFF for this app.
