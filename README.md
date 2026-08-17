# knittingDesigner

A tool for designing hand-knit garments. Currently: pick a foot size and yarn
weight, rotate a 3D model of a sock, click a region (cuff, leg, or foot) to
paint a colorwork chart onto it, and export a printable row-by-row knitting
sheet or a JSON design file. Built to grow beyond socks over time.

**Live site:** `https://<your-github-username>.github.io/knittingDesigner/`
(replace once deployed — see [Deployment](#deployment) below)

## Getting started (local, no container)

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

`npm run build` produces a static `dist/` folder; `npm run preview` serves it
locally to sanity-check the production build.

## Getting started (recommended: dev container)

This repo includes a [dev container](https://containers.dev/) config
(`.devcontainer/`) so every contributor gets an identical environment —
same Node version, same tools — regardless of their host OS, with **no local
Node/npm install required at all**.

1. Install [Docker](https://www.docker.com/products/docker-desktop/) and the
   [Dev Containers VS Code extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
2. Open this folder in VS Code
3. Command Palette → **Dev Containers: Reopen in Container** (VS Code usually
   prompts for this automatically)
4. Once it's built, open a terminal (`` Ctrl+` ``) and run `npm run dev` as usual

The container also comes with [Claude Code](https://code.claude.com)
pre-installed via Anthropic's official dev container feature — run `claude` in
the integrated terminal to sign in and start a session. Because the container
runs as a non-root user and confines Claude to the mounted project folder, it's
safe to use `claude --dangerously-skip-permissions` in there for
uninterrupted, unattended work — see [Working with Claude
Code](#working-with-claude-code) below.

**Windows users:** for best performance, clone this repo inside your WSL2
filesystem (e.g. `\\wsl$\Ubuntu\home\you\...`) rather than the Windows
filesystem, and open it from there. Docker Desktop uses WSL2 as its backend
either way.

## Deployment

Pushes to `main` automatically build and deploy to GitHub Pages via
`.github/workflows/deploy.yml`. One-time setup after creating the repo:

1. Push this code to a **public** GitHub repo named exactly `knittingDesigner`
   (case-sensitive — if you name it differently, update the `base` path in
   `vite.config.js` to match)
2. In the repo, go to **Settings → Pages** and set **Source** to
   **GitHub Actions** (not "Deploy from a branch")
3. Push to `main` — the workflow builds and deploys automatically. Check the
   **Actions** tab for progress; the live URL appears there and in
   Settings → Pages once it's done

Nothing here needs a server — Vite's build output is static files, and GitHub
Pages just hosts them directly. The Dockerfile/dev container are purely a
development-environment convenience; they aren't part of what ships.

## Working with Claude Code

A workflow that tends to work well: use Claude in chat (claude.ai) for design
discussions and generating substantial new pieces before they touch the
project, and Claude Code (in the dev container above) for grounded,
day-to-day iteration on the actual files — bug fixes, refactors, small
features — since it can see and run the real project directly.

`.claude/settings.json` in this repo has a starter permission allowlist
(safe commands like `npm run dev`, `git status`) shared with the whole team.
Extend it as you find yourself repeatedly approving the same commands.

## Project structure

```
src/
  lib/                     Pure logic — no React, safe to unit test in isolation
    math.js                clamp, smoothstep
    constants.js           palette, region labels/metadata, yarn/fit presets
    sockSpec.js            EU size → cm conversion, the rule-of-thumb sock
                            construction calculator (stitch/row counts per region)
    chartUtils.js           the chart data model + grid/resize/flood-fill helpers
    sockGeometry.js         Three.js: builds the lofted 3D tube geometry per
                            region, and renders a chart to a canvas texture

  components/
    ui/                     Stat, Field, StickerThumb — small stateless bits
    Header.jsx              title, stats, save/load/stickers/print buttons
    Sidebar.jsx              foot size, yarn/gauge, fit, leg/cuff length
    Sock3DViewer.jsx         mounts and drives the Three.js scene
    ChartEditorModal.jsx     the region pattern editor (brush/bucket/stamp,
                              seam view, undo/redo, zoom, full/repeat mode)
    LockedColorPicker.jsx    solid-color picker for shaping regions
    StickerLibrary.jsx       sticker list + a small parallel paint editor
    PrintablePattern.jsx     the print-only knitting sheet

  App.jsx                    owns all shared state, wires everything together
  main.jsx                   React entry point
  index.css                  Tailwind + print layout rules

.devcontainer/                team dev environment (Docker + Claude Code feature)
.github/workflows/deploy.yml  builds and deploys to GitHub Pages on push to main
Dockerfile                    base image for the dev container (dev only, not prod)
```

## How the pieces fit together

`App.jsx` is the single source of truth for measurements, gauge, the chart
data for each region, sticker library, and which modal (if any) is open.
Everything else is a fairly plain function of props:

- **`Sock3DViewer`** takes the current `spec` (computed stitch/row counts)
  and re-lofts the 3D geometry whenever it changes. It reports clicks back
  up via `onOpenRegion` / `onOpenLocked` — it has no idea what a "chart
  editor" is, it just picks a region and hands the key back.
- **`ChartEditorModal`** is fully self-contained: it owns its own paint
  buffer, undo history, and zoom level, and only calls `onChange` when a
  change should be persisted (after a stroke, a bucket fill, a stamp, Clear,
  or a mode switch). `App` just stores whatever it's given.
- **`StickerLibrary`** works the same way for the sticker list and its own
  small draw editor.

## A known duplication, on purpose

`ChartEditorModal.jsx` and the `StickerDrawView` inside `StickerLibrary.jsx`
are two separate, nearly-identical implementations of the same thing: a
canvas-based pixel grid with brush/bucket/undo/redo/zoom. They were kept
separate rather than force-unified into a shared hook, mainly because the
region editor has extra concerns (seam-view tiling, the stamp tool,
full/repeat mode) that don't apply to stickers, and unifying them without
being able to test-run the result risked introducing a subtle bug in
already-working code.

If you want to de-duplicate them, a `usePixelCanvas` hook is the natural
shape: something like

```js
usePixelCanvas({ cols, rows, initialCells, onCommit })
// returns { canvasRef, cellPx, zoomIn, zoomOut, zoomFit,
//           handleMouseDown, handleMouseMove, handleWheel,
//           undo, redo, canUndo, canRedo, clear }
```

with the region editor layering seam-tiling, stamping, and mode-switching on
top via extra params or a second pass over the paint functions. Worth doing
once you're comfortable with how both editors behave today.

## Known limitations / rough edges

- **Construction math is rule-of-thumb**, not a rigorously verified pattern
  generator (see `sockSpec.js`). It's good for exploring a design; swatch
  and check fit before knitting a whole sock from these numbers. The
  written instructions for the heel turn especially are approximate —
  worth cross-checking against a real short-row heel tutorial.
- **Only one construction is implemented**: cuff-down with a heel flap and
  gusset. Toe-up and short-row-heel constructions would each need their own
  spec math (`sockSpec.js`) and region layout (`sockGeometry.js`).
- **No OrbitControls** — `Sock3DViewer` hand-rolls rotate/zoom via pointer
  events because OrbitControls wasn't available in the environment this was
  first built in. If your Three.js setup has it, swapping it in for the
  onDown/onMove/onWheel handlers would add inertia/damping for free.
- **Bucket fill doesn't wrap** across the seam the way painting and
  stamping do. Flood fill only operates within the canonical single-width
  array; extending it to wrap would mean crossing the column boundary
  during the fill, not just when initially clicking.
- **No live stamp preview** — placing a sticker is click-to-commit, with no
  ghost/outline following the cursor beforehand. Undo is there if it lands
  wrong.
- **Print layout is unverified in a real browser** by whoever built this —
  it's built from the same techniques real print stylesheets use, but
  hasn't been visually checked across browsers/paper sizes.
- **GitHub Action versions in `deploy.yml`** (`actions/checkout@v4`, etc.)
  reflect what was current when this was set up. If the workflow fails with
  a deprecation error, check the Actions tab for specifics and bump the
  version referenced.
