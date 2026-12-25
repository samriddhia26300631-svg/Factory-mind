"use client";

import Link from "next/link";
import { ArrowUpRight, ClipboardList, LayoutDashboard, MessageSquareWarning, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useCopy } from "../site/preferences";
import { ReadAloud } from "../site/read-aloud";

export function WorkspacePreview() {
  const [mode, setMode] = useState<"worker" | "manager">("worker");
  const t = useCopy();
  return <div className="workspace-preview">
    <div className="workspace-description">
      <p className="eyebrow">{t("TWO ROLES. ONE SHARED PICTURE.", "दो भूमिकाएँ। एक साझा तस्वीर।")}</p>
      <h2>{t("The right tools.", "सही साधन।")}<br /><span className="muted-heading">{t("For your role.", "आपकी भूमिका के लिए।")}</span></h2>
      <div className="workspace-tabs" role="group" aria-label={t("Workspace preview", "कार्यस्थल पूर्वावलोकन")}><button aria-pressed={mode === "worker"} className={mode === "worker" ? "active" : ""} onClick={() => setMode("worker")}>{t("Worker", "कर्मचारी")}</button><button aria-pressed={mode === "manager"} className={mode === "manager" ? "active" : ""} onClick={() => setMode("manager")}>{t("Manager", "प्रबंधक")}</button></div>
      <p>{mode === "worker" ? t("Find your assigned work, read approved instructions and report a problem in a familiar language. Start with the Worker workspace preview.", "अपना सौंपा काम देखें, स्वीकृत निर्देश पढ़ें और परिचित भाषा में समस्या बताएँ। कर्मचारी कार्यस्थल पूर्वावलोकन से शुरुआत करें।") : t("Review disruptions, compare recovery options and approve proposed changes with their expected impact in view. Start with the Manager workspace preview.", "रुकावटों की समीक्षा करें, पुनर्बहाली विकल्पों की तुलना करें और अपेक्षित प्रभाव देखकर बदलावों को स्वीकृति दें। प्रबंधक कार्यस्थल पूर्वावलोकन से शुरुआत करें।")}</p>
      <Link className="text-link" href={mode === "worker" ? "/worker" : "/manager"}>{mode === "worker" ? t("Open Worker workspace", "कर्मचारी कार्यस्थल खोलें") : t("Open Manager workspace", "प्रबंधक कार्यस्थल खोलें")}<ArrowUpRight size={20} /></Link>
      <p className="small-note">{t("Starter pages only. Operational features are still in development.", "अभी केवल प्रारंभिक पृष्ठ। परिचालन सुविधाएँ विकास में हैं।")}</p>
    </div>
    <div className={`workspace-window ${mode}`}>
      <div className="window-top"><span>FactoryMind / {mode === "worker" ? t("Worker", "कर्मचारी") : t("Manager", "प्रबंधक")}</span><span className="preview-badge">{t("DESIGN PREVIEW", "डिज़ाइन पूर्वावलोकन")}</span></div>
      {mode === "worker" ? <div className="worker-preview-body">
        <div className="preview-greeting"><div><p>{t("YOUR WORKSPACE", "आपका कार्यस्थल")}</p><h3>{t("Know your next step.", "अपना अगला कदम जानें।")}</h3></div></div>
        <div className="worker-instruction"><ClipboardList size={30} strokeWidth={1.5} /><p>{t("Your assigned tasks and approved instructions will appear here.", "आपके सौंपे गए कार्य और स्वीकृत निर्देश यहाँ दिखाई देंगे।")}</p><ReadAloud text={t("This is a workspace preview. Your assigned tasks and approved instructions will appear here in a future phase. No operational tasks are active yet.", "यह कार्यस्थल पूर्वावलोकन है। आपके सौंपे गए कार्य और स्वीकृत निर्देश भविष्य में यहाँ दिखाई देंगे। कोई परिचालन कार्य अभी सक्रिय नहीं है।")} /></div>
        <div className="preview-task-row"><div><ClipboardList size={24} /><span>{t("My tasks", "मेरे कार्य")}</span></div><div><MessageSquareWarning size={24} /><span>{t("Report an issue", "समस्या बताएँ")}</span></div><div><ShieldCheck size={24} /><span>{t("Safety", "सुरक्षा")}</span></div></div>
      </div> : <div className="manager-preview-body"><aside aria-hidden="true"><LayoutDashboard size={24} /><span /><span /><span /></aside><div className="manager-preview-content"><p className="eyebrow">{t("COMMAND CENTRE", "कमांड सेंटर")}</p><h3>{t("Decisions in context.", "संदर्भ के साथ निर्णय।")}</h3><div className="manager-preview-queue"><div><strong>{t("Incident review", "घटना समीक्षा")}</strong><span>{t("Planned", "नियोजित")}</span></div><p>{t("Evidence and investigation will be brought together here.", "साक्ष्य और जाँच यहाँ एक साथ दिखाई देंगे।")}</p><div><strong>{t("Recovery approvals", "पुनर्बहाली स्वीकृतियाँ")}</strong><span>{t("Planned", "नियोजित")}</span></div><p>{t("Proposed actions, costs and trade-offs will be shown before approval.", "स्वीकृति से पहले प्रस्तावित कदम, लागत और प्रभाव दिखाए जाएँगे।")}</p></div><p className="small-note">{t("Preview only. No live incidents or approvals.", "केवल पूर्वावलोकन। कोई लाइव घटना या स्वीकृति नहीं।")}</p></div></div>}
    </div>
  </div>;
}

