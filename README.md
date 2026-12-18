# Master Playbook — Canadian 12-Man Coaching Studio

A local-first, zero-backend static web application built with **Vite + React + TypeScript + Tailwind CSS v4 + `react-konva` + `idb-keyval`** for designing, organizing, and syncing a Canadian 12-man football Master Playbook.

## Architecture & Google Drive Sync Design

- **Empty Static App Shell:** No playbook data, diagrams, or team branding are stored in this repository or on any backend server.
- **Local Folder Storage (File System Access API):**
  - On first launch in Chrome or Edge, select your local `MasterPlaybook/` directory (for example, inside Google Drive for Desktop).
  - The directory handle is saved in IndexedDB (`idb-keyval`) so returning sessions offer a single-click **Reconnect Folder** flow.
  - Auto-creates the folder tree on first connect:
    - `/brands/`
    - `/formations/`
    - `/plays/` (stores one `<id>.json` + one crisp 2× `<id>.png` per play to avoid binary/database sync conflicts across PCs)
    - `/installs/`
    - `config.json`

## Phase 1 Features (Implemented)

- **Filterable Master Library:** Instant search across play name, family/concept, formation, and coaching notes; 7 multi-select filter categories (Tempo/Type, Tier, Personnel, Route Structure, Protection, Read Filter, Direction) with AND-across-categories / OR-within-category logic, Clear All, and active count badge.
- **Library Quick Actions & Bulk Install:** Open in Editor, Duplicate, 1-Click Flip Copy (mirrors and exports a new `.json` + `.png`), Delete, Add to Install, and bulk-selection checkboxes.
- **Canadian 12-Man Interactive Canvas:** 65-yard field width with 5-yard lines, rotated on-field yardage numbers (`30`/`40`/`50`/`55`/`20`/`10`), 1-yard Canadian neutral zone, 24/41-yard hash marks, toggleable Field View (`Open Field`, `55-Yard Line`, `Red Zone`, `Goal Line`), Ball Placement (`Left Hash`, `Middle`, `Right Hash`), grid snapping (`0.5 yd` / `1 yd`), and Undo/Redo (`Ctrl+Z` / `Ctrl+Y`).
- **Offense, Formations & 12-Man Defense Overlay:** Draggable 12 offensive players (OL squares + skill circles), double-click editing, reusable formation templates saved to `/formations/`, and toggleable 4-3 / 3-4 Canadian defensive overlays (`Cover 3`, `Cover 2`, `Man-Free`) with export toggle.
- **Routes, Waggle Motion, Blocking & Annotations:** Player-attached straight stems, curved routes, zigzag/dashed pre-snap waggle motion, blocking lines with perpendicular T-caps, read color swatches, zone shading ovals/rects, text annotations, 1-click Horizontal Mirror/Flip, A.C.T.S. eye fixes, positional assignments, and 2× white-background PNG export.

## Local Development & Verification

```bash
npm install
npm run dev        # Start local dev server
npm run typecheck  # Run TypeScript check
npm test           # Run Vitest unit tests
npm run lint       # Run oxlint
npm run build      # Production static build -> dist/
```

## Static Hosting (GitHub Pages / Vercel)

- **GitHub Pages:** Includes `.github/workflows/deploy.yml`. Enable **Settings → Pages → Source: GitHub Actions** in your GitHub repository to auto-deploy `dist/` on every push to `main`.
- **Vercel:** Connect the repository directly (`npm run build`, output directory `dist`).
