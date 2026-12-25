"use client";

import dynamic from "next/dynamic";
import { Component, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { CinematicClock } from "./cinematic-motion";
import type { DemoStage, FactorySceneProps, SceneMode } from "./factory-data";
import { usePreferences } from "../site/preferences";

const Renderer = dynamic(() => import("./factory-scene"), { ssr: false });
type Request = { cinematic?: CinematicClock; statuses?: Record<string, string>; simulationPaused?: boolean; stage: DemoStage; selected: string; onSelect: (id: string) => void; mode: SceneMode; zoom: number; reset: number };
type Surface = { id: string; element: HTMLDivElement; request: Request };
type Registry = { register: (surface: Surface) => () => void; activeId: string | null; failed: boolean; ready: boolean; failureReason: string | null; retry: () => void };
const Context = createContext<Registry | null>(null);

class RendererBoundary extends Component<{ children: ReactNode; onFailure: (error?: Error) => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { this.props.onFailure(error); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** A single retained WebGL canvas is positioned over the most visible factory surface.
 * All other surfaces keep their SVG fallback. Scrolling never mounts competing contexts. */
export function FactorySceneProvider({ children }: { children: ReactNode }) {
  const { paused, reducedMotion } = usePreferences();
  const surfaces = useRef(new Map<string, Surface>());
  const host = useRef<HTMLDivElement>(null);
  const pendingFrame = useRef(0);
  const scheduleRef = useRef<() => void>(() => {});
  const [active, setActive] = useState<Surface | null>(null);
  const [lastRequest, setLastRequest] = useState<Request | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);
  const [tabVisible, setTabVisible] = useState(true);
  const markFailure = useCallback((error?: Error) => { setFailed(true); setReady(false); setFailureReason(error?.message ?? "WebGL context unavailable or lost. Check chrome://gpu for browser/driver status; no graphics settings were changed."); }, []);
  const markReady = useCallback(() => setReady(true), []);
  const retry = useCallback(() => { setFailed(false); setReady(false); setFailureReason(null); setRetryVersion((value) => value + 1); }, []);
  const register = useCallback((surface: Surface) => {
    surfaces.current.set(surface.id, surface);
    scheduleRef.current();
    return () => { surfaces.current.delete(surface.id); scheduleRef.current(); };
  }, []);

  useEffect(() => {
    const update = () => {
      pendingFrame.current = 0;
      let winner: Surface | null = null;
      let bestArea = 0;
      for (const surface of surfaces.current.values()) {
        const rect = surface.element.getBoundingClientRect();
        const visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 90));
        const visibleWidth = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
        const area = visibleHeight >= 40 ? visibleHeight * visibleWidth : 0;
        if (area > bestArea) { bestArea = area; winner = surface; }
        surface.element.dataset.rendering = "false";
      }
      if (winner && host.current && !reducedMotion && !failed && tabVisible) {
        const rect = winner.element.getBoundingClientRect();
        Object.assign(host.current.style, {
          left: `${rect.left + window.scrollX}px`, top: `${rect.top + window.scrollY}px`,
          width: `${rect.width}px`, height: `${rect.height}px`, visibility: ready ? "visible" : "hidden",
        });
        winner.element.dataset.rendering = ready ? "true" : "false";
        setLastRequest((previous) => previous === winner?.request ? previous : winner?.request ?? previous);
      } else if (host.current) Object.assign(host.current.style, { visibility: "hidden", width: "0px", height: "0px", left: "0px", top: "0px" });
      setActive((previous) => previous?.id === winner?.id && previous?.request === winner?.request ? previous : winner);
    };
    const schedule = () => { if (!pendingFrame.current) pendingFrame.current = requestAnimationFrame(update); };
    scheduleRef.current = schedule;
    const visibility = () => { setTabVisible(!document.hidden); schedule(); };
    const resize = new ResizeObserver(schedule);
    if (document.body) resize.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", visibility);
    schedule();
    return () => {
      cancelAnimationFrame(pendingFrame.current); pendingFrame.current = 0; resize.disconnect();
      window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", visibility);
      scheduleRef.current = () => {};
    };
  }, [ready, failed, reducedMotion, tabVisible]);

  const registry = useMemo(() => ({ register, activeId: active?.id ?? null, ready, failed, failureReason, retry }), [register, active?.id, ready, failed, failureReason, retry]);
  const request: FactorySceneProps | null = lastRequest ? { ...lastRequest, paused: lastRequest.simulationPaused || paused || reducedMotion || !active || !tabVisible, onUnavailable: markFailure, onReady: markReady } : null;
  return <Context.Provider value={registry}>{children}
    <div ref={host} className="shared-factory-renderer" aria-hidden="true">
      {request && !failed && !reducedMotion && <RendererBoundary key={retryVersion} onFailure={markFailure}><Renderer {...request} /></RendererBoundary>}
    </div>
  </Context.Provider>;
}

export function useFactoryRenderer() {
  const value = useContext(Context);
  if (!value) throw new Error("FactorySceneProvider is required");
  return value;
}
export function FactorySurface({ children, stage = "normal", selected, onSelect, mode = "overview", zoom = 1, reset = 0, enabled = true, statuses, simulationPaused, cinematic }: Request & { children: ReactNode; enabled?: boolean }) {
  const id = useId();
  const element = useRef<HTMLDivElement>(null);
  const { register } = useFactoryRenderer();
  const request = useMemo(() => ({ stage, selected, onSelect, mode, zoom, reset, statuses, simulationPaused, cinematic }), [stage, selected, onSelect, mode, zoom, reset, statuses, simulationPaused, cinematic]);
  useEffect(() => {
    if (!element.current || !enabled) return;
    return register({ id, element: element.current, request });
  }, [id, register, request, enabled]);
  return <div className="factory-surface" ref={element}>{children}</div>;
}





