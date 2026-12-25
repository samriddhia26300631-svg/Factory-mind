"use client";
import { machines, type DemoStage } from "./factory-data";
import { useCopy } from "../site/preferences";

export function FactoryPlan({ selected, onSelect, stage = "normal" }: { selected: string; onSelect: (id: string) => void; stage?: DemoStage }) {
  const t = useCopy();
  const disrupted = stage !== "normal";
  return <div className="factory-plan" data-stage={stage} aria-label={t("Accessible two-dimensional factory plan", "सुलभ दो-आयामी फ़ैक्ट्री योजना")}>
    <div className="plan-shelves" aria-hidden="true"><span /><span /><span /><span /></div>
    {[1, 2].map((line) => <div className="plan-line" data-line={line} key={line}><span className="plan-line-label">{t("LINE", "लाइन")} 0{line}</span><div className="plan-machines">{machines.filter((machine) => machine.line === line).map((machine) => <button className={`plan-machine ${selected === machine.id ? "selected" : ""} ${disrupted && machine.id === "M02" ? "is-fault" : ""}`} aria-pressed={selected === machine.id} key={machine.id} onClick={() => onSelect(machine.id)}><span className={`machine-silhouette ${machine.kind}`} aria-hidden="true"><i /><b /></span><span>{machine.id}</span><small>{t(machine.name, machine.hindi)}</small>{disrupted && machine.id === "M02" && <span className="fault-symbol">!</span>}</button>)}</div></div>)}
    <div className={`plan-route ${stage === "strategy" || stage === "approval" || stage === "restored" ? "rerouting" : ""}`} aria-hidden="true" />
    <div className="plan-legend">{t("RAW MATERIAL", "कच्चा माल")}<span>→</span>{t("CUT · DRILL · ASSEMBLE", "कटिंग · ड्रिलिंग · असेंबली")}<span>→</span>{t("FINISHED GOODS", "तैयार माल")}</div>
  </div>;
}



