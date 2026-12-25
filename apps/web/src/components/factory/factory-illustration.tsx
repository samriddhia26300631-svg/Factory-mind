"use client";

import type { ReactNode, Ref } from "react";
import { machines } from "./factory-data";
import type { DemoStage, SceneMode } from "./factory-data";
import { useCopy } from "../site/preferences";

type Point = readonly [number, number, number];
export const project = ([x, y, z]: Point): [number, number] => [600 + (x - z) * 36, 300 + (x + z) * 16 - y * 48];
const points = (values: Point[]) => values.map((value) => project(value).join(",")).join(" ");
const finishes = {
  forest: ["#41584b", "#182c28", "#293f34"],
  metal: ["#d6dbcf", "#9ca99a", "#b8c1b1"],
  ivory: ["#f5f3ee", "#daddd0", "#e8eadf"],
  orange: ["#d18b57", "#a8582a", "#c46a35"],
};
function Block({ at, size, finish = "forest" }: { at: Point; size: Point; finish?: keyof typeof finishes }) {
  const [x, y, z] = at;
  const [w, h, d] = size;
  const [top, front, side] = finishes[finish];
  return <g stroke="#182c28" strokeOpacity=".12" strokeWidth=".7">
    <polygon fill={front} points={points([[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y+h,z+d/2],[x-w/2,y+h,z+d/2]])} />
    <polygon fill={side} points={points([[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x+w/2,y+h,z+d/2],[x+w/2,y+h,z-d/2]])} />
    <polygon fill={top} points={points([[x-w/2,y+h,z-d/2],[x+w/2,y+h,z-d/2],[x+w/2,y+h,z+d/2],[x-w/2,y+h,z+d/2]])} />
  </g>;
}
function Segment({ from, to, color = "#a0ac99", width = 2 }: { from: Point; to: Point; color?: string; width?: number }) {
  const [x1,y1] = project(from);
  const [x2,y2] = project(to);
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} strokeLinecap="round" />;
}
function Belt({ z }: { z: number }) {
  return <g><Block at={[0,.38,z]} size={[12,.2,.7]} finish="metal" />{Array.from({length:31},(_,index)=><Segment key={index} from={[-5.8+index*.385,.6,z-.34]} to={[-5.8+index*.385,.6,z+.34]} color="#6e7c67" width={1.6} />)}<g className="illustration-fixed-components">{[-5,-2,1,4].map((x)=><Block at={[x,.61,z]} size={[.34,.17,.28]} finish="ivory" key={x} />)}</g></g>;
}

/** Original vector architectural diagram. No external assets or WebGL are required. */
export function FactoryIllustration({ selected, onSelect, stage, mode = "overview", statuses, children, svgRef }: { children?: ReactNode; svgRef?: Ref<SVGSVGElement>; statuses?: Record<string, string>; selected: string; onSelect: (id: string) => void; stage: DemoStage; mode?: SceneMode }) {
  const t = useCopy();
  const fault = stage !== "normal";
  const focused = machines.find((machine)=>machine.id===selected) ?? machines[1];
  const [focusX,focusY]=project([focused.x,.8,focused.z-.5]);
  return <svg ref={svgRef} className="factory-illustration" viewBox={mode === "closing" ? "590 235 245 220" : mode === "inspection" ? [focusX-180,focusY-175,360,320].join(" ") : "130 45 940 500"} role="group" aria-label={t("Interactive architectural illustration of two production lines and six machines", "दो उत्पादन लाइन और छह मशीनों का इंटरैक्टिव वास्तु चित्र")}>
    <Block at={[0,-.24,0]} size={[14.4,.24,8.6]} finish="metal" />
    <Block at={[0,0,0]} size={[14.2,.04,8.4]} finish="ivory" />
    <Block at={[0,.04,-4.2]} size={[14.2,.55,.1]} finish="ivory" />
    <Block at={[-7,.04,0]} size={[.1,.55,8.4]} finish="ivory" />
    {[-5.6,-4.1].map((x)=><Block at={[x,.04,-3.5]} size={[.07,1.65,.7]} finish="forest" key={x} />)}
    {[.2,.85,1.5].map((y)=><g key={y}><Block at={[-4.85,y,-3.5]} size={[1.7,.06,.7]} finish="metal" />{[-5.35,-4.85,-4.35].map((x)=><Block key={x} at={[x,y+.06,-3.5]} size={[.34,.3,.4]} finish="ivory" />)}</g>)}
    {[0,1,2].map((index)=><g key={index}><Block at={[5.6,.07,-3.4+index*.8]} size={[1.1,.12,.55]} finish="metal" /><Block at={[5.6,.19,-3.4+index*.8]} size={[.9,.36,.45]} finish="ivory" /></g>)}
    {[-1.7,1.65].map((row)=><g key={row}>
      <Belt z={row+.55} />
      {machines.filter((machine)=>machine.z===row).map((machine)=>{
        const x=machine.x, z=machine.z-.5;
        const active=selected===machine.id;
        const broken=statuses ? statuses[machine.id] !== "normal" : fault&&machine.id==="M02";
        const [labelX,labelY]=project([x,2.55,z]);
        return <g key={machine.id} data-kind={machine.kind} role="button" tabIndex={0} aria-pressed={active} aria-label={`${machine.id} ${t(machine.name,machine.hindi)}${broken?(statuses?`, simulated ${statuses[machine.id]}`:t(", illustrative fault",", उदाहरण में ख़राबी")):""}`} onClick={()=>onSelect(machine.id)} onKeyDown={(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();onSelect(machine.id);}}} className="illustration-machine">
          <Block at={[x,.06,z]} size={[1.85,.25,1.5]} finish={active?"orange":"metal"} />
          {machine.kind==="cutting"&&<><Block at={[x,.31,z-.1]} size={[1.6,1.25,1.05]} /><Block at={[x,1.56,z-.1]} size={[1.6,.15,1.05]} finish="ivory" /><polygon fill="#6d8376" stroke="#c8d1bd" strokeWidth="1.5" points={points([[x-.6,.65,z+.44],[x+.6,.65,z+.44],[x+.6,1.35,z+.44],[x-.6,1.35,z+.44]])} /><ellipse cx={project([x,1,z+.47])[0]} cy={project([x,1,z+.47])[1]} rx="8" ry="11" fill="#c7cebf" stroke="#182c28" strokeWidth="1" /></>}
          {machine.kind==="drilling"&&<><Block at={[x,.31,z]} size={[1.2,.35,1.1]} /><Block at={[x,.66,z-.4]} size={[.5,1.1,.35]} finish="ivory" /><Block at={[x,1.76,z-.05]} size={[.85,.3,1]} /><Block at={[x,.8,z+.1]} size={[1.2,.12,.8]} finish="metal" /><Segment from={[x,1.7,z+.25]} to={[x,1.1,z+.25]} color="#899985" width={7} /><Segment from={[x,1.1,z+.25]} to={[x,.92,z+.25]} color="#182c28" width={2} /></>}
          {machine.kind==="assembly"&&<><Block at={[x,.31,z]} size={[1.6,.35,1.2]} /><Block at={[x,.66,z]} size={[1.6,.12,1.2]} finish="ivory" /><Block at={[x-.68,.78,z-.45]} size={[.06,1.1,.06]} finish="metal" /><Block at={[x+.68,.78,z-.45]} size={[.06,1.1,.06]} finish="metal" /><Block at={[x,1.88,z-.45]} size={[1.5,.06,.06]} finish="metal" /><Segment from={[x-.25,.8,z]} to={[x-.45,1.45,z]} color="#c46a35" width={8} /><Segment from={[x-.45,1.45,z]} to={[x+.1,1.7,z+.05]} color="#c46a35" width={7} /><Segment from={[x+.1,1.7,z+.05]} to={[x+.25,1.42,z+.05]} color="#182c28" width={4} /></>}
          <g className="illustration-label"><rect x={labelX-32} y={labelY-16} width={64} height={28} fill={active?"#182c28":"#f5f3ee"} stroke={active?"#182c28":"#b1bea3"} rx="2" /><text x={labelX} y={labelY+3} textAnchor="middle" fill={active?"#f5f3ee":"#182c28"} fontSize="17" fontWeight="700">{broken?"! ":""}{machine.id}</text></g>
        </g>;
      })}
    </g>)}
    {(stage==="strategy"||stage==="approval"||stage==="restored")&&<Segment from={[1.7,.1,-1.2]} to={[1.7,.1,2.2]} color="#c46a35" width={3} />}
    {children}
  </svg>;
}






