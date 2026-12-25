"use client";

import { useEffect, useState } from "react";

type Status = "checking" | "connected" | "unavailable";

export function ApiStatus() {
  const [status, setStatus] = useState<Status>("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 5000);
    async function check() {
      try {
        const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");
        const response = await fetch(`${base}/api/v1/health`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Health check failed");
        const data: unknown = await response.json();
        if (typeof data !== "object" || data === null || !("status" in data) || data.status !== "ok" || !("service" in data) || data.service !== "factorymind-api" || !("simulation_only" in data) || data.simulation_only !== true) throw new Error("Unexpected health response");
        if (active) setStatus("connected");
      } catch {
        if (active) setStatus("unavailable");
      } finally { clearTimeout(timeout); }
    }
    void check();
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  return <div className="api-status">
    <p role="status" aria-live="polite">
      {status === "checking" && "Checking API connection…"}
      {status === "connected" && "✓ Backend connected"}
      {status === "unavailable" && "○ Backend unavailable"}
    </p>
    {status === "unavailable" && <button type="button" onClick={() => { setStatus("checking"); setAttempt((value) => value + 1); }}>Retry connection</button>}
  </div>;
}
