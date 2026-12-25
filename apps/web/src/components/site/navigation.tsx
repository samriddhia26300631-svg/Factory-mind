"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Factory, Globe2, Menu, Pause, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCopy, usePreferences } from "./preferences";

export function Brand() {
  return <Link href="/" className="wordmark" aria-label="FactoryMind home"><span className="brand-symbol"><Factory size={19} strokeWidth={1.5} /></span>FactoryMind<span className="brand-dot">.</span></Link>;
}
export function Navigation() {
  const { language, setLanguage, paused, setPaused, reducedMotion } = usePreferences();
  const t = useCopy();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [activeSection, setActiveSection] = useState("");
  const menuButton = useRef<HTMLButtonElement>(null);
  const links = pathname.startsWith("/worker") ? [["/", t("Home", "होम")], ["/demo", t("Demo factory", "डेमो फ़ैक्ट्री")]] : [["/#platform", t("Platform", "प्लेटफ़ॉर्म")], ["/#how-it-works", t("How it works", "कैसे काम करता है")], ["/#solutions", t("Workspaces", "कार्यस्थल")], ["/#recovery", t("Recovery story", "पुनर्बहाली कहानी")]];
  useEffect(() => {
    if (pathname !== "/") return;
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = "";
      for (const section of document.querySelectorAll<HTMLElement>("main section[id]")) {
        if (section.getBoundingClientRect().top < window.innerHeight * .42) current = section.id;
      }
      const mapped = ["monitoring", "innovations", "disruption", "investigation"].includes(current) ? "platform" : current === "resolution" ? "recovery" : current;
      setActiveSection(mapped ? "/#" + mapped : "");
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); menuButton.current?.focus(); } };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [open]);
  return <header className="site-header">
    <div className="nav-inner"><Brand />
      <nav className="desktop-nav" aria-label={t("Main navigation", "मुख्य नेविगेशन")}>{links.map(([href, label]) => <Link href={href} key={href} aria-current={pathname === "/" && href === activeSection ? "location" : undefined}>{label}</Link>)}</nav>
      <div className="nav-actions">
        <label className="language-select"><Globe2 size={15} aria-hidden="true" /><span className="sr-only">{t("Language", "भाषा")}</span><select aria-label="Language / भाषा" value={language} onChange={(event) => setLanguage(event.target.value as "en" | "hi")}><option value="en">EN</option><option value="hi">हिन्दी</option></select></label>
        <button className="icon-button motion-toggle" onClick={() => setPaused(!paused)} disabled={reducedMotion} aria-label={reducedMotion ? t("Reduced motion enabled", "कम गति चालू") : paused ? t("Resume animations", "एनीमेशन चलाएँ") : t("Pause animations", "एनीमेशन रोकें")} title={reducedMotion ? "Reduced motion enabled" : paused ? "Resume animations" : "Pause animations"}>{paused || reducedMotion ? <Play size={16} /> : <Pause size={16} />}</button>
        <Link className="button button-small nav-demo" href="/demo">{t("Launch demo", "डेमो खोलें")}<ArrowUpRight size={15} /></Link>
        <button ref={menuButton} className="icon-button mobile-menu-toggle" aria-expanded={open} aria-controls="mobile-navigation" aria-label={t(open ? "Close menu" : "Open menu", open ? "मेनू बंद करें" : "मेनू खोलें")} onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
    </div>
    {open && <nav id="mobile-navigation" className="mobile-nav" aria-label={t("Mobile navigation", "मोबाइल नेविगेशन")}>{links.map(([href, label]) => <Link href={href} key={href} aria-current={pathname === "/" && href === activeSection ? "location" : undefined} onClick={() => setOpen(false)}>{label}<ArrowUpRight size={17} /></Link>)}<Link href="/demo" onClick={() => setOpen(false)}>{t("Launch demo factory", "डेमो फ़ैक्ट्री खोलें")}<ArrowUpRight size={17} /></Link></nav>}
  </header>;
}



