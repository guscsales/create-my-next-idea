# UI conventions

The web-app UI is React 19 + Next.js 16 App Router + Tailwind CSS 4 + shadcn/ui, with shared components in `@repo/ui` (`packages/ui`). React Server Components by default — add `'use client'` only when needed.

## `@repo/ui`: core-components vs app-components

- **`core-components/`** — atomic shadcn/ui primitives (button, input, dialog, select, …). New shadcn components are installed here. Do not put composed components here. Import: `@repo/ui/core-components/button`.
- **`app-components/`** — composed components reused across the app (`app-page-header`, `app-page-content`, `app-sidebar`, `data-table`, `ability-provider`, `nav-*`). These combine core primitives into higher-level building blocks. Import: `@repo/ui/app-components/app-sidebar`.
- **`hooks/`** — shared hooks (`use-mobile`). Import: `@repo/ui/hooks/use-mobile`.
- **`providers/`** — e.g. `query-provider`. **`contexts/`**, **`fonts.ts`**, **`motion-variants.ts`**, **`utils.ts`** (`cn`) also live at the package root. Import: `@repo/ui/utils`, `@repo/ui/providers/query-provider`.

## `buttonVariants()` over `asChild` + `Slot`

Do **not** use `asChild` with `Slot` on components like `Button` — it triggers `React.Children.only` errors. Instead use the exported variant function directly on the target element:

```tsx
<Link className={cn(buttonVariants({ size: 'sm' }))}>…</Link>
```

## Mobile-first (non-negotiable)

Every UI change ships mobile-friendly. Default (unprefixed) styles must work at the smallest breakpoint (~360px wide); `sm:` / `md:` / `lg:` progressively enhance for larger screens. Before declaring a UI task done, check at mobile width: nothing overflows horizontally, tap targets are ≥44px, sticky elements don't cover the active interaction, and any new menu/drawer/dialog opens and dismisses correctly. A desktop-only check is not sufficient.

## Interactive elements

All clickable/interactive elements need `cursor-pointer` **and** a hover state (`hover:bg-*`, `hover:opacity-*`, …). Applies to buttons, links, accordion triggers, cards, and anything with an `onClick` or navigation behavior.

## Framer Motion (motion)

- All animated properties (opacity, y, scale, …) run **simultaneously** in a single transition — never sequentially.
- Avoid `filter: 'blur()'` in motion variants — it causes sequential rendering. Prefer simple `opacity` + `y` with a single easing curve.
- Add `as const` to cubic-bezier arrays to satisfy TypeScript.
- Never mix CSS `hover:translate-y` with Framer Motion `y` — use `whileHover={{ y: -4 }}` instead; CSS transforms conflict with Motion's transform management.

## Staggered list animations

Whenever rendering a list of stacked elements (cards, accordion items, grid items), use staggered entrance animations. Reuse the shared variants from `@repo/ui/motion-variants`:

- `staggerContainer` — `staggerChildren: 0.1` on the container.
- `fadeUp` — on each item.

Items should appear one after another, not all at once.

## Alignment & visual polish

Treat alignment, spacing, and variant consistency as part of the work, not a follow-up pass.

- When placing a control next to a form field (e.g. a remove/trash button beside an input), align it to the field's bottom edge with `flex items-end` — not hand-tuned `mt-*` offsets, which drift when the label/input height changes.
- Match icon-button sizing/variants to existing patterns in the codebase (e.g. the `destructive-light` + `icon-sm` pairing used for row-remove actions) so similar interactions look identical across the admin.

## Date formatting in the UI

Always use `date-fns`. For relative timestamps, pull the active locale via `useDateLocale()` (`@/app/admin/_i18n/use-date-locale`) and pass it to date-fns (`formatDistance(date, now, { locale })`). Never `toLocaleDateString()` or manual formatting.

## Copy

No hardcoded user-facing strings — see the Internationalization section of [`PATTERNS.md`](PATTERNS.md).
