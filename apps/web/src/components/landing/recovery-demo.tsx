"use client";

import { ArrowRight, Check, CircleAlert, Pause, Play, RotateCcw, Route, Search, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { FactoryViewer } from "../factory/factory-viewer";
import { FactoryPlan } from "../factory/factory-plan";
import type { DemoStage } from "../factory/factory-data";
import { useCopy, usePreferences } from "../site/preferences";

const stages: DemoStage[] = ["normal", "fault", "investigation", "strategy", "restored"];
const icons = [Check, CircleAlert, Search, Route, ShieldCheck];

export function RecoveryDemo({ standalone = false }: { standalone?: boolean }) {
  const t = useCopy();
  const { paused, reducedMotion } = usePreferences();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState("M02");
  const labels = [t("Normal production", "सामान्य उत्पादन"), t("Machine fault", "मशीन में खराबी"), t("AI investigation", "AI जाँच"), t("Recovery strategy", "पुनर्बहाली योजना"), t("Production restored", "उत्पादन बहाल")];
  const descriptions = [
    t("Two lines work together. Cutting, drilling and assembly move in sequence.", "दो लाइनें साथ काम करती हैं। कटिंग, ड्रिलिंग और असेंबली क्रम से होती हैं।"),
    t("An illustrative fault stops drilling machine M02. The first line loses its normal route.", "उदाहरण में ड्रिलिंग मशीन M02 रुक जाती है। पहली लाइन का सामान्य मार्ग बाधित होता है।"),
    t("A future investigation would check telemetry, maintenance records and spare availability. No AI agents are running in this demonstration.", "भविष्य की जाँच में टेलीमेट्री, रखरखाव और पुर्ज़ों की उपलब्धता देखी जाएगी। इस डेमो में AI एजेंट नहीं चल रहे हैं।"),
    t("The illustration proposes a route through Line 2. In the future product, capacity and compatibility must be validated and a person must approve consequential changes.", "यह उदाहरण लाइन 2 का वैकल्पिक मार्ग दिखाता है। भविष्य में क्षमता और अनुकूलता की जाँच और मानव स्वीकृति आवश्यक होगी।"),
    t("The illustrative route is active. Real recovery verification will require measured simulation evidence; this animation does not prove throughput or feasibility.", "उदाहरण का वैकल्पिक मार्ग सक्रिय है। वास्तविक पुनर्बहाली की पुष्टि के लिए सिमुलेशन साक्ष्य चाहिए; यह एनीमेशन क्षमता सिद्ध नहीं करता।"),
  ];
  useEffect(() => {
    if (!playing || paused || reducedMotion || index >= 3) return;
    const timer = setTimeout(() => setIndex(index + 1), 3200);
    return () => clearTimeout(timer);
  }, [index, playing, paused, reducedMotion]);

  return <div className={`recovery-demo ${standalone ? "standalone-demo" : ""}`}>
    <div className="demo-stage-visual">
      {standalone ? <FactoryViewer stage={stages[index]} compact /> : <FactoryPlan selected={selected} onSelect={setSelected} stage={stages[index]} />}
      <div className="demo-visual-caption"><span className={index === 1 || index === 2 ? "demo-status fault" : "demo-status"}>{index === 1 || index === 2 ? <CircleAlert size={14} /> : <span className="status-dot" />}{labels[index]}</span><span>{t("SCRIPTED PRODUCT DEMO", "स्क्रिप्टेड उत्पाद डेमो")}</span></div>
    </div>
    <div className="demo-story">
      <p className="eyebrow">{t("AN ILLUSTRATION, NOT LIVE AI", "उदाहरण, लाइव AI नहीं")}</p>
      <ol className="demo-timeline">{labels.map((label, step) => { const Icon = icons[step]; return <li className={step === index ? "current" : step < index ? "complete" : ""} key={label}><button onClick={() => { setPlaying(false); setIndex(step); }} aria-current={step === index ? "step" : undefined}><span><Icon size={16} /></span>{label}{step < index && <Check className="step-check" size={14} />}</button></li>; })}</ol>
      <div className="demo-explanation" aria-live="polite"><p>{descriptions[index]}</p></div>
      <div className="demo-controls">
        {index === 3 ? <button className="button" onClick={() => { setIndex(4); setPlaying(false); }}>{t("Preview recovery", "पुनर्बहाली देखें")}<ArrowRight size={16} /></button> : <button className="button" onClick={() => { if (index === 4 || (!playing && index === 0)) { setIndex(0); setPlaying(true); } else setPlaying(!playing); }}>{index === 4 ? <RotateCcw size={16} /> : playing ? <Pause size={16} /> : <Play size={16} />}{index === 4 ? t("Replay demo", "डेमो दोहराएँ") : playing ? t("Pause demo", "डेमो रोकें") : t("Play the story", "कहानी चलाएँ")}</button>}
        {index < 4 && <button className="text-button" onClick={() => { setPlaying(false); setIndex(index + 1); }}>{t("Next step", "अगला चरण")}<ArrowRight size={15} /></button>}
        {index > 0 && <button className="icon-button" aria-label={t("Reset demonstration", "डेमो रीसेट करें")} onClick={() => { setIndex(0); setPlaying(false); }}><RotateCcw size={16} /></button>}
      </div>
      {(reducedMotion || paused) && <p className="small-note">{t("Automatic playback paused. Use Next step to explore at your pace.", "स्वचालित प्लेबैक रुका है। अगला चरण दबाकर आगे बढ़ें।")}</p>}
    </div>
  </div>;
}

