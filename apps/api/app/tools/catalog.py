"""Strictly read-only tools over an immutable, versioned capture of real factory records."""
import math
from typing import Any
from sqlalchemy import select
from pydantic import BaseModel, ConfigDict, Field
from app import models as m
from app.store import current, row

class Arguments(BaseModel):
    model_config=ConfigDict(extra="forbid",strict=True)
    resource_id:str|None=Field(default=None,max_length=80)
    minutes:int=Field(default=60,ge=1,le=480)
    limit:int=Field(default=30,ge=1,le=60)

class ToolResult(BaseModel):
    simulation_only:bool=True
    session_id:str
    state_version:int
    data:dict[str,Any]

TABLES={"dependencies":m.MachineDependency,"maintenance":m.MaintenanceRecord,"spare_parts":m.SparePart,
    "quality":m.QualityInspection,"batches":m.ProductBatch}

def capture(store,factory_id,incident_id):
    # The version check retries if another process writes between the two read snapshots.
    for _ in range(3):
        with store.database.lock:
            snapshot=store.snapshot(factory_id)
            with store.database.read() as db:
                factory,sim=current(db,factory_id)
                if factory.version!=snapshot["factory"]["version"]: continue
                incident=db.get(m.Incident,incident_id)
                if not incident or incident.factory_id!=factory_id or incident.session_id!=sim.id:
                    raise ValueError("incident_not_in_current_factory_session")
                context={"incident":row(incident),"tables":{},"telemetry":{},"machine_costs":{}}
                for name,model in TABLES.items():
                    query=select(model).where(model.factory_id==factory_id)
                    if hasattr(model,"session_id"): query=query.where(model.session_id==sim.id)
                    context["tables"][name]=[row(x) for x in db.scalars(query.order_by(model.created_at.desc()).limit(500))]
                for machine in snapshot["machines"]:
                    model=db.get(m.Machine,machine["id"])
                    context["machine_costs"][machine["id"]]=model.hourly_cost_minor
                    query=select(m.SensorReading).where(m.SensorReading.session_id==sim.id,m.SensorReading.machine_id==machine["id"]).order_by(m.SensorReading.tick.desc(),m.SensorReading.created_at.desc()).limit(60)
                    context["telemetry"][machine["id"]]=[row(x) for x in db.scalars(query)]
                return snapshot,context
    raise ValueError("factory_changing_retry_while_paused")

TOOLS={
 "get_factory_snapshot":"Factory overview and current simulated resources",
 "get_incident_details":"Incident trigger and evidence from the captured current session",
 "get_machine_details":"Machine configuration, capacity and status; requires resource_id",
 "get_latest_telemetry":"Latest machine reading; requires resource_id",
 "get_telemetry_history":"Persisted machine readings, newest first; requires resource_id",
 "get_machine_dependencies":"Actual active serial dependencies and inactive transfer capability",
 "get_maintenance_history":"Recorded simulated maintenance; optional machine resource_id",
 "get_production_capacity":"Deterministic resource-adjusted line/shared stage capacity",
 "get_production_bottlenecks":"Line bottlenecks and WIP from deterministic backend",
 "get_inventory_levels":"Actual stock and reorder points; reservations not modeled",
 "check_spare_part_availability":"Compatible spare stock for machine resource_id",
 "get_supplier_options":"Actual approved suppliers and deliveries; reliability data may be unavailable",
 "get_worker_availability":"Actual worker skills, availability and shift",
 "get_affected_orders":"Actual orders and current-rate estimates, with assumptions",
 "get_quality_records":"Current-session batches and quality inspections",
 "calculate_downtime_cost":"Deterministic minutes times recorded machine hourly cost; requires machine resource_id",
 "estimate_production_impact":"Theoretical nominal-minus-available line capacity gap over minutes; not a prediction",
 "analyse_downstream_dependencies":"Actual scoped resource graph with potential downstream consequences",
}

class ToolCatalog:
    def __init__(self,snapshot,context):
        self.snapshot=snapshot;self.context=context
        self.resources={snapshot["factory"]["id"],context["incident"]["id"]}
        for key in ["machines","lines","inventory","suppliers","workers","orders","deliveries"]:
            self.resources.update(x["id"] for x in snapshot[key])
        for rows in context["tables"].values(): self.resources.update(x["id"] for x in rows)

    def machine(self,resource_id):
        machine=next((x for x in self.snapshot["machines"] if x["id"]==resource_id),None)
        if not machine: raise ValueError("machine_not_in_capture")
        return machine

    def execute(self,name,raw):
        if name not in TOOLS: raise ValueError("tool_not_allowed")
        args=Arguments.model_validate(raw);s=self.snapshot;c=self.context
        if args.resource_id and args.resource_id not in self.resources: raise ValueError("resource_not_in_capture")
        if name=="get_factory_snapshot": data={"factory":s["factory"],"simulation":s["simulation"],"production":s["production"],"machines":s["machines"],"lines":s["lines"]}
        elif name=="get_incident_details": data=c["incident"]
        elif name=="get_machine_details": data=self.machine(args.resource_id)
        elif name in ["get_latest_telemetry","get_telemetry_history"]:
            self.machine(args.resource_id);readings=c["telemetry"].get(args.resource_id,[])
            data={"readings":readings[:1 if name=="get_latest_telemetry" else args.limit],"missing":not bool(readings)}
        elif name=="get_machine_dependencies":
            if args.resource_id:self.machine(args.resource_id)
            data={"dependencies":[x for x in c["tables"]["dependencies"] if not args.resource_id or args.resource_id in [x["source_id"],x["target_id"]]],"inactive_edges_are_capabilities_not_active_routing":True}
        elif name=="get_maintenance_history":
            if args.resource_id:self.machine(args.resource_id)
            data={"records":[x for x in c["tables"]["maintenance"] if not args.resource_id or x["machine_id"]==args.resource_id],"repair_duration_available":False,"physical_repair_instructions_allowed":False}
        elif name in ["get_production_capacity","get_production_bottlenecks"]: data={"production":s["production"],"lines":s["lines"],"basis":"current resource-adjusted steady-state upper bounds, not actual future output"}
        elif name=="get_inventory_levels": data={"items":s["inventory"],"reserved_inventory":"not modeled in Phase 3"}
        elif name=="check_spare_part_availability":
            machine=self.machine(args.resource_id);compatible=[x for x in c["tables"]["spare_parts"] if x["compatible_type"]==machine["machine_type"]]
            ids={x["inventory_item_id"] for x in compatible};data={"machine_id":machine["id"],"compatible_spares":compatible,"stock":[x for x in s["inventory"] if x["id"] in ids],"required_quantity_basis":"availability only; repair requirements are unconfirmed"}
        elif name=="get_supplier_options": data={"suppliers":s["suppliers"],"deliveries":s["deliveries"],"reliability":"unavailable; no reliability records","procurement_cost_basis":"inventory unit costs only; no supplier quotes or real orders"}
        elif name=="get_worker_availability": data={"workers":s["workers"]}
        elif name=="get_affected_orders": data={"orders":s["orders"],"basis":"potential shared dispatch exposure; no guaranteed future delay"}
        elif name=="get_quality_records": data={"quality":c["tables"]["quality"][:args.limit],"batches":c["tables"]["batches"][:args.limit],"production":s["production"],"record_limit":500}
        elif name=="calculate_downtime_cost":
            machine=self.machine(args.resource_id);rate=c["machine_costs"][machine["id"]]
            data={"machine_id":machine["id"],"minutes":args.minutes,"hourly_cost_minor":rate,"estimated_cost_minor":math.ceil(rate*args.minutes/60),"currency":"INR","basis":"recorded operating rate proxy; excludes lost margin, wages and penalties"}
        elif name=="estimate_production_impact":
            nominal=sum(x["nominal_throughput_per_hour"] for x in s["lines"]);available=s["production"]["steady_state_units_per_hour"]
            data={"minutes":args.minutes,"nominal_units_per_hour":nominal,"available_units_per_hour":available,"theoretical_capacity_gap_units":math.floor(max(0,nominal-available)*args.minutes/60),"basis":"nominal/current capacity difference; excludes WIP, future resources, quality and scheduling; not a delivery forecast"}
        else: data=self.dependencies(args.resource_id or c["incident"].get("machine_id"))
        return ToolResult(session_id=s["simulation"]["id"],state_version=s["factory"]["version"],data=data).model_dump(mode="json")

    def dependencies(self,start):
        s=self.snapshot;edges=[]
        quality_id="process:"+s["factory"]["id"]+":quality"
        dispatch_id="process:"+s["factory"]["id"]+":dispatch"
        process_nodes=[{"id":quality_id,"kind":"shared_quality_process","capacity_per_hour":s["factory"]["quality_capacity"]},{"id":dispatch_id,"kind":"shared_dispatch_process","capacity_per_hour":s["factory"]["dispatch_capacity"]}]
        def add(source,target,relation):edges.append({"source":source,"target":target,"relation":relation})
        for x in self.context["tables"]["dependencies"]:
            if x["active"]:add(x["source_id"],x["target_id"],"active_material_flow")
        for x in s["machines"]:
            add(x["id"],x["line_id"],"contributes_to_line")
            if x["assigned_worker_id"]:add(x["assigned_worker_id"],x["id"],"assigned_operator")
            if x["machine_type"]=="cutting":
                for stock in s["inventory"]:
                    if stock["kind"]=="raw":add(stock["id"],x["id"],"raw_input")
            if x["machine_type"]=="assembly":add(x["id"],quality_id,"assembled_batch_to_shared_quality")
        for line in s["lines"]:add(line["id"],quality_id,"shared_quality_feed")
        add(quality_id,dispatch_id,"inspected_good_stock")
        for order in s["orders"]:add(dispatch_id,order["id"],"shared_fifo_order_dispatch")
        for worker in s["workers"]:
            if worker["role"]=="quality" and "quality" in worker["skills"]:add(worker["id"],quality_id,"inspection_staffing")
            if worker["role"]=="dispatch" and "dispatch" in worker["skills"]:add(worker["id"],dispatch_id,"dispatch_staffing")
        for delivery in s["deliveries"]:add(delivery["supplier_id"],delivery["inventory_item_id"],"scheduled_replenishment")
        for schedule in s["schedules"]:add(schedule["line_id"],schedule["order_id"],"scheduled_order_shared_dispatch")
        if not start:
            if self.context["incident"]["category"]=="quality":start=quality_id
            else:
                start=next((item.get("target_id") for item in reversed(self.context["incident"]["evidence"]) if item.get("target_id") in self.resources),None)
        reachable=set();queue=[start] if start else []
        while queue:
            source=queue.pop(0)
            for edge in edges:
                if edge["source"]==source and edge["target"] not in reachable:reachable.add(edge["target"]);queue.append(edge["target"])
        return {"source_id":start,"derived_process_nodes":process_nodes,"edges":edges,"potential_downstream_resource_ids":sorted(reachable),"basis":"reachability in recorded active relationships and the implemented shared QC/FIFO dispatch process; consequences are potential, not guaranteed. Process IDs are derived graph nodes, not action targets; inactive routes excluded."}

