"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

type Preferences = { language: "en" | "hi"; setLanguage: (value: "en" | "hi") => void; paused: boolean; setPaused: (value: boolean) => void; reducedMotion: boolean };
const Context = createContext<Preferences | null>(null);
const subscribe = (callback: () => void) => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getSnapshot = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [paused, setPaused] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribe, getSnapshot, () => true);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  useEffect(() => { document.documentElement.dataset.motion = paused || reducedMotion ? "paused" : "playing"; }, [paused, reducedMotion]);
  return <Context.Provider value={{ language, setLanguage, paused, setPaused, reducedMotion }}>{children}</Context.Provider>;
}
export function usePreferences() {
  const value = useContext(Context);
  if (!value) throw new Error("PreferencesProvider is required");
  return value;
}
export function useCopy() {
  const { language } = usePreferences();
  return (english: string, hindi: string) => language === "hi" ? hindi : english;
}


