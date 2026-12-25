# FactoryMind architecture — Phase 3

## Implemented boundary
FactoryMind is a local, persistent virtual factory. All industrial records, actions,
readings, quantities and costs are simulated. There is no connection to physical machinery.
The public landing remains an illustrative product story. /demo and /manager now use
operational API snapshots. /worker remains a preview. No Gemini, LangGraph, negotiation,
recovery planning, autonomous rescheduling or operational approval workflow is implemented.

## Components and transactions
- apps/web: Next.js App Router / React / strict TypeScript; operations components poll snapshots
  every two seconds and fetch selected-machine history. Fetches never advance simulation.
- apps/api/app/models.py: SQLAlchemy 2 mapped relational schema.
- database.py: SQLite foreign keys, WAL, busy timeout, explicit read snapshots and BEGIN IMMEDIATE
  writes. RLock serializes local threads; SQLite serializes writes across processes.
- seed.py: validated, deterministic configuration; idempotent demo load.
- simulation.py: deterministic numerical tools and anomaly rules, with no HTTP dependency.
- store.py: scoped transactions, snapshots, optimistic versions, disruptions and reset.
- schemas.py: Pydantic request validation and core response contracts. Paginated operation
  collections currently expose column dictionaries inside a structured envelope.
- main.py: versioned FastAPI endpoints, Swagger, CORS and lifespan runner.
- manage.py: idempotent schema initialization and demo CLI.

The database defaults to apps/api/data/factorymind.sqlite3 (ignored by Git). DATABASE_URL
can select another SQLite database. SchemaVersion records baseline version 1; create_all
initializes missing tables, not column migrations. Future schema changes need reviewed migrations.
No database deletion occurs during seed or demo reset.

## Relational schema
Every domain record has UUID and UTC creation timestamp. Factory-owned entities have indexed
factory_id foreign keys. Inputs, enums, uniqueness and quantity checks constrain normal writes.

| Models / tables | Relations and purpose |
| --- | --- |
| Factory, ProductionLine | Factory configuration, operating hours, inspection/dispatch capacity; lines belong to factories |
| Machine, MachineDependency | Line membership, skilled-worker assignment, ranges, counters, WIP; source/target routing edges |
| SensorReading | Machine + session, virtual second, temperature °C, vibration mm/s, workload %, power kW, output/tick, condition |
| Worker, WorkerSkill, WorkerAvailability | Skills, role, shift and availability; session-scoped absence history |
| InventoryItem, SparePart | Raw/spare/finished units, initial/reorder stock, cost in INR paise, compatible spare type |
| Supplier, SupplierDelivery | Approved supplier, lead time, related stock, session, quantity, due time and receipt status |
| CustomerOrder, ProductionSchedule | Demand/deadline/fulfilled units; initial single-shift line allocation |
| MaintenanceRecord | Machine, optional technician and spare references; illustrative maintenance history |
| ProductBatch, QualityInspection | Session/line/sequence, machine trace, produced/inspected/good/defect units, inspector |
| Incident | Session/machine, category, dedup key, severity, state, triggering evidence |
| SimulationSession, SimulationEvent | Seed, clock, speed, counters/costs; chronological actual application events |
| SchemaVersion, RunnerLease | Baseline schema and cross-process automatic-runner ownership |

Partial unique indexes enforce one non-archived session per factory and one open incident per
session/dedup key. Telemetry indexes cover session/machine/time. Incident evidence keeps the last
20 trigger snapshots, including values and threshold references even after raw telemetry expires.
Events are append-only through this API; an administrator can still edit SQLite.

## Demo configuration
Two serial bracket lines: L01 M01 cutting 100 → M02 drilling 80 → M03 assembly 100 units/hour;
L02 M04 cutting 90 → M05 drilling 60 → M06 assembly 80. Both share inspection and dispatch,
each 160 units/hour. Nominal bottlenecks are 80 and 60; these are upper bounds, not output promises.
Cross-line compatible cut-component edges M01→M05 and M04→M02 have transfer capability 30/h,
but remain inactive. No routing is activated automatically.

Operating hours 08–16; six assigned skilled operators, one quality inspector, one dispatch
operator and a technician. Initial raw stock 5,000 steel blanks at ₹45/unit; drill/cutting/assembly
spares 8/12/6. Approved raw and tooling suppliers deliver 2,000 blanks after 4 hours and 10 drill
spares after 6 hours. Orders: 600 units due 6 hours and 400 due 8 hours. Machine hourly operating
costs are ₹280 cutting, ₹240 drilling and ₹200 assembly. Historical routine inspections and one
20-unit illustrative batch (19 good, 1 defective) live in a separate archived session; they never
inflate current-session output. Use batches/quality?all_sessions=true to retrieve historical seed data.

## Clock, production and constraints
Virtual time advances in fixed 10-second steps, through explicit POST advance or a one-second
background scheduler. Manual advance accepts integer multiples of 10 from 10 to 3,600 seconds,
and requires paused state. Speed is 1–120 virtual seconds per real second. Start/pause are
idempotent. One database lease coordinates runners; each transaction advances at most 240 virtual
seconds and clamps real elapsed time to 2 seconds. This deliberately drops long host sleep/stall
catch-up; it is not a real-time industrial scheduler. RUNNER_ENABLED=false allows manual-only tests.
Three consecutive runner transaction errors stop the runner and appear in simulation status.

For each machine: fractional capacity numerator += nominal units/hour × 10 × health factor;
whole output = numerator / (3,600 × 10,000), with fractional remainder carried while ready.
Only start-of-tick upstream inventory can be consumed. Whole unused capacity is discarded;
blocked stations clear fractional credit. A machine cannot exceed its rate, actual input,
500-unit buffer room, worker availability/skill, schedule or operating hours. Assigned workers
cannot be shared; unassigned stations allocate distinct eligible free operators.

One raw blank becomes one cut, drilled and assembled bracket. Raw admission is bounded by
remaining demand minus material already in the pipeline. Each assembly generates a traced batch.
Shared FIFO inspection releases good units into finished stock and permanently records defects.
Shared FIFO dispatch assigns only good stock to orders; fulfilment means dispatched, not merely cut.
Worker absence stops the relevant stage; a downstream buffer may temporarily sustain production.
Approved due deliveries add actual stock once. No resource is silently replenished.

Conservation: raw_consumed = current WIP + assembled; assembled = good + defective + awaiting QC;
good = dispatched + finished stock. Money is integer paise with fractional operating-cost carry.
Operating cost accrues while a station is processing, including fractional work, not while blocked.
Material cost is consumption-based; salaries, depreciation, purchase cashflow, energy tariffs and
logistics costs are outside this phase. Downtime includes starved/blocked/unavailable operating time.

Available line throughput is the minimum current resource-adjusted machine capacity. The overall
steady-state upper bound also respects shared QC/dispatch staffing/capacity and raw availability.
ETA is elapsed + FIFO remaining order units/current rate; null means blocked. It omits WIP startup,
future shifts/deliveries, future faults and defects, so is explicitly an optimistic steady-state estimate.
Schedules cover the initial configured shift only; no automatic next-day scheduling is performed.

## Telemetry and anomaly rules
Randomness is keyed by seed, virtual tick and machine code (quality uses batch sequence), never
UUID or GET count. Thermal inertia and smoothed vibration respond coherently to calculated load;
heat/vibration faults derate capacity. Seeded small noise is repeatable for equal action sequences.
Machine-specific configured temperature/vibration/workload ranges are simulation assumptions.
Ranges are configurable by PATCH. Health penalty: up to 50 points for excess temperature (2/°C),
40 for vibration (12/mm/s), 10 for excess workload. State is normal/warning/critical/offline/
maintenance/unknown. Missing/inconsistent data gives unknown score and stops that station.
Heuristic scores are not scientifically validated failure probabilities or safety thresholds.
Quality incidents require defects above configured cumulative rate after minimum samples,
or an explicit injected quality disturbance. Default defect probability 2%; quality injections add
severity × 0.75 capped at 95%. Rules are evidence-producing heuristics, not a predictive model.
Incidents are latched for review until demo reset; automatic incident resolution is future work.

Each machine retains at most 720 readings across all sessions after advance/injection. Reset
retains prior sessions and events; old telemetry is eventually trimmed. Events/batches/quality
records are paginated but not yet archived, so long-term database growth needs a future policy.

## API inventory
Health: GET /api/v1/health (unchanged), /docs and /openapi.json.
Factory root F = /api/v1/factories/{factory_id}.

| Method | Route(s) |
| --- | --- |
| GET / POST | /api/v1/factories — list/create validated configuration |
| POST | /api/v1/factories/demo — idempotently load seed |
| GET | F, F/overview, F/snapshot |
| GET | F/machines, F/machines/{machine_id} |
| GET | F/machines/{machine_id}/telemetry/latest, /telemetry, /dependencies |
| PATCH | F/machines/{machine_id}/ranges |
| GET | F/production-lines, F/production |
| GET | F/inventory, /spare-parts, /suppliers, /deliveries, /workers, /worker-availability |
| GET | F/orders, /schedules, /maintenance, /quality, /batches, /dependencies |
| GET | F/incidents, /incidents/{incident_id}, /incidents/{incident_id}/evidence, /events |
| GET | F/sessions, F/simulation |
| POST | F/simulation/start, /pause, /advance, /speed, /disruptions, /reset |

Collection envelopes: simulation_only, items, limit, offset; limit up to 500 (telemetry 720).
Session-scoped lists default current session; all_sessions=true explicitly includes history.
Writes require X-FactoryMind-Intent: simulation; browser Origin must be allowlisted. Validation
returns 422, wrong factory/target 404, stale version or conflicting operation 409, bad origin 403.
The intent header and CORS are local CSRF friction, not authentication or authorization.
Keep services on loopback. Do not deploy this prototype publicly without identity/role checks.
Most mutations accept expected_version; reset requires it plus the exact confirm_factory_id.
Reset is demo-only: archive old session, reset selected resources, retain unrelated factories.

## Frontend and rendering
Operational screens share one typed API client/dashboard, show loading/empty/errors, actual
stock/orders/people/deliveries/events/incidents, transparent capacity/costs and four telemetry charts.
Manager onboarding supports 1–4 serial lines, capacities, named skilled operators/availability,
stock, suppliers, hours and demand. The API supports up to eight lines and richer validated input.
The demo twin accepts an optional per-machine condition map in both retained WebGL and original
SVG fallback. Landing props retain their original scripted behavior. Custom factories use their
actual machine cards; the fixed six-station architectural twin is restricted to the seeded demo.

## Next phase (not implemented)
First add authentication/scoped roles, reviewed migrations and a deterministic counterfactual
comparison interface. Then agent proposals may consume bounded read/simulation tools, cite evidence,
and remain unable to execute unapproved changes. Future immutable plans, approval versions,
execution idempotency and verification require their own reviewed schema and tests.
