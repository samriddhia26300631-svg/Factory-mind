from concurrent.futures import ThreadPoolExecutor
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from app.config import Settings
from app.main import create_app
from app import models as m
from app.schemas import DisruptionInput, ResetInput
from app.seed import demo_configuration
from app.store import Store, DomainError


@pytest.fixture
def store():
    return Store("sqlite:///:memory:")


def test_schema_seed_relationships_and_idempotency(store):
    fid = store.load_demo()
    assert store.load_demo() == fid
    s = store.snapshot(fid)
    assert len(s["machines"]) == 6 and len(s["lines"]) == 2
    assert [x["nominal_throughput_per_hour"] for x in s["lines"]] == [80, 60]
    with store.database.read() as db:
        assert not list(db.execute(text("PRAGMA foreign_key_check")))
        assert len(list(db.scalars(select(m.MachineDependency)))) == 6
        assert db.scalar(select(m.ProductBatch)).quantity == 20
        assert db.scalar(select(m.QualityInspection)).checked == 20
    assert len(store.collection(fid, m.MaintenanceRecord)) == 6


def assert_conservation(s):
    p = s["production"]
    assert p["raw_consumed"] == p["wip_units"] + p["assembled_units"]
    assert p["assembled_units"] == p["good_units"] + p["defective_units"] + p["awaiting_quality_units"]
    assert p["dispatched_units"] <= p["good_units"]
    assert all(x["quantity"] >= 0 for x in s["inventory"])
    assert all(0 <= x["buffer_units"] <= 500 for x in s["machines"])


def test_normal_capacity_material_and_get_purity(store):
    fid=store.load_demo()
    before=store.snapshot(fid)
    assert before == store.snapshot(fid)
    store.advance(fid,3600)
    s=store.snapshot(fid)
    assert 90 < s["production"]["assembled_units"] <= 140
    assert s["production"]["operating_cost_minor"] > 0
    assert next(x for x in s["inventory"] if x["kind"]=="raw")["quantity"] == 5000-s["production"]["raw_consumed"]
    for machine in s["machines"]:
        assert machine["total_output"] <= machine["capacity_per_hour"]
        assert machine["latest_reading"]["tick"] == 3600
    assert_conservation(s)


def test_reproducible_partitioned_clock():
    a,b=Store("sqlite:///:memory:"),Store("sqlite:///:memory:")
    fa,fb=a.load_demo(123),b.load_demo(123)
    a.advance(fa,600)
    for _ in range(10): b.advance(fb,60)
    sa,sb=a.snapshot(fa),b.snapshot(fb)
    assert sa["production"] == sb["production"]
    for x,y in zip(sa["machines"],sb["machines"]):
        assert x["total_output"] == y["total_output"]
        for field in ["temperature_c","vibration_mm_s","workload_pct","power_kw"]:
            assert x["latest_reading"][field] == y["latest_reading"][field]


@pytest.mark.parametrize("kind",["overheating","vibration","breakdown","spare_shortage","supplier_delay","worker_absence","demand_increase","quality_failure","raw_shortage","sensor_data"])
def test_every_disruption_changes_shared_state(store,kind):
    fid=store.load_demo(); before=store.snapshot(fid)
    target=before["machines"][1]["id"]
    if kind=="spare_shortage": target=next(x["id"] for x in before["inventory"] if x["kind"]=="spare")
    if kind=="raw_shortage": target=next(x["id"] for x in before["inventory"] if x["kind"]=="raw")
    if kind=="supplier_delay": target=before["suppliers"][0]["id"]
    if kind=="worker_absence": target=before["workers"][1]["id"]
    if kind=="demand_increase": target=before["orders"][0]["id"]
    if kind=="quality_failure": target=fid
    request=DisruptionInput(kind=kind,target_id=target,severity=1)
    store.disrupt(fid,request); store.disrupt(fid,request)
    s=store.snapshot(fid)
    assert len([x for x in s["events"] if x["kind"]=="disruption_injected"])==2
    assert len({x["dedup_key"] for x in s["incidents"]})==len(s["incidents"])
    assert all(x["evidence"] for x in s["incidents"])
    if kind=="supplier_delay": assert s["deliveries"][0]["due_seconds"] > before["deliveries"][0]["due_seconds"]
    if kind=="demand_increase": assert s["orders"][0]["quantity"] > before["orders"][0]["quantity"]
    if kind=="sensor_data": assert s["machines"][1]["health_status"]=="unknown"
    store.advance(fid,1800); s=store.snapshot(fid)
    if kind in ["breakdown","sensor_data"]:
        assert s["machines"][1]["total_output"]==s["machines"][2]["total_output"]==0
    if kind=="raw_shortage": assert s["production"]["assembled_units"]==0
    if kind=="quality_failure": assert s["production"]["defective_units"] > s["production"]["good_units"]
    assert_conservation(s)


def test_multiple_faults_reset_scope_and_history(store):
    fid=store.load_demo(); other=store.create(demo_configuration())
    baseline=store.snapshot(other)
    s=store.snapshot(fid); old=s["simulation"]["id"]
    for kind,index in [("breakdown",1),("vibration",4)]:
        store.disrupt(fid,DisruptionInput(kind=kind,target_id=s["machines"][index]["id"]))
    store.advance(fid,60)
    version=store.snapshot(fid)["factory"]["version"]
    with pytest.raises(DomainError): store.reset(fid,ResetInput(confirm_factory_id=other,expected_version=version))
    store.reset(fid,ResetInput(confirm_factory_id=fid,expected_version=version))
    reset=store.snapshot(fid)
    assert reset["simulation"]["id"] != old and reset["simulation"]["elapsed_seconds"]==0
    assert reset["production"]["raw_consumed"]==0
    assert store.snapshot(other)==baseline
    assert any(x["id"]==old and x["state"]=="archived" for x in store.collection(fid,m.SimulationSession))


def test_start_pause_lease_and_concurrent_advance(store):
    fid=store.load_demo()
    store.change_state(fid,"running"); store.change_state(fid,"running")
    assert store.background_tick("one",1)
    assert not store.background_tick("two",1)
    assert store.snapshot(fid)["simulation"]["elapsed_seconds"]==60
    with pytest.raises(DomainError): store.advance(fid,10)
    store.change_state(fid,"paused")
    store.background_tick("one",1)
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda _: store.advance(fid,10),range(2)))
    assert store.snapshot(fid)["simulation"]["elapsed_seconds"]==80


def test_api_contract_validation_and_frontend_flow():
    app=create_app(Settings(database_url="sqlite:///:memory:",runner_enabled=False))
    headers={"X-FactoryMind-Intent":"simulation"}
    with TestClient(app) as client:
        assert client.get("/api/v1/health").status_code==200
        assert client.post("/api/v1/factories/demo",json={}).status_code==422
        result=client.post("/api/v1/factories/demo",json={},headers=headers)
        assert result.status_code==200, result.text
        s=result.json(); root=f'/api/v1/factories/{s["factory"]["id"]}'
        for route in ["snapshot","machines","inventory","workers","orders","quality","events","simulation","dependencies"]:
            assert client.get(root+"/"+route).status_code==200
        assert client.post(root+"/simulation/advance",json={"seconds":11},headers=headers).status_code==422
        assert client.post(root+"/simulation/speed",json={"speed":121},headers=headers).status_code==422
        assert client.post(root+"/simulation/disruptions",json={"kind":"breakdown","target_id":"foreign"},headers=headers).status_code==404
        assert client.post(root+"/simulation/advance",json={"seconds":60,"expected_version":999},headers=headers).status_code==409
        assert client.post(root+"/simulation/advance",json={"seconds":60},headers=headers).status_code==200
        assert client.get(root+"/machines/"+s["machines"][0]["id"]+"/telemetry").json()["items"][0]["tick"]==60
        assert client.post(root+"/simulation/start",json={},headers={**headers,"Origin":"https://untrusted.example"}).status_code==403


def test_persistent_reopen_and_schema_initialization(tmp_path):
    url="sqlite:///"+(tmp_path/"simulation.sqlite3").as_posix()
    a=Store(url); fid=a.load_demo(); a.advance(fid,100)
    b=Store(url)
    assert b.snapshot(fid)==a.snapshot(fid)
    assert b.load_demo()==fid


def test_supplier_receipt_worker_return_and_history_bound(store):
    fid=store.load_demo(); before=store.snapshot(fid)
    worker=before["workers"][1]
    store.disrupt(fid,DisruptionInput(kind="worker_absence",target_id=worker["id"],duration_seconds=10))
    with store.database.write() as db:
        delivery=db.scalar(select(m.SupplierDelivery).where(m.SupplierDelivery.session_id==before["simulation"]["id"]))
        delivery.due_seconds=10
        stock=db.get(m.InventoryItem,delivery.inventory_item_id)
        quantity=stock.quantity; stock_id=stock.id; received=delivery.quantity
    store.advance(fid,10)
    s=store.snapshot(fid)
    assert next(w for w in s["workers"] if w["id"]==worker["id"])["available"]
    assert next(x for x in s["inventory"] if x["id"]==stock_id)["quantity"]==quantity+received
    # Small retention window exercises the same deletion path without generating 720 ticks.
    from app import simulation
    previous=simulation.HISTORY_PER_MACHINE
    try:
        simulation.HISTORY_PER_MACHINE=5
        store.advance(fid,100)
        assert len(store.telemetry(fid,s["machines"][0]["id"],720))==5
        store.disrupt(fid,DisruptionInput(kind="vibration",target_id=s["machines"][0]["id"]))
        assert len(store.telemetry(fid,s["machines"][0]["id"],720))==5
    finally: simulation.HISTORY_PER_MACHINE=previous


def test_missing_and_inconsistent_data_thresholds_and_resource_constraints(store):
    fid=store.load_demo(); s=store.snapshot(fid)
    first=s["machines"][0]["id"]
    store.disrupt(fid,DisruptionInput(kind="sensor_data",target_id=first,sensor_mode="inconsistent"))
    store.advance(fid,60)
    x=store.snapshot(fid)["machines"][0]
    assert x["health_score"] is None and x["latest_reading"]["sensor_status"]=="inconsistent"
    assert x["total_output"]==0
    with store.database.write() as db:
        machine=db.get(m.Machine,first); machine.faults={}; machine.maintenance=True
    store.advance(fid,10)
    assert store.snapshot(fid)["machines"][0]["health_status"]=="maintenance"
    config=demo_configuration(); config.inventory[0].quantity=2
    limited=store.create(config); store.advance(limited,3600)
    result=store.snapshot(limited)
    assert result["production"]["raw_consumed"]==2
    assert_conservation(result)


def test_manager_onboarding_and_factory_target_isolation():
    application=create_app(Settings(database_url="sqlite:///:memory:",runner_enabled=False))
    headers={"X-FactoryMind-Intent":"simulation"}
    config=demo_configuration().model_dump()
    config["name"]="Configured simulated factory"
    config["workers"][0]["available"]=False
    with TestClient(application) as client:
        created=client.post("/api/v1/factories",json=config,headers=headers)
        assert created.status_code==201, created.text
        custom=created.json()
        assert custom["factory"]["name"]==config["name"]
        assert custom["machines"][0]["available_capacity_per_hour"]==0
        demo=client.post("/api/v1/factories/demo",json={},headers=headers).json()
        root=f'/api/v1/factories/{custom["factory"]["id"]}'
        result=client.post(root+"/simulation/disruptions",json={"kind":"breakdown","target_id":demo["machines"][0]["id"]},headers=headers)
        assert result.status_code==404
        assert client.get(root+"/snapshot").json()==custom
        result=client.post(root+"/simulation/reset",json={"confirm_factory_id":custom["factory"]["id"],"expected_version":0},headers=headers)
        assert result.status_code==409
        config["operating_end"]=config["operating_start"]
        assert client.post("/api/v1/factories",json=config,headers=headers).status_code==422
