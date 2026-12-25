"use client";

import { ArrowRight, Pause, Play, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FactoryViewer } from "../factory/factory-viewer";
import { useCopy, usePreferences } from "../site/preferences";
import type { DemoStage } from "../factory/factory-data";

const stages: DemoStage[] = ["normal","fault","investigation","strategy","approval","restored"];
export function RecoveryStory() {
  const t=useCopy();
  const {paused,reducedMotion}=usePreferences();
  const [index,setIndex]=useState(0);
  const [approved,setApproved]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [followScroll,setFollowScroll]=useState(true);
  const panels=useRef<(HTMLElement|null)[]>([]);
  const labels=[
    t("Normal production","सामान्य उत्पादन"),t("Detect fault","ख़राबी पहचानें"),t("Investigate impact","प्रभाव जाँचें"),
    t("Generate recovery plan","पुनर्बहाली योजना"),t("Human approval","मानव स्वीकृति"),t("Verify recovery","पुनर्बहाली की पुष्टि"),
  ];
  const descriptions=[
    t("Two lines move components through CNC cutting, drilling and assembly. This is the starting state of a scripted product story.","दो लाइनें पुर्ज़ों को CNC कटिंग, ड्रिलिंग और असेंबली से आगे बढ़ाती हैं। यह स्क्रिप्टेड उत्पाद कहानी की शुरुआती स्थिति है।"),
    t("An illustrative M02 drilling fault stops Line 1. The warning symbol and written status identify the affected machine; M03 must wait for upstream components.","उदाहरण में M02 ड्रिलिंग की ख़राबी लाइन 1 रोक देती है। चेतावनी चिह्न और लिखित स्थिति मशीन पहचानते हैं; M03 पिछले चरण के पुर्ज़ों की प्रतीक्षा करता है।"),
    t("The future product would inspect telemetry, maintenance history, buffers and order commitments. This presentation shows the questions to ask, not live AI findings.","भविष्य का उत्पाद टेलीमेट्री, रखरखाव, बफ़र और ऑर्डर जाँचेगा। यह प्रस्तुति पूछे जाने वाले प्रश्न दिखाती है, लाइव AI निष्कर्ष नहीं।"),
    t("The example proposes using Line 2 while M02 stays isolated. The highlighted path is conceptual: machine compatibility, available capacity and cost have not been calculated.","उदाहरण M02 को अलग रखकर लाइन 2 उपयोग करने की योजना दिखाता है। यह मार्ग वैचारिक है: मशीन अनुकूलता, क्षमता और लागत की गणना नहीं हुई है।"),
    t("A person must review consequential changes. The illustration holds here until you approve its example route. No backend action, procurement or machinery command is sent.","महत्वपूर्ण बदलाव की समीक्षा मानव करेगा। उदाहरण आपकी स्वीकृति तक यहाँ रुकेगा। कोई बैकएंड कार्रवाई, खरीद या मशीन कमांड नहीं भेजी जाती।"),
    t("After illustrative approval, the alternate route is shown moving. M02 remains isolated. A real system must measure output and quality over a defined window before calling recovery verified.","उदाहरण की स्वीकृति के बाद वैकल्पिक मार्ग चलता दिखता है। M02 अलग रहता है। वास्तविक पुष्टि के लिए तय अवधि में उत्पादन और गुणवत्ता मापना ज़रूरी होगा।"),
  ];
  useEffect(()=>{
    if(!playing||paused||reducedMotion||index>=4)return;
    const timer=setTimeout(()=>setIndex(index+1),3600);
    return()=>clearTimeout(timer);
  },[index,playing,paused,reducedMotion]);
  useEffect(()=>{
    if(!followScroll||playing||paused||reducedMotion)return;
    const observer=new IntersectionObserver((entries)=>{
      const candidate=entries.filter((entry)=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
      if(candidate){const step=Number((candidate.target as HTMLElement).dataset.storyStep);setIndex(step===5&&!approved?4:step);}
    },{rootMargin:"-22% 0px -45% 0px",threshold:[0,.2,.5]});
    panels.current.forEach((panel)=>{if(panel)observer.observe(panel);});
    return()=>observer.disconnect();
  },[followScroll,playing,paused,reducedMotion,approved]);
  const select=(step:number)=>{if(step===5&&!approved)return;setPlaying(false);setFollowScroll(false);setIndex(step);};
  const replay=()=>{setPlaying(false);setFollowScroll(false);setApproved(false);setIndex(0);};
  return <div className="recovery-experience">
    <div className="story-overview"><div><p className="eyebrow">{t("SCRIPTED PRODUCT STORY / NO LIVE AGENTS","स्क्रिप्टेड उत्पाद कहानी / लाइव एजेंट नहीं")}</p><p>{t("Scroll to follow the story, or choose a step. Approval is always an explicit choice.","कहानी के लिए स्क्रॉल करें या चरण चुनें। स्वीकृति हमेशा स्पष्ट चुनाव है।")}</p></div><label className="follow-scroll"><input type="checkbox" checked={followScroll} onChange={(event)=>{setFollowScroll(event.target.checked);setPlaying(false);}}/>{t("Follow scroll","स्क्रॉल के साथ चलें")}</label></div>
    <div className="story-layout"><div className="story-visual">
      <FactoryViewer stage={stages[index]} mode={index===2?"inspection":"overview"} compact/>
      <div className="story-current" aria-live="polite"><span>0{index+1}</span><strong>{labels[index]}</strong><span className="script-label">{t("Illustrative","उदाहरण")}</span></div>
      <nav className="story-step-controls" aria-label={t("Choose a recovery story step","पुनर्बहाली चरण चुनें")}>{labels.map((label,step)=><button key={step} aria-current={step===index?"step":undefined} aria-label={label} title={label} disabled={step===5&&!approved} onClick={()=>select(step)}>0{step+1}</button>)}</nav>
      <div className="story-actions">
        {index<4&&<button className="text-button" disabled={paused||reducedMotion} onClick={()=>{setFollowScroll(false);setPlaying(!playing);}}>{playing?<Pause size={18}/>:<Play size={18}/>} {playing?t("Pause story","कहानी रोकें"):t("Play story","कहानी चलाएँ")}</button>}
        {index<4&&<button className="text-button" onClick={()=>select(index+1)}>{t("Next step","अगला चरण")}<ArrowRight size={17}/></button>}
        <button className="text-button" onClick={replay}><RotateCcw size={17}/>{t("Replay","दोहराएँ")}</button>
      </div>
      {index===4&&!approved&&<div className="illustrative-approval" id="illustrative-approval"><p>{t("Awaiting your illustrative approval. Nothing is executed.","उदाहरण की स्वीकृति की प्रतीक्षा। कोई कार्य निष्पादित नहीं होगा।")}</p><button className="button" onClick={()=>{setApproved(true);setIndex(5);setPlaying(false);setFollowScroll(false);}}><ShieldCheck size={19}/>{t("Approve example route","उदाहरण मार्ग स्वीकृत करें")}</button></div>}
      {approved&&<p className="approval-receipt" role="status">{t("✓ Illustrative approval recorded in this page only. No factory action was executed.","✓ स्वीकृति केवल इस पृष्ठ में दर्ज है। कोई फ़ैक्ट्री कार्रवाई नहीं हुई।")}</p>}
      {(paused||reducedMotion)&&<p className="small-note">{t("Motion is paused. The numbered steps and approval still work.","गति रुकी है। क्रमांकित चरण और स्वीकृति अभी भी काम करते हैं।")}</p>}
    </div>
    <div className="story-chapters">{labels.map((label,step)=><article key={step} data-story-step={step} ref={(element)=>{panels.current[step]=element;}} className={step===index?"active":""}><span className="chapter-number">0{step+1}</span><h3>{label}</h3><p>{descriptions[step]}</p>{step===4&&<p className="small-note">{t("Use “Approve example route” in the visual panel. Scrolling cannot approve a plan.","दृश्य पैनल में “उदाहरण मार्ग स्वीकृत करें” चुनें। स्क्रॉल योजना स्वीकृत नहीं करता।")}</p>}</article>)}</div></div>
  </div>;
}
