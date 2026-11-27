// Cockpit readout: speed, throttle, altitude and what the sleigh is doing
// (rolling, ready to lift off, stalling...). Polls the runtime ref, so the 3D loop
// never re-renders React.
import { useEffect, useState, type RefObject } from "react";
import type { Runtime } from "../../../interface/Game";

import { STALL_SPEED as STALL, TAKEOFF_SPEED as TAKEOFF } from "../World/SleighFlight";

export default function FlightGauge({
  runtime,
  floorAt,
  compact = false,
}: {
  runtime: RefObject<Runtime>;
  floorAt?: (x: number, z: number) => number;
  /** Phones: narrower, so it fits between the flight stick and the throttle. */
  compact?: boolean;
}) {
  const [s, setS] = useState(() => ({ ...runtime.current.flight }));
  useEffect(() => {
    const id = setInterval(() => setS({ ...runtime.current.flight }), 120);
    return () => clearInterval(id);
  }, [runtime]);

  const kmh = Math.round(s.speed * 3.6);
  const altitude = Math.max(0, Math.round(s.y - (floorAt ? floorAt(s.x, s.z) : 0)));
  const status = s.onGround
    ? s.speed < 1
      ? { text: "On the ground · throttle up", tone: "text-text-muted" }
      : s.speed >= TAKEOFF
        ? { text: "Fast enough · pull up", tone: "text-success" }
        : { text: "Rolling · keep the throttle up", tone: "text-text" }
    : s.speed < STALL
      ? { text: "STALL · push the nose down, throttle up", tone: "text-danger" }
      : { text: "Flying", tone: "text-text-muted" };

  return (
    <div className={`panel pointer-events-none flex items-center ${compact ? "gap-2.5 px-3 py-1.5" : "gap-4 px-4 py-2"}`} aria-label="Flight instruments">
      <div className="text-center">
        <div className="font-mono text-lg font-bold tabular-nums leading-none">{kmh}</div>
        <div className="text-[10px] uppercase tracking-wider text-text-muted">km/h</div>
      </div>
      <div className={compact ? "w-14" : "w-20"}>
        <div className="h-2 overflow-hidden rounded-full bg-night-950/70" role="meter" aria-label="Throttle" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.throttle * 100)}>
          <div className="h-full rounded-full bg-accent" style={{ width: `${s.throttle * 100}%` }} />
        </div>
        <div className="mt-0.5 text-center text-[10px] uppercase tracking-wider text-text-muted">throttle</div>
      </div>
      <div className="text-center">
        <div className="font-mono text-lg font-bold tabular-nums leading-none">{altitude}</div>
        <div className="text-[10px] uppercase tracking-wider text-text-muted">m up</div>
      </div>
      <div className={`${compact ? "max-w-28 text-[11px] leading-tight" : "max-w-48 text-xs"} font-semibold ${status.tone}`} aria-live="polite">
        {status.text}
      </div>
    </div>
  );
}
