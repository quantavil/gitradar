# Project Agent (AGENT.md)

## Project Overview

- **GitRadar**: trending GitHub repository discovery with AI highlights on the reader's own key. Svelte 5 runes, Vite+ (`vp`: Vite, Vitest, Oxlint, Oxfmt), TypeScript 7, plain CSS, `idb-keyval`, Bun. No server.
- **Data**: `https://quantavil.github.io/trendshift/data/{daily|weekly|monthly|yearly}/{tf}-{lang}.json`. Each file is a newest-first archive of 25-repo reports; `period_key` is `2026-10-18`, `2026-W42`, `2026-M10` or `2026`.

## Architecture (`src/lib`)

- `types.ts`, `repo-schema.ts`: shared types and validation (`normalizeRepo` keeps `period_key`).
- `client.ts`: fetches and caches one archive per (timeframe, language).
- `feed.svelte.ts`: timeframe/language/sort, the reports on screen, date jump, timeline range and its roll-up.
- `triage.svelte.ts`: saved and hidden entries (IndexedDB + BroadcastChannel), undo, JSON export/import, theme. `actions.ts` wraps it with toasts.
- `ai/`: `providers.ts` (model list, key check, one request, for OpenRouter and Gemini), `picks.ts` (prompt and answer), `settings.svelte.ts` (`gr:ai`).
- `highlight.svelte.ts`, `scope.ts`: what one press of Highlight looks at, its marks and cache.
- `selection.svelte.ts`, `gestures.ts`, `RowList.svelte`: swipe, drag select, long press, menu and keys for every list.
- `format.ts`, `collection.ts`: pure helpers. `toast.svelte.ts`: the one toast; `motion.ts`: reduced motion and view transitions. `storage.ts`: every localStorage read and write. `near-end.ts`: scroll paging. `test-repo.ts`: the one repo builder for tests.
- UI: `App.svelte`, `Header`, `FeedView`, `Timeline`, `RepoRow` (every list), `HighlightButton`, `SelectionBar`, `LibraryView` (Saved and Hidden), `SettingsView`, `AiSettings`, `Select` (the only dropdown), `ConfirmDialog`, `Toast`, `Icon`.

## Rules

- Only three shortcuts exist: S save, D hide, O open (plus arrows, Space and Esc). No keyboard hints in the UI.
- No save or hide buttons on rows. The one primary button is Highlight.
- Every filter uses `Select.svelte`; no native `<select>` comes back. Its popup is a `[role="listbox"]`, and the key handlers ignore keys while a dialog, listbox or popover is open.
- No virtualization library: rows use `content-visibility: auto` and older reports load through an `IntersectionObserver` sentinel.
- `data-theme` on `<html>` is `system` or a named theme (`THEMES` in `types.ts`); `index.html` sets it before paint, so a new theme needs its token block in `app.css`, its entry in `THEMES` and its id in the `index.html` list. Light and dark differ only in `color-scheme`; `light-dark()` does the rest.
- Swipe writes CSS variables straight to the DOM in a `requestAnimationFrame` (`gestures.ts`); never route pointer-move through `$state`. Commit is distance >= clamp(56, 20% width, 88) or a flick.
- Reassign `$state` Maps and Sets; mutating them in place does not notify `$derived`.
- The API key stays in `localStorage`, goes only to its provider and never into an export. A new host needs adding to the CSP in `index.html`.
- Storage names are older than the UI and must not change: `rr:prefs`, IndexedDB `repo-radar`/`entries` with keys `saved` and `seen`, backup format `{version: 1, saved, seen}`.
- A bulk hide never removes a saved repo.
- TypeScript 7 reads `.svelte` files through `@sveltejs/ts-content-mapper`; `svelte-check` is the type check (`vp check` cannot run the mapper).
- Verify with `bun run verify` (type check, unit tests, build); `bunx vp check` runs format and lint.
