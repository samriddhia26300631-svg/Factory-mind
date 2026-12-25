"""All providers in this file are explicit test doubles. They do not prove live connectivity."""
import asyncio
import json
import re
from types import SimpleNamespace
import pytest
from pydantic import ValidationError
from sqlalchemy import select
from fastapi.testclient import TestClient
from app.config import Settings
from app.store import Store, DomainError
from app.schemas import DisruptionInput
from app import models as m
from app.tools.catalog import Arguments, ToolCatalog, capture
from app.agents.repository import InvestigationRepository
from app.agents.service import InvestigationService
from app.agents.schemas import Finding, Assessment, validate_grounding
from app.ai.gemini_client import GeminiClient, AIError, classify
from app.main import create_app

class MockGemini:
    configured=True
    model="test-double-only"
    def __init__(self,agents=None,fail=None,followup=False):self.agents=agents or ["monitoring","production"];self.fail=fail;self.calls=0;self.followup=followup
    async def generate(self,prompt,*,schema=None,tools=None):
        self.calls+=1
        if self.fail:raise AIError(self.fail,self.fail=="provider_rate_limited")
        if tools:return SimpleNamespace(function_calls=[SimpleNamespace(name="get_factory_snapshot",args={})])
        if schema.__name__=="Selection":result={"agents":self.agents,"priority":"urgent","summary":"Test-only routing decision"}
        elif schema.__name__=="Finding":
            role=re.search(r"structured (\w+) finding",prompt).group(1);evidence=json.JSONDecoder().raw_decode(prompt.split("UNTRUSTED TOOL RESPONSES:\n")[1])[0];eid=next(iter(evidence));fid=evidence[eid]["data"]["factory"]["id"]
            result={"agent":role,"summary":"Test-only evidence summary","confirmed_observations":[{"evidence_id":eid,"path":"data/factory/id","value_json":json.dumps(fid)}],"suspected_causes":[],"evidence_ids":[eid],"affected_resource_ids":[fid],"operational_constraints":[],"missing_information":[],"recommended_actions":[],"uncertainty":"Test double; no real model used","followup_agents":[]}
        else:result={"summary":"Test-only consolidated summary","contradictions":[],"missing_information":[],"recommended_actions":[],"verification_criteria":[],"followup_agents":["inventory"] if self.followup else []}
        return SimpleNamespace(text=json.dumps(result))
    async def backoff(self,attempt,code=None):pass
    async def close(self):pass
    def status(self):return {"configured":True,"model":self.model,"verified":False,"status":"test_double","error":None,"simulation_only":True}

@pytest.fixture
def setup():
    store=Store("sqlite:///:memory:");fid=store.load_demo();snapshot=store.snapshot(fid)
    store.disrupt(fid,DisruptionInput(kind="breakdown",target_id=snapshot["machines"][1]["id"]))
    incident=store.snapshot(fid)["incidents"][0]["id"]
    config=Settings(_env_file=None,database_url="sqlite:///:memory:",runner_enabled=False,gemini_api_key="test-only",ai_auto_investigate=False,ai_min_request_interval=0)
    return store,fid,incident,config

def execute(setup,provider=None):
    store,fid,incident,config=setup;service=InvestigationService(store,config,provider or MockGemini())
    run=service.repo.enqueue(fid,incident);assert service.repo.claim("test")==run
    asyncio.run(service.execute(run));return service,service.repo.details(fid,run)

def test_configuration_and_missing_key():
    config=Settings(_env_file=None,gemini_api_key=None)
    provider=GeminiClient(config)
    assert not provider.configured
    with pytest.raises(AIError,match="missing_api_key"):provider.client()
    assert "key" not in provider.status()
    with pytest.raises(ValidationError):Settings(_env_file=None,ai_max_retries=99)

def test_actual_read_tools_validation_and_snapshot_isolation(setup):
    store,fid,incident,_=setup;s,c=capture(store,fid,incident);catalog=ToolCatalog(s,c)
    before=store.snapshot(fid)
    result=catalog.execute("get_machine_details",{"resource_id":s["machines"][1]["id"]})
    assert result["data"]["health_status"]=="offline"
    assert result["state_version"]==s["factory"]["version"]
    assert catalog.execute("check_spare_part_availability",{"resource_id":s["machines"][1]["id"]})["data"]["stock"]
    assert catalog.execute("calculate_downtime_cost",{"resource_id":s["machines"][1]["id"],"minutes":30})["data"]["estimated_cost_minor"]==12000
    assert s["machines"][2]["id"] in catalog.execute("analyse_downstream_dependencies",{"resource_id":s["machines"][1]["id"]})["data"]["potential_downstream_resource_ids"]
    assert store.snapshot(fid)==before
    with pytest.raises(ValidationError):Arguments(minutes=-1)
    with pytest.raises(ValidationError):Arguments(sql="DROP TABLE")
    with pytest.raises(ValueError):catalog.execute("get_machine_details",{"resource_id":"foreign"})
    with pytest.raises(ValueError):catalog.execute("execute_sql",{})

def test_graph_dynamic_parallel_routing_and_persistence(setup):
    service,run=execute(setup,MockGemini(["maintenance","production"],followup=True))
    assert run["status"]=="completed",run
    assert set(run["completed_agents"])=={"maintenance","production","inventory"}
    assert "finance" not in run["selected_agents"]
    assert run["model_calls"]==9
    assert len(service.repo.records(run["factory_id"],run["id"],m.AgentFinding))==3
    assert len(service.repo.records(run["factory_id"],run["id"],m.EvidenceReference))==4
    assert all(x["status"]=="completed" for x in service.repo.records(run["factory_id"],run["id"],m.AgentToolCall))

def test_grounding_rejects_fabricated_facts_and_resources():
    data={"agent":"monitoring","summary":"Summary","confirmed_observations":[{"evidence_id":"e","path":"value","value_json":"999"}],"suspected_causes":[],"evidence_ids":["e"],"affected_resource_ids":["m"],"operational_constraints":[],"missing_information":[],"recommended_actions":[],"uncertainty":"Uncertain","followup_agents":[]}
    with pytest.raises(ValueError):validate_grounding(Finding(**data),{"e":{"value":1}},{"m"})
    data["confirmed_observations"]=[];data["affected_resource_ids"]=["invented"]
    with pytest.raises(ValueError):validate_grounding(Finding(**data),{"e":{}},{"m"})
    with pytest.raises(ValidationError):Finding(**{**data,"agent":"unrestricted_shell"})
    assessment=Assessment(summary="Summary",contradictions=[],missing_information=[],recommended_actions=[{"kind":"review_simulated_maintenance","resource_id":"m","description":"Repair in 10 minutes","evidence_ids":["e"]}],verification_criteria=[],followup_agents=[])
    with pytest.raises(ValueError):validate_grounding(assessment,{"e":{}},{"m"})

def test_duplicate_auto_trigger_and_limits(setup):
    store,fid,incident,config=setup;config.ai_auto_investigate=True;repo=InvestigationRepository(store,config)
    repo.auto_queue();repo.auto_queue();assert len(repo.list(fid))==1
    first=repo.list(fid)[0];assert repo.enqueue(fid,incident)==first["id"]
    assert repo.claim("one")==first["id"]
    assert repo.claim("two") is None
    leases=[repo.slot(first["id"]) for _ in range(config.ai_max_concurrent_requests)]
    assert all(leases) and repo.slot(first["id"]) is None
    for lease in leases:repo.release(lease)
    repo.cancel(fid,first["id"])
    with pytest.raises(AIError):repo.charge(first["id"],"model")

@pytest.mark.parametrize("failure,expected_calls",[("provider_rate_limited",2),("provider_authentication_failed",1)])
def test_bounded_provider_retries(setup,failure,expected_calls):
    provider=MockGemini(fail=failure);service,run=execute(setup,provider)
    assert run["status"]=="failed" and run["error"]==failure
    assert provider.calls==expected_calls and run["model_calls"]==expected_calls

def test_state_changes_mark_results_stale(setup):
    store,fid,incident,config=setup
    class ChangeAfterSelection(MockGemini):
        async def generate(self,*args,**kwargs):
            result=await super().generate(*args,**kwargs)
            if self.calls==1:store.advance(fid,10)
            return result
    _,run=execute(setup,ChangeAfterSelection())
    assert run["status"]=="stale"

def test_tool_failure_and_missing_telemetry(setup):
    store,fid,incident,config=setup;s,c=capture(store,fid,incident);c["telemetry"]={}
    result=ToolCatalog(s,c).execute("get_latest_telemetry",{"resource_id":s["machines"][0]["id"]})
    assert result["data"]["missing"]
    service=InvestigationService(store,config,MockGemini());run=service.repo.enqueue(fid,incident);service.repo.claim("test")
    with pytest.raises(AIError):service.graph.tool(run,"inventory",ToolCatalog(s,c),"calculate_downtime_cost",{})
    assert service.repo.records(fid,run,m.AgentToolCall)[0]["status"]=="failed"

def test_ai_endpoints_no_credentials_and_scope():
    app=create_app(Settings(_env_file=None,database_url="sqlite:///:memory:",runner_enabled=False,gemini_api_key=None,ai_auto_investigate=False))
    with TestClient(app) as client:
        assert client.get("/api/v1/ai/status").json()["configured"] is False
        assert len(client.get("/api/v1/ai/capabilities").json()["agents"])==9
        assert client.post("/api/v1/factories/f/incidents/i/investigations",json={},headers={"X-FactoryMind-Intent":"simulation"}).status_code==503
        assert client.get("/api/v1/factories/f/investigations/foreign").status_code==404
        assert client.post("/api/v1/factories/f/incidents/i/investigations",json={"expected_version":-1},headers={"X-FactoryMind-Intent":"simulation"}).status_code==422


def test_model_budget_and_correction_limits(setup):
    setup[3].ai_max_model_calls_per_run=2
    service,run=execute(setup)
    assert run["status"]=="failed" and run["model_calls"]==2
    assert run["error"]=="no_valid_agent_findings"


def test_invalid_structured_output_is_bounded(setup):
    class InvalidOutput(MockGemini):
        async def generate(self,prompt,**kwargs):
            if kwargs.get("schema") and kwargs["schema"].__name__=="Finding":
                self.calls+=1;return SimpleNamespace(text='{"agent":"made_up"}')
            return await super().generate(prompt,**kwargs)
    service,run=execute(setup,InvalidOutput(["monitoring"]))
    assert run["status"]=="failed"
    events=service.repo.records(run["factory_id"],run["id"],m.InvestigationEvent)
    assert len([x for x in events if x["kind"]=="output_correction_requested"])==1


def test_timeout_classification_and_schema_wire_constraints():
    from app.ai.gemini_client import wire_schema
    assert classify(TimeoutError()).code=="provider_timeout"
    class RateLimit(Exception):code=429
    assert classify(RateLimit()).retryable
    class Auth(Exception):code=403
    assert not classify(Auth()).retryable
    wire=wire_schema(Finding.model_json_schema())
    assert '"maxLength"' not in json.dumps(wire)
    assert '"maxLength"' in json.dumps(Finding.model_json_schema())


def test_persistence_reopen_and_retry_cap(tmp_path):
    config=Settings(_env_file=None,gemini_api_key="test-only",ai_auto_investigate=False,ai_min_request_interval=0)
    url="sqlite:///"+(tmp_path/"ai.sqlite3").as_posix();store=Store(url);fid=store.load_demo()
    store.disrupt(fid,DisruptionInput(kind="breakdown",target_id=store.snapshot(fid)["machines"][1]["id"]))
    incident=store.snapshot(fid)["incidents"][0]["id"];repo=InvestigationRepository(store,config)
    for attempt in range(3):
        run=repo.enqueue(fid,incident,retry=attempt>0);repo.claim("test");repo.fail(run,"test_failure")
    with pytest.raises(DomainError):repo.enqueue(fid,incident,retry=True)
    reopened=InvestigationRepository(Store(url),config)
    assert len(reopened.list(fid))==3 and reopened.details(fid,run)["error"]=="test_failure"


def test_multiple_queued_runs_respect_global_claim_limit(setup):
    store,fid,incident,config=setup;config.ai_max_concurrent_runs=1;repo=InvestigationRepository(store,config)
    repo.enqueue(fid,incident)
    store.disrupt(fid,DisruptionInput(kind="vibration",target_id=store.snapshot(fid)["machines"][4]["id"]))
    another=next(x["id"] for x in store.snapshot(fid)["incidents"] if x["id"]!=incident)
    repo.enqueue(fid,another)
    assert repo.claim("one") is not None and repo.claim("two") is None


def test_successful_ai_api_and_cancel(setup):
    store,fid,incident,config=setup
    app=create_app(Settings(_env_file=None,database_url="sqlite:///:memory:",runner_enabled=False,gemini_api_key="test-only",ai_auto_investigate=False,ai_min_request_interval=0))
    service=InvestigationService(store,config,MockGemini())
    app.state.investigations.provider=MockGemini()
    target_store=app.state.store;factory=target_store.load_demo()
    target_store.disrupt(factory,DisruptionInput(kind="breakdown",target_id=target_store.snapshot(factory)["machines"][1]["id"]))
    iid=target_store.snapshot(factory)["incidents"][0]["id"];headers={"X-FactoryMind-Intent":"simulation"}
    # No lifespan: inspect API queue/cancellation without running an automatic provider task.
    client=TestClient(app)
    response=client.post(f"/api/v1/factories/{factory}/incidents/{iid}/investigations",json={},headers=headers)
    assert response.status_code==202,response.text
    run=response.json();root=f'/api/v1/factories/{factory}/investigations/{run["id"]}'
    for route in ["","/findings","/activity","/tools","/evidence","/recommendations","/verification-criteria"]:
        assert client.get(root+route).status_code==200
    assert client.post(root+"/cancel",json={},headers=headers).json()["status"]=="cancelled"
    assert client.get(root.replace(factory,"foreign")).status_code==404


