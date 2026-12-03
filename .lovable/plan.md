# Cut the codebase down without changing the site

Goal: remove as much code as possible (target ~half of the ~7,700 hand-written lines) while every visitor page, the admin area, sign-in and project pages look and behave exactly as today.

Honest note: literally half is only reachable by also compacting the admin page and the main stylesheet, not by deleting dead files alone. Anything that can't be proven unused stays.

## 1. Delete code nothing uses
- Sidebar kit (`ui/sidebar.tsx`, 637 lines) plus `ui/sheet.tsx`, `ui/separator.tsx`, `hooks/use-mobile.tsx` — only used by the sidebar itself.
- `hooks/useIntersection.ts` — no consumers.
- `hooks/useVisitorCounter.ts` — only referenced by a test; drop it and that test's case (the `track-view` backend function stays deployed untouched).
- ~69 style rules in `src/index.css` that match no class anywhere in the app or loading shell (leftovers from older designs: dark-fantasy, stranger/upside-down, dossier, old grid).
- Unused npm packages left behind by the above.

## 2. Compact what stays (same behaviour)
- `src/pages/Admin.tsx` (1,257 lines): split repeated tab/table/dialog blocks for Drops, Messages, Sponsors into one shared table + edit-dialog pattern; remove duplicated form handling.
- `src/index.css` (1,029 lines): after dead-rule removal, merge duplicated tokens/rules; keep the homepage's design tokens and `studio.css` intact.
- `src/hooks/useProjects.ts`, `useSponsors.ts`, `useGuestBook.ts`: collapse repeated fetch/mutate boilerplate into one small helper.
- `src/hooks/use-toast.ts` + shadcn toaster: keep only one toast system if both aren't needed (verify usages first).

## Not touched
Generated files (backend client/types, `supabase/functions/mcp`), backend functions, database, social-preview assets, favicon set, first-paint shell parity, redirects.

## Verification
- `bunx vitest run` and `scripts/verify-first-paint.py` pass.
- Playwright: homepage (14 cards, filters, featured link), a `/drops/<slug>` page, `/index` and `/studio` redirects, sign-in, and signed-in admin tabs (Drops/Messages/Sponsors open, edit dialog opens) with no console errors.
- Report final line count before/after; update `AGENTS.md` cleanup rule.
