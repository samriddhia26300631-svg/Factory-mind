"use client";
import { Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useCopy, usePreferences } from "./preferences";

export function ReadAloud({ text }: { text: string }) {
  const { language } = usePreferences();
  const t = useCopy();
  const [speaking, setSpeaking] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => () => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }, [language]);
  function read() {
    if (!("speechSynthesis" in window)) { setMessage(t("Read-aloud is unavailable in this browser. Please use the text instructions.", "इस ब्राउज़र में आवाज़ उपलब्ध नहीं है। कृपया लिखित निर्देश पढ़ें।")); return; }
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = 0.9;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => { setSpeaking(false); setMessage(t("Audio could not play. The instructions remain available as text.", "आवाज़ नहीं चल सकी। लिखित निर्देश उपलब्ध हैं।")); };
    setMessage("");
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }
  return <div className="read-aloud"><button className="text-button" onClick={read}>{speaking ? <Square size={17} /> : <Volume2 size={19} />}{speaking ? t("Stop reading", "पढ़ना रोकें") : t("Listen to this", "सुनें")}</button>{message && <p role="status" className="small-note">{message}</p>}</div>;
}

