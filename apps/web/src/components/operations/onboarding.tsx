"use client";
import { useState, type FormEvent } from "react";
import { api, type Snapshot } from "./api";

export function Onboarding({ onCreated }: { onCreated: (s: Snapshot) => void }) {
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  const [lineCount,setLineCount]=useState(2);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form=new FormData(event.currentTarget); const num=(key:string)=>Number(form.get(key));
    const kinds=["cutting","drilling","assembly"] as const;
    const lines=Array.from({length:lineCount},(_,line)=>({code:`L${line+1}`,name:String(form.get(`line-${line}`)),machines:kinds.map((kind,step)=>({code:`M${String(line*3+step+1).padStart(2,"0")}`,name:`${kind} station ${line*3+step+1}`,machine_type:kind,capacity_per_hour:num(`capacity-${line}-${step}`),worker_code:`W${line*3+step+1}`}))}));
    const workers=lines.flatMap((line,i)=>line.machines.map((machine,j)=>({code:machine.worker_code,name:String(form.get(`worker-${i}-${j}`)),role:"operator",skills:[machine.machine_type],available:form.has(`available-${i}-${j}`)})));
    const payload={name:String(form.get("name")),operating_start:num("start"),operating_end:num("end"),lines,workers:[...workers,{code:"QC",name:"Simulated quality inspector",role:"quality",skills:["quality"]},{code:"DSP",name:"Simulated dispatch operator",role:"dispatch",skills:["dispatch"]}],inventory:[{sku:"RAW-STEEL",name:"Simulated steel blanks",kind:"raw",quantity:num("raw"),unit_cost_minor:4500},...kinds.map(kind=>({sku:`SP-${kind}`,name:`Simulated ${kind} spare`,kind:"spare",compatible_type:kind,quantity:num("spares")}))],suppliers:[{code:"SUP-RAW",name:String(form.get("supplier")),lead_time_hours:num("lead")},{code:"SUP-SPARE",name:"Simulated tooling supplier",lead_time_hours:num("lead")}],orders:[{code:"ORD-001",quantity:num("demand"),due_hours:8}]};
    try { onCreated(await api<Snapshot>("",payload)); } catch(e) {setError(e instanceof Error?e.message:"Configuration failed");} finally {setBusy(false);}
  }
  return <details className="op-panel"><summary>Configure your own simulated factory</summary><form onSubmit={submit} className="op-onboarding">
    <p>One bracket product, with cutting → drilling → assembly on each line. Worker skills follow their assigned station. Shared inspection and dispatch each support 160 units/hour.</p>
    <div className="op-fields"><label>Factory name<input name="name" defaultValue="My simulated factory" required maxLength={120}/></label><label>Lines<select value={lineCount} onChange={e=>setLineCount(Number(e.target.value))}>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select></label><label>Opens at (hour)<input name="start" type="number" min={0} max={23} defaultValue={8} required/></label><label>Closes at (hour)<input name="end" type="number" min={1} max={24} defaultValue={16} required/></label></div>
    {Array.from({length:lineCount},(_,i)=><fieldset key={i}><legend>Production line {i+1}</legend><label>Line name<input name={`line-${i}`} defaultValue={`Line ${i+1}`} required/></label><div className="op-fields">{["cutting","drilling","assembly"].map((kind,j)=><div key={kind}><strong>{kind}</strong><label>Capacity (units/hour)<input name={`capacity-${i}-${j}`} type="number" min={1} max={10000} defaultValue={[100,80,100][j]} required/></label><label>Skilled operator name<input name={`worker-${i}-${j}`} defaultValue={`Simulated operator ${i*3+j+1}`} required maxLength={100}/></label><label className="op-check"><input name={`available-${i}-${j}`} type="checkbox" defaultChecked/>Available</label></div>)}</div></fieldset>)}
    <div className="op-fields"><label>Raw blanks<input name="raw" type="number" min={0} max={1000000} defaultValue={5000} required/></label><label>Spares of each type<input name="spares" type="number" min={0} max={1000000} defaultValue={8} required/></label><label>Raw supplier name<input name="supplier" defaultValue="Simulated materials supplier" required maxLength={120}/></label><label>Supplier lead time (hours)<input name="lead" type="number" min={1} max={720} defaultValue={4} required/></label><label>Initial order (units)<input name="demand" type="number" min={1} max={1000000} defaultValue={1000} required/></label></div>
    {error&&<p role="alert">{error}</p>}<button disabled={busy}>{busy?"Creating…":"Create simulated factory"}</button>
  </form></details>;
}
