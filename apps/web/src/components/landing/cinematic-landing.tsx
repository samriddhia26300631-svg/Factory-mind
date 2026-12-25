"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Pause, Play } from "lucide-react";
import { Navigation, Brand } from "../site/navigation";
import { useCopy, usePreferences } from "../site/preferences";
import { ApiStatus } from "../api-status";
import { FactorySurface, useFactoryRenderer } from "../factory/shared-scene";
import { CinematicFallback } from "../factory/cinematic-fallback";
import { cinematicStage } from "../factory/cinematic-motion";
import { machines, type DemoStage } from "../factory/factory-data";
import "./cinematic.css";

const chapterIds=["platform","how-it-works","disruption","investigation","recovery","resolution"];
const titles=[
  ["Factories that think. People who thrive.","सोचती फ़ैक्ट्रियाँ। आगे बढ़ते लोग।"],
  ["Every machine matters.","हर मशीन अहम है।"],
  ["One fault. A chain of consequences.","एक ख़राबी। असर की पूरी कड़ी।"],
  ["Intelligence that sees the bigger picture.","पूरी तस्वीर देखने वाली बुद्धिमत्ता।"],
  ["A smarter way forward.","आगे बढ़ने का बेहतर रास्ता।"],
  ["Resilient factories. Empowered people.","मज़बूत फ़ैक्ट्रियाँ। सशक्त लोग।"],
];
const descriptions=[
  ["An intelligent factory management platform that connects the floor to the decisions that keep it moving. Follow one component, and discover a factory that works as a whole.","एक बुद्धिमान फ़ैक्ट्री प्रबंधन प्लेटफ़ॉर्म, जो उत्पादन को सही निर्णयों से जोड़ता है। एक पुर्ज़े के साथ चलें और पूरी फ़ैक्ट्री के आपसी संबंध समझें।"],
  ["Steel is cut, drilled and assembled across two production lines. Shared quality inspection and dispatch connect each station to the customer. A component can only move when the next process is ready.","दो उत्पादन लाइनों में स्टील की कटिंग, ड्रिलिंग और असेंबली होती है। साझा गुणवत्ता जाँच और डिस्पैच हर स्टेशन को ग्राहक से जोड़ते हैं। अगली प्रक्रिया तैयार होने पर ही पुर्ज़ा आगे जाता है।"],
  ["M02 stops. Cut components collect before the drill; assembly waits for its next input. The fault belongs to one machine. Its consequences reach the whole production commitment.","M02 रुकती है। ड्रिल से पहले कटे पुर्ज़े जमा होते हैं; असेंबली अगली सामग्री का इंतज़ार करती है। ख़राबी एक मशीन में है, लेकिन उसका असर पूरे उत्पादन वादे पर पड़ता है।"],
  ["The planned agent workflow connects machine evidence with maintenance history, available materials and delivery commitments. It will evaluate constraints together before proposing a response. This is a scripted explanation, not live AI reasoning.","नियोजित एजेंट कार्यप्रवाह मशीन के साक्ष्य को रखरखाव इतिहास, उपलब्ध सामग्री और डिलीवरी वादों से जोड़ेगा। प्रस्ताव देने से पहले सभी सीमाओं का मूल्यांकन होगा। यह स्क्रिप्टेड उदाहरण है, लाइव AI तर्क नहीं।"],
  ["A compatible cut component can take an alternative path to Line 2. The story first shows an illustrative manager review, then animates the example bypass. M02 stays isolated. Real plans must still prove capacity, compatibility and feasibility.","संगत कटे पुर्ज़े के लिए लाइन 2 का वैकल्पिक रास्ता हो सकता है। कहानी पहले उदाहरण प्रबंधक समीक्षा और फिर बाइपास दिखाती है। M02 अलग रहती है। वास्तविक योजना में क्षमता, संगतता और व्यवहार्यता की पुष्टि ज़रूरी है।"],
  ["Finished components pass through quality inspection and move towards dispatch. Evidence, people and production stay connected. Open the working virtual factory to explore the deterministic simulation behind the product.","तैयार पुर्ज़े गुणवत्ता जाँच से होकर डिस्पैच की ओर जाते हैं। साक्ष्य, लोग और उत्पादन जुड़े रहते हैं। उत्पाद के पीछे काम कर रही सिमुलेशन देखने के लिए वर्चुअल फ़ैक्ट्री खोलें।"],
];

export function CinematicLanding() {
  const t=useCopy();const {paused,setPaused,reducedMotion}=usePreferences();const renderer=useFactoryRenderer();
  const journey=useRef<HTMLDivElement>(null);const clock=useRef({progress:0});const [chapter,setChapter]=useState(0);const [stage,setStage]=useState<DemoStage>("normal");
  const [selected,setSelected]=useState("M02");const [forceFallback,setForceFallback]=useState(false);
  const select=useCallback((id:string)=>setSelected(id),[]);
  useEffect(()=>{let frame=0;const update=()=>{frame=0;if(!journey.current)return;
    const sections=Array.from(journey.current.querySelectorAll<HTMLElement>("section[data-chapter]"));
    const positions=sections.map(section=>section.getBoundingClientRect().top);
    if(positions.length!==6)return;
    let progress=0;
    for(let i=0;i<5;i++){if(positions[i]<=92)progress=i+Math.max(0,Math.min(1,(92-positions[i])/Math.max(1,positions[i+1]-positions[i])));}
    if(positions[5]<=92)progress=5;
    clock.current.progress=progress;
    setChapter(Math.min(5,Math.floor(progress+.2)));setStage(cinematicStage(progress));
  };const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
    window.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",schedule);schedule();
    return()=>{cancelAnimationFrame(frame);window.removeEventListener("scroll",schedule);window.removeEventListener("resize",schedule);};
  },[]);
  const still=paused||reducedMotion;const usingWebGL=renderer.ready&&!renderer.failed&&!reducedMotion&&!forceFallback;
  const signal=stage==="normal"?t("Production in motion","उत्पादन जारी"):stage==="fault"?t("M02 isolated · assembly waiting","M02 अलग · असेंबली प्रतीक्षा में"):stage==="investigation"?t("Maintenance · production · inventory","रखरखाव · उत्पादन · भंडार"):stage==="approval"?t("Scripted manager review · illustrative only","स्क्रिप्टेड प्रबंधक समीक्षा · केवल उदाहरण"):t("Illustrative approval shown · example bypass active","उदाहरण स्वीकृति दिखाई गई · वैकल्पिक रास्ता सक्रिय");
  return <><a className="skip-link" href="#solutions">{t("Skip the story. Open a workspace.","कहानी छोड़ें। कार्यस्थल खोलें।")}</a><Navigation/>
    <main id="main" className="cinematic-home"><div className="cinematic-journey" ref={journey}>
      <div className="cinematic-sticky"><div className="cinematic-world" data-chapter={chapter+1} data-renderer={usingWebGL?"webgl":"svg"}>
        <div className="cinematic-scene"><FactorySurface cinematic={clock} stage={stage} selected={selected} onSelect={select} mode="overview" zoom={1} reset={0} enabled={!forceFallback}>
          <CinematicFallback clock={clock} stage={stage} selected={selected} onSelect={select} paused={still} hidden={usingWebGL} staticChapter={reducedMotion?chapter:undefined}/>
        </FactorySurface></div>
        <div className="cinematic-caption" aria-live="polite"><span className="cinematic-edition">{t("MINIATURE FACTORY / SCRIPTED PRODUCT STORY","लघु फ़ैक्ट्री / स्क्रिप्टेड उत्पाद कहानी")}</span><strong>{signal}</strong><span>{t("No live AI reasoning. No physical machinery controlled.","लाइव AI तर्क नहीं। वास्तविक मशीनों का नियंत्रण नहीं।")}</span></div>
        <div className="cinematic-progress" aria-label={t("Story chapter navigation","कहानी अध्याय नेविगेशन")}>{chapterIds.map((id,i)=><a key={id} href={`#${id}`} aria-current={chapter===i?"step":undefined} aria-label={`${i+1}. ${t(...titles[i] as [string,string])}`}><span>{String(i+1).padStart(2,"0")}</span></a>)}</div>
      </div></div>
      <div className="cinematic-chapters">{chapterIds.map((id,i)=><section key={id} id={id} data-chapter={i} aria-labelledby={`${id}-heading`} className="cinematic-chapter"><div className="cinematic-copy"><span className="eyebrow">{String(i+1).padStart(2,"0")} / {t(["ARRIVAL","CONNECTED PRODUCTION","THE DISRUPTION","PLANNED AI INVESTIGATION","ILLUSTRATIVE RECOVERY","THE NEXT CHAPTER"][i],["आगमन","जुड़ा उत्पादन","व्यवधान","नियोजित AI जाँच","उदाहरण पुनर्बहाली","अगला अध्याय"][i])}</span>
        {i===0?<h1 id={`${id}-heading`}>{t(...titles[i] as [string,string])}</h1>:<h2 id={`${id}-heading`}>{t(...titles[i] as [string,string])}</h2>}
        <p>{t(...descriptions[i] as [string,string])}</p>
        {i===0&&<><div className="cinematic-actions"><Link className="button" href="/demo">{t("Launch Demo Factory","डेमो फ़ैक्ट्री खोलें")}<ArrowUpRight size={18}/></Link><a className="text-link" href="#how-it-works">{t("Follow the component","पुर्ज़े के साथ चलें")}<ArrowDown size={17}/></a></div><div className="cinematic-workspace-links"><Link href="/worker">{t("Worker workspace","कर्मचारी कार्यस्थल")} ↗</Link><Link href="/manager">{t("Manager workspace","प्रबंधक कार्यस्थल")} ↗</Link></div><span className="cinematic-scroll-hint">{t("Scroll to explore. The factory is already moving.","देखने के लिए स्क्रॉल करें। फ़ैक्ट्री पहले से चल रही है।")}</span></>}
        {i===2&&<p className="cinematic-note">{t("An illustrative fault, automatically triggered by your scroll position.","स्क्रॉल के साथ अपने आप दिखने वाली उदाहरण ख़राबी।")}</p>}
        {i===3&&<dl className="cinematic-agents"><div><dt>{t("Maintenance","रखरखाव")}</dt><dd>{t("What changed at M02?","M02 में क्या बदला?")}</dd></div><div><dt>{t("Production","उत्पादन")}</dt><dd>{t("Which process now waits?","कौन सी प्रक्रिया रुकी?")}</dd></div><div><dt>{t("Inventory","भंडार")}</dt><dd>{t("Which materials constrain the response?","किन सामग्रियों की सीमा है?")}</dd></div></dl>}
        {i===4&&<p className="cinematic-note">{t("Illustrative review → scripted approval → example transfer. This sequence does not grant permission or execute an operational plan.","उदाहरण समीक्षा → स्क्रिप्टेड स्वीकृति → उदाहरण स्थानांतरण। इससे कोई वास्तविक अनुमति या योजना लागू नहीं होती।")}</p>}
        {i===5&&<Link className="button" href="/demo">{t("Launch Demo Factory","डेमो फ़ैक्ट्री खोलें")}<ArrowUpRight size={18}/></Link>}
      </div></section>)}</div>
    </div>
    <section id="solutions" className="cinematic-access section-wrap"><span className="eyebrow">{t("YOUR FACTORY. YOUR PERSPECTIVE.","आपकी फ़ैक्ट्री। आपका नज़रिया।")}</span><h2>{t("Step into the working factory.","काम करती फ़ैक्ट्री में आएँ।")}</h2><p>{t("The landing story is illustrative. The demo and manager workspace use the persistent Phase 3 simulation, with actual simulated telemetry, material constraints and disruption controls.","लैंडिंग कहानी उदाहरण है। डेमो और प्रबंधक कार्यस्थल स्थायी सिमुलेशन से जुड़े हैं, जिसमें सिमुलेटेड टेलीमेट्री, सामग्री की सीमाएँ और व्यवधान नियंत्रण हैं।")}</p><div className="cinematic-entry-links"><Link href="/manager">{t("Manager workspace","प्रबंधक कार्यस्थल")}<ArrowUpRight/></Link><Link href="/worker">{t("Worker workspace preview","कर्मचारी कार्यस्थल पूर्वावलोकन")}<ArrowUpRight/></Link></div>
      <details className="cinematic-inspection"><summary>{t("Optional machine inspection & renderer information","वैकल्पिक मशीन निरीक्षण और रेंडरर जानकारी")}</summary><p>{t("Inspection is separate from the automatic story. These are nominal capacities from the illustrative factory, not live telemetry.","निरीक्षण स्वचालित कहानी से अलग है। ये उदाहरण फ़ैक्ट्री की नाममात्र क्षमताएँ हैं, लाइव टेलीमेट्री नहीं।")}</p><div className="cinematic-machine-options">{machines.map(m=><button key={m.id} aria-pressed={selected===m.id} onClick={()=>setSelected(m.id)}>{m.id} · {t(m.name,m.hindi)} · {m.capacity}/h</button>)}</div><p>{selected} · {t("Selected for optional inspection. Story framing still follows scroll.","वैकल्पिक निरीक्षण के लिए चुना गया। कहानी का कैमरा स्क्रॉल का अनुसरण करता है।")}</p><p>{t("Renderer:","रेंडरर:")} {reducedMotion?t("Reduced motion · static SVG chapters","कम गति · स्थिर SVG अध्याय"):forceFallback?t("Animated SVG selected","एनिमेटेड SVG चुना गया"):renderer.failed?t("Animated SVG · WebGL unavailable","एनिमेटेड SVG · WebGL उपलब्ध नहीं"):renderer.ready?"WebGL / React Three Fiber":t("Animated SVG while WebGL loads","WebGL लोड होने तक एनिमेटेड SVG")}</p>{renderer.failureReason&&<p className="cinematic-renderer-reason">{renderer.failureReason}</p>}<div className="cinematic-debug-controls"><button onClick={()=>setForceFallback(!forceFallback)}>{forceFallback?t("Use WebGL if available","उपलब्ध होने पर WebGL चलाएँ"):t("Inspect animated SVG fallback","एनिमेटेड SVG देखें")}</button>{renderer.failed&&<button onClick={()=>{setForceFallback(false);renderer.retry();}}>{t("Retry WebGL","WebGL फिर आज़माएँ")}</button>}<button disabled={reducedMotion} onClick={()=>setPaused(!paused)}>{still?<Play size={16}/>:<Pause size={16}/>} {still?t("Resume motion","गति चलाएँ"):t("Pause motion","गति रोकें")}</button></div></details>
    </section></main><footer className="site-footer section-wrap"><div className="footer-top"><Brand/><ApiStatus/><Link href="/credits">{t("Asset credits","स्रोत श्रेय")}</Link></div><p className="small-note">{t("All factory operations are simulated. AI investigation and autonomous recovery remain future work.","सभी फ़ैक्ट्री संचालन सिमुलेटेड हैं। AI जाँच और स्वायत्त पुनर्बहाली भविष्य का काम है।")}</p></footer></>;
}




