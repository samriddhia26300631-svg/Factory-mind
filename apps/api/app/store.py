"""Transactional application service. Snapshots are read-only; all state changes are explicit."""
import math
import time
from datetime import UTC, datetime, timedelta

from sqlalchemy import inspect, select

from app import models as m
from app.database import Database
from app.schemas import FactoryInput, DisruptionInput, ResetInput
from app.seed import create_factory, demo_configuration
from app import simulation as engine

EPOCH = datetime(2026, 1, 1, 8, tzinfo=UTC)


class DomainError(Exception):
    def __init__(self, status, code, detail):
        self.status, self.code, self.detail = status, code, detail
        super().__init__(detail)


def row(item):
    result = {}
    for column in inspect(item).mapper.column_attrs:
        value = getattr(item, column.key)
        if isinstance(value, datetime):
            value = value.replace(tzinfo=value.tzinfo or UTC).isoformat()
        result[column.key] = value
    return result


def current(db, factory_id):
    factory = db.get(m.Factory, factory_id)
    if not factory:
        raise DomainError(404, "factory_not_found", "Factory does not exist")
    sim = db.scalar(select(m.SimulationSession).where(m.SimulationSession.factory_id==factory_id,m.SimulationSession.state!="archived"))
    if not sim:
        raise DomainError(409, "no_active_session", "Factory has no current simulation session")
    return factory, sim


def version(factory, expected):
    if expected is not None and expected != factory.version:
        raise DomainError(409, "stale_version", "Simulation changed. Refresh before applying this action.")


def scoped(db, model, factory_id, target_id):
    item=db.get(model,target_id)
    if not item or item.factory_id!=factory_id:
        raise DomainError(404,"target_not_found","Selected target does not belong to this factory")
    return item


class Store:
    def __init__(self, url):
        self.database=Database(url)
        self.database.initialize()

    def list_factories(self):
        with self.database.read() as db:
            return [row(f) for f in db.scalars(select(m.Factory).order_by(m.Factory.created_at))]

    def create(self, config: FactoryInput, demo=False):
        with self.database.write() as db:
            if demo:
                existing=db.scalar(select(m.Factory).where(m.Factory.demo_key=="automotive-components"))
                if existing: return existing.id
            factory,sim=create_factory(db,config,demo=demo)
            machines=list(db.scalars(select(m.Machine).where(m.Machine.factory_id==factory.id)))
            engine.sample(db,factory,sim,machines,dt=0)
            return factory.id

    def load_demo(self, seed=42):
        return self.create(demo_configuration(seed),demo=True)

    def snapshot(self, factory_id):
        with self.database.read() as db:
            f,s=current(db,factory_id)
            machines=list(db.scalars(select(m.Machine).where(m.Machine.factory_id==f.id).order_by(m.Machine.code)))
            workers=list(db.scalars(select(m.Worker).where(m.Worker.factory_id==f.id).order_by(m.Worker.code)))
            worker_map={w.id:w for w in workers}
            stocks=list(db.scalars(select(m.InventoryItem).where(m.InventoryItem.factory_id==f.id).order_by(m.InventoryItem.sku)))
            orders=list(db.scalars(select(m.CustomerOrder).where(m.CustomerOrder.factory_id==f.id).order_by(m.CustomerOrder.due_seconds,m.CustomerOrder.code)))
            readings={}
            for reading in db.scalars(select(m.SensorReading).where(m.SensorReading.session_id==s.id,m.SensorReading.tick==s.elapsed_seconds).order_by(m.SensorReading.tick,m.SensorReading.created_at)):
                readings[reading.machine_id]=reading
            schedules=list(db.scalars(select(m.ProductionSchedule).where(m.ProductionSchedule.factory_id==f.id)))
            assigned_ids={machine.assigned_worker_id for machine in machines if machine.assigned_worker_id}
            free_workers=[w for w in workers if w.id not in assigned_ids and w.role=="operator" and engine.on_shift(w,f,s)]
            machine_rows=[]
            for machine in machines:
                ready,reason=engine.machine_available(machine,worker_map,f,s)
                if ready and not machine.assigned_worker_id:
                    worker=next((w for w in free_workers if machine.machine_type in [skill.skill for skill in w.skills]),None)
                    if worker: free_workers.remove(worker)
                    else: ready,reason=False,"worker_unavailable"
                if ready and not any(x.line_id==machine.line_id and x.start_seconds<=s.elapsed_seconds<x.end_seconds for x in schedules):
                    ready,reason=False,"outside_schedule"
                capacity=machine.capacity_per_hour*engine.factor(machine)/10000 if ready else 0.0
                machine_rows.append({**row(machine),"latest_reading":row(readings[machine.id]) if machine.id in readings else None,
                    "available_capacity_per_hour":round(capacity,3),"block_reason":reason if not ready else machine.operating_status})
            lines=[]
            for line in db.scalars(select(m.ProductionLine).where(m.ProductionLine.factory_id==f.id).order_by(m.ProductionLine.code)):
                members=[x for x in machine_rows if x["line_id"]==line.id]
                bottleneck=min(members,key=lambda x:x["available_capacity_per_hour"])
                lines.append({**row(line),"machine_ids":[x["id"] for x in members],
                    "nominal_throughput_per_hour":min(x["capacity_per_hour"] for x in members),
                    "available_throughput_per_hour":min(x["available_capacity_per_hour"] for x in members),
                    "bottleneck_machine_id":bottleneck["id"],
                    "assembled_units":sum(x["total_output"] for x in members if x["machine_type"]=="assembly"),
                    "wip_units":sum(x["buffer_units"] for x in members)})
            quality_ready=any(w.role=="quality" and engine.on_shift(w,f,s) and "quality" in [x.skill for x in w.skills] for w in workers)
            dispatch_ready=any(w.role=="dispatch" and engine.on_shift(w,f,s) and "dispatch" in [x.skill for x in w.skills] for w in workers)
            raw=next(x for x in stocks if x.kind=="raw")
            rate=min(sum(x["available_throughput_per_hour"] for x in lines),f.quality_capacity if quality_ready else 0,f.dispatch_capacity if dispatch_ready else 0) if raw.quantity else 0.0
            prior=0
            order_rows=[]
            for order in orders:
                remaining=order.quantity-order.fulfilled
                eta=s.elapsed_seconds+math.ceil((prior+remaining)/rate*3600) if remaining and rate else None
                order_rows.append({**row(order),"remaining_units":remaining,"progress_pct":round(order.fulfilled/order.quantity*100,2),
                    "estimated_completion_seconds":eta,"estimate_basis":"steady-state at current resources; excludes future deliveries and defects",
                    "status":"fulfilled" if remaining==0 else "late" if s.elapsed_seconds>order.due_seconds else "in_progress"})
                prior+=remaining
            pending=list(db.scalars(select(m.ProductBatch).where(m.ProductBatch.session_id==s.id,m.ProductBatch.inspected<m.ProductBatch.quantity)))
            events=list(db.scalars(select(m.SimulationEvent).where(m.SimulationEvent.session_id==s.id).order_by(m.SimulationEvent.created_at.desc()).limit(40)))
            incidents=list(db.scalars(select(m.Incident).where(m.Incident.session_id==s.id).order_by(m.Incident.created_at.desc()).limit(100)))
            session_row={**row(s),"virtual_time":(EPOCH+timedelta(seconds=s.elapsed_seconds)).isoformat(),"currency":"INR","tick_seconds":10,
                "runner_enabled":getattr(self,"runner_enabled",True),"runner_error":getattr(self,"runner_error",None)}
            return {"simulation_only":True,"factory":row(f),"simulation":session_row,
                "machines":machine_rows,"lines":lines,"inventory":[row(x) for x in stocks],
                "workers":[{**row(w),"skills":[x.skill for x in w.skills],"on_shift":engine.on_shift(w,f,s)} for w in workers],
                "suppliers":[row(x) for x in db.scalars(select(m.Supplier).where(m.Supplier.factory_id==f.id))],
                "deliveries":[row(x) for x in db.scalars(select(m.SupplierDelivery).where(m.SupplierDelivery.session_id==s.id))],
                "orders":order_rows,"schedules":[row(x) for x in schedules],"incidents":[row(x) for x in incidents],
                "events":[row(x) for x in events],"production":{"steady_state_units_per_hour":round(rate,3),
                    "assembled_units":s.assembled_units,"good_units":s.good_units,"defective_units":s.defective_units,
                    "dispatched_units":s.dispatched_units,"raw_consumed":s.raw_consumed,
                    "wip_units":sum(x.buffer_units for x in machines),
                    "awaiting_quality_units":sum(x.quantity-x.inspected for x in pending),
                    "finished_stock_units":next(x.quantity for x in stocks if x.kind=="finished"),
                    "operating_cost_minor":s.operating_cost_minor,"material_cost_minor":s.material_cost_minor,
                    "currency":"INR","health_score_basis":"transparent configured heuristic; not a failure prediction"}}

    def change_state(self, factory_id, state, expected=None):
        with self.database.write() as db:
            f,s=current(db,factory_id)
            if s.state==state: return
            version(f,expected)
            s.state=state; s.wall_credit=0; f.version+=1
            engine.event(db,f,s,"simulation_"+state,f"Simulation {state}")

    def advance(self,factory_id,seconds,expected=None):
        with self.database.write() as db:
            f,s=current(db,factory_id); version(f,expected)
            if s.state=="running":
                raise DomainError(409,"pause_required","Pause automatic simulation before manually advancing")
            engine.advance(db,f,s,seconds)

    def speed(self,factory_id,speed,expected=None):
        with self.database.write() as db:
            f,s=current(db,factory_id); version(f,expected)
            s.speed=speed; f.version+=1
            engine.event(db,f,s,"speed_changed",f"Simulation speed set to {speed} virtual seconds per real second",{"speed":speed})

    def disrupt(self,factory_id,request: DisruptionInput):
        with self.database.write() as db:
            f,s=current(db,factory_id); version(f,request.expected_version)
            severity=request.severity; kind=request.kind; target_id=request.target_id
            evidence={"kind":kind,"severity":severity,"target_id":target_id,"source":"explicit user-injected simulation condition"}
            machine=None
            if kind in ["overheating","vibration","breakdown","sensor_data"]:
                machine=scoped(db,m.Machine,f.id,target_id)
                faults=dict(machine.faults)
                if kind=="breakdown": machine.enabled=False
                elif kind=="sensor_data": faults[kind]=request.sensor_mode
                else: faults[kind]=severity
                machine.faults=faults
                category={"overheating":"temperature","vibration":"vibration","breakdown":"breakdown","sensor_data":"sensor_data"}[kind]
                key=f"{machine.id}:{category}"
                title=f"{machine.code}: injected simulated {kind}"
                evidence["machine_code"]=machine.code
            elif kind in ["raw_shortage","spare_shortage"]:
                stock=scoped(db,m.InventoryItem,f.id,target_id)
                expected_kind="raw" if kind=="raw_shortage" else "spare"
                if stock.kind!=expected_kind: raise DomainError(422,"wrong_target",f"Choose a {expected_kind} inventory item")
                before=stock.quantity; stock.quantity=min(stock.quantity,max(0,math.floor(stock.reorder_point*(1-severity))))
                evidence.update({"before":before,"after":stock.quantity,"reorder_point":stock.reorder_point})
                category="inventory"; key=f"inventory:{stock.id}"; title=f"{stock.sku}: injected simulated shortage"
            elif kind=="supplier_delay":
                supplier=scoped(db,m.Supplier,f.id,target_id)
                deliveries=list(db.scalars(select(m.SupplierDelivery).where(m.SupplierDelivery.session_id==s.id,m.SupplierDelivery.supplier_id==supplier.id,m.SupplierDelivery.status=="pending")))
                if not deliveries: raise DomainError(409,"no_pending_delivery","This supplier has no pending deliveries to delay")
                delay=max(10,round(severity*8*3600))
                for delivery in deliveries: delivery.due_seconds+=delay
                evidence.update({"delay_seconds":delay,"delivery_ids":[d.id for d in deliveries]})
                category="supplier"; key=f"supplier:{supplier.id}"; title=f"{supplier.code}: simulated delivery delay"
            elif kind=="worker_absence":
                worker=scoped(db,m.Worker,f.id,target_id)
                worker.available=False; worker.unavailable_until=s.elapsed_seconds+(request.duration_seconds or max(10,round(severity*4*3600)))
                db.add(m.WorkerAvailability(factory_id=f.id,worker_id=worker.id,session_id=s.id,tick=s.elapsed_seconds,available=False,reason="injected simulated absence"))
                evidence["until_seconds"]=worker.unavailable_until
                category="workforce"; key=f"worker:{worker.id}"; title=f"{worker.code}: simulated absence"
            elif kind=="demand_increase":
                order=scoped(db,m.CustomerOrder,f.id,target_id)
                increase=max(1,math.ceil(order.initial_quantity*severity))
                if order.quantity+increase>2000000: raise DomainError(422,"demand_limit","Order demand limit reached")
                order.quantity+=increase; evidence["added_units"]=increase
                category="demand"; key=f"order:{order.id}"; title=f"{order.code}: simulated demand increased"
            else:
                if target_id!=f.id: raise DomainError(422,"wrong_target","Quality failure targets the selected factory")
                f.defect_modifier=max(f.defect_modifier,severity*.75)
                evidence["additional_defect_probability"]=f.defect_modifier
                category="quality"; key="quality"; title="Injected simulated quality disturbance"
            engine.incident(db,f,s,key,category,title,evidence,machine=machine,severity="critical" if severity>=.8 else "warning")
            engine.event(db,f,s,"disruption_injected",title,evidence)
            f.version+=1; db.flush()
            machines=list(db.scalars(select(m.Machine).where(m.Machine.factory_id==f.id).order_by(m.Machine.code)))
            workers={w.id:w for w in db.scalars(select(m.Worker).where(m.Worker.factory_id==f.id))}
            for item in machines:
                ready, reason=engine.machine_available(item,workers,f,s)
                if not ready: item.operating_status=reason
            engine.sample(db,f,s,machines,dt=0)
            engine.trim_history(db,machines)

    def thresholds(self,factory_id,machine_id,ranges):
        with self.database.write() as db:
            f,s=current(db,factory_id)
            machine=scoped(db,m.Machine,f.id,machine_id)
            machine.ranges=ranges.model_dump(); f.version+=1
            engine.event(db,f,s,"thresholds_changed",f"{machine.code}: simulated operating ranges updated",{"machine_id":machine.id,"ranges":machine.ranges})

    def reset(self,factory_id,request: ResetInput):
        with self.database.write() as db:
            f,s=current(db,factory_id); version(f,request.expected_version)
            if not f.is_demo: raise DomainError(409,"demo_only","Reset is restricted to the selected demo factory")
            if request.confirm_factory_id!=f.id: raise DomainError(422,"confirmation_required","Confirm the exact selected factory ID")
            old_id=s.id; s.state="archived"; db.flush()
            new=m.SimulationSession(factory_id=f.id,seed=request.seed)
            db.add(new); db.flush()
            f.quality_credit=f.dispatch_credit=0; f.defect_modifier=0.0; f.version+=1
            for machine in db.scalars(select(m.Machine).where(m.Machine.factory_id==f.id)):
                machine.enabled=True; machine.maintenance=False; machine.faults={}
                machine.buffer_units=machine.capacity_credit=machine.cost_credit=machine.total_output=machine.downtime_seconds=0
                machine.operating_status="idle"; machine.sensor_status="normal"; machine.health_score=100; machine.health_status="normal"
            for stock in db.scalars(select(m.InventoryItem).where(m.InventoryItem.factory_id==f.id)): stock.quantity=stock.initial_quantity
            for worker in db.scalars(select(m.Worker).where(m.Worker.factory_id==f.id)):
                worker.available=worker.initial_available; worker.unavailable_until=None
            for order in db.scalars(select(m.CustomerOrder).where(m.CustomerOrder.factory_id==f.id)):
                order.quantity=order.initial_quantity; order.fulfilled=0; order.due_seconds=order.initial_due_seconds
            for schedule in db.scalars(select(m.ProductionSchedule).where(m.ProductionSchedule.factory_id==f.id)): schedule.produced_units=0
            for delivery in list(db.scalars(select(m.SupplierDelivery).where(m.SupplierDelivery.session_id==old_id))):
                db.add(m.SupplierDelivery(factory_id=f.id,session_id=new.id,supplier_id=delivery.supplier_id,
                    inventory_item_id=delivery.inventory_item_id,quantity=delivery.quantity,
                    due_seconds=delivery.initial_due_seconds,initial_due_seconds=delivery.initial_due_seconds))
            for item in db.scalars(select(m.Incident).where(m.Incident.session_id==old_id,m.Incident.state=="open")): item.state="closed_by_reset"
            machines=list(db.scalars(select(m.Machine).where(m.Machine.factory_id==f.id)))
            engine.sample(db,f,new,machines,dt=0)
            engine.trim_history(db,machines)
            engine.event(db,f,new,"demo_reset","Selected demo simulation reset; prior session retained",{"previous_session_id":old_id})

    def collection(self,factory_id,model,limit=100,offset=0,session_only=False):
        with self.database.read() as db:
            f,s=current(db,factory_id)
            query=select(model).where(model.factory_id==f.id)
            if session_only: query=query.where(model.session_id==s.id)
            return [row(x) for x in db.scalars(query.order_by(model.created_at.desc()).offset(offset).limit(limit))]

    def telemetry(self,factory_id,machine_id,limit=120,offset=0):
        with self.database.read() as db:
            f,s=current(db,factory_id); scoped(db,m.Machine,f.id,machine_id)
            query=select(m.SensorReading).where(m.SensorReading.machine_id==machine_id,m.SensorReading.session_id==s.id).order_by(m.SensorReading.tick.desc(),m.SensorReading.created_at.desc()).offset(offset).limit(limit)
            return [row(x) for x in db.scalars(query)]

    def incident_details(self,factory_id,incident_id):
        with self.database.read() as db:
            current(db,factory_id)
            return row(scoped(db,m.Incident,factory_id,incident_id))

    def background_tick(self,owner,wall_seconds):
        with self.database.write() as db:
            now=time.time()
            lease=db.get(m.RunnerLease,"simulation")
            if lease and lease.owner!=owner and lease.expires_at>now: return False
            if not lease:
                lease=m.RunnerLease(id="simulation",owner=owner,expires_at=now+5); db.add(lease)
            lease.owner=owner; lease.expires_at=now+5
            for sim in list(db.scalars(select(m.SimulationSession).where(m.SimulationSession.state=="running"))):
                factory=db.get(m.Factory,sim.factory_id)
                sim.wall_credit+=min(2,max(0,wall_seconds))*sim.speed
                seconds=min(240,int(sim.wall_credit//10)*10)
                if seconds:
                    engine.advance(db,factory,sim,seconds); sim.wall_credit-=seconds
            return True


