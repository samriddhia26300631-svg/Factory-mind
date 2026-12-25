"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, AudioLines, Box, CircleCheck, GitBranch, Layers3, Mic, ScanLine } from "lucide-react";
import { Innovations } from "./innovations";
import { ApiStatus } from "../api-status";
import { FactoryViewer } from "../factory/factory-viewer";
import { Navigation, Brand } from "../site/navigation";
import { useCopy } from "../site/preferences";
import { ReadAloud } from "../site/read-aloud";
import { RecoveryStory } from "./recovery-story";
import { Monitoring } from "./monitoring";
import { DominoCascade } from "./domino-cascade";
import { ClosingCTA } from "./closing-cta";
import { WorkspaceEntries } from "./workspace-entries";

export function LandingPage() {
  const t = useCopy();
  const workflow = [
    [t("Detect", "पहचानें"), t("Connect the dots across simulated machines, production lines and resources.", "सिमुलेटेड मशीन, उत्पादन लाइन और संसाधनों के संकेत जोड़ें।")],
    [t("Investigate", "जाँचें"), t("Specialist agents will investigate shared evidence and distinguish facts from hypotheses.", "विशेषज्ञ एजेंट साझा साक्ष्य की जाँच करके तथ्य और अनुमान अलग करेंगे।")],
    [t("Recover", "बहाल करें"), t("Compare recovery options and ask for human approval before consequential actions.", "पुनर्बहाली विकल्पों की तुलना करें और महत्वपूर्ण कार्यों से पहले मानव स्वीकृति लें।")],
    [t("Verify", "पुष्टि करें"), t("Check the outcome. Replan when conditions change. Keep a traceable decision history.", "परिणाम जाँचें। हालात बदलने पर नई योजना बनाएँ। निर्णयों का इतिहास रखें।")],
  ];
  return <>
    <a className="skip-link" href="#main">{t("Skip to content", "मुख्य सामग्री पर जाएँ")}</a><Navigation />
    <main id="main">
      <section className="hero section-wrap" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow"><span className="orange-line" />{t("INDUSTRIAL INTELLIGENCE. HUMAN INSTINCT.", "औद्योगिक बुद्धिमत्ता। मानवीय अनुभव।")}</p>
          <h1 id="hero-title">{t("Factories that think.", "सोचने वाली फ़ैक्ट्रियाँ।")}<br /><span>{t("People who thrive.", "आगे बढ़ते लोग।")}</span></h1>
          <div className="hero-description">
            <p className="hero-intro">{t("An intelligent factory management platform that detects disruptions, coordinates recovery and helps people make better operational decisions.", "एक बुद्धिमान फ़ैक्ट्री प्रबंधन प्लेटफ़ॉर्म, जो रुकावट पहचानता है, पुनर्बहाली का समन्वय करता है और बेहतर परिचालन निर्णय लेने में मदद करता है।")}</p>
            <div className="hero-actions"><Link className="button" href="/demo">{t("Explore the factory", "फ़ैक्ट्री देखें")}<ArrowUpRight size={20} /></Link><a className="text-link" href="#how-it-works">{t("See how it works", "जानें कैसे काम करता है")}<ArrowDownRight size={20} /></a></div>
            <p className="hero-footnote">{t("Illustrative factory. Human decisions. No physical machinery connected.", "उदाहरण फ़ैक्ट्री। मानवीय निर्णय। कोई वास्तविक मशीन नहीं जुड़ी है।")}</p>
          </div>
        </div>
        <div className="hero-model"><FactoryViewer /></div>
      </section>

      <WorkspaceEntries />
      <section className="problem-section" id="platform"><div className="section-wrap problem-layout"><div><p className="eyebrow">{t("THE CONNECTED FACTORY", "जुड़ी हुई फ़ैक्ट्री")}</p><h2>{t("One broken machine", "एक ख़राब मशीन")}<br /><span>{t("shouldn’t stop an", "पूरी फ़ैक्ट्री को")}<br />{t("entire factory.", "रोकनी नहीं चाहिए।")}</span></h2></div><div className="problem-aside"><p>{t("A delayed part. An idle line. A missed delivery. Disruptions rarely stay in one place.", "एक देर से आया पुर्ज़ा। एक रुकी लाइन। एक छूटी डिलीवरी। रुकावट का असर एक जगह नहीं रहता।")}</p><p className="subdued">{t("FactoryMind is being built to see the whole picture — helping teams understand the ripple effects and find a way forward, together.", "FactoryMind पूरी तस्वीर देखने के लिए बन रहा है—टीमों को आगे के प्रभाव समझने और साथ मिलकर रास्ता खोजने में मदद करने के लिए।")}</p><a className="text-link light-link" href="#recovery">{t("See the recovery story", "पुनर्बहाली की कहानी देखें")}<ArrowDownRight size={18} /></a></div><div className="domino-diagram" aria-label={t("Illustration of a disruption cascading from a machine to a production line and delivery", "मशीन से उत्पादन लाइन और डिलीवरी तक रुकावट का प्रभाव")}><div className="domino-node node-fault"><span>!</span><p>{t("Machine fault", "मशीन में ख़राबी")}</p><small>M02 / DRILLING</small></div><div className="domino-connector" /><div className="domino-node"><Layers3 size={27} /><p>{t("Line disrupted", "लाइन प्रभावित")}</p><small>{t("PRODUCTION", "उत्पादन")}</small></div><div className="domino-connector" /><div className="domino-node"><Box size={27} /><p>{t("Delivery at risk", "डिलीवरी पर असर")}</p><small>{t("CUSTOMER ORDERS", "ग्राहक ऑर्डर")}</small></div><div className="domino-recovery"><GitBranch size={17} />{t("Understand the chain. Change the outcome.", "श्रृंखला समझें। परिणाम बदलें।")}</div></div></div></section>
      <Monitoring />
      <section className="workflow-section section-wrap" id="how-it-works"><div className="section-heading"><div><p className="eyebrow">{t("FROM SIGNAL TO SOLUTION", "संकेत से समाधान तक")}</p><h2>{t("A continuous loop.", "एक निरंतर चक्र।")}<br /><span className="muted-heading">{t("A more resilient factory.", "एक अधिक सुदृढ़ फ़ैक्ट्री।")}</span></h2></div><p className="section-summary">{t("From the first warning to a checked outcome, each step keeps the evidence visible and people in control.", "पहली चेतावनी से परिणाम की जाँच तक, हर चरण में साक्ष्य स्पष्ट और नियंत्रण लोगों के हाथ में रहेगा।")}</p></div><div className="workflow-track">{workflow.map(([title, body], i) => <article key={title}><div className="workflow-number"><span>0{i + 1}</span>{i < 3 ? <ArrowRight size={20} /> : <CircleCheck size={20} />}</div><h3>{title}</h3><p>{body}</p></article>)}</div><p className="small-note">{t("The planned agentic workflow. Live agents and recovery execution are not implemented yet.", "नियोजित एजेंटिक कार्यप्रवाह। लाइव एजेंट और कार्य निष्पादन अभी लागू नहीं हैं।")}</p></section>
      <Innovations />
      <DominoCascade />
      <section className="recovery-section section-wrap" id="recovery"><div className="section-heading"><div><p className="eyebrow">{t("RESILIENCE, IN MOTION", "गति में सुदृढ़ता")}</p><h2>{t("See a setback", "रुकावट से")}<br /><span className="muted-heading">{t("become a new route.", "नया रास्ता बनते देखें।")}</span></h2></div><p className="section-summary">{t("Explore a replayable product demonstration. A machine stops. A team gets context. A different way forward takes shape.", "दोहराने योग्य उत्पाद डेमो देखें। मशीन रुकती है। टीम को संदर्भ मिलता है। आगे का नया रास्ता बनता है।")}</p></div><RecoveryStory /></section>
      <section className="people-section" id="about"><div className="section-wrap people-layout"><figure className="people-photo"><Image src="/images/factory-worker.jpg" alt={t("A worker smiles while operating machinery in an industrial workshop", "औद्योगिक कार्यशाला में मशीन पर काम करता कर्मचारी")} fill sizes="(max-width: 700px) 100vw, 50vw" /><figcaption>{t("HUMAN EXPERIENCE. AT THE CENTRE.", "मानवीय अनुभव। केंद्र में।")}</figcaption></figure><div className="people-copy"><p className="eyebrow">{t("HUMAN BY DESIGN", "मानव के लिए डिज़ाइन")}</p><h2>{t("Built for the people", "उन लोगों के लिए")}<br /><span className="muted-heading">{t("who keep it running.", "जो इसे चलाते हैं।")}</span></h2><p>{t("The most important intelligence in a factory is already there. In the hands, instincts and experience of its people.", "फ़ैक्ट्री की सबसे महत्वपूर्ण बुद्धिमत्ता पहले से मौजूद है—उसके लोगों के हाथों, समझ और अनुभव में।")}</p><p className="body-muted">{t("We’re designing technology that meets workers where they are. Less complexity. More confidence. A voice for everyone on the floor.", "हम ऐसी तकनीक बना रहे हैं जो कर्मचारियों की ज़रूरत समझे। कम जटिलता। अधिक आत्मविश्वास। हर कर्मचारी की आवाज़।")}</p><div className="accessibility-features"><span><AudioLines size={20} />{t("Listen, don’t just read", "पढ़ने के साथ सुनें")}</span><span><Mic size={20} />{t("Your language, your voice", "आपकी भाषा, आपकी आवाज़")}</span><span><ScanLine size={20} />{t("Clear, visual next steps", "स्पष्ट, चित्रों वाले कदम")}</span></div><ReadAloud text={t("FactoryMind is designed around factory workers. Large controls, familiar languages and read-aloud support help everyone take part. Worker reporting and voice input are planned for a future phase.", "FactoryMind कर्मचारियों को ध्यान में रखकर बनाया गया है। बड़े बटन, परिचित भाषाएँ और पढ़कर सुनाने की सुविधा सभी को भाग लेने में मदद करती हैं। कर्मचारी रिपोर्टिंग और आवाज़ इनपुट भविष्य में आएँगे।")} /><p className="small-note">{t("Voice input and visual task workflows are planned. Read-aloud is available when your browser supports it.", "आवाज़ इनपुट और दृश्य कार्यप्रवाह नियोजित हैं। ब्राउज़र समर्थन पर पढ़कर सुनाने की सुविधा उपलब्ध है।")}</p></div></div></section>
      <ClosingCTA />
    </main>
    <footer className="site-footer section-wrap"><div className="footer-top"><div><Brand /><p>{t("Human expertise. Autonomous intelligence.", "मानवीय विशेषज्ञता। स्वायत्त बुद्धिमत्ता।")}</p></div><div className="footer-links"><Link href="/worker">{t("Worker workspace", "कर्मचारी कार्यस्थल")}</Link><Link href="/manager">{t("Manager workspace", "प्रबंधक कार्यस्थल")}</Link><a href="#about">{t("Our approach", "हमारा नज़रिया")}</a></div><ApiStatus /></div><div className="footer-bottom"><span>© FactoryMind · {t("Built with people in mind.", "लोगों को ध्यान में रखकर।")}</span><span>{t("ALL INDUSTRIAL OPERATIONS ARE SIMULATED", "सभी औद्योगिक संचालन सिमुलेटेड हैं")}</span><Link href="/credits">{t("Asset credits", "स्रोत श्रेय")}<ArrowUpRight size={12} /></Link></div></footer>
  </>;
}







