"""Phase 3 persistent virtual factory. Every row is simulation data."""
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import JSON, Boolean, CheckConstraint, DateTime, Float, ForeignKey, Index, Integer, String, UniqueConstraint, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def now():
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


class Record:
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Owned:
    factory_id: Mapped[str] = mapped_column(ForeignKey("factories.id", ondelete="CASCADE"), index=True)


class Factory(Record, Base):
    __tablename__ = "factories"
    name: Mapped[str] = mapped_column(String(120))
    simulation_only: Mapped[bool] = mapped_column(Boolean, default=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    demo_key: Mapped[str | None] = mapped_column(String, unique=True)
    version: Mapped[int] = mapped_column(Integer, default=0)
    operating_start: Mapped[int] = mapped_column(default=8)
    operating_end: Mapped[int] = mapped_column(default=16)
    quality_capacity: Mapped[int] = mapped_column(default=160)
    dispatch_capacity: Mapped[int] = mapped_column(default=160)
    quality_credit: Mapped[int] = mapped_column(default=0)
    dispatch_credit: Mapped[int] = mapped_column(default=0)
    defect_modifier: Mapped[float] = mapped_column(default=0.0)
    quality_defect_limit: Mapped[float] = mapped_column(default=0.05)
    quality_min_samples: Mapped[int] = mapped_column(default=20)
    lines: Mapped[list["ProductionLine"]] = relationship(passive_deletes=True)
    __table_args__ = (CheckConstraint("operating_start >= 0 AND operating_end <= 24 AND operating_end > operating_start"),)


class ProductionLine(Record, Owned, Base):
    __tablename__ = "production_lines"
    code: Mapped[str] = mapped_column(String(20))
    name: Mapped[str] = mapped_column(String(120))
    machines: Mapped[list["Machine"]] = relationship(back_populates="line", passive_deletes=True)
    __table_args__ = (UniqueConstraint("factory_id", "code"),)


class Worker(Record, Owned, Base):
    __tablename__ = "workers"
    code: Mapped[str] = mapped_column(String(20))
    name: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(30), default="operator")
    available: Mapped[bool] = mapped_column(default=True)
    initial_available: Mapped[bool] = mapped_column(default=True)
    unavailable_until: Mapped[int | None]
    shift_start: Mapped[int] = mapped_column(default=8)
    shift_end: Mapped[int] = mapped_column(default=16)
    skills: Mapped[list["WorkerSkill"]] = relationship(cascade="all, delete-orphan")
    __table_args__ = (UniqueConstraint("factory_id", "code"),)


class WorkerSkill(Record, Base):
    __tablename__ = "worker_skills"
    worker_id: Mapped[str] = mapped_column(ForeignKey("workers.id", ondelete="CASCADE"), index=True)
    skill: Mapped[str] = mapped_column(String(30))
    __table_args__ = (UniqueConstraint("worker_id", "skill"),)


class WorkerAvailability(Record, Owned, Base):
    __tablename__ = "worker_availability"
    worker_id: Mapped[str] = mapped_column(ForeignKey("workers.id", ondelete="CASCADE"), index=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id", ondelete="CASCADE"), index=True)
    tick: Mapped[int]
    available: Mapped[bool]
    reason: Mapped[str]


class InventoryItem(Record, Owned, Base):
    __tablename__ = "inventory_items"
    sku: Mapped[str] = mapped_column(String(30))
    name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(20))
    unit: Mapped[str] = mapped_column(default="units")
    quantity: Mapped[int] = mapped_column(default=0)
    initial_quantity: Mapped[int] = mapped_column(default=0)
    reorder_point: Mapped[int] = mapped_column(default=20)
    unit_cost_minor: Mapped[int] = mapped_column(default=0)
    __table_args__ = (UniqueConstraint("factory_id", "sku"), CheckConstraint("quantity >= 0 AND initial_quantity >= 0 AND unit_cost_minor >= 0"))


class SparePart(Record, Owned, Base):
    __tablename__ = "spare_parts"
    inventory_item_id: Mapped[str] = mapped_column(ForeignKey("inventory_items.id", ondelete="CASCADE"), unique=True)
    compatible_type: Mapped[str]
    description: Mapped[str]


class Supplier(Record, Owned, Base):
    __tablename__ = "suppliers"
    code: Mapped[str] = mapped_column(String(30))
    name: Mapped[str]
    approved: Mapped[bool] = mapped_column(default=True)
    lead_time_hours: Mapped[int] = mapped_column(default=4)
    __table_args__ = (UniqueConstraint("factory_id", "code"),)


class SupplierDelivery(Record, Owned, Base):
    __tablename__ = "supplier_deliveries"
    supplier_id: Mapped[str] = mapped_column(ForeignKey("suppliers.id", ondelete="CASCADE"), index=True)
    inventory_item_id: Mapped[str] = mapped_column(ForeignKey("inventory_items.id", ondelete="CASCADE"))
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id", ondelete="CASCADE"), index=True)
    quantity: Mapped[int]
    due_seconds: Mapped[int]
    initial_due_seconds: Mapped[int]
    status: Mapped[str] = mapped_column(default="pending")
    __table_args__ = (CheckConstraint("quantity > 0 AND due_seconds >= 0"),)


class CustomerOrder(Record, Owned, Base):
    __tablename__ = "customer_orders"
    code: Mapped[str]
    product: Mapped[str] = mapped_column(default="Automobile mounting bracket")
    quantity: Mapped[int]
    initial_quantity: Mapped[int]
    fulfilled: Mapped[int] = mapped_column(default=0)
    due_seconds: Mapped[int]
    initial_due_seconds: Mapped[int]
    __table_args__ = (UniqueConstraint("factory_id", "code"), CheckConstraint("quantity > 0 AND fulfilled >= 0 AND fulfilled <= quantity"))


class ProductionSchedule(Record, Owned, Base):
    __tablename__ = "production_schedules"
    line_id: Mapped[str] = mapped_column(ForeignKey("production_lines.id", ondelete="CASCADE"), index=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("customer_orders.id", ondelete="CASCADE"))
    start_seconds: Mapped[int] = mapped_column(default=0)
    end_seconds: Mapped[int] = mapped_column(default=28800)
    produced_units: Mapped[int] = mapped_column(default=0)


class Machine(Record, Owned, Base):
    __tablename__ = "machines"
    line_id: Mapped[str] = mapped_column(ForeignKey("production_lines.id", ondelete="CASCADE"), index=True)
    assigned_worker_id: Mapped[str | None] = mapped_column(ForeignKey("workers.id", ondelete="SET NULL"))
    code: Mapped[str]
    name: Mapped[str]
    machine_type: Mapped[str]
    capacity_per_hour: Mapped[int]
    hourly_cost_minor: Mapped[int] = mapped_column(default=25000)
    enabled: Mapped[bool] = mapped_column(default=True)
    maintenance: Mapped[bool] = mapped_column(default=False)
    buffer_units: Mapped[int] = mapped_column(default=0)
    max_buffer: Mapped[int] = mapped_column(default=500)
    capacity_credit: Mapped[int] = mapped_column(default=0)
    cost_credit: Mapped[int] = mapped_column(default=0)
    total_output: Mapped[int] = mapped_column(default=0)
    downtime_seconds: Mapped[int] = mapped_column(default=0)
    operating_status: Mapped[str] = mapped_column(default="idle")
    sensor_status: Mapped[str] = mapped_column(default="normal")
    health_status: Mapped[str] = mapped_column(default="normal")
    health_score: Mapped[float | None] = mapped_column(default=100.0)
    ranges: Mapped[dict] = mapped_column(JSON)
    faults: Mapped[dict] = mapped_column(JSON, default=dict)
    line: Mapped[ProductionLine] = relationship(back_populates="machines")
    __table_args__ = (UniqueConstraint("factory_id", "code"), CheckConstraint("capacity_per_hour > 0 AND buffer_units >= 0 AND buffer_units <= max_buffer"))


class MachineDependency(Record, Owned, Base):
    __tablename__ = "machine_dependencies"
    source_id: Mapped[str] = mapped_column(ForeignKey("machines.id", ondelete="CASCADE"), index=True)
    target_id: Mapped[str] = mapped_column(ForeignKey("machines.id", ondelete="CASCADE"), index=True)
    transfer_allowed: Mapped[bool] = mapped_column(default=True)
    active: Mapped[bool] = mapped_column(default=True)
    max_transfer_per_hour: Mapped[int] = mapped_column(default=100)
    component: Mapped[str] = mapped_column(default="mounting-bracket")
    __table_args__ = (UniqueConstraint("source_id", "target_id"), CheckConstraint("source_id != target_id"),)


class SimulationSession(Record, Owned, Base):
    __tablename__ = "simulation_sessions"
    seed: Mapped[int] = mapped_column(default=42)
    state: Mapped[str] = mapped_column(default="paused")
    elapsed_seconds: Mapped[int] = mapped_column(default=0)
    speed: Mapped[int] = mapped_column(default=60)
    wall_credit: Mapped[float] = mapped_column(default=0.0)
    batch_sequence: Mapped[int] = mapped_column(default=0)
    raw_consumed: Mapped[int] = mapped_column(default=0)
    assembled_units: Mapped[int] = mapped_column(default=0)
    good_units: Mapped[int] = mapped_column(default=0)
    defective_units: Mapped[int] = mapped_column(default=0)
    dispatched_units: Mapped[int] = mapped_column(default=0)
    operating_cost_minor: Mapped[int] = mapped_column(default=0)
    material_cost_minor: Mapped[int] = mapped_column(default=0)
    __table_args__ = (Index("one_active_session", "factory_id", unique=True, sqlite_where=text("state != 'archived'")),)


class SensorReading(Record, Owned, Base):
    __tablename__ = "sensor_readings"
    machine_id: Mapped[str] = mapped_column(ForeignKey("machines.id", ondelete="CASCADE"))
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id", ondelete="CASCADE"))
    tick: Mapped[int]
    temperature_c: Mapped[float | None]
    vibration_mm_s: Mapped[float | None]
    workload_pct: Mapped[float | None]
    power_kw: Mapped[float | None]
    output_units: Mapped[int] = mapped_column(default=0)
    operating_status: Mapped[str]
    sensor_status: Mapped[str]
    health_status: Mapped[str]
    health_score: Mapped[float | None]
    __table_args__ = (Index("telemetry_history", "session_id", "machine_id", "tick"),)


class MaintenanceRecord(Record, Owned, Base):
    __tablename__ = "maintenance_records"
    machine_id: Mapped[str] = mapped_column(ForeignKey("machines.id", ondelete="CASCADE"), index=True)
    technician_id: Mapped[str | None] = mapped_column(ForeignKey("workers.id", ondelete="SET NULL"))
    spare_part_id: Mapped[str | None] = mapped_column(ForeignKey("spare_parts.id", ondelete="SET NULL"))
    summary: Mapped[str]
    status: Mapped[str] = mapped_column(default="completed")
    simulated_date: Mapped[str]


class ProductBatch(Record, Owned, Base):
    __tablename__ = "product_batches"
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id", ondelete="CASCADE"), index=True)
    line_id: Mapped[str] = mapped_column(ForeignKey("production_lines.id", ondelete="CASCADE"))
    sequence: Mapped[int]
    produced_tick: Mapped[int]
    quantity: Mapped[int]
    inspected: Mapped[int] = mapped_column(default=0)
    good: Mapped[int] = mapped_column(default=0)
    defective: Mapped[int] = mapped_column(default=0)
    trace: Mapped[list] = mapped_column(JSON)
    __table_args__ = (UniqueConstraint("session_id", "sequence"), CheckConstraint("quantity > 0 AND inspected >= 0 AND inspected <= quantity"),)


class QualityInspection(Record, Owned, Base):
    __tablename__ = "quality_inspections"
    batch_id: Mapped[str] = mapped_column(ForeignKey("product_batches.id", ondelete="CASCADE"), index=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id", ondelete="CASCADE"), index=True)
    inspector_id: Mapped[str | None] = mapped_column(ForeignKey("workers.id", ondelete="SET NULL"))
    tick: Mapped[int]
    checked: Mapped[int]
    defective: Mapped[int]
    result: Mapped[str]


class Incident(Record, Owned, Base):
    __tablename__ = "incidents"
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id", ondelete="CASCADE"), index=True)
    machine_id: Mapped[str | None] = mapped_column(ForeignKey("machines.id", ondelete="CASCADE"))
    dedup_key: Mapped[str]
    category: Mapped[str]
    severity: Mapped[str]
    title: Mapped[str]
    state: Mapped[str] = mapped_column(default="open")
    opened_tick: Mapped[int]
    updated_tick: Mapped[int]
    evidence: Mapped[list] = mapped_column(JSON, default=list)
    __table_args__ = (Index("one_unresolved_fault", "session_id", "dedup_key", unique=True, sqlite_where=text("state = 'open'")),)


class SimulationEvent(Record, Owned, Base):
    __tablename__ = "simulation_events"
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id", ondelete="CASCADE"), index=True)
    tick: Mapped[int]
    kind: Mapped[str]
    message: Mapped[str]
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    __table_args__ = (Index("event_history", "factory_id", "tick"),)


class SchemaVersion(Base):
    __tablename__ = "schema_version"
    version: Mapped[int] = mapped_column(primary_key=True)
    description: Mapped[str]


class RunnerLease(Base):
    __tablename__ = "runner_lease"
    id: Mapped[str] = mapped_column(primary_key=True)
    owner: Mapped[str]
    expires_at: Mapped[float]


class InvestigationRun(Record, Owned, Base):
    __tablename__ = "investigation_runs"
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id"), index=True)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id"), index=True)
    state_version: Mapped[int]
    attempt: Mapped[int] = mapped_column(default=0)
    status: Mapped[str] = mapped_column(default="queued", index=True)
    snapshot: Mapped[dict] = mapped_column(JSON)
    context: Mapped[dict] = mapped_column(JSON)
    selected_agents: Mapped[list] = mapped_column(JSON, default=list)
    completed_agents: Mapped[list] = mapped_column(JSON, default=list)
    model_calls: Mapped[int] = mapped_column(default=0)
    steps: Mapped[int] = mapped_column(default=0)
    owner: Mapped[str | None]
    lease_until: Mapped[float] = mapped_column(default=0)
    cancel_requested: Mapped[bool] = mapped_column(default=False)
    error: Mapped[str | None]
    result: Mapped[dict] = mapped_column(JSON, default=dict)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (UniqueConstraint("incident_id", "state_version", "attempt"),)


class AgentFinding(Record, Owned, Base):
    __tablename__ = "agent_findings"
    run_id: Mapped[str] = mapped_column(ForeignKey("investigation_runs.id"), index=True)
    agent: Mapped[str]
    payload: Mapped[dict] = mapped_column(JSON)


class AgentToolCall(Record, Owned, Base):
    __tablename__ = "agent_tool_calls"
    run_id: Mapped[str] = mapped_column(ForeignKey("investigation_runs.id"), index=True)
    agent: Mapped[str]
    tool: Mapped[str]
    arguments: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(default="started")
    error: Mapped[str | None]
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class InvestigationEvent(Record, Owned, Base):
    __tablename__ = "investigation_events"
    run_id: Mapped[str] = mapped_column(ForeignKey("investigation_runs.id"), index=True)
    agent: Mapped[str]
    kind: Mapped[str]
    message: Mapped[str]


class EvidenceReference(Record, Owned, Base):
    __tablename__ = "evidence_references"
    run_id: Mapped[str] = mapped_column(ForeignKey("investigation_runs.id"), index=True)
    tool_call_id: Mapped[str] = mapped_column(ForeignKey("agent_tool_calls.id"), unique=True)
    state_version: Mapped[int]
    session_id: Mapped[str] = mapped_column(ForeignKey("simulation_sessions.id"))
    source: Mapped[str]


class RecoveryRecommendation(Record, Owned, Base):
    __tablename__ = "recovery_recommendations"
    run_id: Mapped[str] = mapped_column(ForeignKey("investigation_runs.id"), index=True)
    payload: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(default="proposed_unexecuted")


class VerificationCriterion(Record, Owned, Base):
    __tablename__ = "verification_criteria"
    run_id: Mapped[str] = mapped_column(ForeignKey("investigation_runs.id"), index=True)
    payload: Mapped[dict] = mapped_column(JSON)


class AIRequestLease(Record, Base):
    __tablename__ = "ai_request_leases"
    run_id: Mapped[str] = mapped_column(ForeignKey("investigation_runs.id"), index=True)
    expires_at: Mapped[float]

