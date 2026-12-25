# FactoryMind development rules

## Scope and workflow
- Phase 4 Gemini/LangGraph read-only investigations, recommendations, evidence persistence and manager integration are authorized by the latest brief. Preserve Phase 3, its database records and the public landing. Stop before negotiation, counterfactual recovery simulation, approval execution or autonomous recovery loops.
- Read ARCHITECTURE.md, DESIGN_SYSTEM.md and IMPLEMENTATION_PLAN.md before changes.
- Keep apps/web (Next.js App Router, TypeScript, Tailwind, npm) and apps/api (Python 3.12, FastAPI) independent.
- Use npm and its lockfile in apps/web; use uv and a Python 3.12 virtual environment in apps/api.
- Consult apps/web/AGENTS.md and the installed Next.js documentation for framework changes.
- Never overwrite unrelated files or commit credentials, environments, build outputs or local databases.
- Install dependencies only when required by the current phase. No Docker, Redis, PostgreSQL or WSL requirement.
- Do not delegate work to sub-agents unless the user explicitly requests it.

## Safety and evidence
- All industrial data and actions are simulated. Never connect to physical machinery.
- Never generate unauthorized physical repair instructions. Worker tasks reference reviewed safety content.
- Retrieve operational facts from simulation tools. Distinguish evidence from hypotheses.
- Use deterministic calculations for throughput, forecasts, costs and comparisons. Record units and assumptions.
- Restrict each agent's tools. No model-generated SQL, arbitrary shell execution or direct execution tools.
- Future recovery-plan execution requires explicit human approval of an exact immutable plan version. Phase 3 direct user-selected simulation controls are authorized by the Phase 3 brief and do not implement that future workflow.
- Validate state versions, expiry, authorization and idempotency within the execution transaction.
- Keep append-only audit events and bounded retries/replans. Fail closed on uncertainty or provider failure.
- Never log secrets. Gemini credentials belong only in backend environment variables.
- No fake activity streams, fabricated metrics, false online states or nonfunctional controls.

## Quality and accessibility
- Validate API inputs and structured agent outputs with Pydantic. Version API routes under /api/v1.
- Use strict TypeScript; avoid any and suppressions that hide real failures.
- Follow the four-color palette, local fonts, keyboard access, non-color status cues and reduced motion.
- Test meaningful contracts, CORS, deterministic calculations and approval/execution invariants as implemented.
- Run frontend lint, typecheck and production build; run backend pytest when the runtime is available.
- Report actual results and blockers. Never describe unrun tests as passing.





