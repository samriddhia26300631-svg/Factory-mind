"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { FactoryIllustration } from "../factory/factory-illustration";
import { FactorySurface } from "../factory/shared-scene";
import { useCopy } from "../site/preferences";
export function ClosingCTA(){
  const t=useCopy();
  const [selected,setSelected]=useState("M06");
  return <section className="closing-section"><div className="section-wrap closing-experience"><div><p className="eyebrow">{t("THE NEXT CHAPTER OF MANUFACTURING","विनिर्माण का अगला अध्याय")}</p><h2>{t("A factory that adapts.","अनुकूल होती फ़ैक्ट्री।")}<br/><span>{t("People who lead the way.","रास्ता दिखाते लोग।")}</span></h2><p>{t("Explore the factory, follow the recovery story and choose the workspace that fits your role.","फ़ैक्ट्री देखें, पुनर्बहाली की कहानी समझें और अपनी भूमिका का कार्यस्थल चुनें।")}</p><Link href="/demo" className="button button-ivory">{t("Explore the demo factory","डेमो फ़ैक्ट्री देखें")}<ArrowUpRight size={20}/></Link></div><figure className="closing-machine"><FactorySurface stage="normal" selected={selected} onSelect={setSelected} mode="closing" zoom={1} reset={0}><FactoryIllustration selected={selected} onSelect={setSelected} stage="normal" mode="closing"/></FactorySurface><figcaption>{t("Final assembly · illustrative robotic cycle. Pause from the navigation.","अंतिम असेंबली · रोबोटिक चक्र का उदाहरण। नेविगेशन से रोकें।")}</figcaption></figure></div></section>;
}

