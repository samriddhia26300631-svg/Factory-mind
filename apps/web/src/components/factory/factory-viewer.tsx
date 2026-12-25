"use client";

import { useState } from "react";
import { Pause, Play, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { FactoryPlan } from "./factory-plan";
import { FactoryIllustration } from "./factory-illustration";
import { FactorySurface, useFactoryRenderer } from "./shared-scene";
import { machines, type DemoStage, type SceneMode } from "./factory-data";
import { illustrativeReading } from "./demo-fixtures";
import { useCopy, usePreferences } from "../site/preferences";

export function FactoryViewer({ stage = "normal", compact = false, mode = "overview", telemetry = false }: { stage?: DemoStage; compact?: boolean; mode?: SceneMode; telemetry?: boolean }) {
  const { paused, setPaused, reducedMotion } = usePreferences();
  const renderer = useFactoryRenderer();
  const t = useCopy();
  const [selected, setSelected] = useState(mode === "closing" ? "M06" : "M02");
  const [usePlan, setUsePlan] = useState(false);
  const [reset, setReset] = useState(0);
  const [zoom, setZoom] = useState(1);
  const machine = machines.find((item) => item.id === selected) ?? machines[1];
  const reading = illustrativeReading(selected, stage);
  const descriptions = {
    cutting: t("CNC cutting shapes raw material into the required component.", "CNC कटिंग कच्चे माल को आवश्यक पुर्ज़े का आकार देती है।"),
    drilling: t("The spindle drills mounting holes before the component moves to assembly.", "असेंबली से पहले स्पिंडल पुर्ज़े में माउंटिंग छेद करता है।"),
    assembly: t("The station brings components together and transfers the finished part.", "यह स्टेशन पुर्ज़ों को जोड़कर तैयार भाग आगे भेजता है।"),
  };
  const status = reading.status === "fault" ? t("! Simulated fault · isolated", "! सिमुलेटेड ख़राबी · अलग") : reading.status === "waiting" ? t("Ⅱ Waiting for upstream process", "Ⅱ पिछले चरण की प्रतीक्षा") : t("✓ Illustrative production", "✓ उदाहरण उत्पादन");
  return <div className={`factory-viewer ${compact ? "compact" : ""}`}>
    <div className="viewer-heading"><div><span className="eyebrow">{mode === "inspection" ? t("MACHINE INSPECTION / ILLUSTRATIVE", "मशीन निरीक्षण / उदाहरण") : t("EXPLORE THE DEMO FACTORY", "डेमो फ़ैक्ट्री देखें")}</span><p>{mode === "inspection" ? t("Look closer. Understand the signal.", "पास से देखें। संकेत समझें।") : t("Two lines. Six machines. One connected process.", "दो लाइनें। छह मशीनें। एक जुड़ी प्रक्रिया।")}</p></div><span className="viewer-edition">{t("Scripted product visual", "स्क्रिप्टेड उत्पाद दृश्य")}</span></div>
    <div className="factory-canvas"><FactorySurface stage={stage} selected={selected} onSelect={setSelected} mode={mode} zoom={zoom} reset={reset} enabled={!usePlan}>
      {usePlan ? <FactoryPlan selected={selected} onSelect={setSelected} stage={stage} /> : <FactoryIllustration selected={selected} onSelect={setSelected} stage={stage} mode={mode} />}
    </FactorySurface></div>
    <div className="viewer-toolbar"><p>{usePlan || renderer.failed || reducedMotion ? t("Select a machine below. All values are illustrative.", "नीचे मशीन चुनें। सभी मान केवल उदाहरण हैं।") : t("Drag to rotate. Zoom for detail. Scroll normally to continue.", "घुमाने के लिए खींचें। पास से देखने के लिए ज़ूम करें। आगे सामान्य स्क्रॉल करें।")}</p><div className="viewer-tools">
      <button className="viewer-control" onClick={() => setPaused(!paused)} disabled={reducedMotion} aria-label={paused ? t("Play factory animation", "फ़ैक्ट्री एनीमेशन चलाएँ") : t("Pause factory animation", "फ़ैक्ट्री एनीमेशन रोकें")}>{paused || reducedMotion ? <Play size={18} /> : <Pause size={18} />}<span>{paused || reducedMotion ? t("Play", "चलाएँ") : t("Pause", "रोकें")}</span></button>
      <button className="icon-button zoom-control" disabled={zoom <= .8 || usePlan || renderer.failed || reducedMotion} onClick={()=>setZoom((value)=>Math.max(.8, Math.round((value-.2)*10)/10))} aria-label={t("Zoom out", "दूर देखें")}><ZoomOut size={19} /></button>
      <button className="icon-button zoom-control" disabled={zoom >= 2 || usePlan || renderer.failed || reducedMotion} onClick={()=>setZoom((value)=>Math.min(2, Math.round((value+.2)*10)/10))} aria-label={t("Zoom in", "पास देखें")}><ZoomIn size={19} /></button>
      <button className="viewer-control" onClick={() => { setSelected(mode==="closing"?"M06":"M02"); setZoom(1); setReset((value)=>value+1); }} aria-label={t("Reset factory view", "फ़ैक्ट्री दृश्य रीसेट करें")}><RotateCcw size={18} /><span>{t("Reset", "रीसेट")}</span></button>
      <button className="view-toggle" onClick={() => { if (renderer.failed) { renderer.retry(); setUsePlan(false); } else setUsePlan(!usePlan); }} disabled={reducedMotion} aria-pressed={usePlan}>{renderer.failed ? t("Retry 3D", "3D फिर देखें") : usePlan ? t("Show 3D", "3D देखें") : t("Show 2D", "2D देखें")}</button>
    </div></div>
    <details className="viewer-details" open={!compact}><summary>{t("Machine information", "मशीन की जानकारी")}</summary><div className="machine-selector" aria-label={t("Select a machine", "मशीन चुनें")}>{machines.map((item)=><button aria-pressed={selected===item.id} className={selected===item.id?"active":""} key={item.id} onClick={()=>setSelected(item.id)}><strong>{item.id}</strong><span>{t(item.name,item.hindi)}</span><small>{t("Line","लाइन")} {item.line}</small></button>)}</div>
    <div className="machine-inspector" aria-live="polite"><div><h3>{machine.id} / {t(machine.name,machine.hindi)}</h3><p>{descriptions[machine.kind]}</p><p className={reading.status==="fault"?"machine-status fault":"machine-status"}>{status}</p></div><div className="machine-capacity"><strong>{machine.capacity} <span>{t("units / hour","इकाई / घंटा")}</span></strong><span>{t("Nominal capacity · not live output","नाममात्र क्षमता · लाइव उत्पादन नहीं")}</span></div></div>
    </details>
    {telemetry && <div className="sample-telemetry" aria-label={t("Fixed illustrative sample readings","निश्चित उदाहरण मान")}><div><span>{t("Temperature","तापमान")}</span><strong>{reading.temperature.toFixed(1)} <small>°C</small></strong></div><div><span>{t("Vibration, RMS","कंपन, RMS")}</span><strong>{reading.vibration.toFixed(1)} <small>mm/s</small></strong></div><p>{t("Fixed UI samples, not sensor readings, predictions or safety thresholds.","ये निश्चित UI उदाहरण हैं—सेंसर मान, पूर्वानुमान या सुरक्षा सीमाएँ नहीं।")}</p></div>}
    <p className="viewer-help">{renderer.failed ? t("WebGL unavailable. The architectural illustration and machine information remain usable.","WebGL उपलब्ध नहीं। वास्तु चित्र और मशीन की जानकारी उपलब्ध हैं।") : reducedMotion ? t("Reduced motion enabled. Static illustration shown.","कम गति चालू है। स्थिर चित्र दिखाया गया है।") : t("Illustrative factory model. No physical machinery connected.","उदाहरण फ़ैक्ट्री मॉडल। कोई वास्तविक मशीन नहीं जुड़ी है।")}</p>
  </div>;
}


