# Premium 3D landing page and UX refinement

## Scope
Refined the existing Next.js frontend in place. FastAPI source, API routes and health connectivity
were preserved. No database, Gemini calls, agent execution or physical machinery integration added.

## Implemented
- Exact requested hero supporting copy and clear primary/secondary CTAs; strong existing local
  typography and brand palette retained.
- New order: hero, Worker/Manager entries, industrial problem, monitoring, workflow, capabilities
  and domino chain, recovery story, worker accessibility, final assembly CTA/footer.
- One retained, lazily loaded WebGL renderer shared across registered factory surfaces. The most
  visible surface receives the renderer; others show the original architectural fallback.
- Overview, selected-machine inspection and closing-assembly camera profiles, smooth transitions,
  slow overview orbit, direct rotation, bounded zoom buttons, pause and reset.
- Shared housing/roller geometry and finish materials; conveyor rollers use instancing.
- Existing cutters, drilling stations, assembly cells, moving blades/spindles/arms and conveyor
  parts extended with assembly-part cycles and an illustrative alternative-route transfer.
- Faulted M02 remains isolated even after alternate routing; the affected first line stays stopped.
- Monitoring has fixed illustrative temperature/vibration/status fixtures with visible source
  disclaimers. These are not live readings, validated thresholds or predictive findings.
- User-triggered domino sequence: M02 -> M03 -> component buffer -> customer order, with directional
  links and manual steps. No real inventory/order data is invented.
- Six-chapter scroll/manual recovery story, play/pause/replay and a deliberate approval gate.
  Scrolling cannot approve; verification stays disabled until Approve example route is selected.
  The page-local approval receipt explicitly states that no factory action was executed.
- Machine information uses progressive disclosure in compact views; full information remains
  available in hero/monitoring. Story controls fit a laptop viewport.
- Navigation highlights the active section. Worker-route navigation is simpler.
- English/Hindi, keyboard dismissal, visible focus and large control targets retained/refined.
- Reduced-motion, hidden-tab/offscreen pause and renderer failure/retry paths.
- Final assembly reuses the same renderer/model rather than an additional WebGL scene.

## Files created
- apps/web/src/app/experience.css
- apps/web/src/components/factory/shared-scene.tsx
- apps/web/src/components/factory/demo-fixtures.ts
- apps/web/src/components/landing/workspace-entries.tsx
- apps/web/src/components/landing/monitoring.tsx
- apps/web/src/components/landing/domino-cascade.tsx
- apps/web/src/components/landing/recovery-story.tsx
- apps/web/src/components/landing/closing-cta.tsx
- PREMIUM_EXPERIENCE_REPORT.md

Updated: layout.tsx; factory-data.ts, factory-scene.tsx, factory-viewer.tsx,
factory-plan.tsx and factory-illustration.tsx; navigation.tsx; landing-page.tsx and
demo-page.tsx; DESIGN_SYSTEM.md, ARCHITECTURE.md and README.md.
Older preview/demo components are retained but are no longer the landing's main story.

Dependencies installed: none. No new third-party model assets were downloaded.
Original procedural geometry and licensed local photography are used.

## Actual verification
| Check | Result |
| --- | --- |
| npm run lint | PASS, clean final run |
| npm run typecheck | PASS |
| npm run build | PASS; all existing product routes generated |
| /, /demo, /worker, /manager, /credits HTTP checks | All 200 |
| API /api/v1/health | 200, status ok, simulation_only true |
| Local CORS | Exact http://127.0.0.1:3000 origin returned |
| Backend main.py | Hash unchanged from before the task |
| Desktop visual review | Hero, active nav, recovery story, inspection fallback and approval controls observed |
| Approval gate | Verify recovery disabled before approval; explicit page-local approval unlocked it |
| Replay | Restored Normal production and disabled verification again |
| Monitoring fault/reset | Sample changed from 54.2 C / 1.8 mm/s to 82.4 C / 5.7 mm/s; reset restored normal sample |
| Tablet | 768px layout inspected after overflow fix |
| Mobile | 320px entry/navigation layout inspected |
| Hindi | Translated workspace labels and mobile menu observed |
| Keyboard menu | Escape closed the translated menu |
| Actual revised WebGL animation | NOT VERIFIED; Chrome fell back after WebGL context failure |

The initial npm check was accidentally invoked from the monorepo root, which has no package.json;
it was rerun from apps/web. Subsequent checks passed.
Browser verification used native Chrome because the browser connector host was unavailable.
Existing dev services were used and left running.

A genuine resize bug was found: the failed/hidden renderer retained desktop width and widened
the mobile document. Hidden geometry is now zeroed, horizontal overflow is clipped, and the
768px/320px views were rechecked. A sticky story panel initially hid approval below the laptop
viewport; duplicate details were removed from that panel and approval was visibly rechecked.

## Backend integrity
apps/api/app/main.py SHA256:
CA8C43A799F70C1B12F06243D853603FBD3D37B45FC2C04AA3E153DF73B1402D
No backend packages, settings, source or mutation APIs were changed.
The existing backend-venv interpreter limitation from earlier reports was not addressed in this
frontend task. No backend Pytest execution/pass is claimed.

## Remaining limitations
- Chrome could not create a usable WebGL context in the test session. The architectural fallback,
  information, fixture controls and approval interaction were verified. Actual revised camera
  movement, zoom, machine cycles, cross-surface compositing and smoothness remain unverified.
- The single-renderer design and resource reuse are implemented in source, not a measured claim
  about GPU draw calls, frame rate, memory or low-power performance.
- The six-stage sequence is scripted presentation. Alternative routing is conceptual, not a
  validated machine-compatibility/capacity calculation or operational recovery verification.
- No formal screen-reader/WCAG audit, real Hindi audio output test, physical-device matrix or
  independently toggled OS reduced-motion test was performed in this pass.
- Motion/approval state is page-local and not persisted. There is no authentication/real approval
  service yet. A real system must validate plan versions, state, authorization and measurements.
- No new external GLTF/GLB models were sourced; procedural forms are illustrative.
- Database, live telemetry and AI agents remain outside scope.
