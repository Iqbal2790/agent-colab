# antislop UX Audit #002 Follow-up Report (2026-12-10) — `feat/ui-redesign`

All 9 findings from `anti-slop/audit-002-2026-12-10.md` were fixed via `/swarm` (`shell-fixer`, `board-fixer`, `app-fixer`, merged at `605d1f3`), verified by `verifier` (`tsc --noEmit` 0 errors, `vite build`), deployed live to `iqbal-server` (`http://100.114.170.97:4242/` & `https://iqbal-server.taila3b905.ts.net/`), and verified PASS on live browser QA across Desktop (`1440×900`) and Mobile (`390×844`) in Dark and Light modes.

## Resolved Findings

1. **[FIXED — R-26 / C-2] Honest Permission status pill in Board header**
   Replaced the binary toggle track/knob in `apps/web/src/components/ProjectBoardView.tsx` with a clear `Permission: Full Access | Read-Only | Context Only` status pill button that opens the `Context` tab on click.
2. **[FIXED — R-03 / R-24] Single Profile rail button & Mobile drawer reachability**
   Removed the duplicate Settings gear button on the desktop bottom-left rail in `apps/web/src/components/ShellLayout.tsx` (keeping the User button with `aria-current`) and moved the Mobile `Workspace` nav (including `User Profile & Global Rules`) above `Recent` & `Categories`.
3. **[FIXED — R-32] `Escape` closes `+ New Project` modal**
   Added `keydown` `Escape` handler in `apps/web/src/App.tsx` whenever `newProjectModal` is open.
4. **[FIXED — R-26 / C-2] Cross-view routing accuracy**
   Wired `boardTabRequest` / `requestedTab` so `+ Add Note` opens `Handoffs` directly, and `Smart Vault Search (FTS5)` results route by `r.type` (`note` -> `Handoffs`, `task`/`project` -> `Board`, `skill` -> `Skills & Connector`, `profile`/`rules`/`persona` -> `Profile`).
5. **[FIXED — C-4] Scroll reset across views & projects**
   Added `mainRef.current?.scrollTo({ top: 0 })` and `window.scrollTo({ top: 0 })` on `[view, selectedSlug]` in `ShellLayout.tsx`.
6. **[FIXED — R-27] Filter empty states & explicit clear controls**
   Added inline search clear (`×`), active `#category` filter bar with Clear button, and `"Loading projects..."` sidebar state in `ShellLayout.tsx`; reset `priorityFilter`/`addingInCol` on project switch and separated genuinely empty columns (`New Task` card) from priority-filtered empty columns (`No <priority> priority tasks in <col>` + `Clear Priority Filter` button) in `ProjectBoardView.tsx`.
7. **[FIXED — R-03 / C-4] Aligned `Recent Agent Handoffs` table**
   Fixed column headers (`Agent & Note`, `Project`, `Author`, `Time`) with `table-fixed` widths and unclipped `Time` on the right in `App.tsx`.
8. **[FIXED — R-03 / C-2] 1440px 4-column fit & tab-scoped controls**
   Removed `xl:min-w-[1040px]` in `ProjectBoardView.tsx` so all 4 columns fit at `1440×900` without horizontal overflow, scoped `+ Add Task` and priority filter to the `Board` tab, and clarified `Blocked (In Progress)` in the `⋮ Move to` popover.
9. **[FIXED — C-4] Secondary-view real-data polish**
   Single-row desktop header buttons & widened `Project Context` selector (`Vault Overview`); fixed double `vv` and `1 request` grammar (`Connected Agents`); aligned action buttons top-right (`Credentials Vault`); fixed `<pre>` / mobile URL / `Copy Snippet` wrapping (`Skills & Connector` & `Web Bridge`); styled FTS5 `[match]` highlights as `<mark>` (`Vault Search`).

## Delivery Gate (Full PASS)

- **Build & Typecheck:** `tsc --noEmit -p apps/web/tsconfig.json` (0 errors local & remote), `vite build` (`dist/assets/index-bJXAW6qm.js` + `index-D-88J5WC.css`).
- **Live Browser QA (`http://100.114.170.97:4242/`):** All 9 items verified **PASS** on `1440×900` and `390×844`, Dark & Light modes, 0 JS console errors, 0 horizontal overflow.
