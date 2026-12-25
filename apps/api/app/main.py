import asyncio
import logging
import time
from contextlib import asynccontextmanager, suppress
from typing import Literal
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError

from app.agents.service import InvestigationService
from app.agents.routes import register_ai_routes
from app import models as m
from app.config import Settings
from app.schemas import (AdvanceInput, Collection, DemoInput, DisruptionInput, FactoryInput, FactoryOut,
    MachineOut, OperatingRanges, ReadingOut, ResetInput, SimulationOut, Snapshot, SpeedInput, VersionInput)
from app.store import DomainError, Store


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: Literal["factorymind-api"] = "factorymind-api"
    version: Literal["0.1.0"] = "0.1.0"
    simulation_only: Literal[True] = True


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or Settings()
    store = Store(config.database_url)
    store.runner_enabled = config.runner_enabled
    store.runner_error = None
    investigations = InvestigationService(store,config)

    @asynccontextmanager
    async def lifespan(application):
        async def run():
            owner = str(uuid4())
            last = time.monotonic()
            failures = 0
            while True:
                await asyncio.sleep(1)
                now = time.monotonic()
                try:
                    await asyncio.to_thread(store.background_tick, owner, now-last)
                    failures = 0
                except Exception:
                    logging.exception("Simulation runner transaction failed")
                    failures += 1
                    if failures >= 3:
                        store.runner_error = "Automatic runner stopped after three transaction failures; use paused manual mode"
                        break
                last = now
        task = asyncio.create_task(run()) if config.runner_enabled else None
        ai_task = asyncio.create_task(investigations.loop())
        yield
        ai_task.cancel()
        with suppress(asyncio.CancelledError): await ai_task
        await investigations.close()
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task

    application = FastAPI(title=config.app_name,version="0.1.0",lifespan=lifespan,
        description="Persistent simulated factory. Local prototype only. Read-only AI investigations; no physical machinery or autonomous recovery execution.")
    application.state.store = store
    application.state.investigations = investigations
    application.add_middleware(CORSMiddleware,allow_origins=config.cors_origins,allow_credentials=False,
        allow_methods=["GET","POST","PATCH"],allow_headers=["Content-Type","X-FactoryMind-Intent"])

    @application.exception_handler(DomainError)
    async def domain_error(_, error):
        return JSONResponse(status_code=error.status,content={"detail":error.detail,"code":error.code})

    @application.exception_handler(IntegrityError)
    async def integrity_error(_, error):
        return JSONResponse(status_code=422,content={"detail":"Configuration violates a database relationship or quantity constraint","code":"database_constraint"})

    def mutation_intent(request: Request, x_factorymind_intent: str = Header(alias="X-FactoryMind-Intent")):
        if x_factorymind_intent != "simulation":
            raise DomainError(403,"simulation_intent_required","Set X-FactoryMind-Intent: simulation for explicit simulated actions")
        origin=request.headers.get("origin")
        if origin and origin not in config.cors_origins:
            raise DomainError(403,"origin_not_allowed","Mutation origin is not allowed")

    write=[Depends(mutation_intent)]
    prefix="/api/v1/factories"

    @application.get("/api/v1/health",response_model=HealthResponse,tags=["system"])
    def health():
        return HealthResponse()

    @application.get(prefix,response_model=list[FactoryOut],tags=["factories"])
    def list_factories():
        return store.list_factories()

    @application.post(prefix,response_model=Snapshot,status_code=201,tags=["factories"],dependencies=write)
    def configure_factory(body: FactoryInput):
        return store.snapshot(store.create(body))

    @application.post(prefix+"/demo",response_model=Snapshot,tags=["factories"],dependencies=write)
    def load_demo(body: DemoInput):
        return store.snapshot(store.load_demo(body.seed))

    @application.get(prefix+"/{factory_id}",response_model=Snapshot,tags=["factories"])
    @application.get(prefix+"/{factory_id}/overview",response_model=Snapshot,tags=["factories"])
    @application.get(prefix+"/{factory_id}/snapshot",response_model=Snapshot,tags=["factories"])
    def overview(factory_id: str):
        return store.snapshot(factory_id)

    @application.get(prefix+"/{factory_id}/machines",response_model=list[MachineOut],tags=["machines"])
    def machines(factory_id: str):
        return store.snapshot(factory_id)["machines"]

    @application.get(prefix+"/{factory_id}/machines/{machine_id}",response_model=MachineOut,tags=["machines"])
    def machine_details(factory_id: str,machine_id: str):
        item=next((x for x in store.snapshot(factory_id)["machines"] if x["id"]==machine_id),None)
        if not item: raise DomainError(404,"machine_not_found","Machine does not belong to this factory")
        return item

    @application.get(prefix+"/{factory_id}/machines/{machine_id}/telemetry/latest",response_model=ReadingOut,tags=["machines"])
    def latest_telemetry(factory_id: str,machine_id: str):
        rows=store.telemetry(factory_id,machine_id,1)
        if not rows: raise DomainError(404,"no_reading","No reading exists for this session")
        return rows[0]

    @application.get(prefix+"/{factory_id}/machines/{machine_id}/telemetry",response_model=Collection,tags=["machines"])
    def telemetry(factory_id: str,machine_id: str,limit: int=Query(120,ge=1,le=720),offset: int=Query(0,ge=0,le=100000)):
        return {"items":store.telemetry(factory_id,machine_id,limit,offset),"limit":limit,"offset":offset}

    @application.get(prefix+"/{factory_id}/machines/{machine_id}/dependencies",response_model=Collection,tags=["machines"])
    def dependencies(factory_id: str,machine_id: str):
        machine_details(factory_id,machine_id)
        rows=store.collection(factory_id,m.MachineDependency,100)
        return {"items":[x for x in rows if machine_id in [x["source_id"],x["target_id"]]],"limit":100,"offset":0}

    @application.patch(prefix+"/{factory_id}/machines/{machine_id}/ranges",response_model=Snapshot,tags=["machines"],dependencies=write)
    def update_ranges(factory_id: str,machine_id: str,body: OperatingRanges):
        store.thresholds(factory_id,machine_id,body)
        return store.snapshot(factory_id)

    @application.get(prefix+"/{factory_id}/production-lines",tags=["operations"])
    def lines(factory_id: str):
        return {"simulation_only":True,"items":store.snapshot(factory_id)["lines"]}

    @application.get(prefix+"/{factory_id}/production",tags=["operations"])
    def production(factory_id: str):
        return {"simulation_only":True,**store.snapshot(factory_id)["production"]}

    def collection_endpoint(model, session_scoped):
        def endpoint(factory_id: str,limit: int=Query(100,ge=1,le=500),offset: int=Query(0,ge=0,le=100000),all_sessions: bool=False):
            return {"items":store.collection(factory_id,model,limit,offset,session_only=session_scoped and not all_sessions),"limit":limit,"offset":offset}
        return endpoint

    for path,model,session_scoped,tag in [
        ("inventory",m.InventoryItem,False,"operations"),("spare-parts",m.SparePart,False,"operations"),
        ("suppliers",m.Supplier,False,"operations"),("deliveries",m.SupplierDelivery,True,"operations"),
        ("workers",m.Worker,False,"operations"),("worker-availability",m.WorkerAvailability,True,"operations"),
        ("orders",m.CustomerOrder,False,"operations"),("schedules",m.ProductionSchedule,False,"operations"),
        ("maintenance",m.MaintenanceRecord,False,"operations"),("quality",m.QualityInspection,True,"operations"),
        ("batches",m.ProductBatch,True,"operations"),("incidents",m.Incident,True,"incidents"),
        ("events",m.SimulationEvent,True,"incidents"),("sessions",m.SimulationSession,False,"simulation"),
        ("dependencies",m.MachineDependency,False,"machines")]:
        application.add_api_route(prefix+"/{factory_id}/"+path,collection_endpoint(model,session_scoped),
            methods=["GET"],response_model=Collection,tags=[tag],name="list_"+path.replace("-","_"))

    @application.get(prefix+"/{factory_id}/incidents/{incident_id}",tags=["incidents"])
    def incident_details(factory_id: str,incident_id: str):
        return {"simulation_only":True,**store.incident_details(factory_id,incident_id)}

    @application.get(prefix+"/{factory_id}/incidents/{incident_id}/evidence",tags=["incidents"])
    def evidence(factory_id: str,incident_id: str):
        item=store.incident_details(factory_id,incident_id)
        return {"simulation_only":True,"incident_id":item["id"],"items":item["evidence"]}

    @application.get(prefix+"/{factory_id}/simulation",response_model=SimulationOut,tags=["simulation"])
    def simulation_status(factory_id: str):
        return store.snapshot(factory_id)["simulation"]

    @application.post(prefix+"/{factory_id}/simulation/start",response_model=Snapshot,tags=["simulation"],dependencies=write)
    def start(factory_id: str,body: VersionInput):
        store.change_state(factory_id,"running",body.expected_version); return store.snapshot(factory_id)

    @application.post(prefix+"/{factory_id}/simulation/pause",response_model=Snapshot,tags=["simulation"],dependencies=write)
    def pause(factory_id: str,body: VersionInput):
        store.change_state(factory_id,"paused",body.expected_version); return store.snapshot(factory_id)

    @application.post(prefix+"/{factory_id}/simulation/advance",response_model=Snapshot,tags=["simulation"],dependencies=write)
    def advance(factory_id: str,body: AdvanceInput):
        store.advance(factory_id,body.seconds,body.expected_version); return store.snapshot(factory_id)

    @application.post(prefix+"/{factory_id}/simulation/speed",response_model=Snapshot,tags=["simulation"],dependencies=write)
    def speed(factory_id: str,body: SpeedInput):
        store.speed(factory_id,body.speed,body.expected_version); return store.snapshot(factory_id)

    @application.post(prefix+"/{factory_id}/simulation/disruptions",response_model=Snapshot,tags=["simulation"],dependencies=write)
    def inject(factory_id: str,body: DisruptionInput):
        store.disrupt(factory_id,body); return store.snapshot(factory_id)

    @application.post(prefix+"/{factory_id}/simulation/reset",response_model=Snapshot,tags=["simulation"],dependencies=write)
    def reset(factory_id: str,body: ResetInput):
        store.reset(factory_id,body); return store.snapshot(factory_id)

    register_ai_routes(application,investigations,write)
    return application


app = create_app()

