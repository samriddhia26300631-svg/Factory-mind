"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, OrthographicCamera } from "@react-three/drei";
import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import * as THREE from "three";
import { cinematicPose, transferPoint } from "./cinematic-motion";
import { machines, type FactorySceneProps } from "./factory-data";

const forest = "#182c28", metal = "#adb2a9", ivory = "#eeeae0", orange = "#c46a35";
// Shared unit geometry and finish materials avoid allocating a new buffer for every housing/roller.
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 16);
const finishes = new Map<string, THREE.MeshStandardMaterial>();
function finish(color: string, metalness = .15) {
  const key = color + metalness;
  let material = finishes.get(key);
  if (!material) { material = new THREE.MeshStandardMaterial({ color, roughness: .58, metalness }); finishes.set(key, material); }
  return material;
}

type Vec3 = [number, number, number];
function Block({ position, scale, color = forest, ...props }: { position: Vec3; scale: Vec3; color?: string; rotation?: Vec3 }) {
  return <mesh castShadow receiveShadow position={position} scale={scale} geometry={boxGeometry} material={finish(color)} dispose={null} {...props} />;
}
function Cylinder({ position, radius = 0.1, height = 0.3, color = metal, rotation }: { position: Vec3; radius?: number; height?: number; color?: string; rotation?: Vec3 }) {
  return <mesh castShadow receiveShadow position={position} rotation={rotation} scale={[radius,height,radius]} geometry={cylinderGeometry} material={finish(color,.4)} dispose={null} />;
}
function Arm({ paused, offset = 0 }: { paused: boolean; offset?: number }) {
  const shoulder = useRef<THREE.Group>(null);
  const elbow = useRef<THREE.Group>(null);
  const payload = useRef<THREE.Mesh>(null);
  const time = useRef(offset);
  useFrame((_, delta) => {
    if (paused) return;
    time.current += Math.min(delta, 0.05);
    if (shoulder.current) shoulder.current.rotation.z = -0.4 + Math.sin(time.current * 0.75) * 0.46;
    if (elbow.current) elbow.current.rotation.z = 0.9 + Math.cos(time.current * 0.75) * 0.42;
    if (payload.current) payload.current.visible = Math.sin(time.current * .75) > -.15;
  });
  return <group>
    <Cylinder position={[0, 0.12, 0]} radius={0.27} height={0.24} color={forest} />
    <Cylinder position={[0, 0.3, 0]} radius={0.18} height={0.15} color={orange} />
    <group ref={shoulder} position={[0, 0.35, 0]} rotation={[0, 0, -0.4]}>
      <Cylinder position={[0, 0, 0]} radius={0.16} height={0.25} rotation={[Math.PI / 2, 0, 0]} />
      <Block position={[0, 0.32, 0]} scale={[0.18, 0.65, 0.18]} color={orange} />
      <group ref={elbow} position={[0, 0.64, 0]} rotation={[0, 0, 0.9]}>
        <Cylinder position={[0, 0, 0]} radius={0.13} height={0.22} rotation={[Math.PI / 2, 0, 0]} />
        <Block position={[0, 0.27, 0]} scale={[0.13, 0.54, 0.13]} color={orange} />
        <Block position={[0, 0.56, 0]} scale={[0.25, 0.1, 0.18]} color={forest} />
        <Block position={[-0.1, 0.68, 0]} scale={[0.045, 0.2, 0.045]} color={metal} />
        <Block position={[0.1, 0.68, 0]} scale={[0.045, 0.2, 0.045]} color={metal} />
        <mesh ref={payload} position={[0,.76,0]} scale={[.18,.11,.15]} geometry={boxGeometry} material={finish(metal)} dispose={null}/>
      </group>
    </group>
  </group>;
}
function MachinePlate({ id }: { id: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 96;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#f5f3ee";
    context.fillRect(0, 0, 256, 96);
    context.fillStyle = "#182c28";
    context.font = "700 64px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(id, 128, 51);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, [id]);
  useEffect(() => () => texture?.dispose(), [texture]);
  if (!texture) return null;
  return <mesh position={[0, 0.48, 0.69]}><planeGeometry args={[0.64, 0.24]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>;
}
function CuttingBlade({ paused }: { paused: boolean }) {
  const blade = useRef<THREE.Group>(null);
  useFrame((_, delta) => { if (blade.current && !paused) blade.current.rotation.z -= Math.min(delta, 0.05) * 0.8; });
  return <group position={[0, 1.03, 0.47]} ref={blade}>
    <Cylinder position={[0, 0, 0]} radius={0.23} height={0.035} rotation={[Math.PI / 2, 0, 0]} />
    <Cylinder position={[0, 0, 0.025]} radius={0.055} height={0.025} color={forest} rotation={[Math.PI / 2, 0, 0]} />
    {Array.from({ length: 16 }, (_, index) => {
      const angle = index / 16 * Math.PI * 2;
      return <Block key={index} position={[Math.cos(angle) * 0.235, Math.sin(angle) * 0.235, 0]} scale={[0.055, 0.035, 0.03]} rotation={[0, 0, angle]} color={metal} />;
    })}
  </group>;
}
function DrillHead({ paused }: { paused: boolean }) {
  const head = useRef<THREE.Group>(null);
  const time = useRef(0);
  useFrame((_, delta) => {
    if (!head.current || paused) return;
    time.current += Math.min(delta, 0.05);
    head.current.position.y = 1.52 + Math.sin(time.current * 1.2) * 0.16;
    head.current.rotation.y += Math.min(delta, 0.05) * 2;
  });
  return <group position={[0, 1.52, 0.25]} ref={head}><Cylinder position={[0, 0, 0]} radius={0.14} height={0.3} /><Cylinder position={[0, -0.25, 0]} radius={0.04} height={0.23} color={forest} /><Block position={[0.06, -0.04, 0]} scale={[0.045, 0.11, 0.04]} color={forest} /></group>;
}

function Machine({ machine, selected, fault, paused, onSelect }: { machine: typeof machines[number]; selected: boolean; fault: boolean; paused: boolean; onSelect: (id: string) => void }) {
  return <group position={[machine.x, 0, machine.z - 0.5]} onClick={(event) => { event.stopPropagation(); onSelect(machine.id); }}>
    <Block position={[0, 0.13, 0]} scale={[1.85, 0.26, 1.55]} color={selected ? orange : "#bec1b7"} />
    <Block position={[0, 0.33, 0]} scale={[1.6, 0.2, 1.3]} />
    {machine.kind === "cutting" && <>
      <Block position={[0, 1.03, -0.15]} scale={[1.6, 1.25, 1.05]} />
      <Block position={[0, 1.73, -0.15]} scale={[1.6, 0.18, 1.05]} color={ivory} />
      <Block position={[0, 1.12, 0.391]} scale={[1.27, 0.72, 0.028]} color="#81958c" />
      <Block position={[0, 1.12, 0.42]} scale={[0.035, 0.75, 0.03]} color={metal} />
      {[-.5,-.3,-.1,.1,.3].map((x)=><Block key={x} position={[x,1.6,-.7]} scale={[.09,.035,.02]} color={metal} />)}
      <CuttingBlade paused={paused} />
      <Block position={[0.63, 1.3, 0.45]} scale={[0.25, 0.36, 0.05]} color={ivory} />
      <Block position={[0.63, 1.35, 0.485]} scale={[0.16, 0.15, 0.02]} color={forest} />
    </>}
    {machine.kind === "drilling" && <>
      <Block position={[0, 0.6, 0]} scale={[1.2, 0.35, 1.15]} />
      <Block position={[0, 1.28, -0.4]} scale={[0.55, 1.4, 0.35]} color={ivory} />
      <Block position={[0, 1.9, -0.03]} scale={[0.85, 0.35, 1]} />
      <DrillHead paused={paused} />

      <Block position={[0, 0.9, 0.15]} scale={[1.2, 0.15, 0.85]} color={metal} />
      {[-.4,-.2,0,.2,.4].map((x)=><Block key={x} position={[x,.983,.15]} scale={[.025,.015,.73]} color={forest} />)}
      <Block position={[-0.68, 1.4, -0.1]} scale={[0.25, 0.42, 0.1]} color={ivory} />
    </>}
    {machine.kind === "assembly" && <>
      <Block position={[0, 0.67, 0]} scale={[1.6, 0.2, 1.2]} color={ivory} />
      {[-0.7, 0.7].map((x) => <Block key={x} position={[x, 1.18, -0.48]} scale={[0.07, 1.4, 0.07]} color={metal} />)}
      <Block position={[0, 1.9, -0.48]} scale={[1.55, 0.08, 0.08]} color={metal} />
      <group position={[-0.25, 0.8, 0]} rotation={[0, 0.4, 0]}><Arm paused={paused} offset={machine.line * 2} /></group>
      <AssemblyPart paused={paused} offset={machine.line*2} />
    </>}
    <MachinePlate id={fault ? "! " + machine.id : machine.id} />
    <Cylinder position={[0.64, 1.99, -0.35]} radius={0.045} height={0.2} color={metal} />
    <Cylinder position={[0.64, 2.12, -0.35]} radius={0.075} height={0.12} color={fault ? orange : "#a7b7a3"} />
  </group>;
}
function Rollers() {
  const rollers = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!rollers.current) return;
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2,0,0));
    for (let index=0; index<32; index++) rollers.current.setMatrixAt(index,new THREE.Matrix4().compose(new THREE.Vector3(-5.8+index*.375,.68,0),rotation,new THREE.Vector3(.044,.7,.044)));
    rollers.current.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={rollers} args={[cylinderGeometry,finish(metal,.4),32]} castShadow receiveShadow dispose={null} />;
}
function AssemblyPart({ paused, offset }: { paused: boolean; offset: number }) {
  const part=useRef<THREE.Group>(null);
  const time=useRef(offset);
  useFrame((_,delta)=>{
    if (!part.current || paused) return;
    time.current += Math.min(delta,.05);
    const cycle=(time.current%7)/7;
    part.current.visible=cycle<.94;
    part.current.position.x = cycle < .65 ? .25 : .25+(cycle-.65)*2;
    part.current.position.z = cycle < .65 ? .15 : .15+(cycle-.65)*1.3;
  });
  return <group ref={part} position={[.25,.82,.15]}><Block position={[0,0,0]} scale={[.34,.12,.24]} color={metal} /><Block position={[.1,.1,0]} scale={[.12,.12,.24]} color={metal} /></group>;
}
function RouteTransfer({ paused, approved }: { paused: boolean; approved: boolean }) {
  const item=useRef<THREE.Mesh>(null);
  const time=useRef(0);
  useFrame((_,delta)=>{
    if (!item.current || paused || !approved) return;
    time.current+=Math.min(delta,.05)*.45;
    const progress=time.current%6.7;
    item.current.position.set(...transferPoint(progress/6.7));
    (item.current.material as THREE.MeshStandardMaterial).opacity=Math.min(1,progress*3,(6.7-progress)*3);
  });
  return <group>
    <Block position={[-1.8,.65,.525]} scale={[.5,.12,3.35]} color={metal}/>
    <Block position={[.5,.65,2.2]} scale={[4.6,.12,.5]} color={metal}/>
    {Array.from({length:12},(_,index)=><Block key={index} position={[-1.8,.09,-1.15+index*.3]} scale={[.08,.025,.15]} color={orange} />)}
    {Array.from({length:12},(_,index)=><Block key={index} position={[-1.8+index*.3,.09,2.2]} scale={[.15,.025,.08]} color={orange} />)}
    {approved&&<mesh ref={item} position={[-1.8,.88,-1.15]} geometry={boxGeometry} scale={[.3,.17,.25]} dispose={null}><meshStandardMaterial color={orange} transparent/></mesh>}
  </group>;
}

function Conveyor({ z, paused, blocked = false }: { z: number; paused: boolean; blocked?: boolean }) {
  const pieces = useRef<(THREE.Mesh | null)[]>([]);
  const time = useRef(0);
  useFrame((_, delta) => {
    if (paused || blocked) return;
    time.current += Math.min(delta, 0.05) * 0.65;
    pieces.current.forEach((mesh, index) => { if (mesh) mesh.position.x = ((index * 2.1 + time.current) % 11.6) - 5.8; });
  });
  return <group position={[0, 0, z + 0.55]}>
    <Block position={[0, 0.59, 0]} scale={[12, 0.12, 0.7]} color="#65736b" />
    <Block position={[0, 0.68, -0.39]} scale={[12.1, 0.12, 0.045]} color={metal} />
    <Block position={[0, 0.68, 0.39]} scale={[12.1, 0.12, 0.045]} color={metal} />
    <Rollers />
    {[-5.5, -2.5, 0.5, 3.5, 5.5].map((x) => <Block key={x} position={[x, 0.3, 0]} scale={[0.08, 0.55, 0.48]} color={metal} />)}
    {Array.from({ length: 6 }, (_, i) => <mesh ref={(element) => { pieces.current[i] = element; }} key={i} position={[i * 2.1 - 5.8, 0.83, 0]} castShadow><boxGeometry args={[0.32, 0.19, 0.28]} /><meshStandardMaterial color={ivory} roughness={0.65} /></mesh>)}
  </group>;
}
function Logistics({ paused, fault, investigating }: { paused:boolean; fault:boolean; investigating:boolean }) {
  const truck=useRef<THREE.Group>(null);const scan=useRef<THREE.Mesh>(null);const time=useRef(0);
  const road=useMemo(()=>new THREE.CatmullRomCurve3([new THREE.Vector3(-7.5,0,5.3),new THREE.Vector3(6.8,0,5.3),new THREE.Vector3(8.2,0,3.9),new THREE.Vector3(6.8,0,3.5),new THREE.Vector3(-7.5,0,3.5),new THREE.Vector3(-8.2,0,4.4)],true,"catmullrom",.15),[]);
  const point=useMemo(()=>new THREE.Vector3(),[]);const tangent=useMemo(()=>new THREE.Vector3(),[]);
  useFrame((_,delta)=>{if(paused)return;time.current+=Math.min(delta,.05);
    if(truck.current){const phase=(time.current/38)%1;road.getPoint(phase,point);road.getTangent(phase,tangent);truck.current.position.copy(point);truck.current.rotation.y=-Math.atan2(tangent.z,tangent.x);}
    if(scan.current)scan.current.position.z=-.5+Math.sin(time.current*1.8)*.55;
  });
  return <group>
    <Block position={[0,-.19,4.7]} scale={[18,.1,2.8]} color="#d7d6ca"/>
    {[-7,-5,-3,-1,1,3,5,7].map(x=><Block key={x} position={[x,-.12,4.45]} scale={[.8,.015,.045]} color={ivory}/>)}
    <group position={[6.5,0,-.3]}><Block position={[0,.4,0]} scale={[.9,.8,1.4]} color={ivory}/><Block position={[0,.85,0]} scale={[1.2,.1,1.5]} color={metal}/>{[-.65,.65].map(z=><Block key={z} position={[0,1.3,z]} scale={[1.1,.8,.08]} color={forest}/>)}<Block position={[0,1.7,0]} scale={[1.1,.08,1.4]} color={forest}/><mesh ref={scan} position={[0,1,0]} scale={[.9,.025,.025]} geometry={boxGeometry} material={finish(orange)} dispose={null}/><MachinePlate id="QC"/></group>
    <group position={[6.6,0,2.4]}><Block position={[0,.16,0]} scale={[1.5,.3,1.4]} color={metal}/>{[0,1,2].map(i=><Block key={i} position={[-.4+i*.4,.55,0]} scale={[.35,.5,.65]} color={ivory}/>)}<group position={[0,.35,.12]}><MachinePlate id="OUT"/></group></group>
    <group ref={truck} position={[-7.5,0,5.3]}><Block position={[0,.58,0]} scale={[1.4,.85,.9]} color={ivory}/><Block position={[.96,.48,0]} scale={[.55,.65,.85]} color={forest}/><Block position={[1.02,.67,0]} scale={[.45,.2,.87]} color="#93aaa1"/><Block position={[0,.16,0]} scale={[2.2,.12,1]} color={forest}/>{[-.6,.8].flatMap(x=>[-.48,.48].map(z=><Cylinder key={`${x}:${z}`} position={[x,.14,z]} radius={.17} height={.12} rotation={[Math.PI/2,0,0]} color={forest}/>))}</group>
    {fault&&[-2.5,-2.9,-3.3,-3.7].map(x=><Block key={x} position={[x,.87,-1.15]} scale={[.3,.2,.27]} color={metal}/>)}
    {investigating&&<group>{[[-1.8,-1.15,-4.8,-3.7],[0,-1.15,6.5,-.3],[0,-1.15,6.6,2.4]].map(([x,z,tx,tz],i)=>{
      const dx=tx-x,dz=tz-z;return <group key={i} position={[(x+tx)/2,.1,(z+tz)/2]} rotation={[0,-Math.atan2(dz,dx),0]}><Block position={[0,0,0]} scale={[Math.hypot(dx,dz),.025,.045]} color={orange}/></group>;
    })}</group>}
  </group>;
}
function Warehouse() {
  return <group position={[-4.8, 0, -3.7]}>
    {[-0.8, 0.8].map((x) => <Block key={x} position={[x, 0.9, 0]} scale={[0.08, 1.8, 0.65]} color={forest} />)}
    {[0.2, 0.9, 1.6].map((y) => <group key={y}><Block position={[0, y, 0]} scale={[1.7, 0.06, 0.65]} color={metal} />{[-0.5, 0, 0.5].map((x) => <Cylinder key={x} position={[x, y + 0.2, 0]} radius={0.18} height={0.32} color="#c1bba9" />)}</group>)}
  </group>;
}
function Building(props: FactorySceneProps) {
  const fault = props.stage !== "normal";
  const rerouting = props.stage === "strategy" || props.stage === "approval" || props.stage === "restored";
  return <group position={[0, -0.2, 0]}>
    <Block position={[0, -0.12, 0]} scale={[14.3, 0.25, 8.6]} color="#cecec3" />
    <Block position={[0, 0.015, 0]} scale={[14, 0.06, 8.4]} color="#e6e3d9" />
    <Block position={[0, 0.3, -4.2]} scale={[14, 0.6, 0.14]} color="#d3d3c7" />
    <Block position={[-6.95, 0.3, 0]} scale={[0.14, 0.6, 8.3]} color="#dad9ce" />
    <Block position={[0, 0.63, -4.2]} scale={[14, 0.06, 0.18]} color={ivory} />

    {Array.from({ length: 16 }, (_, i) => <Block key={i} position={[-6.2 + i * 0.8, 0.065, 0.3]} scale={[0.42, 0.018, 0.035]} color={orange} />)}
    <Warehouse />
    {[0, 1, 2].map((i) => <group key={i} position={[5.65, 0, -3.5 + i * 0.8]}><Block position={[0, 0.12, 0]} scale={[1.15, 0.15, 0.6]} color="#a89677" /><Block position={[0, 0.38, 0]} scale={[0.94, 0.38, 0.48]} color={ivory} /><Block position={[0, 0.4, 0]} scale={[0.07, 0.4, 0.5]} color={orange} /></group>)}
    {machines.map((machine) => <Machine key={machine.id} machine={machine} selected={props.selected === machine.id} fault={props.statuses ? !["normal"].includes(props.statuses[machine.id] ?? "normal") : fault && machine.id === "M02"} paused={props.paused || (props.statuses ? props.statuses[machine.id] !== "normal" : fault && machine.line === 1 && !(props.cinematic && machine.kind === "cutting"))} onSelect={props.onSelect} />)}
    <Conveyor z={-1.7} paused={props.paused} blocked={fault} /><Conveyor z={1.65} paused={props.paused} />
    {props.cinematic && <Logistics paused={props.paused} fault={fault} investigating={props.stage==="investigation"} />}
    {rerouting && <RouteTransfer paused={props.paused} approved={props.stage==="restored"} />}
  </group>;
}
function CameraRig(props: FactorySceneProps) {
  const camera = useRef<THREE.OrthographicCamera>(null);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const ambientTime = useRef(0);
  const { width, height } = useThree((state) => state.size);
  const { invalidate } = useThree();
  const desired = useRef({ position: new THREE.Vector3(10, 8.5, 14), target: new THREE.Vector3(0, .4, 0), zoom: 36, transitioning: true });
  useEffect(() => {
    if (props.cinematic) { invalidate(); return; }
    const machine = machines.find((item) => item.id === props.selected) ?? machines[1];
    const focus = props.mode !== "overview";
    const target = focus ? new THREE.Vector3(machine.x, 1, machine.z - .5) : new THREE.Vector3(0, .4, 0);
    const position = focus ? target.clone().add(new THREE.Vector3(5, 3.8, 6.5)) : new THREE.Vector3(10, 8.5, 14);
    desired.current = { position, target, zoom: Math.min(width / 17.2, height / 9.2) * (focus ? 2.05 : 1) * props.zoom, transitioning: true };
    if (props.paused && camera.current && controls.current) {
      camera.current.position.copy(position); camera.current.zoom = desired.current.zoom;
      controls.current.target.copy(target); camera.current.updateProjectionMatrix(); controls.current.update();
      desired.current.transitioning = false;
    }
    invalidate();
  }, [width, height, props.mode, props.selected, props.reset, props.zoom, props.paused, props.cinematic, invalidate]);
  useFrame((_, delta) => {
    if (!camera.current || !controls.current || props.paused) return;
    if (props.cinematic) {
      const pose=cinematicPose(props.cinematic.current.progress);
      const blend=1-Math.exp(-Math.min(delta,.05)*5);
      desired.current.position.set(...pose.position);
      ambientTime.current+=Math.min(delta,.05);
      if(props.cinematic.current.progress<.2||props.cinematic.current.progress>4.8){
        desired.current.position.x+=Math.sin(ambientTime.current*.16)*.14;
        desired.current.position.z+=Math.cos(ambientTime.current*.16)*.1;
      }
      desired.current.target.set(...pose.target);
      camera.current.position.lerp(desired.current.position,blend);
      controls.current.target.lerp(desired.current.target,blend);
      camera.current.zoom=THREE.MathUtils.lerp(camera.current.zoom,Math.min(width/18,height/10.2)*pose.zoom,blend);
      camera.current.updateProjectionMatrix();controls.current.update();return;
    }
    if (!desired.current.transitioning) return;
    const blend = 1 - Math.exp(-Math.min(delta, .05) * 3.5);
    camera.current.position.lerp(desired.current.position, blend);
    camera.current.zoom = THREE.MathUtils.lerp(camera.current.zoom, desired.current.zoom, blend);
    controls.current.target.lerp(desired.current.target, blend);
    camera.current.updateProjectionMatrix(); controls.current.update();
    if (camera.current.position.distanceTo(desired.current.position) < .015 && Math.abs(camera.current.zoom - desired.current.zoom) < .05) desired.current.transitioning = false;
  });
  return <>
    <OrthographicCamera ref={camera} makeDefault position={[10,8.5,14]} zoom={Math.min(width/17.2,height/9.2)} near={.1} far={100} />
    <OrbitControls ref={controls} enableZoom={false} enablePan={false} minPolarAngle={.45} maxPolarAngle={1.25} minAzimuthAngle={-.8} maxAzimuthAngle={1.3} target={[0,.4,0]} enabled={!props.cinematic} autoRotate={!props.cinematic&&props.mode==="overview"&&!props.paused} autoRotateSpeed={.06} onStart={()=>{desired.current.transitioning=false;}} />
  </>;
}

function MonitorRenderer({ onUnavailable }: { onUnavailable: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      if (canvas.isConnected) onUnavailable();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onUnavailable]);
  return null;
}
function RendererFallback({ onUnavailable }: { onUnavailable: () => void }) {
  useEffect(() => { onUnavailable(); }, [onUnavailable]);
  return null;
}
export default function FactoryScene(props: FactorySceneProps) {
  return <Canvas
    shadows orthographic camera={{ position: [12, 11, 14], zoom: 36, near: 0.1, far: 100 }}
    dpr={[1, (typeof navigator !== "undefined" && navigator.hardwareConcurrency <= 4) ? 1 : 1.5]} frameloop={props.paused ? "demand" : "always"}
    gl={{ antialias: true, alpha: true, powerPreference: "default" }}
    onCreated={({ gl }) => {

      gl.setClearColor("#eeeee5", 1);
      props.onReady();
    }}
    fallback={<RendererFallback onUnavailable={props.onUnavailable} />}>
    <MonitorRenderer onUnavailable={props.onUnavailable} /><CameraRig {...props} /><ambientLight intensity={0.85} />
    <hemisphereLight args={["#fffdf4", "#7b8776", 0.7]} />
    <directionalLight position={[2, 10, 6]} intensity={2.4} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-normalBias={0.04} />
    <Building {...props} />
  </Canvas>;
}















