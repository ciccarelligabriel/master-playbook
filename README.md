# Master Playbook — Canadian 12-Man Coaching Studio

A local-first, zero-backend static web application built with **Vite + React 19 + TypeScript + Tailwind CSS v4 + `react-konva` + `idb-keyval` + `jspdf`** for designing, organizing, branding, and exporting a Canadian 12-man football Master Playbook.

## Architecture & Google Drive Sync Design

- **Empty Static App Shell:** No playbook data, diagrams, team logos, or OAuth client IDs are stored in this repository or on any backend server.
- **Local Folder Storage (File System Access API):**
  - On first launch in Chrome or Edge, select your local `MasterPlaybook/` directory (for example, inside Google Drive for Desktop).
  - The directory handle is saved in IndexedDB (`idb-keyval`) so returning sessions offer a single-click **Reconnect Folder** flow.
  - Auto-creates the folder tree on first connect:
    - `/brands/` — team crest/logo image files (`PNG`, `JPG`, `WebP`, `SVG`)
    - `/formations/` — reusable 12-man formation templates (`.json`)
    - `/plays/` — one `<id>.json` + one crisp 2× white-background `<id>.png` per play
    - `/installs/` — install deck manifests (`.json`) with optional Google Slides `presentationId`
    - `config.json` — brand profiles, `activeBrandId`, optional `googleOAuthClientId`, and editor defaults

## Implemented Phases

### Phase 1 — Master Library & 12-Man Canadian Play Designer
- **Balanced Run & Pass Categorization:** Separate **Pass Concept** (`Quick`, `Intermediate`, `Deep`, `Screen`, `RPO`, route structure, protection, read filter, **A.C.T.S.** eye fixes) and **Run Concept** (`Inside Zone (IZ)`, `Outside Zone (OZ)`, `Gap Scheme (Gap)`, Run Option concepts such as `Zone Read`, `Triple Option`, `Speed / Pitch Option`, `RPO / Gift Tag`, `Bash / Counter Read`, plus `Aiming Point`, `OL Blocking Rule`, `RB Track`, and `Option / Read Key`).
- **Filterable Master Library:** Instant search across play names, families, formations, run rules, A.C.T.S. keys, assignments, and coaching notes; dynamic Pass/Run filter rows with AND-across-categories / OR-within-category logic, Clear All, and active count badge.
- **Library Quick Actions & Bulk Install:** Open in Editor, Duplicate, 1-Click Flip Copy, Delete, Add to Install / Add & Open Install, bulk selection checkboxes, and Quick-Open Install bar.
- **Canadian 12-Man Interactive Canvas:** 65-yard field width with 5-yard lines, rotated on-field yardage numbers (`30`/`40`/`50`/`55`/`20`/`10`), 1-yard neutral zone, 24/41-yard hash marks, toggleable Field View (`Open Field`, `55-Yard Line`, `Red Zone`, `Goal Line`), Ball Placement (`Left Hash`, `Middle`, `Right Hash`), grid snapping (`0.5 yd` / `1 yd`), Undo/Redo, continuous multi-style routes, magnetic route branching, waggle motion, T-cap blocks, zone shading, annotations, and 2× white-background PNG export.
- **Offense, Formations & 12-Man Defense Overlay:** Draggable 12 offensive players, reusable formations saved to `/formations/`, and toggleable 4-3 / 3-4 Canadian defensive overlays (`Cover 3`, `Cover 2`, `Man-Free`) with export toggle.

### Phase 2 — Brand Profiles & 16:9 Install Deck Builder
- **Brand Profiles Manager (`/brands/` + `config.json`):** Create, edit, delete, and switch between multiple team profiles (e.g., *Barons Varsity*, *Barons Bantam*) with custom team name, logo upload, primary color, accent color, and slide background color. Switching the active brand restyles all install slides live.
- **16:9 Install & Playbook Builder (`/installs/`):**
  - Drag-and-drop reorderable slide list with Move Up/Down, Duplicate, and Remove controls.
  - Four logical `1920×1080` slide layouts scaled cleanly to fit any viewport:
    1. **Cover:** logo/monogram, team name, title, team level badge, subtitle, and season/date footer.
    2. **Section Divider:** full-width banner with section title and bucket/protection subtitle.
    3. **1-Play Install Card:** branded header, large white-background diagram PNG, coaching points, **Protection & A.C.T.S. Eye-Fix** card (for Pass plays) or **Run Scheme & Option Keys** card (for Run plays), positional assignments table, and per-install `titleOverride` that leaves the master play unchanged.
    4. **Multi-Play Grid:** `2×2` or `3×2` summary grid of diagram PNGs with titles, scheme/tempo metadata, and Tier badges.
  - **Installs** tab in the header and **Open Install** flow directly from the Master Library.

### Phase 3 — Local 2× PDF & Client-Side Google Slides Export
- **Local PDF Export (`jspdf`):** Rasterizes every slide onto an offscreen `1920×1080` HTML5 Canvas (2× resolution of a standard 960×540 16:9 slide) and compiles a print- and iPad-ready landscape PDF (`10 in × 5.625 in`).
- **Client-Side Google Slides Export (Zero Backend):** Uses Google Identity Services OAuth directly in the browser with `drive.file` and `presentations` scopes. Exports each slide PNG to Drive folder `_PlaybookSlideExports`, creates a new 16:9 deck or **updates the existing deck in place** (keeping the bookmarked link via `presentationId`) in a single atomic `presentations.batchUpdate` call, opens the deck in a new tab, and saves `presentationId` back to the manifest.

## Google Slides Export Setup (Client-Side OAuth)

Because this app has no backend server, each coach/organization provides their own free Google Cloud OAuth 2.0 Web Client ID:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create (or select) a project.
2. Enable both **Google Drive API** and **Google Slides API**.
3. Configure the **OAuth consent screen** (add your Google account as a test user if kept in *Testing* mode).
4. Under **Credentials → Create Credentials → OAuth client ID**, select **Web application**.
5. Add your hosted app URL (e.g., `https://12man-playbook.vercel.app`) — and `http://localhost:5173` if testing locally — under **Authorized JavaScript origins**.
6. Copy the generated Client ID (`*.apps.googleusercontent.com`), open the **Settings** gear icon in Master Playbook's header, and save it. It is stored locally in your `MasterPlaybook/config.json` as `googleOAuthClientId` (never committed to Git).

### How Google Slides Imports Slide Images
Google Slides' `createImage` API requires a fetchable HTTPS image URL at the moment `presentations.batchUpdate` runs. During export, the app:
1. Uploads each rendered `1920×1080` PNG to a Drive folder named `_PlaybookSlideExports`.
2. Grants a **temporary** `anyone` read-only permission on each exported PNG so Slides can fetch it.
3. Calls `presentations.batchUpdate` once to insert every new full-bleed slide and remove old slides (on in-place updates) so the bookmarked Slides URL never changes.
4. Immediately **revokes** every temporary public-read permission in a `finally` block (on both success and error), keeping your Drive files private afterward.

## Local Development & Verification

```bash
npm install
npm run dev        # Start local dev server
npm run typecheck  # Run TypeScript check
npm test           # Run Vitest unit tests
npm run lint       # Run oxlint (0 warnings required)
npm run build      # Production static build -> dist/ (code-split)
```

## Static Hosting (Vercel / GitHub Pages)

- **Vercel (recommended):** Connected directly to `main` (`npm run build`, output directory `dist`). Pull requests automatically receive preview URLs.
- **GitHub Pages:** Includes `.github/workflows/deploy.yml` (runs `typecheck`, `test`, `build`, and deploys `./dist`). Enable **Settings → Pages → Source: GitHub Actions** if hosting on GitHub Pages. *(The conflicting default `static.yml` workflow has been removed.)*
