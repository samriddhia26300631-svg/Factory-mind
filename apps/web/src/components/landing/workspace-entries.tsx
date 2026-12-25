"use client";
import Link from "next/link";
import { ArrowUpRight, HardHat, LayoutDashboard } from "lucide-react";
import { useCopy } from "../site/preferences";
export function WorkspaceEntries() {
  const t=useCopy();
  return <section className="workspace-entries section-wrap" id="solutions" aria-labelledby="workspace-title"><div className="workspace-entry-heading"><p className="eyebrow">{t("YOUR FACTORY. YOUR PERSPECTIVE.","आपकी फ़ैक्ट्री। आपका नज़रिया।")}</p><h2 id="workspace-title">{t("Where would you like to start?","आप कहाँ से शुरू करना चाहेंगे?")}</h2><p className="small-note">{t("Navigable previews. Operational workspaces are still being built.","पूर्वावलोकन पृष्ठ उपलब्ध हैं। परिचालन कार्यस्थल अभी बन रहे हैं।")}</p></div><div className="workspace-entry-links"><Link href="/worker"><HardHat size={29}/><div><h3>{t("Worker workspace","कर्मचारी कार्यस्थल")}</h3><p>{t("Clear tasks, familiar language and a simple way to report an issue.","स्पष्ट कार्य, परिचित भाषा और समस्या बताने का आसान तरीका।")}</p></div><ArrowUpRight size={23}/></Link><Link href="/manager"><LayoutDashboard size={27}/><div><h3>{t("Manager workspace","प्रबंधक कार्यस्थल")}</h3><p>{t("Understand disruptions, compare plans and keep decisions in human hands.","रुकावट समझें, योजनाएँ तुलना करें और निर्णय लोगों के हाथ में रखें।")}</p></div><ArrowUpRight size={23}/></Link></div></section>;
}

