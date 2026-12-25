# FactoryMind design system

## Product, palette and typography
FactoryMind presents a living architectural miniature, with explanatory text outside the
machinery. All industrial data and landing sequences are simulated. Operational dashboards
at /demo and /manager remain separate from the scripted public story.

| Token | Value | Role |
| --- | --- | --- |
| Warm Ivory | #F5F3EE | Main canvas, copy and control surfaces |
| Forest Green | #182C28 | Headings, actions, machinery and labels |
| Charcoal | #252525 | Body copy |
| Burnt Orange | #C46A35 | Fault symbols, alternative path and progress |

Neutral industrial metal, floor and border shades support the four brand colours. No colourful
dashboard overlays, decorative particles or unrelated photography. Communicate faults with both
symbols and written labels. Local Manrope 600/700/800, Inter 400/500/600/700 and Noto Sans
Devanagari provide readable English/Hindi typography. Desktop headings 60–80px, body 17–20px;
mobile headings approximately 40–46px. Hindi has additional line height and restrained tracking.
Controls have at least 48px height and visible keyboard focus. Text contrast targets WCAG AA;
formal accessibility certification is not claimed.

## Continuous cinematic storytelling architecture
The public route now mounts CinematicLanding. Existing landing components remain in the repo;
they are not independently mounted as repeated 3D scene cards in the new experience.

One sticky factory surface spans six normal-flow chapters. Desktop allocates approximately
37% to copy and 63% to the world; text never sits on top of busy machinery. The navigation stays
available. Mobile keeps a compact 43svh sticky world above each chapter's readable text, with
normal browser scrolling. There is no wheel interception, scroll trap, compulsory playback or
required Play/Next button. Demo, manager and worker entry links are available from the beginning.

FactorySceneProvider owns the one retained React Three Fiber Canvas. FactorySurface registers
its bounds. The provider repositions that same canvas over the visible surface and pauses it
when offscreen or the tab is hidden. Operational routes retain their existing renderer/status
integration. Cinematic props are optional, so operational views retain their normal behavior.

A passive scroll listener, coalesced by requestAnimationFrame, writes normalized progress 0–5
into a mutable ref. No per-frame React state drives the world. Chapter/stage state updates are
only needed at discrete boundaries; React bails out when values are unchanged. CameraRig reads
the ref in useFrame, interpolates chapter positions/targets/orthographic zoom and applies
exponential delta-time damping. Direct scroll reversal returns to the corresponding story state.
Gentle ambient drift operates near arrival/resolution. Cinematic camera controls yield to the
scripted path; optional machine inspection is a separate section, not a prerequisite to motion.

| Chapter | Camera and scene action | Written context |
| --- | --- | --- |
| Arrival | Wide factory, machinery/parts/truck already moving | Factories that think. People who thrive. |
| Production | Approach serial cutting/drilling/assembly | Every machine matters. |
| Disruption | Focus M02, warning, stop affected flow, upstream queue | One fault. A chain of consequences. |
| Investigation | Pull back, connect maintenance/materials/production/dispatch | Intelligence that sees the bigger picture. |
| Recovery | Show compatible transfer bridge, review then illustrative bypass | A smarter way forward. |
| Resolution | Reopen composition towards quality and dispatch | Resilient factories. Empowered people. |

The scroll coordinate—not elapsed playback time—selects disruption/recovery. Early recovery
shows a clearly labelled scripted manager review; further scrolling shows illustrative approval
and the example bypass. This is not user consent, an authenticated approval, live AI reasoning,
a computed feasible plan or execution of an operational action. M02 remains isolated.

## Autonomous physical motion
Existing procedural machinery, shared geometry/materials and instanced rollers are reused.
Conveyor components physically translate, drill heads descend/rotate, cutter blades rotate,
articulated shoulders/elbows carry a visible component and assembly parts move to the conveyor.
The cinematic extension adds quality inspection/scanning, finished storage, loading road and
an automatically moving truck. Alternative-route components follow an explicit cross-line path.
Timers accumulate clamped frame deltas, preserve phase across pauses and do not set React state.
Loop seams at part entry/exit are concealed by edge fading/occlusion where implemented.
There is no music or externally downloaded visual/model asset.

## Meaningful animated WebGL fallback
CinematicFallback reuses the same original FactoryIllustration floor/machines with animated SVG
parts, articulated arm endpoints and carried pieces, drill heads, rotating cutters, truck,
inspection scanner and bypass component. It uses the same chapter camera keyframes as WebGL;
viewBox interpolation provides an orthographic pan/zoom instead of a static error poster.
Fault state stops the first line and queues cut parts; Line 2 keeps moving. Investigation
connections and the recovery route appear with the same chapter state as the 3D experience.

The hidden SVG does not animate when WebGL is visible. IntersectionObserver/tab visibility
stop the fallback loop offscreen. CSS motion also pauses with the page controls. Reduced motion
renders static chapter compositions and preserves all copy/navigation/inspection; it does not
require a WebGL context. Explicit pause stops object and camera animation without blocking scroll.
The live operational fallback remains static by default; these animated extensions apply only
to the public cinematic story.

Renderer information is progressively disclosed under optional inspection. It identifies WebGL,
loading SVG, forced animated SVG, context-failure fallback or reduced-motion mode. A real renderer
failure message is retained when available. Retry is explicit; no graphics, security, browser flags
or driver settings are changed. The SVG mode can be selected for debugging without causing a
second WebGL context. A WebGL claim requires actually observed rendering, not a passing build.

## Performance and accessibility
- One retained renderer, lazy-loaded through Next dynamic import; shared model buffers/materials.
- DPR 1–1.5, lower cap for low-core devices, bounded shadow map; no expensive postprocessing stack.
- Delta-time object updates, passive scrolling, coalesced layout reads and no frame-state rerenders.
- Pause animation on hidden tabs/offscreen, respect prefers-reduced-motion and explicit pause.
- Touch scrolling remains native over the canvas. Scene information has ordinary DOM alternatives.
- Sticky navigation, workspace entry links, skip-to-workspace, chapter anchors, visible focus,
  English/Hindi switching, descriptive labels and non-colour fault indicators.
- Full content remains available if WebGL fails, motion is paused or reduced motion is enabled.

## Boundaries
No backend, database or AI implementation changes are part of this animation task. The public
landing only reads the existing health endpoint. Simulation controls and persistent data remain
on operational application routes. Existing asset rights remain in ASSET_CREDITS.md and /credits.
See CINEMATIC_EXPERIENCE_REPORT.md for actual checks and local Chrome verification steps.
