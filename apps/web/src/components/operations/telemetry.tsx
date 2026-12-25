"use client";
import type { Reading } from "./api";
export function Telemetry({ readings }: { readings: Reading[] }) {
  const values=[...readings].reverse();
  return <div><p>Persisted 10-second readings. Gaps represent unavailable data. Horizontal axis: virtual elapsed seconds.</p><div className="op-charts">{([{key:"temperature_c",label:"Temperature",unit:"°C"},{key:"vibration_mm_s",label:"Vibration",unit:"mm/s"},{key:"workload_pct",label:"Workload",unit:"%"},{key:"power_kw",label:"Power",unit:"kW"}] as const).map(({key,label,unit})=>{
    const valid=values.map(x=>x[key]).filter((x):x is number=>x!==null); const low=Math.min(0,...valid);const high=Math.max(1,...valid);const range=high-low||1;
    const segments:string[]=[];let current="";values.forEach((r)=>{if(r[key]===null){if(current)segments.push(current);current="";}else{current+=`${(r.tick-(values[0]?.tick??0))/Math.max(1,(values.at(-1)?.tick??0)-(values[0]?.tick??0))*330+30},${130-((r[key]-low)/range*105)} `;}});if(current)segments.push(current);
    return <figure key={key}><figcaption>{label} · {unit}</figcaption>{valid.length?<><svg viewBox="0 0 390 175" role="img" aria-label={`${label}: ${valid.length} samples, latest ${valid.at(-1)} ${unit}`}><path d="M30 15V130H365" fill="none" stroke="#182C28"/>{segments.map((points,i)=><polyline key={i} points={points} fill="none" stroke="#C46A35" strokeWidth="2.5"/>)}<text x="32" y="152">{values[0]?.tick}s</text><text x="285" y="152">{values.at(-1)?.tick}s</text><text x="32" y="22">{high.toFixed(1)} {unit}</text><text x="32" y="123">{low.toFixed(1)}</text></svg><p>Latest: {values.at(-1)?.[key]??"unavailable"} {unit}</p></>:<p>No valid samples yet.</p>}</figure>;
  })}</div><details><summary>Recent readings as a table</summary><div className="op-scroll"><table><thead><tr><th>Second</th><th>°C</th><th>mm/s</th><th>Workload %</th><th>kW</th><th>Output / tick</th></tr></thead><tbody>{readings.slice(0,12).map(r=><tr key={r.id}><td>{r.tick}</td><td>{r.temperature_c??"missing"}</td><td>{r.vibration_mm_s??"missing"}</td><td>{r.workload_pct??"missing"}</td><td>{r.power_kw??"missing"}</td><td>{r.output_units}</td></tr>)}</tbody></table></div></details></div>;
}

