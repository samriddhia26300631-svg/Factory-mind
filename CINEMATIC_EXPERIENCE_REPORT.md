# FactoryMind cinematic experience report

## Implementation
The public landing now uses one sticky miniature factory across six scroll chapters instead
of repeated section-specific viewers and button-driven story playback. Arrival motion starts
on visibility without a click. Existing operational routes, FastAPI, database and AI boundaries
are preserved. No dependencies, external models, music or image assets were added.

New files:
- apps/web/src/components/landing/cinematic-landing.tsx — six bilingual chapters, mutable scroll
  coordinate, sticky composition, chapter anchors, workspace entry and optional inspection.
- apps/web/src/components/landing/cinematic.css — desktop/mobile composition, SVG mechanical
  motion, reduced-motion/pause styles and chapter presentation.
- apps/web/src/components/factory/cinematic-motion.ts — shared camera keyframes, interpolation,
  scroll-derived story stages and compatible bypass coordinates.
- apps/web/src/components/factory/cinematic-fallback.tsx — animated SVG floor, physical component
  motion, articulated arm endpoints/payloads, drill heads, truck, scanner, fault and bypass.

Updated:
- app/page.tsx mounts the cinematic landing. Original landing components remain in the repository.
- factory-data.ts, shared-scene.tsx accept optional cinematic clock props while retaining one Canvas.
- factory-scene.tsx adds continuous camera framing, clearer machinery movement/payloads, loading
  road/truck, inspection, storage, dependency paths and physical bypass support.
- factory-illustration.tsx exposes its SVG ref/overlay slot and machine kinds for animated reuse.
- site/navigation.tsx observes nested story chapter anchors as well as ordinary sections.
- DESIGN_SYSTEM.md describes the continuous architecture, rules, fallback and scope.
- next.config.ts separates development .next from production .next-production. This avoids the
  observed Windows EPERM on a OneDrive reparse-point directory in old .next/static output.
- .gitignore and eslint.config.mjs exclude generated .next-production output. Source rules remain enabled.
- tsconfig.json includes the production generated route types, added by Next.js itself.

## Story and motion
Arrival: wide already-operating factory. Production: approach the connected serial flow.
Disruption: focus M02; warning, halted affected flow, upstream queue and starved assembly.
Investigation: pull back and connect maintenance/material/production/dispatch constraints.
Recovery: display scripted review, then illustrative approval and the compatible cut-part bypass.
Resolution: wide operating view with quality/loading/dispatch and Launch Demo Factory CTA.
M02 remains isolated; the illustrated recovery does not assert actual feasibility or execute anything.

The passive scroll handler reads actual chapter positions (including unequal mobile section heights),
writes a mutable ref and only changes React chapter/stage values at boundaries. Camera and objects
use delta-time frame updates, not React state per frame. Backward scrolling reverses story states.
Conveyor pieces, drill/cutter mechanisms, shoulder/elbow assemblies and carried parts physically move.
Ambient production runs independently from chapter scrolling. Offscreen/tab visibility and motion
preferences stop unnecessary animation. There is no scroll interception or forced animation completion.

SVG fallback uses the same machine floor and camera composition definitions. It animates actual
SVG component/arm/drill/truck geometry and preserves fault/investigation/bypass stages. Reduced
motion shows static chapter compositions; paused motion leaves content and links usable. Optional
renderer diagnostics expose actual context-failure text when available and allow explicit fallback
selection/retry. No browser flags, GPU settings or operating-system protections are changed.

## Verification
Code checks and numerical-path checks are separate from rendered-animation verification.
- Numeric checks passed for 501 camera samples, finite/positive framing, chapter-boundary
  continuity, clamping, all five scene-stage transitions and 100 valid bypass-path samples.
- Frontend lint, TypeScript and production build were executed; final outcomes are recorded below.
- HTTP /, /demo, /manager and /worker returned 200. Backend health returned ok.
- Read-only API checks preserved the existing demo: paused, elapsed 0, version 12.
- No operational mutation, seed, reset, migration or backend file change was performed.

Visual verification status: incomplete. The dedicated FactoryMind Chrome window was reported
minimized by the native browser tool, which could not inspect/restore it. User assistance was
requested; after the first restore response the tool still reported it minimized. Another Chrome
window contained unrelated private content and was not used for inspection. Automatic approval
review rejected an attempted read of that unrelated window. No bypass was attempted.

Therefore no claim is made that the new WebGL animation, animated fallback, camera transitions,
mobile layout or reduced-motion rendering has been visually verified. Prior reports about WebGL
unavailability are historical evidence, not a new driver diagnosis. The exact GPU/driver cause is
still unconfirmed. Build/type success and numerical checks are not proof of smooth rendering.

## Exact local Chrome verification
1. Start the existing frontend from Git Bash:
   cd '/c/Users/Samriddhi Asthana/OneDrive/Desktop/Factory mind/apps/web'
   npm run dev -- --hostname 127.0.0.1 --port 3000
   If the project server is already running, reuse it. Do not restart or reset the database.
2. Open http://127.0.0.1:3000/ in a visible Chrome window. Do not press Play. After loading,
   record two screenshots approximately two seconds apart at the same scroll position. Compare
   conveyor component locations, articulated arm pose, drill position and truck location.
3. Scroll slowly through Every machine matters. The same factory should remain mounted while
   its framing approaches the production line. The heading stays separate from the machinery.
4. Reach One fault. A chain of consequences. M02 should show a warning, Line 1 flow should stop,
   upstream parts should queue, Line 1 assembly should stop and Line 2 should keep operating.
5. Continue to Intelligence that sees the bigger picture. Camera pulls back; dependency links
   connect the scene to maintenance, materials, production and dispatch constraints.
6. Scroll into A smarter way forward. Read the scripted manager-review label first; continue
   slightly farther to show illustrative approval and the orange component on the bypass.
   This is a presentation stage, not actual user approval or an operational recovery plan.
7. Continue to Resilient factories. Empowered people. Framing widens; the factory remains active
   and Launch Demo Factory opens /demo. Manager and Worker links are also available from arrival.
8. Scroll backward through disruption and normal production. Fault/route states must reverse
   predictably; ambient objects may have advanced their normal loop phase meanwhile.
9. Use Pause animations in navigation. Compare screenshots again: mechanisms, parts, truck and
   camera should stop. Resume should continue without restarting the story or requiring navigation.
10. At Optional machine inspection & renderer information, note the active renderer/failure text.
    Select Inspect animated SVG fallback. Return to arrival and repeat steps 2–8. It must still
    move and tell the story without WebGL. Retry WebGL is optional, not required for the page.
11. If WebGL fails, inspect chrome://gpu in a separate tab and record WebGL/WebGL2 status and
    Problems Detected. Capture the actual error from the renderer information/Chrome console.
    Do not disable security, alter browser flags or change graphics settings to force a result.
12. In Chrome DevTools device emulation, check approximately 390×844 and 768×1024. The compact
    world should stay above readable copy; links/motion/menu/language remain reachable, with no
    horizontal overflow or scroll trap. Restore desktop emulation afterward.
13. In DevTools Rendering, emulate prefers-reduced-motion: reduce. Reload: static compositions,
    chapter copy, skip link, workspace entry and machine information should remain usable. Turn
    the emulation off afterward. Verify Hindi via the language selector and keyboard navigation.
14. In the console/elements, confirm at most one WebGL canvas is retained; no additional Canvas
    should be created per chapter. Confirm /demo and /manager still read operational API data.

Build output: npm run build writes .next-production; npm start uses the same production directory.
Development continues to use .next. No generated build folders should be committed.

## Final code-check results
- npm run lint: passed after adding the generated production-output ignore.
- npm run typecheck: passed, including generated route types.
- npm run build: passed using .next-production; all existing application routes generated.
- Live landing: HTTP 200 and includes the new arrival/recovery headings and cinematic world.
- Final read-only operational snapshot: still paused, elapsed 0, version 12.

These outcomes verify compilation, contracts and served content. They do not replace the pending
same-scene timestamp comparisons, mobile/reduced-motion browser pass or WebGL driver investigation.
