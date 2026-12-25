"use client";

import { ArrowDown, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { useCopy } from "../site/preferences";

export function Innovations() {
  const t = useCopy();
  const [expanded, setExpanded] = useState<number | null>(0);
  const features = [
    [t("Interactive Digital Twin", "इंटरैक्टिव डिजिटल ट्विन"), t("See how machines, production lines and resources connect. Select a machine to understand its role before investigating a disruption.", "देखें कि मशीनें, उत्पादन लाइनें और संसाधन कैसे जुड़े हैं। रुकावट की जाँच से पहले मशीन चुनकर उसकी भूमिका समझें।")],
    [t("Domino Effect Predictor", "डोमिनो प्रभाव पूर्वानुमान"), t("Trace how one machine fault could affect the next production step, available stock and customer deliveries.", "समझें कि एक मशीन की ख़राबी अगले उत्पादन चरण, उपलब्ध स्टॉक और ग्राहक डिलीवरी को कैसे प्रभावित कर सकती है।")],
    [t("AI Department Negotiation", "AI विभाग समन्वय"), t("Bring maintenance, production, inventory and finance constraints into the same discussion, so a recovery proposal accounts for the whole factory.", "रखरखाव, उत्पादन, स्टॉक और वित्त की ज़रूरतों को एक साथ देखें, ताकि पुनर्बहाली योजना पूरी फ़ैक्ट्री का ध्यान रखे।")],
    [t("What-If Recovery Simulator", "वैकल्पिक पुनर्बहाली सिमुलेटर"), t("Compare possible responses before choosing one. Show the expected downtime, capacity and cost, with the assumptions behind each calculation.", "निर्णय से पहले विकल्पों की तुलना करें। हर गणना की मान्यताओं के साथ संभावित डाउनटाइम, क्षमता और लागत देखें।")],
    [t("Autonomous Replanning", "स्वायत्त पुनर्नियोजन"), t("Revisit the plan when conditions change, such as an unavailable spare part. Any changed consequential action needs fresh human approval.", "पुर्ज़ा उपलब्ध न होने जैसे बदलाव पर योजना फिर देखें। बदले हुए महत्वपूर्ण कार्य के लिए नई मानव स्वीकृति आवश्यक होगी।")],
    [t("Human Approval and Verification", "मानव स्वीकृति और पुष्टि"), t("Show people the proposed actions and trade-offs before execution. Then check measured simulation results to confirm whether recovery worked.", "कार्रवाई से पहले लोगों को प्रस्तावित कदम और उनके प्रभाव दिखाएँ। फिर सिमुलेशन के मापे हुए परिणामों से पुनर्बहाली की पुष्टि करें।")],
  ];
  return <section className="innovations-section section-wrap" id="innovations">
    <div className="innovation-intro"><p className="eyebrow">{t("03 / CORE CAPABILITIES", "03 / मुख्य क्षमताएँ")}</p><h2>{t("Understand more.", "अधिक समझें।")}<br /><span className="muted-heading">{t("Decide with confidence.", "भरोसे से निर्णय लें।")}</span></h2><p>{t("Six connected capabilities, built around one goal: helping people choose a better response to disruption.", "एक उद्देश्य से जुड़ी छह क्षमताएँ: रुकावट पर बेहतर प्रतिक्रिया चुनने में लोगों की मदद करना।")}</p><p className="small-note">{t("Product roadmap. These operational capabilities are not active yet.", "उत्पाद योजना। ये परिचालन क्षमताएँ अभी सक्रिय नहीं हैं।")}</p></div>
    <div className="innovation-list">{features.map(([title, description], index) => {
      const open = expanded === index;
      return <article key={index} className={open ? "active" : ""}><h3><button aria-expanded={open} aria-controls={`innovation-panel-${index}`} id={`innovation-title-${index}`} onClick={() => setExpanded(open ? null : index)}><span className="innovation-index">0{index + 1}</span><span>{title}</span>{open ? <ArrowDown size={20} /> : <ArrowUpRight size={20} />}</button></h3><div id={`innovation-panel-${index}`} role="region" aria-labelledby={`innovation-title-${index}`} hidden={!open}><p>{description}</p></div></article>;
    })}</div>
  </section>;
}

