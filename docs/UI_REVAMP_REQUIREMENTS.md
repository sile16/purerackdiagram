# purerackdiagram UI revamp: requirements

> **Status (2026-12-11):** Phase 0 and Phase 1 are done on branch `feature/ui-revamp` (see §8). Open in Cable Diagram (§4) and Part C are not started.

Audience: the agent (or engineer) doing the work. Read the whole document before changing anything. Do the phases in order. **Phase 0 must be finished and its baseline committed before any visual change**, because it is what proves nothing broke.

Scope:

- **A.** Redesign the builder (`ui/index.html`) to match the look of `ui/viewer.html` and the sister app `../cablediagram`.
- **B.** Add an **Open in Cable Diagram** action. This also needs a small change in the `../cablediagram` repo (Part C).
- Keep every existing function of the builder working. That is the main constraint.

---

## 1. Context

### 1.1 purerackdiagram UI today

- It's a static site served by GitHub Pages straight from `master` at `https://sile16.github.io/purerackdiagram/ui/`. There's no build step. `ui/build.sh` only zips files.
- Files:
  - `ui/index.html`: the builder. It uses Bootstrap 3, jQuery 3, jQuery UI tabs, js-yaml and jsonurl, all from CDNs.
  - `ui/purerackdiagram.js`: all builder logic, about 1,100 lines of jQuery.
  - `ui/CONFIG.js`: the option lists `FA_OPTIONS`, `FB_OPTIONS` and `FBS_OPTIONS`, plus the API endpoints for prod and staging.
  - `ui/config.yaml`: the data behind the datapack chart.
  - `ui/rackviewer.js`: shared port-hover code (hotspots and tooltips) and the share-link builder. Both pages use it.
  - `ui/viewer.html`: the read-only customer viewer. **This is the look to match.**
  - `ui/purerackdiagram.css`: styles.
- The API is `API_ENDPOINT` + query string. Appending `&json=True` returns `{image, image_type: "png"|"link", ports[], config, ...}`. **Ports are only returned for `face=back`.**
- Local asset links in both pages carry a `?v=` cache-buster. Bump it on every deploy that changes JS or CSS. GitHub Pages lets browsers cache files for 10 minutes, and stale CSS has already broken hover once.

### 1.2 cablediagram (`../cablediagram`, live at `https://sile16.github.io/cablediagram/`)

- It's Vite + React 19 + TypeScript and has its own `CLAUDE.md`. Read it before touching that repo.
- Design tokens are in `src/styles.css` `:root`. Reuse these values:

```css
--bg: #f3f4f7;  --panel: #ffffff;  --panel-2: #f8f9fb;
--border: #e1e4ea;  --border-strong: #c9ced8;
--text: #1b2230;  --muted: #5f6b7d;  --faint: #687386;
--accent: #fe5000;  --accent-hover: #e04600;  --accent-soft: #fff1ea;
--focus: #2f6fdb;
--danger: #c62828;  --danger-soft: #fdecec;
--warn: #b26a00;  --warn-soft: #fff6e0;
--ok: #1e7e45;  --ok-soft: #e7f6ec;
--radius: 8px;
--shadow: 0 1px 2px rgba(16,24,40,.06), 0 1px 3px rgba(16,24,40,.08);
--shadow-lg: 0 12px 32px rgba(16,24,40,.18);
--font: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
--mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
```

- UI patterns to copy (see `src/styles.css` and `src/ui/*.tsx`):
  - dark top bar (`.topbar`, background `#151b26`)
  - `.tabs` / `.tab` with an orange underline on the active tab
  - `.section` cards with small uppercase `h3` headings, optionally with a numbered dot (`.num`)
  - `.field` with label, control and `.hint`
  - 32px `.input` / `.select` with a blue focus ring
  - `.seg` segmented control for small choices
  - `.btn`, `.btn.primary`, `.btn.small` and `.btn.ghost` buttons
  - `.chip` and `.badge`
  - `.toast` notifications (`success`, `error`)
  - the `Modal` dialog and the `ShareDialog` copy flow (copy, then a visible confirmation, falling back to selecting the text if the clipboard is blocked)
- cablediagram already reads purerackdiagram API URLs: `src/pure/url.ts` `parsePureUrl()` and Quick Build's "Paste link" mode. It has **no way to open such a link from the URL**. Part C adds one.

---

## 2. Phase 0: lock the current behaviour (before any visual change)

Goal: separate *what URL the form produces* from *how the form looks*, so the redesign can be tested against the old builder.

1. **Pull the URL builders out of the DOM.** Move the logic of `fa_url`, `fb_url` and `fbs_url` (in `purerackdiagram.js`) into plain functions in a new `ui/urlbuilder.js`.
   - Each function takes a plain state object (for example `{tab:'fa', model, protocol, face, datapacks, datapacksv2, csize, pci:[...], ...}`) and returns the query string.
   - No jQuery inside.
   - Also export the visibility rules from `show_hide_fields()` as `visibleFields(state) → Set<fieldId>`.
   - Make the file work as a browser `<script>` and also be loadable from Node (`if (typeof module !== 'undefined') module.exports = ...`), so it can be unit-tested without a browser.
2. **Capture a golden baseline from the *current* UI, before refactoring.**
   - Write a Playwright script that drives the existing `index.html` at commit `4db1807` (or the current `master` head) through the state matrix in §6.1.
   - For each state, record the generated API URL and which fields are visible.
   - Mock the API (see §6.0) so the run doesn't depend on the network.
   - Save the results as `ui/tests/golden/urls.json` and commit them.
3. Wire the old UI to the new functions. Keep the page looking exactly the same for now. Make the golden test pass. Commit.

Only after step 3 passes may the redesign start. From here on the form only *collects state*. URL building and visibility rules live in `urlbuilder.js` and are covered by the golden tests.

---

## 3. Phase 1: builder redesign requirements

### 3.1 Constraints

- **No build step and no framework migration.** It must stay static files that GitHub Pages serves from `ui/`. Vanilla JS or jQuery is fine.
- Remove Bootstrap 3 and jQuery UI from `index.html` once nothing depends on them. Keep js-yaml and jsonurl.
- Create a shared `ui/theme.css` holding the tokens above plus the common component classes (buttons, fields, segmented control, chips, toasts, sections, tabs).
  - `index.html` and `viewer.html` must both use it.
  - Move the viewer's page-specific styles onto the shared tokens (the viewer currently uses its own `--pure-orange: #fa4616`; switch to `--accent: #fe5000`).
- **Don't rename option values.** The values in `CONFIG.js` (`fa-x70r5`, `TRUE`/`FALSE`, `'' = default`, and so on) are API inputs. cablediagram's `src/pure/url.ts` mirrors the model lists too. You may change labels, not values.
- Don't change the API, `lambdaentry.py` or anything under `purerackdiagram/`. This is a UI-only change.
- Keep the Google Analytics tag on both pages.

### 3.2 Layout

- **Top bar** (dark, like cablediagram):
  - brand "Pure Rack Diagram"
  - links to Examples/About, Report an issue (GitHub issues), and Changelog
  - the **Production / Staging** API switch as a compact segmented control
  - This replaces today's fixed radio buttons and the instructions paragraphs at the top. Move the SAS datapack label note into a dismissible info notice or the About text.
- **Left panel** (about 360px; full width under about 900px), the configuration form:
  - Product tabs: **FlashArray** (//X, //XL, //C, //E, //M), **FlashBlade Gen1**, **FlashBlade //S //E**. Use `.tabs`, keyboard accessible with `role="tablist"`.
  - Group fields into `.section` cards. Suggested sections for FlashArray:
    1. **System**: model, capacity (//C only), chassis gen, NL
    2. **Storage**: datapacks, the advanced datapack builder, the datapack chart
    3. **View**: face, direction, bezel, FM label, DP label, draw ports
    4. **Connectivity** (back face only): protocol, mezz, add-on cards, PCI slot overrides, DC power
    5. **Output**: individual components

    FlashBlade tabs get the same kind of grouping.
  - Use **segmented controls** for choices with 2–4 options: protocol fc/eth; face front/back; direction default/up/down; the "''/FALSE/TRUE" triples shown as **Default / No / Yes**. Use selects for long lists such as model and capacity.
  - Model select: keep the group headers from `CONFIG.js` ("X Arrays:", "XL Arrays:", ...) as `<optgroup>`s, not as selectable options.
  - Sticky footer in the left panel with the primary **Generate diagram** button. It replaces "Display".
  - Optional: an "Auto-update" toggle that regenerates when an option changes, debounced and off by default.
- **Main area**:
  - A config summary row of chips (same as the viewer).
  - A toolbar (§3.3).
  - The diagram in a white card with port hover.
  - Error state: a `danger-soft` alert in the card, not a separate block lower on the page.
  - Loading state: a spinner or skeleton while the API call runs. There's no loading indicator today.
  - Empty state before the first Generate: a short "Choose options and click Generate diagram".
- **Below the diagram**, collapsible:
  - "Port list" table (same as the viewer)
  - "Image info (JSON)" (today's `#img_info`)
  - "Links": the raw image API URL and the Visio URL, in monospace with copy buttons

### 3.3 Results toolbar (shown after a successful Generate)

| Action | Behaviour |
|---|---|
| **Share link** | Copies the viewer link (`RackViewer.shareUrl`). Same copy feedback as today: the button turns green with "✓ Copied!" plus a toast; if the clipboard is blocked, select the text instead. Shows the no-ports warning when the view has no ports. |
| **Open in Cable Diagram** | New, see §4. |
| **Open viewer** | Opens the share link in a new tab. |
| **Download PNG** | Same as the image link today. |
| **Download Visio** | `apiUrl + "&vssx=True"`, same as `#download_visio` today. |
| **Download individual** | Only when "individual" is chosen; same behaviour as today (download after the image shows). |

Use `.btn` for these, with **Share link** as `.btn.primary`. Toasts replace inline status text.

### 3.4 Interaction and quality bar

- Every control has a visible `<label>` tied to it. Focus rings are visible (`--focus`). The tabs, segmented controls and toolbar all work from the keyboard.
- Field show/hide follows `visibleFields(state)` exactly (the golden-tested rules). **Hidden fields still send their values**, as the old builder did (for example `fm_label=TRUE` on the back face). This is kept for URL compatibility and covered by a test; changing it is a deliberate behaviour change.
- Port hover stays as in `rackviewer.js`: hotspots up to 24px that shrink so they never overlap and resize with the image. Don't fork this code; both pages call `RackViewer.renderPorts`.
- The datapack chart (from `config.yaml`, sortable) and the advanced datapack and blade builders (which produce `datapacksv2` / `bladesv2` via jsonurl) keep working and produce the same parameters. Restyle them to match. Showing them in a drawer or modal is fine.
- No console errors on load or on Generate.
- Bump the `?v=` cache-buster on all local assets in both pages.

### 3.5 Inventory of behaviour that must survive

Check each item off in the PR description.

- [ ] Three product tabs. The URL is built from the active tab only.
- [ ] Every option in `FA_OPTIONS` / `FB_OPTIONS` / `FBS_OPTIONS` can be set, with the same defaults as today.
- [ ] Field visibility:
  - //C → capacity shown, mezz hidden
  - front face → FM label, DP label and bezel shown; mezz, ports, DC power, NL, protocol, add-on cards and PCI hidden
  - back face → the reverse
  - XL → PCI 4–8
  - r4 / //E → PCI 4 only
  - others → PCI 0–3
- [ ] Add-on card quick buttons (`.addon_card`) add to the add-on card list.
- [ ] PCI slot overrides produce `pci0`…`pci8`.
- [ ] `csize` is omitted when the "Current Sizes:" header is selected.
- [ ] Datapacks v2 builder: add shelf, add datapack, target shelf, auto-update. It produces `datapacksv2` (URL-encoded jsonurl) instead of `datapacks`, and switching back removes it.
- [ ] Blades v2 builder (FlashBlade //S //E): add chassis, add blade config. It produces `bladesv2` instead of `no_of_blades`.
- [ ] Datapack chart with chassis and shelf tabs and sortable columns.
- [ ] Production / Staging switch changes the endpoint, and share links carry `env=staging`.
- [ ] Generate: handles both `image_type` `png` (base64) and `link`, the JSON pane, error display, and port hover.
- [ ] `individual` mode: the image shows, then the component download starts.
- [ ] Image link, Visio link and Visio download.
- [ ] Share link: copy with feedback, no-ports warning, and `viewer.html` opens it.
- [ ] `viewer.html` still works on its own: summary chips, front/back flip, downloads, port list, hover, and error and empty states.

---

## 4. Open in Cable Diagram (purerackdiagram side)

- Add the button to the builder toolbar (§3.3) **and** to `viewer.html`'s toolbar.
- Target URL: `https://sile16.github.io/cablediagram/#prd=` + `encodeURIComponent(apiUrl)`.
  - `apiUrl` is the full API URL for the current config (keep the origin, so staging links stay on staging), with `json`, `vssx` and `individual` removed. Keep `face`; cablediagram normalises it to the back face.
  - Put the cablediagram base URL in `CONFIG.js` (`CABLEDIAGRAM_URL`) so it can be pointed at a local dev server.
  - Add a helper `RackViewer.cableDiagramUrl(apiUrl)` next to `shareUrl`, so both pages use one implementation.
- Open it in a new tab (`target="_blank" rel="noopener"`).
- Tooltip / hint: "Opens this system in Cable Diagram and cables it to switches. Your current Cable Diagram project is kept as a backup."
- Ship the button only after Part C is live, or hide it behind a `CONFIG.js` flag until then.

## 5. Part C: cablediagram deep link (in `../cablediagram`)

Follow that repo's `CLAUDE.md`: production quality, unit and e2e tests with no network access, and `npm run lint && npm run typecheck && npm test && npm run test:e2e` must pass.

- **Entry point.** In `src/state/session.ts` `openInitialProject()`, recognise `#prd=<encoded url>` (only when there's no `s=` share payload). Keep `parseShareHash` unchanged, and parse `prd=` in a separate helper with unit tests.
- **Behaviour:**
  1. Decode the URL and validate it with `parsePureUrl()`. If it's invalid, show an error toast with the `PureUrlError` message, load the autosave as usual, and clear the hash.
  2. Otherwise:
     - call `backupAutosave()`
     - run `quickBuild()` with `storage: {source:'url', url}` and the switch settings from the user's saved Quick Build preferences (`PREFS_KEY`), or the Quick Build defaults if there are none
     - `replaceProject`, then `saveAutosave`
     - clear the hash
     - set the Quick Build form to "Paste link" with this URL, so the user can change switches and rebuild
     - show the toast: `Built <model> from purerackdiagram. Your previous local project is under File → Restore previous local project.`
     - Show the busy overlay while it loads, the same way share links do.
  3. A `#prd=` hash pasted into an already-open tab reloads the page, like `watchShareLinks`.
- **Coverage to confirm with tests and fix if missing:**
  - FlashArray: front and back links, `datapacksv2`, `addoncards`, and `pciN` overrides
  - FlashBlade //S //E, including `bladesv2`
  - **FlashBlade Gen1 (`model=fb&chassis=…`)**
  - staging-origin URLs

  If a family can't be supported, purerackdiagram must hide the button for that tab. Agree which side does the check, and test it.
- Add an e2e test: open `/#prd=<encoded fixture URL>` with the API mocked; the rack builds, cables exist, and there are no console errors. Add a second test where the autosave already holds a project: the backup holds the old project.
- Update the cablediagram README features list ("Open from purerackdiagram").

---

## 6. Tests that must pass (and keep passing)

There's no JS test setup in this repo yet. Add `ui/tests/` with its own `package.json` (Playwright + Node's built-in test runner) so the Python environment is untouched. Model it on `../cablediagram/e2e/fixtures.ts`:

- A shared fixture fails any test that logs a console error.
- The API is mocked from saved JSON fixtures.

### 6.0 API mocking

- Add a script, `ui/tests/fixtures/update.mjs`, that fetches `&json=True` responses from the live API for the configs in the matrix below and saves them.
- Tests route `**/rackdiagram?**` to these fixtures. Match on the query, ignoring parameter order. Unknown query → fail the test with the URL in the message.
- One test tagged `@live` runs against the real prod API (a smoke test). It's excluded from the default run.

### 6.1 URL golden tests: **the core regression guard**

- **Unit:** for every state in `ui/tests/golden/urls.json`, `urlbuilder.js` produces the same URL (compare as parsed query maps, ignoring order).
- **E2E:** drive the *new* UI through a representative subset (at least one state per row below). The URL requested from the mocked API must equal the golden URL.
- The state matrix must cover at least:
  - FA, each model group (X r5, X r4, XL r5, C r5 with a `csize`, E, M, RX20), × front and back
  - protocol fc and eth
  - `datapacks` text, and `datapacksv2` from the builder (2 shelves)
  - add-on cards via the quick buttons, and PCI overrides on XL (slots 4–8) and r4 (slot 4)
  - each of bezel, direction, fm_label, dp_label, dc_power (TRUE/1300/2000), chassis_gen, nl, mezz, ports, individual set to a non-default value
  - FB Gen1: chassis 1 and 3, blades string, xfm with model and face, efm
  - FB //S //E: each model, `no_of_blades` and `bladesv2` (2 chassis), dfm size and count, bezel, xfm
  - Staging selected

### 6.2 Visibility tests

- **Unit:** `visibleFields(state)` matches the golden visibility recorded from the old UI for every matrix state.
- **E2E:** for the six rule cases in §3.5, the right controls are visible or hidden. A field hidden by a face change still sends the value it had (old behaviour, kept).

### 6.3 Render and hover tests (builder and viewer)

- Generate with a back-face fixture:
  - the image shows
  - the number of `.port-hotspot` elements equals `ports.length`
  - no two hotspots overlap, at window widths 1400, 900 and 600
  - a real mouse move (`page.mouse.move`) to the centre of a hotspot shows `.port-tooltip` with that port's `Name:`
- Front-face fixture: zero hotspots, and the no-ports warning shows.
- An `image_type: "link"` fixture renders.
- An error fixture (`{error: "..."}`) shows the error alert, and no image or hotspots are left over from before.
- After resizing, hotspots stay centred on their ports. Check one hotspot's centre against the port `loc` scaled to the image.

### 6.4 Share, viewer and cablediagram link tests

- Copy Share link:
  - the clipboard holds `…/viewer.html?<query>`, with no `json`, `vssx`, `individual` or `env` (prod)
  - the button shows the copied state, then resets
  - with clipboard permission denied, the fallback runs and nothing throws
- With Staging selected, the share link contains `env=staging`, and the viewer calls the staging endpoint.
- Viewer:
  - opening a share link from each golden subset state renders the same summary chips as the builder
  - flip front/back changes `face` only
  - Download PNG and Download Visio links equal the API URL and the API URL + `&vssx=True`
  - an empty query shows the "no configuration" message
- **Open in Cable Diagram** (builder and viewer): the href equals `CABLEDIAGRAM_URL + '#prd=' + encodeURIComponent(apiUrl without json/vssx/individual)`, and the link opens a new tab. Cover a datapacksv2 state and a staging state, which are the encoding edge cases.
- **Cross-repo smoke (manual or `@live`):** take the link from the builder and open it in cablediagram (local dev server or live); the rack builds with cables.

### 6.5 Downloads and individual mode

- Visio download goes to `apiUrl + "&vssx=True"`.
- With `individual=TRUE`: after the image shows, the page goes to the `individual` URL; the test should catch the download request.

### 6.6 Page health

- No console errors on load and on Generate, on either page.
- Axe or a similar check finds no critical accessibility violations.
- Every `?v=` value is the same within each page and has changed from the previous release.
- Both pages still load with JS and CSS served from a clean cache (new browser context).

### 6.7 Run before merging

```bash
cd ui/tests && npm ci && npx playwright install chromium
npm test             # unit: golden URLs + visibility
npx playwright test  # e2e (mocked API)
npx playwright test --grep @live   # optional live smoke
```

For cablediagram: `npm run lint && npm run typecheck && npm test && npm run test:e2e`.

The Python suite (`python test.py all --git-state <hash>`) covers image generation. It doesn't need to run for a UI-only change, but run it if anything outside `ui/` changed.

---

## 7. Delivery

1. PR 1: Phase 0. Extract `urlbuilder.js`, capture the golden baseline, add the test harness. **No visual change.**
2. PR 2 (cablediagram repo): the `#prd=` deep link and its tests. Deploy.
3. PR 3: shared `theme.css`, builder redesign, viewer moved to shared tokens, and Open in Cable Diagram in both pages.
4. Each PR includes before/after screenshots (builder FA back with hover, FB //S, error state, mobile width) and the §3.5 checklist.

---

## 8. What was built (Phase 0 and Phase 1)

- `ui/urlbuilder.js`: URL building and FA visibility rules as plain functions.
- `ui/builder.js` + `ui/index.html`: the new builder. The form is generated from schemas in `builder.js`. It replaces `purerackdiagram.js`, `purerackdiagram.css` and `mfgui.js`, plus the Bootstrap 3 and jQuery UI dependencies.
- `ui/theme.css`: shared tokens and components for both pages. Primary buttons use `--accent-strong` (#d24100) because white on #fe5000 fails WCAG AA contrast.
- `ui/rackviewer.js`: shared port hover, summary chips, port table, copy, toast and modal helpers.
- `ui/tests/`:
  - `golden/states.mjs`: 74 configurations
  - `golden/urls.json`: URLs and visibility captured from the old builder by `golden/capture.mjs`
  - `unit/`: urlbuilder tests
  - `e2e/`: Playwright tests, offline: API, CDN scripts and analytics are all stubbed

  Run them as in §6.7. Tests use Playwright's bundled Chromium (`npx playwright install chromium`), because the system Chrome (`PW_CHANNEL=chrome`) sometimes failed to open a browser context in time.
- Differences from the old builder, all intentional:
  - Group headers ("X Arrays:", "Current Sizes:") are option groups and can't be selected.
  - The FA form applies the visibility rules on page load. The old builder only applied them after the model or face changed.
  - Add-on cards can be removed one at a time.
  - Data pack and blade builder errors show as toasts instead of `alert()`.
  - Fetch failures show an error instead of failing silently.
  - An error clears the previous diagram's hotspots.
