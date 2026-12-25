"""Deterministic 10-second simulation. No GET handler calls these mutations."""
import math
import random

from sqlalchemy import delete, select

from app import models as m

TICK = 10
CAPACITY_DENOMINATOR = 3600 * 10000
HISTORY_PER_MACHINE = 720


def event(db, factory, sim, kind, message, data=None):
    db.add(m.SimulationEvent(factory_id=factory.id, session_id=sim.id, tick=sim.elapsed_seconds,
        kind=kind, message=message, data=data or {}))


def incident(db, factory, sim, key, category, title, evidence, *, machine=None, severity="warning"):
    existing = db.scalar(select(m.Incident).where(m.Incident.session_id==sim.id, m.Incident.dedup_key==key, m.Incident.state=="open"))
    item = existing
    if not item:
        item = m.Incident(factory_id=factory.id, session_id=sim.id, machine_id=machine.id if machine else None,
            dedup_key=key, category=category, severity=severity, title=title,
            opened_tick=sim.elapsed_seconds, updated_tick=sim.elapsed_seconds, evidence=[])
        db.add(item)
        event(db, factory, sim, "incident_opened", title, {"category":category, "key":key})
    item.updated_tick = sim.elapsed_seconds
    if severity == "critical":
        item.severity = severity
    item.evidence = (list(item.evidence) + [{"tick":sim.elapsed_seconds, **evidence}])[-20:]
    db.flush()
    return item


def working_hour(factory, sim):
    return (factory.operating_start + sim.elapsed_seconds // 3600) % 24


def on_shift(worker, factory, sim):
    hour = working_hour(factory, sim)
    return worker.available and worker.shift_start <= hour < worker.shift_end


def factor(machine):
    if not machine.enabled or machine.maintenance or machine.faults.get("sensor_data"):
        return 0
    return max(1000, 10000 - int(4500*machine.faults.get("overheating",0)) - int(3500*machine.faults.get("vibration",0)))


def machine_available(machine, workers, factory, sim):
    if not machine.enabled: return False, "offline"
    if machine.maintenance: return False, "maintenance"
    if machine.faults.get("sensor_data"): return False, "unknown_sensor"
    hour = working_hour(factory, sim)
    if not factory.operating_start <= hour < factory.operating_end: return False, "outside_operating_hours"
    worker = workers.get(machine.assigned_worker_id)
    if worker is not None:
        if not on_shift(worker, factory, sim) or machine.machine_type not in [s.skill for s in worker.skills]:
            return False, "worker_unavailable"
    elif not any(w.role=="operator" and on_shift(w,factory,sim) and machine.machine_type in [s.skill for s in w.skills] for w in workers.values()):
        return False, "worker_unavailable"
    return True, "ready"


def detect(db, factory, sim, machine, reading):
    ranges = machine.ranges
    evidence = {"reading_id":reading.id, "machine_code":machine.code, "temperature_c":reading.temperature_c,
        "vibration_mm_s":reading.vibration_mm_s, "workload_pct":reading.workload_pct,
        "sensor_status":reading.sensor_status, "operating_status":reading.operating_status}
    def add(category, title, severity="warning", extra=None):
        incident(db,factory,sim,f"{machine.id}:{category}",category,title,
            {**evidence, **(extra or {})},machine=machine,severity=severity)
    if reading.sensor_status != "normal":
        machine.health_score = None; machine.health_status = "unknown"
        add("sensor_data",f"{machine.code}: missing or inconsistent simulated sensor data",extra={"rule":"all values present, finite and within physical representation bounds"})
    elif not machine.enabled:
        machine.health_score=0; machine.health_status="offline"
        add("breakdown",f"{machine.code}: simulated breakdown", "critical")
    elif machine.maintenance:
        machine.health_score=reading.health_score; machine.health_status="maintenance"
    else:
        temperature = reading.temperature_c
        vibration = reading.vibration_mm_s
        workload = reading.workload_pct
        penalties = min(50,max(0,(temperature-ranges["temperature_max"])*2)) + min(40,max(0,(vibration-ranges["vibration_max"])*12)) + min(10,max(0,workload-ranges["workload_max"]))
        machine.health_score=round(max(0,100-penalties),1)
        critical = temperature >= ranges["temperature_critical"] or vibration >= ranges["vibration_critical"]
        warning = temperature > ranges["temperature_max"] or vibration > ranges["vibration_max"] or workload > ranges["workload_max"]
        machine.health_status="critical" if critical else "warning" if warning else "normal"
        if temperature > ranges["temperature_max"]:
            add("temperature",f"{machine.code}: simulated temperature outside configured range", "critical" if temperature>=ranges["temperature_critical"] else "warning", {"threshold_c":ranges["temperature_max"]})
        if vibration > ranges["vibration_max"]:
            add("vibration",f"{machine.code}: simulated vibration outside configured range", "critical" if vibration>=ranges["vibration_critical"] else "warning", {"threshold_mm_s":ranges["vibration_max"]})
        if workload > ranges["workload_max"]:
            add("workload",f"{machine.code}: workload above configured range",extra={"threshold_pct":ranges["workload_max"]})
    reading.health_score=machine.health_score
    reading.health_status=machine.health_status


def sample(db, factory, sim, machines, output=None, loads=None, dt=TICK):
    output=output or {}; loads=loads or {}
    # One query for prior readings; all stochastic input is keyed by seed, tick and machine code.
    previous = {}
    for row in db.scalars(select(m.SensorReading).where(m.SensorReading.session_id==sim.id,m.SensorReading.tick==sim.elapsed_seconds-dt).order_by(m.SensorReading.created_at)):
        previous[row.machine_id]=row
    for machine in machines:
        old=previous.get(machine.id)
        rng=random.Random(f"{sim.seed}:{sim.elapsed_seconds}:{machine.code}:telemetry")
        load=loads.get(machine.id,old.workload_pct if dt==0 and old and old.workload_pct is not None else 0.0)
        base=machine.ranges["temperature_min"]+(machine.ranges["temperature_max"]-machine.ranges["temperature_min"])*(.25+.5*load/100)
        target=base+machine.faults.get("overheating",0)*55
        alpha=1-math.exp(-dt/120) if dt else 1
        prior=old.temperature_c if old and old.temperature_c is not None and old.temperature_c>=0 else base
        temperature=round(prior+(target-prior)*alpha+rng.uniform(-.12,.12),2)
        vibration_target=.45+load/100*1.3+machine.faults.get("vibration",0)*8
        prior_v=old.vibration_mm_s if old and old.vibration_mm_s is not None and old.vibration_mm_s>=0 else .7
        vibration=round(prior_v+(vibration_target-prior_v)*(.2 if dt else 1)+rng.uniform(-.03,.03),3)
        power=round(.2+load/100*({"cutting":8,"drilling":5,"assembly":3}[machine.machine_type]),3)
        if dt==0 and old and not machine.faults:
            temperature,vibration,power=old.temperature_c,old.vibration_mm_s,old.power_kw
        mode=machine.faults.get("sensor_data")
        sensor_status="missing" if mode=="missing" else "inconsistent" if mode else "normal"
        if mode=="missing": temperature=vibration=load=power=None
        if mode=="inconsistent": temperature,vibration,power=-100.0,-1.0,-5.0
        machine.sensor_status=sensor_status
        reading=m.SensorReading(factory_id=factory.id,machine_id=machine.id,session_id=sim.id,tick=sim.elapsed_seconds,
            temperature_c=temperature,vibration_mm_s=vibration,workload_pct=round(load,2) if load is not None else None,
            power_kw=power,output_units=output.get(machine.id,0),operating_status=machine.operating_status,
            sensor_status=sensor_status,health_status=machine.health_status,health_score=machine.health_score)
        db.add(reading); db.flush(); detect(db,factory,sim,machine,reading)


def trim_history(db, machines):
    db.flush()
    for machine in machines:
        keep=select(m.SensorReading.id).where(m.SensorReading.machine_id==machine.id).order_by(m.SensorReading.created_at.desc()).limit(HISTORY_PER_MACHINE)
        db.execute(delete(m.SensorReading).where(m.SensorReading.machine_id==machine.id,m.SensorReading.id.not_in(keep)))


def advance(db, factory, sim, seconds):
    if seconds<10 or seconds>3600 or seconds%TICK:
        raise ValueError("Advance must be 10..3600 seconds, in multiples of 10")
    machines=list(db.scalars(select(m.Machine).where(m.Machine.factory_id==factory.id).order_by(m.Machine.code)))
    workers={w.id:w for w in db.scalars(select(m.Worker).where(m.Worker.factory_id==factory.id))}
    stocks=list(db.scalars(select(m.InventoryItem).where(m.InventoryItem.factory_id==factory.id)))
    raw=next(x for x in stocks if x.kind=="raw"); finished=next(x for x in stocks if x.kind=="finished")
    orders=list(db.scalars(select(m.CustomerOrder).where(m.CustomerOrder.factory_id==factory.id).order_by(m.CustomerOrder.due_seconds,m.CustomerOrder.code)))
    dependencies=list(db.scalars(select(m.MachineDependency).where(m.MachineDependency.factory_id==factory.id,m.MachineDependency.active.is_(True))))
    machine_map={x.id:x for x in machines}
    schedules=list(db.scalars(select(m.ProductionSchedule).where(m.ProductionSchedule.factory_id==factory.id)))
    for _ in range(seconds//TICK):
        sim.elapsed_seconds+=TICK
        for worker in workers.values():
            if worker.unavailable_until is not None and worker.unavailable_until<=sim.elapsed_seconds:
                worker.available=worker.initial_available; worker.unavailable_until=None
                db.add(m.WorkerAvailability(factory_id=factory.id,worker_id=worker.id,session_id=sim.id,
                    tick=sim.elapsed_seconds,available=worker.available,reason="simulated absence ended"))
                event(db,factory,sim,"worker_returned",f"{worker.code} returned to simulated shift")
        for delivery in db.scalars(select(m.SupplierDelivery).where(m.SupplierDelivery.session_id==sim.id,m.SupplierDelivery.status=="pending",m.SupplierDelivery.due_seconds<=sim.elapsed_seconds)):
            supplier=db.get(m.Supplier,delivery.supplier_id)
            if supplier.approved:
                stock=db.get(m.InventoryItem,delivery.inventory_item_id)
                stock.quantity+=delivery.quantity; delivery.status="delivered"
                event(db,factory,sim,"supplier_delivery",f"{delivery.quantity} {stock.unit} received: {stock.sku}",{"delivery_id":delivery.id,"supplier_id":supplier.id,"quantity":delivery.quantity})
        pending=list(db.scalars(select(m.ProductBatch).where(m.ProductBatch.session_id==sim.id,m.ProductBatch.inspected<m.ProductBatch.quantity).order_by(m.ProductBatch.sequence)))
        outstanding=sum(o.quantity-o.fulfilled for o in orders)
        pipeline=sum(x.buffer_units for x in machines)+finished.quantity+sum(b.quantity-b.inspected for b in pending)
        raw_admission=max(0,outstanding-pipeline)
        before={x.id:x.buffer_units for x in machines}
        assigned=set(); reserved={x.assigned_worker_id for x in machines if x.assigned_worker_id}; output={}; loads={}
        line_rates={}
        for machine in machines:
            ok,_=machine_available(machine,workers,factory,sim)
            line_rates.setdefault(machine.line_id,[]).append(machine.capacity_per_hour*factor(machine)/10000 if ok else 0)
        for machine in machines:
            ready,reason=machine_available(machine,workers,factory,sim)
            if not machine.assigned_worker_id:
                worker=next((w for w in workers.values() if w.id not in assigned and w.id not in reserved and w.role=="operator" and on_shift(w,factory,sim) and machine.machine_type in [s.skill for s in w.skills]),None)
                if worker: assigned.add(worker.id)
                else: ready,reason=False,"worker_unavailable"
            else: assigned.add(machine.assigned_worker_id)
            scheduled=any(s.line_id==machine.line_id and s.start_seconds<=sim.elapsed_seconds<s.end_seconds for s in schedules)
            if ready and not scheduled: ready,reason=False,"outside_schedule"
            source=next((machine_map[d.source_id] for d in dependencies if d.target_id==machine.id),None)
            available_input=min(raw.quantity,raw_admission) if machine.machine_type=="cutting" else before.get(source.id,0) if source else 0
            pending_quantity=sum(b.quantity-b.inspected for b in pending)
            room=max(0,500-pending_quantity) if machine.machine_type=="assembly" else machine.max_buffer-machine.buffer_units
            if ready and outstanding<=0: ready,reason=False,"no_orders"
            if ready and available_input<=0: ready,reason=False,"starved"
            if ready and room<=0: ready,reason=False,"buffer_full"
            if not ready:
                machine.capacity_credit=0; machine.operating_status=reason; output[machine.id]=0; loads[machine.id]=0.0
                if factory.operating_start<=working_hour(factory,sim)<factory.operating_end and reason not in ["no_orders","outside_schedule"]:
                    machine.downtime_seconds+=TICK
                continue
            numerator=machine.capacity_credit+machine.capacity_per_hour*TICK*factor(machine)
            potential=numerator//CAPACITY_DENOMINATOR
            machine.capacity_credit=numerator%CAPACITY_DENOMINATOR
            quantity=min(potential,available_input,room)
            if machine.machine_type=="cutting":
                raw.quantity-=quantity; raw_admission-=quantity; sim.raw_consumed+=quantity
                sim.material_cost_minor+=quantity*raw.unit_cost_minor
            elif source:
                source.buffer_units-=quantity; before[source.id]-=quantity
            if machine.machine_type=="assembly" and quantity:
                sim.batch_sequence+=1; sim.assembled_units+=quantity
                line_machines=[x.id for x in machines if x.line_id==machine.line_id]
                batch=m.ProductBatch(factory_id=factory.id,session_id=sim.id,line_id=machine.line_id,
                    sequence=sim.batch_sequence,produced_tick=sim.elapsed_seconds,quantity=quantity,trace=line_machines)
                db.add(batch); db.flush(); pending.append(batch)
                for schedule in schedules:
                    if schedule.line_id==machine.line_id: schedule.produced_units+=quantity
            else: machine.buffer_units+=quantity
            machine.total_output+=quantity; output[machine.id]=quantity
            machine.operating_status="running"
            loads[machine.id]=min(95.0,95*min(line_rates[machine.line_id])/machine.capacity_per_hour)
            cost=machine.cost_credit+machine.hourly_cost_minor*TICK
            sim.operating_cost_minor+=cost//3600; machine.cost_credit=cost%3600
        hour_open=factory.operating_start<=working_hour(factory,sim)<factory.operating_end
        inspector=next((w for w in workers.values() if w.role=="quality" and on_shift(w,factory,sim) and "quality" in [s.skill for s in w.skills]),None)
        if inspector and hour_open:
            factory.quality_credit+=factory.quality_capacity*TICK
            capacity=factory.quality_credit//3600; factory.quality_credit%=3600
            for batch in pending:
                count=min(capacity,batch.quantity-batch.inspected)
                if not count: continue
                rng=random.Random(f"{sim.seed}:{sim.elapsed_seconds}:quality:{batch.sequence}")
                defective=sum(rng.random()<min(.95,.02+factory.defect_modifier) for _ in range(count))
                batch.inspected+=count; batch.defective+=defective; batch.good+=count-defective
                sim.defective_units+=defective; sim.good_units+=count-defective; finished.quantity+=count-defective
                db.add(m.QualityInspection(factory_id=factory.id,batch_id=batch.id,session_id=sim.id,
                    inspector_id=inspector.id,tick=sim.elapsed_seconds,checked=count,defective=defective,
                    result="rejected_units" if defective else "passed"))
                if defective and ((sim.good_units+sim.defective_units>=factory.quality_min_samples and sim.defective_units/(sim.good_units+sim.defective_units)>factory.quality_defect_limit) or factory.defect_modifier>0):
                    incident(db,factory,sim,"quality","quality","Simulated quality defects detected",
                        {"batch_id":batch.id,"checked":count,"defective":defective,"rule":"configured defect proportion above limit or injected quality disturbance", "limit":factory.quality_defect_limit})
                capacity-=count
        else: factory.quality_credit=0
        dispatch=any(w.role=="dispatch" and on_shift(w,factory,sim) and "dispatch" in [s.skill for s in w.skills] for w in workers.values())
        if dispatch and hour_open:
            factory.dispatch_credit+=factory.dispatch_capacity*TICK
            capacity=factory.dispatch_credit//3600; factory.dispatch_credit%=3600
            for order in orders:
                count=min(capacity,finished.quantity,order.quantity-order.fulfilled)
                if count:
                    order.fulfilled+=count; finished.quantity-=count; sim.dispatched_units+=count; capacity-=count
                    if order.fulfilled==order.quantity:
                        event(db,factory,sim,"order_fulfilled",f"{order.code} fulfilled",{"order_id":order.id})
        else: factory.dispatch_credit=0
        db.flush(); sample(db,factory,sim,machines,output,loads)
    trim_history(db,machines)
    factory.version+=1
    event(db,factory,sim,"time_advanced",f"Advanced {seconds} virtual seconds",{"seconds":seconds})



