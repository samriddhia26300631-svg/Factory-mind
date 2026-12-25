import type { Metadata } from "next";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/manrope/latin-800.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-500.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
import "@fontsource/noto-sans-devanagari/devanagari-700.css";
import "./globals.css";
import "./experience.css";
import { FactorySceneProvider } from "@/components/factory/shared-scene";
import { PreferencesProvider } from "@/components/site/preferences";

export const metadata: Metadata = {
  title: "FactoryMind — Factories that think. People who thrive.",
  description: "Human-centred industrial intelligence. Explore an illustrative factory recovery story with FactoryMind.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><PreferencesProvider><FactorySceneProvider>{children}</FactorySceneProvider></PreferencesProvider></body></html>;
}




