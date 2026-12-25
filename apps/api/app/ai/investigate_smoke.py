"""Real end-to-end Gemini investigation in a separate persistent verification database."""
import asyncio
import json
from pathlib import Path
from app.config import Settings
from app.store import Store
from app.seed import demo_configuration
from app.schemas import DisruptionInput
from app.agents.service import InvestigationService
from app import models as m

async def main():
    url="sqlite:///"+(Path(__file__).resolve().parents[2]/"data"/"phase4-live.sqlite3").as_posix()
    config=Settings(database_url=url,ai_auto_investigate=False,ai_max_agents_per_run=2)
    store=Store(url);config_input=demo_configuration(43);config_input.name="Phase 4 live Gemini verification — simulated"
    factory_id=store.create(config_input)
    machine=store.snapshot(factory_id)["machines"][1]
    store.disrupt(factory_id,DisruptionInput(kind="breakdown",target_id=machine["id"],severity=1))
    incident=store.snapshot(factory_id)["incidents"][0]
    service=InvestigationService(store,config)
    try:
        run_id=service.repo.enqueue(factory_id,incident["id"])
        claimed=service.repo.claim("live-smoke")
        if claimed!=run_id:raise RuntimeError("verification_queue_has_earlier_work")
        await service.execute(run_id)
        run=service.repo.details(factory_id,run_id)
        calls=service.repo.records(factory_id,run_id,m.AgentToolCall)
        findings=service.repo.records(factory_id,run_id,m.AgentFinding)
        print(json.dumps({"live_gemini":True,"model":service.provider.model,"model_version":service.provider.model_version,"factory_id":factory_id,"run_id":run_id,
            "status":run["status"],"error":run["error"],"provider_diagnostic":service.provider.diagnostic,"model_calls":run["model_calls"],"agents":run["selected_agents"],
            "completed_agents":run["completed_agents"],"tool_calls":len(calls),"validated_findings":len(findings),
            "recommendations":len(run["result"].get("recommended_actions",[])),"verification_database":"data/phase4-live.sqlite3",
            "operational_snapshot_unchanged":store.snapshot(factory_id)["factory"]["version"]==run["state_version"]}))
    finally:await service.close()

if __name__=="__main__":asyncio.run(main())



