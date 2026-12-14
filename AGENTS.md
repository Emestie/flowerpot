# AGENTS.md - Flowerpot

## Project Overview

Flowerpot is an Electron-based desktop application (also available as a PWA) for monitoring Azure DevOps work items and pull requests. It tracks queries, sends desktop notifications on changes, and supports multiple accounts with English/Russian localization.

Tech stack: Electron 43, React 19, TypeScript, Vite 6, Zustand, Semantic UI React.

## Build & Dev Commands

- `npm run dev` - Start development mode with hot reload (Electron + Vite)
- `npm run web` - Start web version dev mode
- `npm run build` - Full build (main + preload + renderer)
- `npm run build:main` - Build Electron main process only
- `npm run build:preload` - Build preload script only
- `npm run build:renderer` - Build renderer (React app) only
- `npm run compile` - Build and package for Windows/macOS via electron-builder
- `npm run deploy-web` - Deploy web version to Firebase
- `npm run prettify` - Format code with Prettier

## Lint & Typecheck

- TypeScript checking is done via `vite-plugin-checker` during development
- Run `npm run build:renderer` to typecheck the renderer process
- Run `cd host/main && tsc` to typecheck the main process
- No ESLint config exists; Prettier is the primary formatter

## Code Style

- **TypeScript**: Strict mode enabled, target ES2022
- **JSX**: React JSX transform (react-jsx)
- **New files/folders**: kebab-case (e.g., `my-new-feature/`, `my-component.tsx`)
- **Components**: PascalCase functional components with React hooks
- **Interfaces**: PascalCase with `I` prefix (e.g., `IAccount`, `ISettings`)
- **Types/Enums**: PascalCase (e.g., `TView`, `Sections`)
- **Path aliases**: `/@/*` → `./src/*`, `#preload` → `./host/preload/src/index`

## Architecture

- `src/` - Renderer process (React app, components, views, state)
- `host/main/` - Electron main process (window management, IPC, store)
- `host/preload/` - Preload script exposing API to renderer via `#preload`
- `src/zustand/` - Zustand stores (app, data, settings, quick-search)
- `src/modules/api-client/` - Azure DevOps API client with loader pattern
- `src/helpers/Platform.ts` - Platform abstraction (Electron vs Web)
- `src/values/{en,ru}.ts` - Localization strings, use `s()` helper from `Strings.ts`
- `src/style/ui.css` - Base reset, CSS variables (light default), shared component classes, Semantic UI overrides
- `src/style/ui-dark.css` - Dark theme CSS variables and Semantic UI overrides under `.FlowerpotDarkTheme`
- `src/style/schemes/{name}.css` - Per-scheme CSS variable overrides + Semantic UI restyling

## Key Patterns

- State management: Zustand with custom `createLogger` middleware
- API calls: Modular loaders in `src/modules/api-client/`
- Platform-specific code: Implement `IPlatformClass` in `helpers/platforms/Electron.ts` or `Web.ts`
- Settings: Managed via `src/helpers/Settings.ts` and Zustand `settings` store
- Notifications: Handled in main process via IPC, renderer triggers via `#preload` API
- Right-click menus: `useContextMenu()` + `<ContextMenu controller>` from `src/ui/context-menu` (see below)

## Context Menus (rows and cards)

Work item and pull request rows/cards get their right-click menu from `src/ui/context-menu`
(`useContextMenu()` for the state, `<ContextMenu controller={...}>` for the portaled menu). It
replaced `react-contextmenu`, which was React 16-era and brought its own bugs.

Rules that matter:

- **One handler per row, not per cell.** `onContextMenu={menu.open}` sits on `<Table.Row>`; the
  six `.react-contextmenu-wrapper` divs per row are gone. `Status` opens its own menu and calls
  `stopPropagation()`, so right-clicking the status cell does not also open the row menu.
- **Outside clicks are detected with a capture-phase listener on `document`.** Handlers inside the
  list call `stopPropagation()`; a bubble-phase listener would never fire and the menu would stay
  open when clicking another row (the old library's `holdToDisplay` did exactly that).
- **`menu.open` always replaces the position**, so right-clicking the same row twice moves the menu
  instead of closing it.
- **`menu.openAt({x, y})`** anchors the menu under an element — the cards' "⋯" button uses it.
- The menu also closes on scroll (capture, so nested scrollers count), resize, Escape, window
  `blur`, an outside right click, and after any item click.
- Placement is computed in a layout effect (flip to the other side near an edge, capped height when
  it cannot fit), so the menu never paints at the old position.

Covered by `src/__tests__/context-menu.test.tsx`.

## Permawatch Block

The Permawatch block is a pseudo query (`___permawatch_<accountId>`) built from
`settings.lists.permawatch` instead of a service query, so it has no refresh cycle of its own to
rely on: `useQueryLoader` compares `permawatchMembershipKey()` between renders and, when the list
changes, calls `syncPermawatchQuery()` (drops what left the list, reuses instances other blocks
already hold, so the change is visible immediately) and then reloads the block.

Rules that matter:

- **Never answer a list change with `setView("refreshhelper")`.** That remounts the whole MainView,
  which flashes every block, drops the scroll position and restarts every query's timer. The
  context menu (`WorkItemRowContextMenu`) only edits the list and the row's `_list`; the block
  follows on its own. Lines are mutually exclusive (`Lists.push` clears the other lists), so
  adding to Favorites/Hidden/Deferred also takes the item out of Permawatch — the same
  subscription covers that.
- MainView's manual refresh button still uses `refreshhelper`; that is the intended full reload.
- **Items are separate instances per query** (`setWorkItemsForQuery` filters by `_queryId`), so the
  reused item is a copy: the block the user right-clicked keeps its own row and indicator.
- **`WorkItem._list` is a per-instance cache, never the truth.** The same item lives in several
  query blocks as separate instances and a list change is only written to the clicked one, so
  anything user-visible resolves the list with `Lists.getListOf(accountId, collection, id)`
  (the order `deferred → favorites → pinned → hidden → permawatch → forwarded` lives in `Lists`
  and `WorkItem` uses the same lookup). Sorting in `WorkItemsBlock` still reads `_list`, which is
  why `onListChange` keeps writing it.
- **Inside the Permawatch block the row menu only offers "Remove from list Permawatch."** Moving
  the item to another list from there would mutate the block's copy and leave the original
  query's instance showing a stale "remove from permawatch" that does nothing when clicked.
  Copy/note actions stay; the query blocks keep the full list menu.

Covered by `src/__tests__/permawatch.test.tsx`.

## Work Item Pull Request Indicator (FL-12)

A work item row/card shows a small pull request marker at the right edge of the title cell, before the status (see FL-72), coloured by the pull requests attached to it: green when every attached request has landed, yellow while one is still open, red when one is rejected. Abandoned requests are ignored, and the worst state wins.

Rules that matter:

- **The links come from the work item relations.** `workitemsbatch` is expanded with `$expand: "all"` (not `"links"`, which returns no relations at all) and `parsePullRequestRefs` reads `vstfs:///Git/PullRequestId/{project}%2F{repo}%2F{pr}`. The server mixes `%2F` and `%2f`, so the escape is decoded case-insensitively; commit, build and branch artifacts share the prefix shape and are skipped. `$expand: "all"` is also the only value that keeps `_links`, which the row needs for the html url and the type icon.
- **A status change must not drop the marker.** The PATCH response of `updateState` carries no relations, so the loader copies `prRefs` from the previous instance.
- **States come from a shared cache, not from per-row requests.** `PullRequestStates` is seeded for free by `usePullRequestsLoader` with the list the PR block already fetched (active requests of enabled projects); only requests it does not know are fetched by `getByRef` (project/repo guids, ~12 KB). Completed and abandoned states are memoised for the session, an active one is refreshed after 5 minutes, a failed one retried after 60.
- **Colours:** red = an attached request has a `-10` vote, yellow = a request is still `active` (`-5` included: waiting for the author is not a rejection), green = all attached requests are `completed`. `abandoned` contributes nothing.
- **Rows subscribe with `useSyncExternalStore`** and resolve in an effect, so nothing is fetched during render and collapsed blocks (which unmount their rows) fetch nothing. Clicking the marker opens the most relevant request (rejected → open → landed).
- **The icon is the one of the pull request block header** (`level up alternate`), not a branch icon: the branch glyph now belongs to the attached-branch marker, and one glyph on both made the request marker read as "this item has a branch".
- **`showWorkItemExtraInfo` gates all three indicators** (Appearance, on by default): with it off none of the markers is mounted, so neither `PullRequestStates.ensure` nor `WorkItemChildren.ensure` runs. The relations are still fetched: `$expand: "all"` is what keeps `_links` (html url, type icon) and makes the response roughly 35 % larger (measured on 200 open bugs).

Covered by `src/__tests__/pr-indicator.test.ts` and `src/__tests__/pr-indicator-row.test.tsx`.

## Work Item Children Counter (FL-72)

A work item with children shows a small hierarchy (sitemap) icon with `3/5`: closed children out of all children. An item without children, or whose children are all in the `Removed` category, shows nothing.

Rules that matter:

- **The indicators are a flex row inside the title cell, not a column of their own.** `.wi-title-row` holds `.wi-title-body` (`flex: 1; min-width: 0`) and `.wi-row-indicators` (`flex: none`), so the badges sit at the right edge just before the status and are centred against a title of any number of lines. `.wi-row-indicators:empty` is `display: none`, so a row without badges gives that width back to the title. A real `<td>` cannot do that: a column reserves its widest badge in every row, and empty indicator cells took the width from the title. The order inside the block is branch → pull request → children. On a card all three sit in `.wi-card-actions`, before the status.
- **Two colours only, like the PR comments counter.** The counter keeps the text colour while anything is open and turns green (`wi-children-green`, the same palette entry as `pr-comments-green`: `#689473`, `rgb(146, 199, 146)` in dark, `#93a56b` in Shire, `#879a39` in Flexoki) when every child is closed.
- **The counter is a step smaller than the markers** (`font-size: 0.8em` on `.wi-children`, so the icon shrinks with the numbers), while the branch and pull request markers keep the row font.
- **The child ids come for free.** The parent response is already expanded with relations for the PR marker, so `parseChildIds` only reads `System.LinkTypes.Hierarchy-Forward` links; `System.LinkTypes.Hierarchy-Reverse` (the parent), `Related` links and duplicates are skipped.
- **The counter is about the state of children, which the parent does not carry.** `workItem.getChildren` asks `workitemsbatch` for `System.State`, `System.WorkItemType`, `System.Title` and `System.TeamProject` only: no relations, roughly 300 bytes per child (measured: 91 children = 27 KB, 45 children = 13 KB). Blocks without children cost nothing.
- **Closed is a state *category*, not a name.** `Resolved` and `Completed` count as closed, `Removed` is not counted at all, `Proposed`/`InProgress` stay open. This server renames states freely (`Ready for Review`, `Paused`, and `False Positive`/`Ignored` which are `Removed` ones), so a name list would be wrong; the categories come from `_apis/wit/workItemTypes/{type}` of the child, cached per href for the session.
- **A field-restricted batch carries no project in its `url`.** The type url is built from `System.TeamProject` of the child plus its type: `{collection}/{project}/_apis/wit/workItemTypes/{type}` (that is why the project is one of the four requested fields). `workItemType.getByHref` adds the `api-version` that `_links` hrefs lack.
- **One request for the whole commit.** `WorkItemChildren.ensure` queues the children of every mounted row and flushes them on the next microtask, one `workitemsbatch` per account and collection (chunked at 200 by the loader). States are cached for 5 minutes and a failed batch is retried after 60 seconds; a child that no longer comes back is written as removed, so a deleted child cannot hold the counter.
- **Rows subscribe with `useSyncExternalStore`** and resolve in an effect, like the PR marker; the effect depends on the `WorkItem` instance, which is recreated by every refresh, so the counter re-checks once per refresh round while `ensure` skips what is still fresh.
- **A status change must not drop the counter.** `updateState` copies `childIds` from the previous instance, because the PATCH response has no relations.
- **The counter has no click of its own.** This server's work item form ignores tab parameters (a live probe of `#Links`, `?tab=Links`, `?tabs=Links`, `?tabId=Links`, `?_a=edit&tab=Links` and path variants always landed on Details, and the form keeps the selected tab server-side, not in web storage), so the item cannot be opened on its Links tab; without that a click would only duplicate the row link. Clicks bubble to the row, which clears its unread mark as for any other click.
- The hint lists the children, open ones first, five lines plus `and N more`; titles are shortened to 70 characters.

Covered by `src/__tests__/children-counter.test.ts` and `src/__tests__/children-counter-row.test.tsx`.

## Work Item Branch Indicator (FL-211)

A work item with an attached git branch shows a branch icon (`code branch`) in the same indicator block, before the pull request marker. The hint lists the branches, five lines plus `and N more`. The icon has no colour of its own and no click.

Rules that matter:

- **The branches come from the relations, like the pull requests.** `parseBranchRefs` reads `vstfs:///Git/Ref/{project}%2F{repo}%2FGB{branch}`; `GB` marks a branch, `GT` a tag, and commit/PR artifacts share the `vstfs:///Git/` prefix, so the prefix alone is not enough. Only the two separators are escaped, so the branch name keeps its own slashes (`GBm/vuln26` is branch `m/vuln26`); a percent-encoded name is decoded, and an invalid escape must not throw.
- **The branch icon took over the glyph of the pull request marker** (`code branch`), and the request marker now uses the icon of the pull request block header (`level up alternate`). A single glyph on both made the request marker read as "this item has a branch".
- **The colour is always the text colour** (black in the light theme, white in the dark one): the marker only says that a branch is attached, it does not describe a state.
- **No click.** Unlike a pull request, a branch has no page of its own in the app, so there is no handler: a click goes through to the row and clears its unread mark, like the children counter.
- **A status change must not drop the marker.** `updateState` copies `branchRefs` from the previous instance, because the PATCH response has no relations.
- **`showWorkItemExtraInfo` gates it** together with the pull request marker and the children counter, and the relations are already fetched for those.

Covered by `src/__tests__/branch-indicator.test.tsx`.

## Hierarchical Queries (FL-17)

A `tree` query (`queryType: "tree"`, `queryResultType: "workItemLink"`) returns its items **nested**, and the app shows them that way: a row is indented by its depth and opens its children in place. Flat queries are untouched.

The items of such a query are **loaded level by level**, because the query itself is only cheap on paper: "All - Tree" of EOSPlatform is 23 000 items, and pulling them was 116 `workitemsbatch` POSTs of 200 items each with relations, which the TFS of this company answered with `ERR_HTTP_1_1_REQUIRED` after a while.

Rules that matter:

- **The tree comes from the links, not from the items.** Such a query answers with `workItemRelations` only: `parseHierarchy` rebuilds the nesting from `System.LinkTypes.Hierarchy-Forward` (a `Hierarchy-Reverse` link is the same edge read backwards), the roots are the links with a null `source`, and the server sends them `parentFirst`. A link type that does not nest anything (`Related`) is skipped, a duplicate link is counted once, and an item whose links form a cycle (no root at all) is shown as a root instead of disappearing. The links of a 23 000 item tree are one 5.7 MB response, which parses in ~20 ms.
- **Only the open levels are fetched.** `initialExpandedIds` opens the levels that fit into `INITIAL_TREE_LEVELS` (3) and `INITIAL_TREE_ITEMS` (300), so a small tree looks exactly like it did before it was lazy, while a big one starts with its 340 roots; every deeper level is one `workitemsbatch` per 200 children, asked for when the row is opened. A closed level costs nothing but its ids in the tree.
- **The open state is shared by the block and the loader.** It lives in `useDataStore.hierarchies[accountId|queryId]` (`{ nodes, expanded }`) together with the whole tree, so a refresh re-fetches the roots and the children of every open node instead of dropping the user's expansions, and the block renders from the tree rather than from the loaded items. Expanding fetches the direct children from the tree, marks the level as loading (the control turns into a spinner) and merges them into `workItems`; a failed fetch closes the level again and shows the message in the block, so the click can be repeated.
- **A hierarchical row no longer shows the children counter**: the tree *is* the children, and the counter would fetch their states a second time.
- **The header counter says `loaded / all`** (e.g. `340 / 23145`) whenever the block holds a slice of its tree, instead of passing the loaded items off as the whole query.
- **A big block must not fire its requests at once.** `getList` and `getChildren` pull their batches through `mapWithConcurrency` (4 at a time), `PullRequestStates.ensure` queues its per-request lookups the same way, and `createLoader` retries a request whose connection failed (Chromium does not retry a POST with a body after `ERR_HTTP_1_1_REQUIRED`). Without the pools, one 23 000 item block made Chromium fail a few thousand requests with `ERR_INSUFFICIENT_RESOURCES`; with them the same block loads with no errors.
- **The hierarchical table is its own component.** `WorkItemsTree` renders `TreeWorkItemRow` / `TreeWorkItemCard`; the flat `WorkItemRow` / `WorkItemCard` know nothing about nesting. What the two share is extracted, so they cannot drift apart: `WorkItemCells` (the five cells) with `workItemRowClass` (the list colour border), `WorkItemCardContent`, `useWorkItemRow` (context menu + the click that clears the unread mark) and `WorkItemTreeToggle`.
- **The loader stamps the position onto each item** (`depth`, `parentId`, `hasChildren`) and orders the items by the query, because `workitemsbatch` does not promise to answer in the order it was asked. `updateState` copies the three fields, the PATCH response has no relations, and the block replaces an updated item **in place**: `filter` + `push` would move the row to the end of the block and out of its subtree.
- **The indent sits inside the id cell**, in front of the id and the open/close control, 16 px per level (`TREE_INDENT_PX`). A leading cell of its own does not work: a table column is as wide for every row, so the extra cell widened the first column for all rows and the ids stayed in one line. A leaf keeps an empty slot of the same width, so the ids of one depth line up. On a card there are no cells, so the card itself moves right and the control joins its header.
- **Sort patterns do not apply to a hierarchical block.** Any of them would put a child above its parent; the block keeps the order of the query instead.
- **Filtering still drops single items** (types, statuses, hidden items, highlights), and the depth of a row counts only its **visible** ancestors, so a child of a filtered-out parent moves up instead of being indented under nothing. A node whose level is closed is folded in `buildTreeRows`, and the loaded children stay in the store until the next refresh.

Covered by `src/__tests__/hierarchical-query.test.ts` (tree builder, level budget, visible nodes), `src/__tests__/hierarchical-block.test.tsx` (nesting, opening a level loads it, loading and error states, order), `src/__tests__/concurrency.test.ts` and the tree cases of `src/__tests__/loader-groups.test.ts`.

## Color Schemes

Color scheme switching uses a `.scheme-{name}` class on `<html>` + root `<div>`, orthogonal to `.FlowerpotDarkTheme`.

To add a new scheme:

1. Create `src/style/schemes/{name}.css` with three blocks:
   - `.scheme-{name}` — light mode CSS variables + Semantic UI overrides
   - `.scheme-{name}.FlowerpotDarkTheme` — dark mode CSS variables + overrides
2. Import it in `src/index.tsx`
3. Add the scheme name to `TColorScheme` type in `src/helpers/Settings.ts`
4. Add a `colorScheme{Name}` localization string to `src/values/{en,ru,be}.ts`
5. Add the option in the dropdown in `src/views/SettingsView/sections/WorkItemsSection.tsx`

### CSS Variable Contract

Components expect these CSS variables (with fallback defaults in `src/style/ui.css`):

| Category | Variables |
|---|---|
| Buttons | `--btn-bg`, `--btn-color`, `--btn-hover-bg`, `--btn-hover-color`, `--btn-active-bg`, `--btn-active-color`, `--btn-primary-bg`, `--btn-primary-hover-bg`, `--btn-primary-focus-bg`, `--btn-primary-active-bg`, `--btn-shadow-color`, `--btn-basic-border`, `--btn-basic-hover-bg`, `--btn-basic-hover-color`, `--btn-basic-hover-border`, `--btn-basic-active-bg`, `--btn-basic-active-color`, `--btn-group-border` |
| Inputs | `--input-bg`, `--input-color`, `--input-border`, `--input-focus-border`, `--input-focus-bg`, `--input-focus-placeholder`, `--input-active-border`, `--input-active-bg`, `--input-placeholder`, `--input-error-bg`, `--input-error-border`, `--input-error-color`, `--input-error-placeholder`, `--input-error-placeholder-focus` |
| Radio | `--radio-color`, `--radio-border`, `--radio-bg`, `--radio-dot`, `--radio-hover-border`, `--radio-focus-border` |
| Checkbox | `--checkbox-color`, `--checkbox-border`, `--checkbox-bg`, `--checkbox-checked-bg`, `--checkbox-checked-color`, `--checkbox-hover-border`, `--checkbox-focus-border` |
| Toggle | `--toggle-color`, `--toggle-bg`, `--toggle-border`, `--toggle-knob`, `--toggle-checked-bg`, `--toggle-checked-border`, `--toggle-checked-knob`, `--toggle-hover-border`, `--toggle-focus-border` |
| Menu | `--menu-bg`, `--menu-item-color`, `--menu-item-active-bg`, `--menu-item-active-color`, `--menu-item-hover-bg`, `--menu-item-hover-color`, `--menu-item-active-hover-bg` |
| Labels | `--label-bg`, `--label-color`, `--label-basic-border` |
| Table | `--table-bg`, `--table-color`, `--table-border`, `--table-header-bg`, `--table-header-color`, `--table-hover-bg` |
| Card | `--card-bg`, `--card-meta-color` |

Semantic UI class overrides use higher specificity selectors (e.g., `html.scheme-{name}.FlowerpotDarkTheme` beats `html.FlowerpotDarkTheme`).

## PWA Flashbang Prevention (Dark Theme Flash)

### Problem

The PWA/web version had a "flashbang" effect at night: when opening in dark mode, the page rendered white briefly before React loaded settings and applied the `FlowerpotDarkTheme` class. This happened because:
- `ui.css` hardcodes `body { background: #fff; }`
- The theme preference is stored in `localStorage("@settings").flowerpot.theme` and only read after React hydrates
- Before React runs, the white body background is visible

### Solution (3 layers)

1. **Inline sync script in `index.html`** (runs before first paint):
   - Reads `localStorage("@settings")`, parses the `flowerpot` JSON, checks `theme`
   - If `"dark"` or `"system"` + `prefers-color-scheme: dark`: adds `FlowerpotDarkTheme` to `<html>`, sets `document.documentElement.style.backgroundColor`, updates `theme-color` meta tag
   - If no saved settings / parse error → silently falls through to layer 2

2. **CSS `@media (prefers-color-scheme: dark)` in `ui.css`**:
   - Sets `body { background: #1b1c1d; color: rgba(255, 255, 255, 0.9); }`
   - Covers system-theme users who haven't saved a preference yet

3. **React `App.tsx` effect**:
   - When `isDark` changes, updates `theme-color` meta tag dynamically (dark → `#1b1c1d`, light → `#000000`)
   - Sets `document.documentElement.style.backgroundColor` and root `<div>` background to match

### Files involved

| File | Role |
|---|---|
| `index.html` | Inline `<script>` + `id="theme-color"` on `<meta>` |
| `src/style/ui.css` | `@media (prefers-color-scheme: dark)` fallback |
| `src/components/App.tsx` | Dynamic theme-color + html background on theme change |
| `public/manifest.json` | `background_color: "#1b1c1d"` (PWA splash screen) |

### Notes

- The inline script uses generic `#1b1c1d` for dark background, not scheme-specific colors (Flexoki uses `#100f0f`). This is fine: the scheme CSS overrides it on first render, and both values are very dark — the transition is a subtle hue shift, not a brightness flash.
- Flexoki light mode users still get a brief `#fff` body before Flexoki's `#fffcf0` takes over, but this is not a "flashbang" since they're already in light mode.
- The `manifest.json` `background_color` controls the PWA native splash screen. Changed from `#ffffff` to `#1b1c1d` so it doesn't flash white on PWA launch in dark mode.

## Tray Icon Colour

`src/helpers/TrayIcon.ts` owns the tray level: `0` grey — no data yet (starting up, no connection), `1` a priority 1 item is present, `3` items are present, `4` nothing watched or nothing to do. `host/main/src/functions.ts` only maps a level to `build-resources/icons/*`. Grey is never "there is no work": no watched queries means green.

Rules that matter:

- **Sources are the watched queries, not `localStorage.WIStorage`.** The level aggregates the work items `useQueryLoader` reports for queries that are `enabled` and **not** `ignoreIcon`. `WIStorage` belongs to `Differences`/notifications: it keeps snapshots of disabled and removed queries indefinitely, and reading it here used to paint the icon red from query data nobody was watching.
- **Publish once per refresh round.** `markQueryLoading` / `setQueryItems` / `endQueryLoad` count loads in flight; the level is pushed only after the last one finishes plus a 400 ms settle (and at most 15 s after the round started, so one hung request cannot freeze the icon). Repainting after every finished query is what flashed the icon red for the rest of a round.
- **Aligned refresh rounds.** `Timers.createAligned` (not `Timers.create`) runs all query reloads on one shared grid, so the "some queries are a whole cycle fresher" window lasts one round instead of being permanent.
- **Grey on start.** Nothing is published until a query has delivered items in this session; the tray starts as `flower0`.
- **Settings changes re-evaluate immediately** through a `useSettingsStore` subscription (disabling a query, toggling "ignore icon" or "my items only"). Levels set outside the query data (`ErrorView`, `DebugView`) go through `TrayIcon.forceLevel`, so the dedupe of identical levels stays correct.

Covered by `src/__tests__/tray-icon.test.ts` and `src/__tests__/timers.test.ts`.

## Settings Storage (durability)

Settings live in `{userData}/settings.json`, written by the hand-rolled `Store` in `host/main/src/store.ts` (not `electron-store`). The file shape (`windowDim`, `windowPos`, `autostart`, `locale`, `installationID`, `flowerpot` as a JSON **string**) is what production versions write — keep it that way.

Rules the store enforces, each of which exists because violating them lost user settings:

- **Never truncate in place.** Writes go to `settings.json.tmp` and are renamed over the real file (`flush()`), so an interrupted write (power loss, Task Manager, `quitAndInstall`) leaves the previous file intact.
- **One writer, debounced.** `set()` only marks the store dirty; `flush()` runs 200 ms later, synchronously, and serializes the whole store — no overlapping writes. `flushSync()` is called from `before-quit` and before `quitAndInstall()`.
- **Unreadable ≠ empty.** `readJsonFile` distinguishes ENOENT from "there but unreadable" (lock, invalid JSON, BOM). A damaged file is copied to `settings.corrupt-<ts>.json`, recovery is attempted from `settings.json.bak` / `.tmp`. Damaged *content* (bytes read, not valid settings) is replaced by a fresh file once a copy is kept; a *read error* (lock, permissions) turns the store **read-only** instead, because the file may be fine on the next launch.
- **Backups.** The last valid content is rotated into `settings.json.bak` before every write.
- **Renderer must not save before reading.** `Settings.read()` gates `Settings.save()` behind a `loaded` flag; the read status comes back through `read-settings-status` and drives `SettingsProblemBanner`. That banner is a dedicated component (like `WhatsNewBanner`), deliberately not an `ActionBanner`: those are one-time promotional messages stored in `bannersShown`, while a broken settings file must be reported on every launch until it is fixed.

Covered by `src/__tests__/settings-store.test.ts` (production file shape, recovery, read-only mode, atomic writes, failed writes).

## Startup Crash Recovery (Windows Chromium Sandbox)

Some Windows 11 builds and security suites (KES/EDR) make Chromium child processes die with `0x80000003` (`STATUS_BREAKPOINT`) before the first paint. The app must not turn that into a silent zombie: the window is created with `show: false` and waits for `ready-to-show`, so a renderer that dies first would leave an invisible process holding the single-instance lock.

Rules that matter:

- **Compatibility mode is a decision, not a switch.** `app.commandLine.appendSwitch("no-sandbox")` leaves the renderer sandboxed (verified with a preload probe), while the real `--no-sandbox` argument reaches every child process, so `index.ts` relaunches the process with that argument when `compat-mode.json` says so. Argv and the record are both checked to avoid a loop.
- **The record is bound to the environment.** `compat-mode.json` (in `userData`) stores the app version and `os.release()`; after an app or Windows update the sandbox is tried again, and `markStartupSucceeded()` clears the record when the first paint succeeds.
- **A failed startup must become visible.** `render-process-gone` / `did-fail-load` before `ready-to-show` go through `startup-recovery.ts`: on Windows the app enables compatibility mode and restarts once; when the retry also dies it shows an error dialog and exits, releasing the lock. On macOS/Linux nothing sandbox-related happens and the window is revealed/reloaded through `revealWindow()` instead.
- **`focus()` does not show a hidden window.** `restoreOrCreateWindow` / `showAppWindow` must `show()` and `reload()` a crashed `webContents`, otherwise every click on the shortcut does nothing while the first instance holds the lock.
- **Main-process diagnostics** go to `{userData}/logs/main.log` (rotated at 1 MB); `console.error`/`warn` are mirrored. The renderer shows `CompatModeBanner` on the main view while compatibility mode is on (Windows only), with "Show log" and "Try normal mode" (clears the record and relaunches).

Covered by `src/__tests__/compat-mode.test.ts` and `src/__tests__/compat-mode-banner.test.tsx`.

## Electron Version Pin (41.x)

The app is intentionally pinned to **Electron ^41** (`electron` in `package.json`) instead of the newest major.

### Why

- Electron 42 migrated macOS notifications from the deprecated `NSUserNotification` API to `UNNotification` ([electron#47817](https://github.com/electron/electron/pull/47817)).
- The new API **requires a code-signed app**: unsigned/ad-hoc-signed binaries emit a silent `failed` event on the `Notification` object (`UNErrorDomain error 1`) and no banner ever shows.
- Dev mode runs from `node_modules/electron/dist/Electron.app`, which is only ad-hoc signed, so notifications would silently stop working on every developer machine.

### Before upgrading past 41

1. Verify native notifications work unsigned on macOS dev builds (test harness: `new Notification(...)` + listen for `show`/`failed` events).
2. If they don't, plan for code signing of local dev builds (self-signed cert + re-signing helpers with correct entitlements) or accept broken notifications during development.
3. Packaged builds are unaffected once built with a real signing identity (`CSC_LINK`/`CSC_NAME`).

## macOS Update Flow (unsigned builds)

macOS builds are not code-signed/notarized, so `electron-updater` cannot install an update (Gatekeeper blocks the downloaded app). Instead of failing silently, macOS uses a manual-download fallback; Windows keeps the normal auto-update flow untouched.

### How it works

- **Main process** (`host/main/src/index.ts`): on darwin, `autoUpdater.autoDownload = false` is set before checking. Release detection still goes through electron-updater + GitHub releases (`latest.yml`), but nothing is downloaded.
- **Renderer** (`src/helpers/platforms/Electron.ts`, `initUpdateListeners`): on darwin, the `update_available` IPC event maps directly to `updateStatus: "ready"` (instead of `"downloading"`). All existing UI surfaces (MainView header button, `UpdateBanner`, green label in `CreditsSection`) therefore appear exactly as they do after a successful Windows download.
- **`updateApp()`** (`src/helpers/platforms/Electron.ts`): on darwin it opens `https://github.com/Emestie/flowerpot/releases/latest` via the shell instead of sending the `update-app` IPC, so every call site routes to the releases page automatically.

### Notes

- Windows behavior is unchanged: `update_available` → `"downloading"` → `update_downloaded` → `"ready"` → `quitAndInstall()` (NSIS). The darwin branch inside the main-process `update-app` handler is effectively unreachable from the renderer now.
- The native "Update Arrived!" notification only fires on `update-downloaded`, so it never triggers on macOS (native notifications are broken on unsigned mac builds anyway — see the Electron version pin section).
- If the app ever gets signed/notarized, remove the darwin branches in `host/main/src/index.ts` and `src/helpers/platforms/Electron.ts` to restore the standard flow.

## Release Branding (version plants, FL-208)

Every minor release of Flowerpot is named after a plant; patch releases keep the plant of their minor release. The name drives three places and nowhere else: `RELEASE_PLANTS` in `src/helpers/VersionPlants.ts` (keyed by `major.minor`), the art file `public/version-plants/<name in lower case>.svg`, and the release heading of the changelog pages, which `groupChangelogByPlant` decorates as `## 1.1.0 · Begonia` under its own art.

Rules that matter:

- **One art per plant, referenced by file name.** `getReleasePlant` builds the url from the name (`"./version-plants/" + name.toLowerCase().replace(/\s+/g, "-") + ".svg"`), relative to `index.html` because the build uses `base: ""`. A plant without its svg renders a broken hero; `version-plants.test.ts` asserts that every entry of the map has one.
- **The art is the banner of the changelog run, not of the version.** `InfoView` puts the hero above the run of releases that share a plant and writes the name on the oldest release of that run, so a patch never repeats it.
- **Versions the map does not cover are rendered without branding**, and that must stay quiet: no name, no hero, no placeholder.
- **A release ritual, in this order:** bump `version` in `package.json` and both entries of `package-lock.json`, move every entry of the previous, not yet shipped heading into the new `## X.Y.0` section of `public/info-pages/changelog.{en,ru,be}.md`, add the plant to `RELEASE_PLANTS`, and ship `public/version-plants/<plant>.svg`. 1.0 was *Aglaonema*, 1.1 is *Begonia*.
- **An unreleased patch heading disappears.** The shipped changelog is the list of what users have, and that is the latest git tag: when 1.0.2 was never tagged, all of its notes (the resolved comments counter fix included) moved into 1.1.0 and `## 1.0.2` was dropped. A heading stays only for a version that was actually released.

Covered by `src/__tests__/version-plants.test.ts`.

## Notes

- Electron main process uses CommonJS output (Vite CJS format)
- PWA version deployed via Firebase Hosting (`flowerpot-pwa` project)
- `.env.development` sets `VITE_LOCAL_DYNAMIC_CONTENT=1`
- No test framework is configured; verify changes manually
- Auto-updater configured for GitHub releases via `electron-updater`
