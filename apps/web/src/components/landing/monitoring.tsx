"use client";
import { useState } from "react";
import { CircleAlert, RotateCcw } from "lucide-react";
import { FactoryViewer } from "../factory/factory-viewer";
import { useCopy } from "../site/preferences";
export function Monitoring() {
  const t=useCopy();
  const [fault,setFault]=useState(false);
  return <section className="monitoring-section section-wrap" id="monitoring"><div className="section-heading"><div><p className="eyebrow">{t("MONITORING / LOOK CLOSER","निगरानी / पास से देखें")}</p><h2>{t("A warning is a signal.","चेतावनी एक संकेत है।")}<br/><span className="muted-heading">{t("Context makes it useful.","संदर्भ उसे उपयोगी बनाता है।")}</span></h2></div><div className="section-summary"><p>{t("Inspect M02, a drilling machine. Compare a normal sample with an illustrative fault and see why the next station has to wait.","ड्रिलिंग मशीन M02 देखें। सामान्य उदाहरण और ख़राबी के उदाहरण की तुलना करें और समझें कि अगले स्टेशन को क्यों रुकना पड़ता है।")}</p><button className="text-button" onClick={()=>setFault(!fault)}>{fault?<RotateCcw size={19}/>:<CircleAlert size={19}/>} {fault?t("Reset sample","उदाहरण रीसेट करें"):t("Show a simulated fault","सिमुलेटेड ख़राबी देखें")}</button></div></div><FactoryViewer stage={fault?"fault":"normal"} mode="inspection" telemetry compact/><p className="sample-disclaimer">{t("Illustrative UI samples only. Temperature and vibration values come from fixed presentation fixtures—not live sensors, a predictive model or an AI investigation.","केवल UI उदाहरण। तापमान और कंपन के मान निश्चित प्रस्तुति उदाहरणों से हैं—लाइव सेंसर, पूर्वानुमान मॉडल या AI जाँच से नहीं।")}</p></section>;
}


