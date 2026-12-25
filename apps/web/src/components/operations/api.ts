export type Reading = { id: string; tick: number; temperature_c: number | null; vibration_mm_s: number | null; workload_pct: number | null; power_kw: number | null; output_units: number };
export type Machine = { id: string; code: string; name: string; machine_type: string; line_id: string; capacity_per_hour: number; available_capacity_per_hour: number; health_status: string; health_score: number | null; operating_status: string; block_reason: string; buffer_units: number; total_output: number; downtime_seconds: number; latest_reading: Reading | null };
export type Factory = { id: string; name: string; is_demo: boolean; version: number; operating_start: number; operating_end: number };
export type Stock = { id: string; sku: string; name: string; kind: string; quantity: number; reorder_point: number };
export type Snapshot = {
  factory: Factory;
  simulation: { id: string; state: string; seed: number; elapsed_seconds: number; speed: number; virtual_time: string; runner_enabled: boolean; runner_error: string | null };
  machines: Machine[];
  lines: { id: string; name: string; nominal_throughput_per_hour: number; available_throughput_per_hour: number; wip_units: number; assembled_units: number; bottleneck_machine_id: string }[];
  production: { steady_state_units_per_hour: number; assembled_units: number; raw_consumed: number; good_units: number; defective_units: number; dispatched_units: number; wip_units: number; awaiting_quality_units: number; operating_cost_minor: number; material_cost_minor: number };
  inventory: Stock[];
  workers: { id: string; code: string; name: string; role: string; available: boolean; on_shift: boolean; skills: string[] }[];
  suppliers: { id: string; code: string; name: string; approved: boolean; lead_time_hours: number }[];
  deliveries: { id: string; supplier_id: string; quantity: number; due_seconds: number; status: string }[];
  orders: { id: string; code: string; quantity: number; fulfilled: number; status: string; due_seconds: number; estimated_completion_seconds: number | null; estimate_basis: string }[];
  incidents: { id: string; title: string; state: string; severity: string; updated_tick: number; evidence: Record<string, unknown>[] }[];
  events: { id: string; tick: number; kind: string; message: string }[];
};
export const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");
export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBase}/api/v1/factories${path}`, { method: body === undefined ? "GET" : "POST", headers: body === undefined ? {} : { "Content-Type": "application/json", "X-FactoryMind-Intent": "simulation" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store", signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail ?? "API request failed"));
  return data as T;
}
export function elapsed(seconds: number) { return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m ${seconds % 60}s`; }

