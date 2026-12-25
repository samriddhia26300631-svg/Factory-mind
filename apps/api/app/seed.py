from sqlalchemy.orm import Session

from app import models as m
from app.schemas import FactoryInput, LineInput, MachineInput, WorkerInput, InventoryInput, SupplierInput, OrderInput, OperatingRanges


def demo_configuration(seed: int = 42) -> FactoryInput:
    capacities = [100, 80, 100, 90, 60, 80]
    kinds = ["cutting", "drilling", "assembly"]
    names = ["Asha", "Ravi", "Meera", "Imran", "Neha", "Dev"]
    workers = [WorkerInput(code=f"W{i+1:02}", name=f"{name} (simulated)", skills=[kinds[i%3]]) for i, name in enumerate(names)]
    workers.extend([
        WorkerInput(code="W07", name="Leela (simulated)", role="quality", skills=["quality"]),
        WorkerInput(code="W08", name="Kiran (simulated)", role="dispatch", skills=["dispatch"]),
        WorkerInput(code="T01", name="Arun (simulated)", role="technician", skills=["maintenance", "drilling"]),
    ])
    lines = []
    for line in range(2):
        machines = []
        for step, kind in enumerate(kinds):
            i = line * 3 + step
            temp_max = {"cutting": 75, "drilling": 70, "assembly": 65}[kind]
            machines.append(MachineInput(code=f"M{i+1:02}", name=f"{kind.title()} station {i+1}",
                machine_type=kind, capacity_per_hour=capacities[i], worker_code=f"W{i+1:02}",
                hourly_cost_minor=[28000, 24000, 20000][step],
                ranges=OperatingRanges(temperature_min=25, temperature_max=temp_max,
                    temperature_critical=temp_max+15, vibration_max=3 if kind != "assembly" else 2.5,
                    vibration_critical=6 if kind != "assembly" else 5)))
        lines.append(LineInput(code=f"L{line+1:02}", name=f"Production Line {line+1}", machines=machines))
    return FactoryInput(name="FactoryMind Automobile Components — Simulated", lines=lines, workers=workers,
        inventory=[
            InventoryInput(sku="RAW-STEEL", name="Steel bracket blanks", kind="raw", quantity=5000, reorder_point=200, unit_cost_minor=4500),
            InventoryInput(sku="SP-DRILL", name="Compatible drill cartridge", kind="spare", quantity=8, reorder_point=3, unit_cost_minor=185000, compatible_type="drilling"),
            InventoryInput(sku="SP-CUT", name="Cutting insert set", kind="spare", quantity=12, reorder_point=4, unit_cost_minor=65000, compatible_type="cutting"),
            InventoryInput(sku="SP-ASM", name="Assembly gripper kit", kind="spare", quantity=6, reorder_point=2, unit_cost_minor=125000, compatible_type="assembly"),
        ],
        suppliers=[SupplierInput(code="SUP-STEEL", name="Illustrative Steel Supply", lead_time_hours=4),
                   SupplierInput(code="SUP-SPARES", name="Illustrative Tooling Supply", lead_time_hours=6)],
        orders=[OrderInput(code="ORD-1001", quantity=600, due_hours=6), OrderInput(code="ORD-1002", quantity=400, due_hours=8)],
        seed=seed)


def create_factory(db: Session, config: FactoryInput, *, demo: bool = False):
    factory = m.Factory(name=config.name, is_demo=demo, demo_key="automotive-components" if demo else None,
        operating_start=config.operating_start, operating_end=config.operating_end,
        quality_capacity=config.quality_capacity, dispatch_capacity=config.dispatch_capacity,
        quality_defect_limit=config.quality_defect_limit, quality_min_samples=config.quality_min_samples)
    db.add(factory); db.flush()
    sim = m.SimulationSession(factory_id=factory.id, seed=config.seed)
    db.add(sim); db.flush()
    workers = {}
    for item in config.workers:
        worker = m.Worker(factory_id=factory.id, code=item.code, name=item.name, role=item.role,
            available=item.available, initial_available=item.available,
            shift_start=config.operating_start, shift_end=config.operating_end)
        worker.skills = [m.WorkerSkill(skill=skill) for skill in item.skills]
        db.add(worker); db.flush(); workers[item.code] = worker
    inventory = {}
    for item in config.inventory:
        stock = m.InventoryItem(factory_id=factory.id, sku=item.sku, name=item.name, kind=item.kind,
            quantity=item.quantity, initial_quantity=item.quantity, reorder_point=item.reorder_point,
            unit_cost_minor=item.unit_cost_minor)
        db.add(stock); db.flush(); inventory[item.sku] = stock
        if item.kind == "spare":
            db.add(m.SparePart(factory_id=factory.id, inventory_item_id=stock.id,
                compatible_type=item.compatible_type or "drilling", description="Simulated compatible spare; no physical repair procedure"))
    db.add(m.InventoryItem(factory_id=factory.id, sku="FG-BRACKET", name="Quality-approved mounting brackets",
        kind="finished", quantity=0, initial_quantity=0, reorder_point=0, unit_cost_minor=0))
    orders = []
    for item in config.orders:
        order = m.CustomerOrder(factory_id=factory.id, code=item.code, quantity=item.quantity,
            initial_quantity=item.quantity, due_seconds=item.due_hours*3600, initial_due_seconds=item.due_hours*3600)
        db.add(order); db.flush(); orders.append(order)
    machine_codes = {}
    for i, item in enumerate(config.lines):
        line = m.ProductionLine(factory_id=factory.id, code=item.code, name=item.name)
        db.add(line); db.flush()
        previous = None
        for machine_config in item.machines:
            machine = m.Machine(factory_id=factory.id, line_id=line.id, code=machine_config.code,
                name=machine_config.name, machine_type=machine_config.machine_type,
                capacity_per_hour=machine_config.capacity_per_hour, hourly_cost_minor=machine_config.hourly_cost_minor,
                assigned_worker_id=workers[machine_config.worker_code].id if machine_config.worker_code else None,
                ranges=machine_config.ranges.model_dump())
            db.add(machine); db.flush(); machine_codes[machine.code] = machine
            if previous:
                db.add(m.MachineDependency(factory_id=factory.id, source_id=previous.id, target_id=machine.id,
                    active=True, transfer_allowed=True, max_transfer_per_hour=machine.capacity_per_hour))
            previous = machine
        if orders:
            db.add(m.ProductionSchedule(factory_id=factory.id, line_id=line.id, order_id=orders[i%len(orders)].id,
                end_seconds=(config.operating_end-config.operating_start)*3600))
    raw = next(x for x in inventory.values() if x.kind == "raw")
    for i, item in enumerate(config.suppliers):
        supplier = m.Supplier(factory_id=factory.id, **item.model_dump())
        db.add(supplier); db.flush()
        stock = raw if i == 0 else next((x for x in inventory.values() if x.kind == "spare"), raw)
        due = item.lead_time_hours * 3600
        db.add(m.SupplierDelivery(factory_id=factory.id, session_id=sim.id, supplier_id=supplier.id,
            inventory_item_id=stock.id, quantity=2000 if stock.kind=="raw" else 10,
            due_seconds=due, initial_due_seconds=due))
    if demo:
        for source, target in [("M01", "M05"), ("M04", "M02")]:
            db.add(m.MachineDependency(factory_id=factory.id, source_id=machine_codes[source].id,
                target_id=machine_codes[target].id, active=False, transfer_allowed=True,
                max_transfer_per_hour=30, component="compatible cut bracket; transfer requires future approved routing"))
        tech = workers["T01"]
        historical = m.SimulationSession(factory_id=factory.id, seed=config.seed, state="archived",
            elapsed_seconds=3600, assembled_units=20, good_units=19, defective_units=1)
        db.add(historical); db.flush()
        batch = m.ProductBatch(factory_id=factory.id, session_id=historical.id,
            line_id=machine_codes["M01"].line_id, sequence=1, produced_tick=3600,
            quantity=20, inspected=20, good=19, defective=1,
            trace=[machine_codes[code].id for code in ["M01", "M02", "M03"]])
        db.add(batch); db.flush()
        db.add(m.QualityInspection(factory_id=factory.id, session_id=historical.id,
            batch_id=batch.id, inspector_id=workers["W07"].id, tick=3600,
            checked=20, defective=1, result="illustrative historical inspection"))
        for machine in machine_codes.values():
            db.add(m.MaintenanceRecord(factory_id=factory.id, machine_id=machine.id, technician_id=tech.id,
                summary="Illustrative routine inspection completed; no repair instructions", simulated_date="2025-12-20"))
    db.flush()
    db.add(m.SimulationEvent(factory_id=factory.id, session_id=sim.id, tick=0, kind="factory_created",
        message="Persistent simulated factory initialized", data={"seed":config.seed, "simulation_only":True}))
    return factory, sim

