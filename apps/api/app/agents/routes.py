from typing import Any
from fastapi import APIRouter, Query
from pydantic import BaseModel
from app import models as m
from app.agents.schemas import StartInput, Status
from app.agents.specialists import capabilities
from app.schemas import Collection
from app.store import DomainError

class RunOut(BaseModel):
    id:str
    factory_id:str
    session_id:str
    incident_id:str
    state_version:int
    attempt:int
    status:Status
    selected_agents:list[str]
    completed_agents:list[str]
    model_calls:int
    steps:int
    cancel_requested:bool
    error:str|None
    result:dict[str,Any]
    created_at:str
    finished_at:str|None

class AIStatus(BaseModel):
    configured:bool
    model:str|None
    verified:bool
    status:str
    error:str|None
    simulation_only:bool=True
    max_concurrent_runs:int
    max_concurrent_requests:int
    max_model_calls_per_run:int
    max_steps_per_run:int

def register_ai_routes(app,service,write):
    router=APIRouter(tags=["AI investigations"])
    repo=service.repo;prefix="/api/v1/factories/{factory_id}"
    @router.get("/api/v1/ai/status",response_model=AIStatus)
    def status():
        provider=service.provider.status()
        if service.worker_error:provider={**provider,"status":"unavailable","error":service.worker_error}
        return {**provider,"max_concurrent_runs":service.config.ai_max_concurrent_runs,
            "max_concurrent_requests":service.config.ai_max_concurrent_requests,"max_model_calls_per_run":service.config.ai_max_model_calls_per_run,"max_steps_per_run":service.config.ai_max_steps_per_run}

    @router.get("/api/v1/ai/capabilities")
    def agents():return {"simulation_only":True,"read_only":True,"agents":capabilities()}

    def require_ai():
        if not service.provider.configured:raise DomainError(503,"missing_api_key","Gemini is not configured; deterministic simulation remains available")

    @router.post(prefix+"/incidents/{incident_id}/investigations",response_model=RunOut,status_code=202,dependencies=write)
    def start(factory_id:str,incident_id:str,body:StartInput):
        require_ai()
        try:run_id=repo.enqueue(factory_id,incident_id,body.expected_version)
        except ValueError:raise DomainError(422,"invalid_incident_scope","Incident must belong to the current selected factory session") from None
        return repo.details(factory_id,run_id)

    @router.get(prefix+"/investigations",response_model=list[RunOut])
    def runs(factory_id:str):return repo.list(factory_id)

    @router.get(prefix+"/investigations/{run_id}",response_model=RunOut)
    def details(factory_id:str,run_id:str):return repo.details(factory_id,run_id)

    @router.post(prefix+"/investigations/{run_id}/retry",response_model=RunOut,status_code=202,dependencies=write)
    def retry(factory_id:str,run_id:str,body:StartInput):
        require_ai();run=repo.details(factory_id,run_id)
        try:new_id=repo.enqueue(factory_id,run["incident_id"],body.expected_version,retry=True)
        except ValueError:raise DomainError(409,"session_changed","Old session cannot be retried; select a current-session incident") from None
        return repo.details(factory_id,new_id)

    @router.post(prefix+"/investigations/{run_id}/cancel",response_model=RunOut,dependencies=write)
    async def cancel(factory_id:str,run_id:str,body:StartInput):
        repo.cancel(factory_id,run_id)
        task=service.tasks.get(run_id)
        if task and not task.done():task.cancel()
        repo.event(run_id,"manager","cancel_requested","Manager requested cancellation; no recovery action was executed")
        return repo.details(factory_id,run_id)

    def records_endpoint(model):
        def endpoint(factory_id:str,run_id:str,limit:int=Query(100,ge=1,le=200),offset:int=Query(0,ge=0,le=100000)):
            return {"items":repo.records(factory_id,run_id,model,limit,offset),"limit":limit,"offset":offset,"simulation_only":True}
        return endpoint
    for path,model in [("findings",m.AgentFinding),("activity",m.InvestigationEvent),("tools",m.AgentToolCall),("evidence",m.EvidenceReference),("recommendations",m.RecoveryRecommendation),("verification-criteria",m.VerificationCriterion)]:
        router.add_api_route(prefix+"/investigations/{run_id}/"+path,records_endpoint(model),response_model=Collection,methods=["GET"],name="investigation_"+path)
    app.include_router(router)
