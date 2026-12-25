"""Validated API contracts; configuration is intentionally one serial bracket product."""
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

Kind = Literal["cutting", "drilling", "assembly"]
Code = str


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class OperatingRanges(Input):
    temperature_min: float = Field(default=30, ge=0, le=100)
    temperature_max: float = Field(default=75, ge=1, le=140)
    temperature_critical: float = Field(default=90, ge=2, le=180)
    vibration_max: float = Field(default=3, gt=0, le=30)
    vibration_critical: float = Field(default=6, gt=0, le=60)
    workload_max: float = Field(default=100, gt=0, le=100)

    @model_validator(mode="after")
    def ordered(self):
        if not self.temperature_min < self.temperature_max < self.temperature_critical:
            raise ValueError("Temperature ranges must be ordered min < max < critical")
        if self.vibration_max >= self.vibration_critical:
            raise ValueError("Vibration max must be below critical")
        return self


class WorkerInput(Input):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{1,20}$")
    name: str = Field(min_length=1, max_length=100)
    role: Literal["operator", "quality", "dispatch", "technician"] = "operator"
    skills: list[Literal["cutting", "drilling", "assembly", "quality", "dispatch", "maintenance"]] = Field(min_length=1, max_length=6)
    available: bool = True


class MachineInput(Input):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{1,20}$")
    name: str = Field(min_length=1, max_length=100)
    machine_type: Kind
    capacity_per_hour: int = Field(ge=1, le=10000)
    hourly_cost_minor: int = Field(default=25000, ge=0, le=10000000)
    worker_code: str | None = None
    ranges: OperatingRanges = Field(default_factory=OperatingRanges)


class LineInput(Input):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{1,20}$")
    name: str = Field(min_length=1, max_length=100)
    machines: list[MachineInput] = Field(min_length=3, max_length=3)

    @model_validator(mode="after")
    def serial_stages(self):
        if [m.machine_type for m in self.machines] != ["cutting", "drilling", "assembly"]:
            raise ValueError("Each line must contain cutting, drilling, assembly in that order")
        return self


class InventoryInput(Input):
    sku: str = Field(pattern=r"^[A-Za-z0-9_-]{1,30}$")
    name: str = Field(min_length=1, max_length=120)
    kind: Literal["raw", "spare"]
    quantity: int = Field(ge=0, le=1000000)
    reorder_point: int = Field(default=20, ge=0, le=100000)
    unit_cost_minor: int = Field(default=10000, ge=0, le=10000000)
    compatible_type: Kind | None = None


class SupplierInput(Input):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{1,20}$")
    name: str = Field(min_length=1, max_length=120)
    approved: bool = True
    lead_time_hours: int = Field(default=4, ge=1, le=720)


class OrderInput(Input):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{1,20}$")
    quantity: int = Field(ge=1, le=1000000)
    due_hours: int = Field(default=8, ge=1, le=720)


class FactoryInput(Input):
    name: str = Field(min_length=1, max_length=120)
    operating_start: int = Field(default=8, ge=0, le=23)
    operating_end: int = Field(default=16, ge=1, le=24)
    quality_capacity: int = Field(default=160, ge=1, le=10000)
    dispatch_capacity: int = Field(default=160, ge=1, le=10000)
    quality_defect_limit: float = Field(default=0.05, ge=0, le=1)
    quality_min_samples: int = Field(default=20, ge=1, le=10000)
    lines: list[LineInput] = Field(min_length=1, max_length=8)
    workers: list[WorkerInput] = Field(min_length=1, max_length=100)
    inventory: list[InventoryInput] = Field(min_length=1, max_length=50)
    suppliers: list[SupplierInput] = Field(min_length=1, max_length=20)
    orders: list[OrderInput] = Field(min_length=1, max_length=100, default_factory=lambda: [OrderInput(code="ORD-001", quantity=1000)])
    seed: int = Field(default=42, ge=0, le=2147483647)

    @model_validator(mode="after")
    def related(self):
        if self.operating_start >= self.operating_end:
            raise ValueError("Operating hours must be within a single day; start < end")
        for label, values in [("line", [x.code for x in self.lines]), ("machine", [m.code for line in self.lines for m in line.machines]), ("worker", [w.code for w in self.workers]), ("SKU", [x.sku for x in self.inventory]), ("supplier", [s.code for s in self.suppliers]), ("order", [o.code for o in self.orders])]:
            if len(values) != len(set(values)):
                raise ValueError(f"Duplicate {label} codes")
        if sum(x.kind == "raw" for x in self.inventory) != 1:
            raise ValueError("Phase 3 models exactly one raw-material unit per bracket")
        workers = {w.code: w for w in self.workers}
        assigned = []
        for line in self.lines:
            for machine in line.machines:
                if machine.worker_code:
                    worker = workers.get(machine.worker_code)
                    if not worker or worker.role != "operator" or machine.machine_type not in worker.skills:
                        raise ValueError(f"{machine.code} requires a related worker with its machine skill")
                    assigned.append(worker.code)
        if len(assigned) != len(set(assigned)):
            raise ValueError("A worker cannot be assigned to multiple machines")
        return self


class VersionInput(Input):
    expected_version: int | None = Field(default=None, ge=0)


class AdvanceInput(VersionInput):
    seconds: int = Field(default=60, ge=10, le=3600, multiple_of=10, strict=True)


class SpeedInput(VersionInput):
    speed: int = Field(ge=1, le=120, strict=True)


DisruptionKind = Literal["overheating", "vibration", "breakdown", "spare_shortage", "supplier_delay", "worker_absence", "demand_increase", "quality_failure", "raw_shortage", "sensor_data"]


class DisruptionInput(VersionInput):
    kind: DisruptionKind
    target_id: str = Field(min_length=1, max_length=36)
    severity: float = Field(default=0.8, ge=0.1, le=1, allow_inf_nan=False)
    sensor_mode: Literal["missing", "inconsistent"] = "missing"
    duration_seconds: int | None = Field(default=None, ge=10, le=86400)


class ResetInput(Input):
    confirm_factory_id: str
    expected_version: int = Field(ge=0)
    seed: int = Field(default=42, ge=0, le=2147483647)


class DemoInput(Input):
    seed: int = Field(default=42, ge=0, le=2147483647)


class ReadingOut(BaseModel):
    id: str
    machine_id: str
    session_id: str
    tick: int
    temperature_c: float | None
    vibration_mm_s: float | None
    workload_pct: float | None
    power_kw: float | None
    output_units: int
    operating_status: str
    sensor_status: str
    health_status: str
    health_score: float | None


class MachineOut(BaseModel):
    id: str
    code: str
    name: str
    line_id: str
    machine_type: Kind
    capacity_per_hour: int
    available_capacity_per_hour: float
    buffer_units: int
    total_output: int
    downtime_seconds: int
    operating_status: str
    health_status: str
    health_score: float | None
    sensor_status: str
    ranges: OperatingRanges
    latest_reading: ReadingOut | None
    assigned_worker_id: str | None
    block_reason: str


class FactoryOut(BaseModel):
    id: str
    name: str
    is_demo: bool
    simulation_only: Literal[True] = True
    version: int
    operating_start: int
    operating_end: int


class SimulationOut(BaseModel):
    id: str
    state: Literal["paused", "running", "archived"]
    seed: int
    elapsed_seconds: int
    virtual_time: str
    speed: int
    raw_consumed: int
    assembled_units: int
    good_units: int
    defective_units: int
    dispatched_units: int
    operating_cost_minor: int
    material_cost_minor: int
    currency: Literal["INR"] = "INR"
    tick_seconds: Literal[10] = 10
    runner_enabled: bool = True
    runner_error: str | None = None


class Snapshot(BaseModel):
    simulation_only: Literal[True] = True
    factory: FactoryOut
    simulation: SimulationOut
    machines: list[MachineOut]
    lines: list[dict[str, Any]]
    inventory: list[dict[str, Any]]
    workers: list[dict[str, Any]]
    suppliers: list[dict[str, Any]]
    deliveries: list[dict[str, Any]]
    orders: list[dict[str, Any]]
    schedules: list[dict[str, Any]]
    incidents: list[dict[str, Any]]
    events: list[dict[str, Any]]
    production: dict[str, Any]


class Collection(BaseModel):
    simulation_only: Literal[True] = True
    items: list[dict[str, Any]]
    limit: int
    offset: int


class ErrorResponse(BaseModel):
    detail: str
    code: str

