# New Component

Create a new React component for the WorksLocal landing page. The component name is `$ARGUMENTS`.

## Steps

1. **Read existing components for style.** Before writing anything:
   - Read at least 3 existing section components in `apps/web/src/components/` (e.g., Hero.tsx, CatchMode.tsx, Inspector.tsx, Comparison.tsx, Architecture.tsx, DumbPipe.tsx).
   - Read `apps/web/src/app/page.tsx` to see the current section order and import pattern.
   - Read `apps/web/src/app/globals.css` to confirm available theme tokens.
   - Match the exact style — do not introduce new patterns.

2. **Create the component** at `apps/web/src/components/$ARGUMENTS.tsx`.

3. **Add the component** to `apps/web/src/app/page.tsx` at the position that makes sense contextually, or at the end before the last section if unclear.

---

## Component Template

```tsx
// Only add 'use client' if the component uses hooks (useState, useEffect, useRef, usePathname).
// Most landing page sections are server components — do NOT add 'use client' unless required.

const ComponentName = () => {
  return (
    <section className="bg-background px-4 py-12 md:px-6 md:py-24">
      <div className="mx-auto max-w-7xl">

        {/* Section label */}
        <p className="font-mono text-xs tracking-widest text-muted uppercase">
          Section Label
        </p>

        {/* Section heading */}
        <h2 className="mt-4 font-headline text-3xl font-bold tracking-tighter text-on-surface md:text-5xl">
          Section Title
        </h2>

        {/* Section description */}
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-on-surface-variant md:text-base">
          Description text goes here.
        </p>

        {/* Content area */}
        <div className="mt-12">
          {/* Section-specific content */}
        </div>

      </div>
    </section>
  );
};

export default ComponentName;
```

---

## Design Rules (MUST follow)

### Theme Tokens — use ONLY these

**Backgrounds:**
- `bg-background` — darkest (#060608), primary section background
- `bg-surface` — slightly lighter (#0d0d11), alternate sections or cards
- `bg-outline` — used as a 1px border wrapper (see outline-border pattern below)
- `bg-surface/80` with `backdrop-blur-md` — transparent overlay only for nav

**Text:**
- `text-on-surface` — primary text (#e4e4ec)
- `text-on-surface-variant` — body/description text
- `text-muted` — secondary/label text (#6e6e7a)
- `text-primary` — cyan accent (#22d3ee)
- `text-secondary` — green accent (#34d399)
- `text-error` — red (#f87171)
- `text-success` — green (#34d399)

**Borders:**
- `border-outline` — standard border color (#1a1a22)

Do NOT invent new color classes. If you need a color not listed above, check `globals.css` first.

### Typography

- `font-headline` — Space Grotesk, for all headings
- `font-mono` — JetBrains Mono, for code, labels, terminal output
- Default font (no class) — Inter, for body text
- `tracking-tighter` — headings
- `tracking-widest` — monospace labels
- `leading-relaxed` — body text paragraphs

### Icons — Material Symbols Outlined

```tsx
<span className="material-symbols-outlined text-primary">icon_name</span>
<span className="material-symbols-outlined text-3xl text-error">close</span>
<span className="material-symbols-outlined text-sm">check</span>
```

Size with text sizing classes (`text-sm`, `text-3xl`). Color with text color classes. Find icon names at fonts.google.com/icons (use the outlined style).

### Sharp Corners

All corners are sharp by default (`--radius: 0px` in theme). Do NOT use `rounded-*` classes. The only exception is `rounded-full` for circular elements (pills, avatars).

### Layout

**Section wrapper:** Always `<section>` with background + padding.
```tsx
<section className="bg-background px-4 py-12 md:px-6 md:py-24">
```

**Container:** Always centered with max-width.
```tsx
<div className="mx-auto max-w-7xl">   {/* wide sections */}
<div className="mx-auto max-w-4xl">   {/* narrow/focused sections */}
```

**Grids:**
```tsx
className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-16"   {/* two-column */}
className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-8"    {/* three-column */}
```

**Alternating backgrounds:** Sections alternate between `bg-background` and `bg-surface` for visual rhythm. Check the surrounding sections in page.tsx and use the opposite.

### Outline-Border Pattern (for cards/panels)

Instead of `border border-outline`, existing components use a wrapper technique:
```tsx
<div className="bg-outline p-1">
  <div className="bg-background p-6">
    {/* Card content — creates a 1px outline effect */}
  </div>
</div>
```

### Terminal/Code Blocks

```tsx
<pre className="overflow-x-auto bg-surface p-4 font-mono text-sm text-on-surface">
{`$ workslocal http 3000
✔ Tunnel ready: https://myapp.workslocal.exposed`}
</pre>
```

### Links & Hover States

```tsx
<a className="text-primary transition-colors hover:text-on-surface">Link text</a>
```

All interactive elements must have `transition-colors` and a hover state.

### Responsive Breakpoints

- No prefix = mobile (default)
- `sm:` = 640px+
- `md:` = 768px+ (primary breakpoint for most layout changes)
- `lg:` = 1024px+

### Props

Landing page sections are **standalone with no props**. Do not add a props interface unless the component genuinely needs external data. If the component needs client-side interactivity (useState, useEffect, event handlers), add `'use client';` at the top.

### Export

```tsx
const ComponentName = () => { ... };
export default ComponentName;
```

Named const + default export. Not `export default function`.

---

## After Creating

1. Add the import and component to `apps/web/src/app/page.tsx`:
   ```tsx
   import ComponentName from '@/components/ComponentName';
   ```
   Place it in the `<main>` section order where it fits contextually.

2. Verify the section alternates background correctly with its neighbors (`bg-background` vs `bg-surface`).

3. Check that no new design tokens, color values, or utility classes were introduced that don't exist in `globals.css`.
