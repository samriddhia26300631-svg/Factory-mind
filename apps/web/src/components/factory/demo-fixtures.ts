import type { DemoStage } from "./factory-data";

/** Fixed presentation samples, not readings, predictions, thresholds or an operational simulator. */
const baseline = {
  M01: { temperature: 48.2, vibration: 1.1 },
  M02: { temperature: 54.2, vibration: 1.8 },
  M03: { temperature: 43.6, vibration: .8 },
  M04: { temperature: 47.4, vibration: 1.2 },
  M05: { temperature: 51.8, vibration: 1.6 },
  M06: { temperature: 42.9, vibration: .7 },
} as const;
export function illustrativeReading(id: string, stage: DemoStage) {
  const sample = baseline[id as keyof typeof baseline] ?? baseline.M02;
  const disrupted = stage !== "normal";
  return {
    temperature: disrupted && id === "M02" ? 82.4 : sample.temperature,
    vibration: disrupted && id === "M02" ? 5.7 : sample.vibration,
    status: disrupted && id === "M02" ? "fault" : disrupted && ["M01","M03"].includes(id) ? "waiting" : "running",
    source: "Fixed UI demonstration fixture v1",
  } as const;
}

