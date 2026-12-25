"use client";
import { useEffect, useRef } from "react";
import { FactoryIllustration, project } from "./factory-illustration";
import { cinematicPose, transferPoint, type CinematicClock } from "./cinematic-motion";
import type { DemoStage } from "./factory-data";

/** An animated orthographic version of the SAME floor, not a static error placeholder. */
export function CinematicFallback({ clock, stage, selected, onSelect, paused, hidden, staticChapter }: { staticChapter?:number; clock:CinematicClock; stage:DemoStage; selected:string; onSelect:(id:string)=>void; paused:boolean; hidden:boolean }) {
  const svg=useRef<SVGSVGElement>(null);const parts=useRef<(SVGGElement|null)[]>([]);const arms=useRef<(SVGPolylineElement|null)[]>([]);const payloads=useRef<(SVGCircleElement|null)[]>([]);const drills=useRef<(SVGGElement|null)[]>([]);const truck=useRef<SVGGElement>(null);const transfer=useRef<SVGGElement>(null);
  const time=useRef(0);const camera=useRef(cinematicPose(0).svg);
  useEffect(()=>{
    if(!svg.current)return;let frame=0,last=0,visible=true;const root=svg.current;
    if(paused)root.setAttribute("viewBox",cinematicPose(clock.current.progress).svg.join(" "));
    const wake=()=>{root.dataset.ambientPaused=String(!visible||document.hidden||paused||hidden);if(visible&&!document.hidden&&!hidden&&!frame){last=0;frame=requestAnimationFrame(draw);}else if(!visible||document.hidden||hidden){cancelAnimationFrame(frame);frame=0;}};
    const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??false;wake();});observer.observe(root);
    document.addEventListener("visibilitychange",wake);
    function draw(now:number){frame=0;const dt=last?Math.min((now-last)/1000,.05):0;last=now;
      const moving=!paused&&!hidden&&visible&&!document.hidden;
      if(moving)time.current+=dt;
      const progress=clock.current.progress;
      if(!paused&&!hidden&&visible){const pose=cinematicPose(progress);camera.current=camera.current.map((v,i)=>v+(pose.svg[i]-v)*Math.min(1,dt*6)) as typeof camera.current;root.setAttribute("viewBox",camera.current.join(" "));}
      const fault=stage!=="normal";const seconds=time.current;
      parts.current.forEach((part,i)=>{if(!part)return;const row=i<7?0:1;const index=i%7;
        const x=fault&&row===0 ? index<4?-3.5+index*.4:4.6+index*.05 : ((seconds*.95+index*1.65)%11.6)-5.8;
        const [px,py]=project([x,.85,row===0?-1.15:2.2]);part.setAttribute("transform",`translate(${px} ${py})`);part.style.opacity=fault&&row===0&&index>=4?"0":String(Math.max(0,Math.min(1,(x+5.8)/.5,(5.8-x)/.5)));
      });
      [0,1].forEach(row=>{const active=!(fault&&row===0);const phase=active?seconds*.95+row*2:0;const x=3.5,z=row===0?-2.2:1.15;
        const a=project([x-.4,.85,z]),b=project([x-.4+Math.sin(phase)*.5,1.45+Math.cos(phase)*.12,z]),c=project([x+.3+Math.sin(phase+.8)*.4,1.18+Math.cos(phase+.8)*.3,z]);
        arms.current[row]?.setAttribute("points",[a,b,c].map(p=>p.join(",")).join(" "));
        payloads.current[row]?.setAttribute("cx",String(c[0]));payloads.current[row]?.setAttribute("cy",String(c[1]+7));
        if(payloads.current[row])payloads.current[row]!.style.opacity=active&&Math.sin(phase)>-.2?"1":"0";
        drills.current[row]?.setAttribute("transform",`translate(0 ${active?Math.sin(seconds*2.2+row)*7:0})`);
      });
      const truckX=Math.sin(seconds*.16)*7;const [tx,ty]=project([truckX,.5,4.8]);truck.current?.setAttribute("transform",`translate(${tx} ${ty})`);
      const routePhase=(seconds/12)%1;const [rx,ry]=project(transferPoint(routePhase));transfer.current?.setAttribute("transform",`translate(${rx} ${ry})`);if(transfer.current)transfer.current.style.opacity=String(Math.min(1,routePhase*10,(1-routePhase)*10));
      if(!paused&&!hidden&&visible&&!document.hidden)frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener("visibilitychange",wake);};
  },[clock,paused,hidden,stage,staticChapter]);
  const fault=stage!=="normal";const connections=stage==="investigation";const bypass=stage==="approval"||stage==="restored";
  return <div className="cinematic-fallback" data-paused={paused||hidden} aria-label="Animated SVG factory fallback">
    <FactoryIllustration svgRef={svg} selected={selected} onSelect={onSelect} stage={stage}>
      <polyline points={([[-8,0,4.8],[8,0,4.8],[8,0,2.4]] as const).map(p=>project(p).join(",")).join(" ")} fill="none" stroke="#d5d8cc" strokeWidth="45"/>
      <polyline points={([[-8,0,4.8],[8,0,4.8],[8,0,2.4]] as const).map(p=>project(p).join(",")).join(" ")} fill="none" stroke="#f5f3ee" strokeDasharray="20 18" strokeWidth="2"/>
      {connections&&<g className="cinema-dependencies" fill="none" stroke="#C46A35" strokeWidth="2" strokeDasharray="7 5"><path d="M680 280L550 175L550 155"/><path d="M680 280L850 400L970 420"/><path d="M680 280L660 390"/></g>}
      {bypass&&<polyline points={[-1.15,2.2].map(z=>project([-1.8,.7,z]).join(",")).concat(project([5.7,.7,2.2]).join(",")).join(" ")} fill="none" stroke="#C46A35" strokeWidth="5" strokeDasharray="10 5"/>}
      {Array.from({length:14},(_,i)=><g key={i} ref={el=>{parts.current[i]=el;}}><path d="M-10 0L0-6L10 0L0 6Z" fill="#d8ded1" stroke="#182C28" strokeWidth=".8"/><path d="M-10 0V6L0 12L10 6V0L0 6Z" fill="#9ba99b"/></g>)}
      {[0,1].map(row=>{const p=project([0,1.5,row===0?-2.2:1.15]);return <g key={row}><polyline ref={el=>{arms.current[row]=el;}} fill="none" stroke="#C46A35" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round"/><circle ref={el=>{payloads.current[row]=el;}} r="6" fill="#a7b4a3" stroke="#182C28"/><g ref={el=>{drills.current[row]=el;}}><path d={`M${p[0]} ${p[1]-12}v26`} stroke="#819386" strokeWidth="9"/><path d={`M${p[0]} ${p[1]+14}v13`} stroke="#182C28" strokeWidth="3"/></g></g>;})}
      <g transform="translate(862 347)"><path d="M0 0L32-15L59 0V50L30 65L0 50Z" fill="#d6dcd0" stroke="#182C28"/><path d="M5 3L30 15L54 3V40L30 52L5 40Z" fill="#182C28"/><path className="cinema-scan" d="M8 18L30 28L51 18" fill="none" stroke="#C46A35" strokeWidth="3"/><text x="28" y="79" textAnchor="middle" fontSize="13" fill="#182C28">QC</text></g>
      <g ref={truck}><path d="M-42-14L-10-31L29-13L-2 5Z" fill="#f5f3ee" stroke="#182C28"/><path d="M-42-14V14L-2 32V5Z" fill="#d6dacd"/><path d="M-2 5L29-13V14L-2 32Z" fill="#b4c0ac"/><path d="M29-13L47-5V20L29 14Z" fill="#182C28"/><ellipse cx="-22" cy="25" rx="6" ry="8" fill="#182C28"/><ellipse cx="31" cy="23" rx="6" ry="8" fill="#182C28"/></g>
      {stage==="restored"&&<g ref={transfer}><path d="M-10 0L0-6L10 0L0 6Z" fill="#C46A35" stroke="#182C28"/><path d="M-10 0V6L0 12L10 6V0L0 6Z" fill="#a8582a"/></g>}
      {fault&&<g transform="translate(690 240)" className="cinema-warning"><path d="M0-13L13 10H-13Z" fill="#C46A35"/><text x="0" y="6" textAnchor="middle" fill="#f5f3ee" fontSize="16" fontWeight="800">!</text></g>}
    </FactoryIllustration>
  </div>;
}





