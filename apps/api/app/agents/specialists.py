"""Separate bounded responsibilities over one reusable investigator, not scripted dialogue."""
COMMON={"get_incident_details","get_factory_snapshot"}
SPECIALISTS={
 "monitoring":("Investigate sensor anomalies and history; distinguish missing/inconsistent data from confirmed faults.",{"get_machine_details","get_latest_telemetry","get_telemetry_history"}),
 "maintenance":("Assess symptoms and maintenance/spare/technician constraints. Suspected root causes remain hypotheses. No physical repair steps or invented repair duration.",{"get_machine_details","get_maintenance_history","check_spare_part_availability","get_worker_availability"}),
 "production":("Assess throughput, WIP, dependencies, bottlenecks, orders and inactive compatible routes. All numbers must come from deterministic tools.",{"get_production_capacity","get_production_bottlenecks","get_machine_dependencies","get_affected_orders","estimate_production_impact","analyse_downstream_dependencies"}),
 "inventory":("Assess recorded raw/spare stock and replenishment. Report absent reservation data.",{"get_inventory_levels","check_spare_part_availability","get_supplier_options"}),
 "procurement":("Assess actual suppliers and lead times. Do not invent supplier reliability/quotes or place orders.",{"get_supplier_options","get_inventory_levels"}),
 "quality":("Assess inspected batch defects and incomplete inspection evidence. Never invent affected quantities.",{"get_quality_records","get_machine_details","get_latest_telemetry"}),
 "finance":("Use deterministic cost/impact tools only. No invented lost-profit or delay-penalty values.",{"calculate_downtime_cost","estimate_production_impact","get_supplier_options"}),
 "workforce":("Assess actual operator and technician skills, availability, shifts and coverage.",{"get_worker_availability","get_machine_details"}),
 "verification":("Prepare proposed future criteria against captured baselines. No execution or claim of verified recovery.",{"get_latest_telemetry","get_production_capacity","get_quality_records","get_inventory_levels"}),
}
def capabilities():
    return [{"name":name,"responsibility":entry[0],"tools":sorted(COMMON|entry[1]),"read_only":True} for name,entry in SPECIALISTS.items()]
