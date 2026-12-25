import type { RefObject } from "react";
export type CinematicClock = RefObject<{ progress: number }>;
export type CameraPose = { position: [number, number, number]; target: [number, number, number]; zoom: number; svg: [number, number, number, number] };
const poses: CameraPose[] = [
  { position: [12,10,15], target: [0,.4,.2], zoom: .91, svg: [75,5,1080,600] },
  { position: [8,7,12], target: [-1,.65,-1], zoom: 1.26, svg: [220,100,780,435] },
  { position: [5,5,8], target: [0,1,-2.2], zoom: 1.95, svg: [455,120,455,255] },
  { position: [10,10,13], target: [.5,.5,0], zoom: 1.05, svg: [120,30,1000,560] },
  { position: [9,9,12], target: [0,.5,1], zoom: 1.15, svg: [160,70,930,520] },
  { position: [13,11,16], target: [1.2,.3,.8], zoom: .9, svg: [80,5,1100,615] },
];
export function cinematicPose(progress: number): CameraPose {
  const value=Math.max(0,Math.min(5,progress));const index=Math.min(4,Math.floor(value));
  const t=value-index;const blend=t*t*(3-2*t);const a=poses[index],b=poses[index+1];
  const mix=(x:number,y:number)=>x+(y-x)*blend;
  return { position:a.position.map((x,i)=>mix(x,b.position[i])) as CameraPose["position"], target:a.target.map((x,i)=>mix(x,b.target[i])) as CameraPose["target"], zoom:mix(a.zoom,b.zoom), svg:a.svg.map((x,i)=>mix(x,b.svg[i])) as CameraPose["svg"] };
}
export function cinematicStage(progress:number) {
  return progress<1.65?"normal":progress<2.7?"fault":progress<3.65?"investigation":progress<4.2?"approval":"restored";
}
/** Continuous compatible cut-component bypass: first line cutting output → second line drill. */
export function transferPoint(t:number):[number,number,number] {
  const points:[number,number,number][]=[[-1.8,.86,-1.15],[-1.8,.86,2.2],[0,.86,2.2],[1.7,.86,2.2],[5.7,.86,2.2]];
  const lengths=[3.35,1.8,1.7,4];let distance=(t%1)*10.85;
  for(let i=0;i<lengths.length;i++){if(distance<=lengths[i]){const p=distance/lengths[i];return points[i].map((v,j)=>v+(points[i+1][j]-v)*p) as [number,number,number];}distance-=lengths[i];}
  return points[4];
}
