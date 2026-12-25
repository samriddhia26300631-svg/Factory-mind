# FactoryMind

A simulated factory management foundation with a polished illustrative landing, a persistent
SQLite factory, deterministic Python simulation and connected demo/manager workspaces.
Phase 3 is implemented. No physical machinery or AI agents are connected.

- Product: http://127.0.0.1:3000
- Operational demo: http://127.0.0.1:3000/demo
- Manager onboarding: http://127.0.0.1:3000/manager
- Swagger: http://127.0.0.1:8000/docs
- Health: http://127.0.0.1:8000/api/v1/health

## Exact Git Bash startup commands (this Windows project)
Use two terminals. Preserve existing .env files. Existing Python 3.12.10 and apps/api/.venv
work on this computer; do not recreate them. The earlier report of a missing interpreter was
caused by restricted sandbox access. The official installed interpreter works outside that sandbox.
The separate uv-managed Python hit Application Control; no policy changes are required.

Backend terminal:
```bash
cd '/c/Users/Samriddhi Asthana/OneDrive/Desktop/Factory mind/apps/api'
uv sync --frozen
[ -f .env ] || cp .env.example .env
./.venv/Scripts/python.exe -m app.manage seed --seed 42
./.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Frontend terminal:
```bash
cd '/c/Users/Samriddhi Asthana/OneDrive/Desktop/Factory mind/apps/web'
npm ci
[ -f .env.local ] || cp .env.example .env.local
npm run dev -- --hostname 127.0.0.1 --port 3000
```

If these ports already serve this project, use the running servers. Stop only servers you
started, with Ctrl+C. Requirements: Node.js/npm, uv and an administrator-approved Python 3.12.
No Docker, Redis, PostgreSQL, WSL, Gemini key or paid service is needed. For a fresh checkout,
create the venv with an approved Python 3.12 before uv sync; do not disable Application Control.

PowerShell backend equivalent from apps/api:
```powershell
uv sync --frozen
.\.venv\Scripts\python.exe -m app.manage seed --seed 42
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
macOS/Linux use .venv/bin/python instead of .venv/Scripts/python.exe. Those platform commands
are documented, not verified on this Windows machine.

## Configuration and persistence
Frontend NEXT_PUBLIC_API_BASE_URL defaults to http://localhost:8000. Restart Next after changes.
Backend CORS_ORIGINS allows localhost:3000 and 127.0.0.1:3000. Never place secrets in NEXT_PUBLIC
variables. Existing .env values are preserved; examples contain no credentials.

SQLite defaults to apps/api/data/factorymind.sqlite3; override with DATABASE_URL=sqlite:///...
using an absolute path when starting from different directories. RUNNER_ENABLED=true enables
automatic simulation. RUNNER_ENABLED=false supports manual-only operation and isolated tests.
The CLI `python -m app.manage init` initializes schema only; seed also idempotently creates demo.
Seed never erases existing progress. New seed values apply to a newly created or explicitly reset
session. Factory configuration is validated before rows are committed.

## Use the demo
1. Open /demo and choose **Launch Demo Factory**. This creates or reloads persisted progress.
2. The initial session is paused. Set advance to 600 and choose **Advance time** to fill the pipeline.
3. Inspect machine cards, line bottlenecks, charts, stock, inspected good/defect counts and orders.
4. Start automatic time, change speed, then pause. Polling itself never changes operational state.
5. Select a disruption, affected resource and severity. Inject; inspect its incident evidence and event.
6. Pause, type RESET and reset the selected demo to restore resources. Prior sessions are retained;
   other factories are unaffected. Reset requires an exact factory ID and current version in the API.
7. Open /manager to configure a separate factory: name, hours, lines, fixed serial machine types,
   capacities, skilled operator names/availability, inventory, suppliers/lead times and initial demand.

## Manual disruption checks
Run each from a fresh paused demo for isolated comparison. Use severity 1 unless stated. Choose
**Inject disruption**, advance 600–1,800 virtual seconds, then inspect the named resource, charts,
line rate, order estimate, incident evidence and event history. You can also combine disruptions.

| Select disruption | Affected target | What to verify |
| --- | --- | --- |
| overheating | M02 | Temperature rises, health warning/critical, reduced drilling capacity |
| vibration | M05 | Vibration rises, health/rate change, Line 2 bottleneck worsens |
| breakdown | M02 | Offline, zero available drilling capacity, assembly stops after existing buffer drains |
| spare shortage | Compatible drill cartridge | Actual stock becomes zero; shortage incident. Healthy machines keep producing |
| supplier delay | Illustrative Steel Supply | Pending delivery deadline moves later; receipt only when new due time is reached |
| worker absence | W02 / Ravi | Operator unavailable; drilling stops; availability history records absence and eventual return |
| demand increase | ORD-1001 | Actual order quantity increases; remaining units/ETA change |
| quality failure | Shared quality inspection | Higher defects after production/inspection; fewer good units available to dispatch |
| raw shortage | Steel bracket blanks | Stock becomes zero; cutting starves, later stages drain their WIP |
| sensor data | M06 | Try Missing and Inconsistent separately; unknown health, unavailable score, zero production at that station |

To verify supplier receipt/absence return, advance repeatedly in intervals up to 3,600 seconds
until the persisted due/return second. Inspection/dispatch require available skilled workers.
Repeating the same fault records every injection but keeps one unresolved incident per fault key.
Incidents are latched for review until reset; this phase does not implement recovery actions.

## API usage
All routes are under /api/v1; see Swagger for request/response schemas and constraints.
POST/PATCH require `X-FactoryMind-Intent: simulation`. Factory targets are checked within scope.
The intent header and CORS are not authentication; keep both services on loopback.

Factory root: /api/v1/factories/{factory_id}.
- GET/POST /api/v1/factories, POST /api/v1/factories/demo.
- GET factory overview/snapshot, machines/details/latest/history/dependencies, production-lines/progress.
- GET inventory/spare-parts, suppliers/deliveries, workers/availability, orders/schedules,
  maintenance/quality/batches, incidents/details/evidence, events and sessions.
- GET simulation; POST simulation/start, pause, advance, speed, disruptions, reset.
- PATCH machines/{machine_id}/ranges for simulated anomaly thresholds.
Collections use limit/offset. Session collections default current session; all_sessions=true includes
archived history. Historical illustrative seed quality records are intentionally separate from current output.
Most mutations accept expected_version; stale state returns 409. Reset requires it and confirm_factory_id.

## Verification commands (Git Bash)
Backend:
```bash
cd '/c/Users/Samriddhi Asthana/OneDrive/Desktop/Factory mind/apps/api'
./.venv/Scripts/python.exe -m pytest -q
```
Frontend:
```bash
cd '/c/Users/Samriddhi Asthana/OneDrive/Desktop/Factory mind/apps/web'
npm run lint
npm run typecheck
npm run build
```
Production frontend after build: `npm start -- --hostname 127.0.0.1 --port 3000`.
Tests use separate databases and never initialize or reset the developer database.
See PHASE_3_REPORT.md for actual results, inventory and rendered-page verification.

## Assumptions and next phase
This is a local single-product prototype: one blank per bracket, initial single-shift schedule,
finite buffers, configured heuristic ranges, integer minor-unit costs, steady-state ETA and no
routing/recovery automation. WebGL availability depends on the device; the SVG twin and machine
cards remain usable. Auth, reviewed migrations, archival, richer schedules, calibrated process
models and counterfactual planning are future work. Read ARCHITECTURE.md for exact calculations.
Stop at Phase 3. Gemini, LangGraph, department negotiation and operational approvals require a
separate phase; no packages or unfinished agent flows were added.
