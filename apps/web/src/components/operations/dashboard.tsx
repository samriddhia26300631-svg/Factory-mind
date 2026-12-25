"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Factory as FactoryIcon, Pause, Play, RefreshCw } from "lucide-react";
import { FactorySurface } from "../factory/shared-scene";
import { FactoryIllustration } from "../factory/factory-illustration";
import { api, apiBase, elapsed, type Factory, type Reading, type Snapshot } from "./api";
import { Investigations } from "./investigations";
import { Onboarding } from "./onboarding";
import { Telemetry } from "./telemetry";
import "./operations.css";

const kinds=["overheating","vibration","breakdown","spare_shortage","supplier_delay","worker_absence","demand_increase","quality_failure","raw_shortage","sensor_data"] as const;
const title=(s:string)=>s.replaceAll("_"," ");
export function OperationsDashboard({ manager=false }: { manager?: boolean }) {
  const [factories,setFactories]=useState<Factory[]>([]);const [factoryId,setFactoryId]=useState("");
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null); const [error,setError]=useState(""); const [notice,setNotice]=useState("");
  const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [lastRead,setLastRead]=useState("");
  const [machineId,setMachineId]=useState("");const [readings,setReadings]=useState<Reading[]>([]);
  const [seconds,setSeconds]=useState(60);const [speed,setSpeed]=useState(60);const [kind,setKind]=useState<typeof kinds[number]>("breakdown");
  const [target,setTarget]=useState("");const [severity,setSeverity]=useState(.8);const [sensorMode,setSensorMode]=useState("missing");const [confirm,setConfirm]=useState("");
  const mutation=useRef(false);const generation=useRef(0);
  const accept=useCallback((s:Snapshot)=>{setSnapshot(s);setFactoryId(s.factory.id);setFactories(list=>[...list.filter(f=>f.id!==s.factory.id),s.factory]);setMachineId(id=>s.machines.some(m=>m.id===id)?id:s.machines[0]?.id??"");setLastRead(new Date().toLocaleTimeString());},[]);
  useEffect(()=>{let active=true;api<Factory[]>("").then(list=>{if(active){setFactories(list);setFactoryId(list.find(f=>f.is_demo)?.id??list[0]?.id??"");}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  useEffect(()=>{
    if(!factoryId||busy)return;let active=true;const controller=new AbortController();const epoch=++generation.current;
    let reading=false; async function poll(){if(reading)return;reading=true;try{const s=await api<Snapshot>(`/${factoryId}/snapshot`,undefined,controller.signal);if(active&&!mutation.current&&generation.current===epoch){accept(s);setError("");}}catch(e){if(active)setError(e instanceof Error?e.message:"Snapshot unavailable");}finally{reading=false;}}
    void poll();const timer=setInterval(poll,2000);return()=>{active=false;controller.abort();clearInterval(timer);};
  },[factoryId,accept,busy]);
  const tick=snapshot?.simulation.elapsed_seconds;const sessionId=snapshot?.simulation.id;
  useEffect(()=>{if(!factoryId||!machineId)return;const controller=new AbortController();let active=true;
    api<{items:Reading[]}>(`/${factoryId}/machines/${machineId}/telemetry?limit=120`,undefined,controller.signal).then(data=>{if(active)setReadings(data.items);}).catch(e=>{if(active)setError(e.message);});
    return()=>{active=false;controller.abort();};
  },[factoryId,machineId,tick,sessionId,snapshot?.factory.version]);
  async function act(path:string,body:Record<string,unknown>,message:string,global=false){
    if(mutation.current)return;mutation.current=true;generation.current++;setBusy(true);setError("");setNotice("");
    try{const s=await api<Snapshot>(global?path:`/${factoryId}/simulation/${path}`,body);accept(s);setNotice(message);setConfirm("");}
    catch(e){setError(e instanceof Error?e.message:"Action failed");}finally{mutation.current=false;setBusy(false);}
  }
  const targets=useMemo(()=>{
    if(!snapshot)return[];
    if(["overheating","vibration","breakdown","sensor_data"].includes(kind))return snapshot.machines.map(x=>({id:x.id,label:`${x.code} · ${x.name}`}));
    if(kind==="worker_absence")return snapshot.workers.map(x=>({id:x.id,label:`${x.code} · ${x.name}`}));
    if(kind==="supplier_delay")return snapshot.suppliers.map(x=>({id:x.id,label:x.name}));
    if(kind==="demand_increase")return snapshot.orders.map(x=>({id:x.id,label:x.code}));
    if(kind==="quality_failure")return[{id:snapshot.factory.id,label:"Shared quality inspection"}];
    return snapshot.inventory.filter(x=>x.kind===(kind==="raw_shortage"?"raw":"spare")).map(x=>({id:x.id,label:x.name}));
  },[snapshot,kind]);
  const targetId=targets.some(t=>t.id===target)?target:targets[0]?.id??"";
  const selected=snapshot?.machines.find(m=>m.id===machineId);
  const statuses=useMemo(()=>Object.fromEntries((snapshot?.machines??[]).map(m=>[m.code,m.health_status])),[snapshot?.machines]);
  const selectCode=useCallback((code:string)=>{const machine=snapshot?.machines.find(m=>m.code===code);if(machine)setMachineId(machine.id);},[snapshot?.machines]);
  const current=snapshot?.factory.id===factoryId?snapshot:null;
  return <main className="operations"><header className="op-header"><Link href="/" className="op-brand"><FactoryIcon size={25}/>FactoryMind</Link><nav><Link href="/">Product</Link><Link href={manager?"/demo":"/manager"}>{manager?"Demo factory":"Manager workspace"}</Link><a href={`${apiBase}/docs`} target="_blank" rel="noreferrer">API docs</a></nav></header>
    <section className="op-intro"><span className="eyebrow">{manager?"MANAGER WORKSPACE":"LIVE VIRTUAL FACTORY"} / PHASE 3</span><h1>Understand the floor.<br/>See every consequence.</h1><p>A persistent, simulated automobile components factory. Controls change the shared backend state; polling only reads it. No physical machinery is connected.</p></section>
    <div className="op-entry"><button disabled={busy} onClick={()=>act("/demo",{seed:42},"Demo factory loaded. Existing progress is preserved.",true)}><FactoryIcon size={19}/>Launch Demo Factory</button>{factories.length>0&&<label>Selected factory<select value={factoryId} disabled={busy} onChange={e=>{setFactoryId(e.target.value);setReadings([]);setConfirm("");}}>{factories.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}</div>
    {manager&&<Onboarding onCreated={s=>{accept(s);setNotice("Factory configured and saved. Simulation starts paused.");}}/>}
    <div aria-live="polite">{loading&&<p>Connecting to factory database…</p>}{notice&&<p className="op-notice">{notice}</p>}{error&&<p role="alert" className="op-error">{error} <button onClick={()=>window.location.reload()}>Reconnect</button></p>}</div>
    {!loading&&!factoryId&&!error&&<section className="op-panel"><h2>Your factory is ready to begin.</h2><p>Launch the seeded demo above, or open the manager workspace to configure your own. No simulation is created by visiting this page.</p></section>}
    {factoryId&&!current&&!error&&<p>Loading selected factory…</p>}
    {current&&<>
      <section className="op-panel"><div className="op-section-heading"><div><span className="eyebrow">SIMULATED OPERATIONS</span><h2>{current.factory.name}</h2></div><p>{title(current.simulation.state)} · elapsed {elapsed(current.simulation.elapsed_seconds)}<br/><small>Seed {current.simulation.seed} · version {current.factory.version} · read {lastRead}</small></p></div>
        <div className="op-controls"><button disabled={busy||current.simulation.state==="running"||!current.simulation.runner_enabled||!!current.simulation.runner_error} onClick={()=>act("start",{},"Automatic simulation started.")}><Play size={18}/>Start</button><button disabled={busy||current.simulation.state!=="running"} onClick={()=>act("pause",{},"Simulation paused.")}><Pause size={18}/>Pause</button><label>Advance (virtual seconds)<input type="number" min={10} max={3600} step={10} value={seconds} onChange={e=>setSeconds(Number(e.target.value))}/></label><button disabled={busy||current.simulation.state!=="paused"} onClick={()=>act("advance",{seconds,expected_version:current.factory.version},`Advanced ${seconds} virtual seconds.`)}>Advance time</button><label>Speed (virtual sec / real sec)<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[1,10,30,60,120].map(n=><option key={n} value={n}>{n}×</option>)}</select></label><button disabled={busy} onClick={()=>act("speed",{speed},`Speed set to ${speed}×.`)}>Set speed</button></div>
        {(!current.simulation.runner_enabled||current.simulation.runner_error)&&<p role="alert">{current.simulation.runner_error??"Automatic runner disabled. Use paused manual advancement."}</p>}<p className="op-help">Current speed: {current.simulation.speed}×. Pause before manual advancement. Each tick is 10 virtual seconds; permitted interval 10–3,600 seconds. Automatic speed is bounded at 120×.</p>
      </section>
      <section className="op-metrics" aria-label="Production summary">{[["Current capacity",`${current.production.steady_state_units_per_hour} /h`],["Assembled",current.production.assembled_units],["Good / defective",`${current.production.good_units} / ${current.production.defective_units}`],["Dispatched",current.production.dispatched_units],["WIP / awaiting QC",`${current.production.wip_units} / ${current.production.awaiting_quality_units}`],["Operating + material cost",new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format((current.production.operating_cost_minor+current.production.material_cost_minor)/100)]].map(([label,value])=><div className="op-metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}</section>
      <section className="op-panel"><div className="op-section-heading"><div><span className="eyebrow">CONNECTED PRODUCTION</span><h2>The factory floor</h2></div><p>Health indicators reflect persisted telemetry.<br/>! marks warning, critical, offline or unknown condition.</p></div>
        {current.factory.is_demo&&<div className="op-twin factory-canvas"><FactorySurface stage="normal" selected={selected?.code??"M01"} onSelect={selectCode} mode="overview" zoom={1} reset={0} statuses={statuses} simulationPaused={current.simulation.state!=="running"}><FactoryIllustration stage="normal" selected={selected?.code??"M01"} onSelect={selectCode} statuses={statuses}/></FactorySurface></div>}
        <div className="op-lines">{current.lines.map(line=><div key={line.id}><h3>{line.name}</h3><p>{line.available_throughput_per_hour} available / {line.nominal_throughput_per_hour} nominal units/hour</p><p>Bottleneck: {current.machines.find(m=>m.id===line.bottleneck_machine_id)?.code} · WIP {line.wip_units} · assembled {line.assembled_units}</p></div>)}</div>
        <p>Serial flow: cutting → drilling → assembly → shared quality → dispatch. Cross-line transfer capability is recorded but inactive; this phase does not reroute production.</p>
        <div className="op-machines">{current.machines.map(m=><button key={m.id} aria-pressed={machineId===m.id} onClick={()=>{setMachineId(m.id);setReadings([]);}} className={m.health_status!=="normal"?"op-warning":""}><span>{m.health_status!=="normal"&&<AlertTriangle size={19}/>}<strong>{m.code} · {m.machine_type}</strong></span><b>{title(m.health_status)} · {m.health_score??"unknown"}{m.health_score!==null?" / 100":""}</b><span>{title(m.operating_status)} · {m.available_capacity_per_hour} units/h available</span><small>Output {m.total_output} · buffer {m.buffer_units} · downtime {elapsed(m.downtime_seconds)}</small></button>)}</div>
        <p className="op-help">Health scores use configured temperature, vibration and workload penalties. They are simulated heuristics, not validated failure predictions. Available rate is a resource-based upper bound, not actual output.</p>
      </section>
      <section className="op-panel"><span className="eyebrow">PERSISTED TELEMETRY</span><h2>{selected?.code} / {selected?.name}</h2><Telemetry readings={readings}/></section>
      <section className="op-panel"><span className="eyebrow">TEST A DISRUPTION</span><h2>Change a condition. Observe the system.</h2><p>Conditions accumulate until this demo is reset. Each injection records an event and modifies the selected resource.</p><div className="op-controls"><label>Disruption<select value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setTarget("");}}>{kinds.map(k=><option key={k} value={k}>{title(k)}</option>)}</select></label><label>Affected resource<select value={targetId} onChange={e=>setTarget(e.target.value)}>{targets.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label><label>Severity (0.1–1)<input type="number" min={.1} max={1} step={.1} value={severity} onChange={e=>setSeverity(Number(e.target.value))}/></label>{kind==="sensor_data"&&<label>Sensor condition<select value={sensorMode} onChange={e=>setSensorMode(e.target.value)}><option value="missing">Missing</option><option value="inconsistent">Inconsistent</option></select></label>}<button disabled={busy||!targetId} onClick={()=>act("disruptions",{kind,target_id:targetId,severity,sensor_mode:sensorMode},`Injected simulated ${title(kind)}.`)}><AlertTriangle size={18}/>Inject disruption</button></div><p className="op-help">Spare shortages constrain future maintenance readiness; they do not stop healthy machines. Supplier delays move pending delivery times. No automated repairs or recovery plans are performed.</p></section>
      {manager&&<Investigations key={current.simulation.id} factoryId={current.factory.id} version={current.factory.version} incidents={current.incidents}/>}
      <section className="op-panel"><span className="eyebrow">EVIDENCE & EXCEPTIONS</span><h2>Active incidents</h2>{current.incidents.filter(i=>i.state==="open").length===0?<p>No active incidents in this session.</p>:current.incidents.filter(i=>i.state==="open").map(i=><details key={i.id} className="op-incident"><summary><AlertTriangle size={18}/>{i.title} · {i.severity}</summary><p>Updated at {elapsed(i.updated_tick)}. Latest trigger evidence:</p><pre>{JSON.stringify(i.evidence.at(-1),null,2)}</pre></details>)}</section>
      <section className="op-panel"><h2>Orders & dispatch</h2><p>Only inspected good units count as fulfilled. Completion estimates use current resources and exclude future deliveries and defects.</p><div className="op-scroll"><table><thead><tr><th>Order</th><th>Dispatched / demand</th><th>Progress</th><th>Due (elapsed)</th><th>Estimated completion</th><th>Status</th></tr></thead><tbody>{current.orders.map(o=><tr key={o.id}><td>{o.code}</td><td>{o.fulfilled} / {o.quantity}</td><td><progress value={o.fulfilled} max={o.quantity} aria-label={`${o.code} fulfilment`}/></td><td>{elapsed(o.due_seconds)}</td><td>{o.fulfilled===o.quantity?"Complete":o.estimated_completion_seconds===null?"Blocked / unavailable":elapsed(o.estimated_completion_seconds)}</td><td>{title(o.status)}</td></tr>)}</tbody></table></div></section>
      <div className="op-columns"><section className="op-panel"><h2>Inventory</h2><p>Raw consumed this session: {current.production.raw_consumed} blanks.</p><div className="op-scroll"><table><thead><tr><th>Item</th><th>Units</th><th>Reorder at</th></tr></thead><tbody>{current.inventory.map(x=><tr key={x.id}><td>{x.sku}<small>{x.name}</small></td><td>{x.quantity}{x.quantity<=x.reorder_point?" · low":""}</td><td>{x.reorder_point}</td></tr>)}</tbody></table></div></section><section className="op-panel"><h2>People & skills</h2>{current.workers.map(w=><p key={w.id}><strong>{w.code} · {w.name}</strong><br/><small>{w.skills.join(", ")} · {w.on_shift?"on shift":"unavailable / off shift"}</small></p>)}</section></div>
      <section className="op-panel"><h2>Suppliers & deliveries</h2><div className="op-lines">{current.suppliers.map(s=><div key={s.id}><h3>{s.name}</h3><p>{s.approved?"Approved simulated supplier":"Unapproved"} · lead time {s.lead_time_hours}h</p>{current.deliveries.filter(d=>d.supplier_id===s.id).map(d=><p key={d.id}>{d.quantity} units · {d.status} · due {elapsed(d.due_seconds)}</p>)}</div>)}</div></section>
      <section className="op-panel"><h2>Operational event history</h2><p>Most recent 40 persisted events. Full paginated history is available in the API.</p><ol className="op-events">{current.events.map(e=><li key={e.id}><time>{elapsed(e.tick)}</time><span>{e.message}<small>{title(e.kind)}</small></span></li>)}</ol></section>
      {current.factory.is_demo&&<section className="op-panel"><h2>Reset this demo session</h2><p>Creates a fresh paused session and restores seeded resources. Previous sessions and unrelated factories are retained. Type <strong>RESET</strong> to confirm the selected factory.</p><div className="op-controls"><label>Confirmation for {current.factory.name}<input value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="RESET" autoComplete="off"/></label><button disabled={busy||confirm!=="RESET"||current.simulation.state!=="paused"} onClick={()=>act("reset",{confirm_factory_id:current.factory.id,expected_version:current.factory.version,seed:42},"Demo reset. Previous session retained.")}><RefreshCw size={18}/>Reset selected demo</button></div><p className="op-help">Pause the simulation before confirming reset.</p></section>}
    </>}
    <footer className="op-footer">All factory data is simulated. Public landing animations are illustrative and separate from these operations. AI investigations in the manager workspace are read-only. No autonomous recovery or physical control.</footer>
  </main>;
}



