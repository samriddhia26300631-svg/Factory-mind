import type { CinematicClock } from "./cinematic-motion";
export const machines = [
  { id: "M01", name: "Cutting", hindi: "कटिंग", capacity: 100, line: 1, kind: "cutting", x: -3.5, z: -1.7 },
  { id: "M02", name: "Drilling", hindi: "ड्रिलिंग", capacity: 80, line: 1, kind: "drilling", x: 0, z: -1.7 },
  { id: "M03", name: "Assembly", hindi: "असेंबली", capacity: 100, line: 1, kind: "assembly", x: 3.5, z: -1.7 },
  { id: "M04", name: "Cutting", hindi: "कटिंग", capacity: 90, line: 2, kind: "cutting", x: -3.5, z: 1.65 },
  { id: "M05", name: "Drilling", hindi: "ड्रिलिंग", capacity: 60, line: 2, kind: "drilling", x: 0, z: 1.65 },
  { id: "M06", name: "Assembly", hindi: "असेंबली", capacity: 80, line: 2, kind: "assembly", x: 3.5, z: 1.65 },
] as const;
export type DemoStage = "normal" | "fault" | "investigation" | "strategy" | "approval" | "restored";
export type SceneMode = "overview" | "inspection" | "closing";
export type FactorySceneProps = { cinematic?: CinematicClock; statuses?: Record<string, string>; simulationPaused?: boolean; paused: boolean; stage: DemoStage; selected: string; onSelect: (id: string) => void; onUnavailable: () => void; onReady: () => void; mode: SceneMode; zoom: number; reset: number };


