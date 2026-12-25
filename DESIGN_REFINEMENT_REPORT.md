# Landing-page design refinement

## Delivered
The existing app was refined in place. No backend source, API contract, database or agent code changed.
The FastAPI health endpoint remains online and CORS-enabled for the local frontend.

- Stronger Manrope 700/800 headings; 18–20px explanatory body text; 16px/600 controls.
- Explicit additional local Manrope, Inter and Hindi font-weight imports from existing packages.
- Full-width hero composition: 90% page width, 580px desktop scene, meaningful product explanation.
- Clear Detect -> Investigate -> Recover -> Verify workflow with less repetitive copy.
- Accessible text-led capability accordion, replacing the decorative orbit illustration.
- Removed the extra decorative feature strip and duplicated worker photo.
- Simplified Worker/Manager previews; no decorative fake chart or fabricated operational metrics.
- Larger machine selectors, visible operation names, clear machine descriptions and nominal capacities.
- Procedural model changes: lower three-quarter camera, wider belts, machine IDs, moving drill
  head and cutter blade, improved light contrast; removed camera orbit/parallax and roof framing.
- Original lightweight isometric SVG architectural fallback with selectable machines, shared
  coordinates/IDs, conveyors, racking and finished storage. No external asset download.
- Automatic fallback on renderer failure and a retry control; explicit 2D process view retained.
- Reduced-motion and pause behavior preserved. Essential instructions are readable outside visuals.
- DESIGN_SYSTEM.md replaced with the refined typography, composition and accessibility rules.

## Files
Updated:
- apps/web/src/app/globals.css and layout.tsx.
- apps/web/src/components/landing/landing-page.tsx and workspace-preview.tsx.
- apps/web/src/components/factory/factory-viewer.tsx and factory-scene.tsx.
- DESIGN_SYSTEM.md.

Added:
- apps/web/src/components/landing/innovations.tsx.
- apps/web/src/components/factory/factory-illustration.tsx.
- DESIGN_REFINEMENT_REPORT.md.

Dependencies installed: none. Existing Fontsource packages already contain the required weights.
Licensed photography remains local; original illustration/model code needs no third-party assets.

## Actual verification
- npm run lint: PASS, clean after removing an unused scene ref.
- npm run typecheck: PASS.
- npm run build: PASS; all existing product routes generated.
- HTTP /, /demo, /worker, /manager and /credits: all 200.
- GET /api/v1/health: 200 with status ok and simulation_only true.
- CORS: Access-Control-Allow-Origin returned http://127.0.0.1:3000.
- Backend main.py SHA256 unchanged:
  CA8C43A799F70C1B12F06243D853603FBD3D37B45FC2C04AA3E153DF73B1402D.
- Browser desktop: new hero, dark problem section, readable diagram, full-width architectural
  fallback, footer/backend connection and text-led capability layout inspected.
- Browser 400px and 320px: hero/body text, navigation fit and architectural fallback inspected.
- Capability accordion: clicking Domino Effect Predictor displayed its matching explanation.
- No new backend tests were required because backend source was unchanged. Existing venv
  interpreter limitation is documented in PHASE_2_REPORT.md; no backend test pass is claimed.

## Limits
Chrome could not create a usable WebGL context during this refinement. The updated 3D model
passes compilation/types but its final appearance/motion was not visually verified. The new
architectural fallback was visibly verified instead. The Edge verification attempt timed out;
the browser connector host was also unavailable. No graphics/security settings were changed.

A compact mobile illustration height was adjusted after the visual review to remove unused
vertical space; the illustration's width and geometry remain unchanged.
No full cross-browser/physical-device matrix, performance benchmark, screen-reader audit or
Hindi speech output test was completed. Reduced-motion behavior remains implemented rather
than newly OS-emulated in this pass.
The demo is illustrative, not AI activity or validated industrial routing.
No database, Gemini integration, AI agents, physical machine controls or deployment was added.

