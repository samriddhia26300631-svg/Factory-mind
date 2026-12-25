"use client";
import { ArrowRight, Play, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useCopy, usePreferences } from "../site/preferences";
export function DominoCascade() {
  const t=useCopy();
  const {paused,reducedMotion}=usePreferences();
  const [step,setStep]=useState(0);
  const [playing,setPlaying]=useState(false);
  const nodes=[t("M02 fault","M02 ख़राबी"),t("M03 waits","M03 प्रतीक्षा"),t("Component buffer","पुर्ज़ा बफ़र"),t("Customer order","ग्राहक ऑर्डर")];
  const explanations=[
    t("A drilling fault starts the illustrative chain. No other consequence is assumed yet.","ड्रिलिंग की ख़राबी उदाहरण की शुरुआत है। अभी आगे का प्रभाव नहीं माना गया है।"),
    t("The next assembly station waits for drilled components. A local fault now affects the line.","अगला असेंबली स्टेशन ड्रिल किए पुर्ज़ों की प्रतीक्षा करता है। स्थानीय ख़राबी का असर अब लाइन पर है।"),
    t("If the component buffer is depleted, downstream work may also wait. Actual stock is not modeled here.","पुर्ज़ा बफ़र खाली होने पर आगे का काम भी रुक सकता है। यहाँ वास्तविक स्टॉक का मॉडल नहीं है।"),
    t("An order could be delayed if recovery cannot meet its schedule. No real customer order or delay estimate is shown.","यदि पुनर्बहाली समय पर न हो तो ऑर्डर में देरी हो सकती है। यहाँ वास्तविक ग्राहक ऑर्डर या देरी का अनुमान नहीं है।"),
  ];
  useEffect(()=>{if(!playing||paused||reducedMotion||step>=3)return;const timer=setTimeout(()=>setStep(step+1),1800);return()=>clearTimeout(timer);},[step,playing,paused,reducedMotion]);
  return <section className="cascade-section section-wrap" aria-labelledby="cascade-title"><div className="section-heading"><div><p className="eyebrow">{t("FOLLOW THE CONSEQUENCES","आगे के प्रभाव समझें")}</p><h2 id="cascade-title">{t("One fault. A connected chain.","एक ख़राबी। एक जुड़ी श्रृंखला।")}</h2></div><button className="text-button" onClick={()=>{setStep(0);setPlaying(true);}}>{playing&&step<3?<RotateCcw size={18}/>:<Play size={18}/>} {t("Trace the effect","प्रभाव देखें")}</button></div><ol className="cascade-track">{nodes.map((node,index)=><li key={index} className={index<=step?"reached":""}><button aria-current={index===step?"step":undefined} onClick={()=>{setStep(index);setPlaying(false);}}><span>0{index+1}</span><strong>{node}</strong></button>{index<3&&<span className={index<step?"cascade-arrow active":"cascade-arrow"} aria-hidden="true"><ArrowRight size={24}/></span>}</li>)}</ol><p className="cascade-explanation" aria-live="polite">{explanations[step]}</p><p className="small-note">{t("Illustrative causal links, not a forecast. Use the numbered steps if motion is paused.","ये प्रभाव के उदाहरण हैं, पूर्वानुमान नहीं। गति रुकने पर क्रमांकित चरण चुनें।")}</p></section>;
}

