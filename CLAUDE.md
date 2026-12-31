# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Keycap Profile Studio: a client-only React 19 + Vite + Tailwind 4 app that compares mechanical keycap profiles in 3D and as 2D cross-sections. It was exported from Google AI Studio.

## Commands

- `npm install --legacy-peer-deps` (plain `npm install` fails: the pinned `esbuild` ^0.25 conflicts with Vite 8's peer range)
- `npm run dev` serves on port 3000, bound to all interfaces
- `npm run lint` is type-checking only (`tsc --noEmit`, and `strict` is off)
- `npm run build`

Run npm test to compare measurements with meshes and sections across every profile and row. There is no ESLint. Check visual changes in the running app, in all four view modes (keys `1`–`4`).

`.env.example` lists `GEMINI_API_KEY`, but nothing in `src/` uses it. `@google/genai`, `express` and `dotenv` are unused template dependencies. In `vite.config.ts`, the `DISABLE_HMR` handling and the `copy-unbundled-src-assets` plugin are there for AI Studio; keep them.

## Architecture

Data flows one way: `App.tsx` state → `RenderState` → `ViewportStage` → `KeycapRenderer`.

- **`src/App.tsx`** owns all shared state (no store, no persistence) and the keyboard shortcuts. A new view option must be added to the `RenderState` interface in `webglRenderer.ts`, to the `renderState` memo **and its dependency list**, and to `handleResetAll`.
- **`src/components/ViewportStage.tsx`** is the only bridge between React and the renderer. It creates the renderer once, pushes state with `setState`, and calls pointer and camera methods on it directly. Camera position and animation live inside the renderer, outside React.
- **`src/components/ModifyProfilesModal.tsx`** is the profile picker: a table with one column per `SPEC_COLUMNS` entry. Its filters and sort are local state and never change the lineup. Their logic is in `src/data/profileTable.ts`, covered by `npm test`.
- **`src/engine/webglRenderer.ts`** is an imperative class with its own `requestAnimationFrame` loop, raw WebGL1 with inline shaders, and no 3D library. It draws to two stacked canvases: WebGL for meshes, and a 2D "HUD" canvas for labels, dimension lines and callouts. `split` mode bypasses the 3D path and is drawn entirely in 2D by `renderSplitCrossSections`. So a spec's hover callout has two implementations: `drawHoveredSpec3D` and `drawHoveredSpec2D`.
- **`src/engine/geometry.ts`** generates keycaps procedurally. `evalTopSurface` is the shared dish formula, but the walls and bevel are written out separately in `buildKeycapMesh` (3D) and `sampleAxisSlice` (2D slices). Change both together or the views disagree.
- **`src/data/profiles.ts`** holds the profile dataset, the shared types, the spec column definitions, the presets, and the derived metrics and formatting (`getProfileRowMetrics`, `formatSpecValue`). The metrics, mesh and cross-sections share evalTopSurface and getWallTop from profiles.ts. Contact height samples the top center. Keep dimension evidence in provenance.ts synchronized with profile edits.

### Constraints that are easy to break

- **Nothing may run off the page.** Camera presets back away until the caps and labels fit (`computeFitDist`), so a new 3D label must be included there. Popovers must be clamped to the stage, as the contour menu is. Check from 320 px wide, and in short windows.
- **Morphing needs matching topology.** Profile and row transitions interpolate vertices between two meshes on the GPU, and silently snap if index counts differ. Keep segment and ring counts independent of the profile.
- **Mesh indices are `Uint16`**, so a mesh is limited to 65,536 vertices.
- **`meshCache` is keyed by profile id, row, convex and cutaway.** Any new input to `buildKeycapMesh` must be added to the key.

### Conventions

- The UI follows the Instrument design system (`@hellosamblack/design-system`). Use its `ix-*` classes and the `*-ix-*` Tailwind colours from `src/index.css`, not hex values. The canvas HUD cannot read CSS variables, so it uses the `HUD` constants in `webglRenderer.ts`. The theme is fixed to dark by `data-theme` in `index.html`, because the HUD is drawn for dark only.
- Units are mm. X is width, Y is up, +Z is the front (towards the typist).
- `heights` and `angles` are indexed `[F, 1, Q, A, Z, Spc]`. A positive angle raises the rear edge, which is the opposite of Signature Plastics drawings.
- Row index 5 is the spacebar and is special-cased throughout: a convex top and zero `topZOff`. It is tilted by `angles[5]`. The arch height is `spacebarArch`, or `DEFAULT_SPACEBAR_ARCH` (1.45 mm) if unset. `getProfileRowMetrics` reports its dish depth as 0 and its centre height at the top of the arch. Peak height covers the typing rows only, except when the spacebar is the focus row: then it is the crest of the tilted arch.
- Each profile stores its colour twice, as `color` (RGB floats) and `hex`. Keep them in sync.
- Profiles are referenced by id string in `COMPARISON_PRESETS` and `DEFAULT_SELECTED` (`App.tsx`). Unknown ids are dropped silently.
- At most 5 profiles and at least 1 can be selected through the toggle handler.

## Dataset audit

Read `researchFindings.md` before changing profile values. It has sourced figures and supersedes the earlier `researchNotes.md`, which is not in this repo.

- `heights` is the rim plane at the key centre. Vendors mostly publish the tallest edge, so convert, and change heights and angles together.
- Applied 2026-12-30: Cherry, OEM, SA, SAL, KSA, MG, MDA (MelGeek's version, not Keychron's taller one), ASA, DSA, DSS, DCS (from the Signature Plastics drawing), the LSA/nSA split and the OSA wall.
- `getWallTop` supplies bevel dimensions to the renderer, metrics, mesh and sections.
- `approximate: true` marks profiles with unconfirmed dimensions and shows a ≈ badge. Remove it when a profile is confirmed.

## Live site (GitHub Pages)

https://hellosamblack.github.io/Keycap-Studio/ is built from `main` by `.github/workflows/deploy-pages.yml`.

- **Pushing to `main` is the only way to update the site.** A change that affects the app is finished when it is pushed and live, so offer to push once it is verified. Commits on other branches, or left unpushed, do not reach the site.
- After pushing, check that the deploy run succeeded (`gh run list --workflow deploy-pages.yml`). A failed type check, test or build leaves the previous version live.
- The site is served from `/Keycap-Studio/`, so `base: './'` in `vite.config.ts` must stay. In `src/`, import assets or prefix them with `import.meta.env.BASE_URL`: root-relative URLs like `/src/assets/...` work in dev but 404 on the site.
- Everything in `public/` is published.
- The Pages source must stay set to "GitHub Actions". Changing it needs the `hellosamblack` account; `JLControls` can push but is not a repo admin.

## Syncing to AI Studio

This git repository is the source of truth. The old manual copy process (`.baseline/` and `AI_STUDIO_SYNC.md`) is retired; use git history to see what changed.

If the app is also edited in AI Studio, bring those changes into git before continuing work here, so neither side overwrites the other.
