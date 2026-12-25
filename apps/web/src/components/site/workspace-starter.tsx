"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, ClipboardList, LayoutDashboard, MessageSquareWarning, ShieldCheck } from "lucide-react";
import { ApiStatus } from "../api-status";
import { Navigation } from "./navigation";
import { ReadAloud } from "./read-aloud";
import { useCopy } from "./preferences";

export function WorkspaceStarter({ mode }: { mode: "worker" | "manager" }) {
  const t = useCopy();
  const worker = mode === "worker";
  const upcoming = worker ? [
    [ClipboardList, t("My tasks", "मेरे कार्य"), t("Assigned tasks and reviewed visual instructions are coming later.", "सौंपे गए कार्य और स्वीकृत दृश्य निर्देश बाद में आएँगे।")],
    [MessageSquareWarning, t("Report a problem", "समस्या बताएँ"), t("Photo reporting, voice input and QR identification are not available yet.", "फ़ोटो रिपोर्टिंग, आवाज़ इनपुट और QR पहचान अभी उपलब्ध नहीं हैं।")],
    [ShieldCheck, t("Safety instructions", "सुरक्षा निर्देश"), t("Only reviewed procedures will be shown. No machinery repair instructions are generated.", "केवल स्वीकृत प्रक्रियाएँ दिखाई जाएँगी। मशीन मरम्मत निर्देश उत्पन्न नहीं किए जाते।")],
  ] as const : [
    [LayoutDashboard, t("Command Centre", "कमांड सेंटर"), t("Factory telemetry, incident overview and live production metrics are not implemented.", "फ़ैक्ट्री टेलीमेट्री, घटनाओं का सारांश और लाइव उत्पादन आँकड़े अभी लागू नहीं हैं।")],
    [MessageSquareWarning, t("AI Incident Room", "AI घटना कक्ष"), t("Gemini, agent tools and multi-agent investigation are future work.", "Gemini, एजेंट टूल और बहु-एजेंट जाँच भविष्य का कार्य हैं।")],
    [ShieldCheck, t("Approval Centre", "स्वीकृति केंद्र"), t("Plan approvals, simulated execution and recovery verification are not implemented.", "योजना स्वीकृति, सिमुलेटेड निष्पादन और पुनर्बहाली पुष्टि अभी लागू नहीं हैं।")],
  ] as const;
  return <><a className="skip-link" href="#main">{t("Skip to content", "मुख्य सामग्री पर जाएँ")}</a><Navigation /><main id="main" className="starter-page section-wrap"><Link className="text-link back-link" href="/"><ArrowLeft size={16} />{t("Back to FactoryMind", "FactoryMind पर वापस जाएँ")}</Link><div className="starter-heading"><div><p className="eyebrow">{t("STARTER WORKSPACE / SIMULATION ONLY", "प्रारंभिक कार्यस्थल / केवल सिमुलेशन")}</p><h1>{worker ? t("Your work. Made clearer.", "आपका काम। अधिक स्पष्ट।") : t("The factory. In perspective.", "फ़ैक्ट्री। सही संदर्भ में।")}</h1><p>{worker ? t("A future workspace built around the people on the floor.", "फ़ैक्ट्री कर्मचारियों के लिए बनने वाला कार्यस्थल।") : t("A future command centre for people-led factory recovery.", "मानव नेतृत्व में पुनर्बहाली के लिए बनने वाला कमांड सेंटर।")}</p></div><ApiStatus /></div><div className="starter-notice"><ShieldCheck size={22} /><div><strong>{t("This is a navigable starter, not an operational workspace.", "यह शुरुआती कार्यस्थल है, परिचालन प्रणाली नहीं।")}</strong><p>{t("No factory data, AI agents, tasks or operational actions are active. You can explore the illustrative demo.", "कोई फ़ैक्ट्री डेटा, AI एजेंट, कार्य या परिचालन कार्रवाई सक्रिय नहीं है। आप उदाहरण डेमो देख सकते हैं।")}</p></div></div>
    {worker && <div className="starter-worker-intro"><div className="starter-worker-image"><Image src="/images/factory-worker.jpg" alt={t("Worker in an industrial workshop", "औद्योगिक कार्यशाला में कर्मचारी")} fill sizes="(max-width: 600px) 100vw, 400px" /></div><div><h2>{t("A familiar language. A clear next step.", "परिचित भाषा। स्पष्ट अगला कदम।")}</h2><p>{t("Use the language selector above to switch between English and Hindi.", "अंग्रेज़ी और हिन्दी के बीच बदलने के लिए ऊपर भाषा विकल्प चुनें।")}</p><ReadAloud text={t("Welcome to the FactoryMind worker workspace preview. Tasks and reporting are not active yet. Use Explore the demo to see an illustrative factory recovery story.", "FactoryMind कर्मचारी कार्यस्थल में आपका स्वागत है। कार्य और रिपोर्टिंग अभी सक्रिय नहीं हैं। फ़ैक्ट्री पुनर्बहाली का उदाहरण देखने के लिए डेमो खोलें।")} /></div></div>}
    <section className="starter-features" aria-label={t("Planned workspace features", "नियोजित कार्यस्थल सुविधाएँ")}>{upcoming.map(([Icon, title, description]) => <article key={title}><Icon size={28} strokeWidth={1.4} /><div><h2>{title}</h2><p>{description}</p></div><span className="planned-label">{t("PLANNED", "नियोजित")}</span></article>)}</section><div className="starter-bottom"><Link className="button" href="/demo">{t("Explore the demo", "डेमो देखें")}<ArrowUpRight size={17} /></Link><Link className="text-link" href={worker ? "/manager" : "/worker"}>{worker ? t("View Manager starter", "प्रबंधक कार्यस्थल देखें") : t("View Worker starter", "कर्मचारी कार्यस्थल देखें")}<ArrowUpRight size={16} /></Link></div></main></>;
}

