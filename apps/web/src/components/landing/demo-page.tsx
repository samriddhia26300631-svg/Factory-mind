"use client";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { ApiStatus } from "../api-status";
import { Navigation } from "../site/navigation";
import { useCopy } from "../site/preferences";
import { RecoveryStory } from "./recovery-story";

export function DemoPage() {
  const t = useCopy();
  return <><a className="skip-link" href="#main">{t("Skip to content", "मुख्य सामग्री पर जाएँ")}</a><Navigation /><main id="main" className="demo-page section-wrap"><Link href="/" className="text-link back-link"><ArrowLeft size={16} />{t("Back to FactoryMind", "FactoryMind पर वापस जाएँ")}</Link><div className="starter-heading"><div><p className="eyebrow">{t("ILLUSTRATIVE PRODUCT DEMONSTRATION", "उत्पाद का उदाहरण डेमो")}</p><h1>{t("A different way forward.", "आगे बढ़ने का नया रास्ता।")}</h1><p>{t("Explore the model. Follow a disruption. Preview an alternative route.", "मॉडल देखें। रुकावट समझें। वैकल्पिक मार्ग का पूर्वावलोकन करें।")}</p></div><ApiStatus /></div><div className="starter-notice"><ShieldCheck size={23} /><div><strong>{t("Scripted story. No live agents or factory execution.", "स्क्रिप्टेड कहानी। कोई लाइव एजेंट या फ़ैक्ट्री निष्पादन नहीं।")}</strong><p>{t("This visual demonstration is not a feasibility calculation. The backend indicator checks real API health only.", "यह दृश्य डेमो व्यवहार्यता गणना नहीं है। बैकएंड संकेतक केवल वास्तविक API स्वास्थ्य जाँचता है।")}</p></div></div><RecoveryStory /><div className="demo-route-links"><Link href="/worker">{t("Worker starter", "कर्मचारी कार्यस्थल")} ↗</Link><Link href="/manager">{t("Manager starter", "प्रबंधक कार्यस्थल")} ↗</Link></div></main></>;
}


