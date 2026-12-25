# FactoryMind implementation plan

## Completed through Phase 3
- Phase 1: independent Next.js/FastAPI apps, local configuration and health/CORS contracts.
- Phase 2: editorial landing, shared procedural 3D/SVG factory visuals, accessible controls,
  reduced-motion fallback, multilingual presentation and explicitly illustrative recovery story.
- Phase 3: SQLite/SQLAlchemy persistence, validated factory configuration, deterministic fixed-tick
  simulation, coherent telemetry, production/material/worker/quality/dispatch constraints, costs,
  anomaly evidence/deduplication, all ten real disruptions, scoped reset and versioned API.
- /demo and /manager consume persisted snapshots and telemetry, with start/pause/speed/manual
  advancement/injection/reset, onboarding, actual resource tables and event/incident evidence.
- Preserve landing presentation and /worker preview. No physical machinery integrations.

## Verification and evidence
See PHASE_3_REPORT.md for actual test counts and browser checks. Backend tests cover schema,
relationships, repeatable seed/ticks, capacity/conservation, resource shortages/faults, incident
creation/deduplication, persistence, history bounds, reset scope, concurrency/lease/start/pause,
API invalid inputs and frontend HTTP contracts. Frontend lint/types/build are required.

## Known prototype limits
Local use only; intent header is not auth. Schema baseline initialization is not a migration
framework. Single product, serial stages and one initial shift; no autonomous rerouting or
rescheduling. ETAs are optimistic steady-state estimates. Faults persist until demo reset;
incident automatic resolution and event/batch archiving are future work. Health is a transparent
simulation heuristic. Fixed six-machine twin is demo-only; custom factories use actual cards.

## Recommended next phase — pending authorization
1. Add identity, scoped roles, reviewed schema migrations and explicit archival policy.
2. Define calibrated deterministic what-if tools and immutable comparison snapshots.
3. Add evidence-backed investigation proposals with constrained read/simulation tools.
4. Design human approvals, immutable plan versions, idempotent execution and verification before
   any recovery mutation is permitted. Test stale approvals, authorization and failure handling.
5. Only then consider Gemini/LangGraph orchestration and department negotiation.

Stop after Phase 3; the items above are not implemented or automatically authorized by this plan.
