// Heads-up display for a delivery night: what's left in the sack, the night clock,
// busts, the chimney prompt and a top-down map of the rooftops and searchlights.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Runtime, Toast } from "../../../interface/Game";
import type { City, CityHouse, CityRun } from "../../../interface/World";
import { kidsAwake, SPOT_RADIUS, towerSpot } from "../../../utils/city";
import Toasts from "./Hud/Toasts";
import FlightGauge from "./FlightGauge";
import FullscreenButton from "./FullscreenButton";

interface Props {
  city: City;
  /** null = free flight (no gifts): sightseeing only. */
  run: CityRun | null;
  runtime: RefObject<Runtime>;

  bustFlash: number;
  toasts: Toast[];
  /** The E action: drop a gift, climb out, deliver on foot, or board. */
  onAction: () => void;
  /** On foot (landed and climbed out). */
  walking?: boolean;
  /** On foot beside an undelivered chimney. */
  nearChimney?: CityHouse | null;
  /** On foot beside the parked sleigh. */
  nearSleigh?: boolean;
  /** Phones: touch controls carry Drop; keep the bottom clear for them. */
  isPhone?: boolean;
  onEnd: () => void;
}

function CityMap({
  city,
  run,
  runtime,
}: {
  city: City;
  run: CityRun | null;
  runtime: RefObject<Runtime>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const SIZE = 180;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = SIZE * dpr;
    el.height = SIZE * dpr;
    const g = el.getContext("2d")!;
    const span = city.size + 40;
    const toMap = (x: number, z: number) =>
      [((x + span / 2) / span) * SIZE, ((z + span / 2) / span) * SIZE] as const;
    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 80) return;
      last = now;
      const t = Date.now() / 1000 + runtime.current.serverOffset;
      const delivered = new Set(runRef.current?.delivered_houses ?? []);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = "rgba(10,21,48,0.9)";
      g.fillRect(0, 0, SIZE, SIZE);
      for (const h of city.houses) {
        const [x, z] = toMap(h.x, h.z);
        g.fillStyle = delivered.has(h.house_id)
          ? "#5fd39a"
          : kidsAwake(h, t)
            ? "#ffcf7a"
            : "rgba(207,220,242,0.45)";
        g.fillRect(x - 2.5, z - 2.5, 5, 5);
      }
      for (const tw of city.towers) {
        const s = towerSpot(tw, t);
        const [x, z] = toMap(s.x, s.z);
        g.fillStyle = "rgba(255,90,100,0.35)";
        g.beginPath();
        g.arc(x, z, (SPOT_RADIUS / span) * SIZE * 1.6, 0, Math.PI * 2);
        g.fill();
        const [tx, tz] = toMap(tw.x, tw.z);
        g.fillStyle = "#ef5a6a";
        g.fillRect(tx - 2, tz - 2, 4, 4);
      }
      const p = runtime.current.player;
      const [px, pz] = toMap(p.x, p.z);
      g.save();
      g.translate(px, pz);
      g.rotate(Math.PI - p.heading);
      g.fillStyle = "#fff";
      g.beginPath();
      g.moveTo(0, -6);
      g.lineTo(4, 4);
      g.lineTo(-4, 4);
      g.closePath();
      g.fill();
      g.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [city, runtime]);
  return (
    <canvas
      ref={canvas}
      className="rounded-xl"
      style={{ width: 180, height: 180 }}
      role="img"
      aria-label="City map: gold windows are awake, green houses are delivered, red circles are searchlights"
    />
  );
}

function Prompt({ onClick, tone = "accent", children }: { onClick: () => void; tone?: "accent" | "danger"; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`panel pointer-events-auto flex items-center gap-3 px-4 py-2 text-sm ${tone === "danger" ? "border-danger/70" : "border-accent/70"}`}
    >
      <span className="keycap">E</span>
      {children}
    </button>
  );
}

function BottomBar({
  runtime,
  run,
  now,
  isPhone,
  walking,
  nearChimney,
  nearSleigh,
  onAction,
}: {
  runtime: RefObject<Runtime>;
  run: CityRun | null;
  now: number;
  isPhone: boolean;
  walking: boolean;
  nearChimney: CityHouse | null;
  nearSleigh: boolean;
  onAction: () => void;
}) {
  const f = runtime.current.flight;
  const stopped = f.onGround && f.speed <= 3;
  let prompt: ReactNode = null;
  if (walking) {
    if (nearChimney && run) {
      const awake = kidsAwake(nearChimney, now / 1000 + runtime.current.serverOffset);
      prompt = awake ? (
        <Prompt onClick={onAction} tone="danger">
          <span className="font-bold text-danger">The lights are on in there. Wait for them to go out, or you'll be busted!</span>
        </Prompt>
      ) : (
        <Prompt onClick={onAction}>
          Drop a gift down this chimney <span className="text-text-muted">({nearChimney.house_id})</span>
        </Prompt>
      );
    } else if (nearSleigh) {
      prompt = <Prompt onClick={onAction}>Climb back into the sleigh</Prompt>;
    } else if (!isPhone) {
      prompt = (
        <div className="panel px-4 py-1.5 text-xs text-text-muted">
          {run ? "Walk up beside a gold-marked chimney · " : ""}WASD walk · Shift run · Space hop · walk into a ladder and W to climb · back to the sleigh to fly
        </div>
      );
    }
  } else if (stopped) {
    prompt = <Prompt onClick={onAction}>Climb out and walk</Prompt>;
  } else if (run && !isPhone) {
    prompt = (
      <Prompt onClick={onAction}>
        Drop a gift <span className="text-text-muted">(green ring = chimney)</span>
      </Prompt>
    );
  } else if (!run && !isPhone) {
    prompt = <div className="panel px-4 py-1.5 text-xs text-text-muted">Mouse or A/D bank · Space/Shift throttle · W/S pitch · land and stop, E to walk</div>;
  }
  return (
    <div className="absolute inset-x-0 bottom-6 flex flex-col items-center gap-2">
      {!walking && <FlightGauge runtime={runtime} compact={isPhone} />}
      {prompt}
    </div>
  );
}

export default function CityHud({
  city,
  run,
  runtime,
  bustFlash,
  toasts,
  onAction,
  onEnd,
  isPhone = false,
  walking = false,
  nearChimney = null,
  nearSleigh = false,
}: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  if (!run) {
    // free flight: sightseeing over the rooftops, nothing to deliver
    return (
      <div className="pointer-events-none absolute inset-0 p-4">
        <div className="flex items-start justify-between gap-4">
          <section
            className="panel pointer-events-auto w-72 px-4 py-3"
            aria-label="Free flight"
          >
            <h2 className="font-display text-lg font-bold">{city.name}</h2>
            <p className="mt-1 text-sm text-accent">Free flight</p>
            <p className="mt-1 text-xs leading-snug text-text-muted">
              Your sack is empty, so there is nothing to deliver tonight.
              Explore, land on the runway or a flat roof and walk around, then
              fly through the portal in the northern sky to go home.
            </p>
            <button
              type="button"
              onClick={onEnd}
              className="mt-3 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-night-950 hover:bg-accent-strong"
            >
              Skip: fly home now
            </button>
          </section>
          <div className="flex items-start gap-2">
            <FullscreenButton isPhone={isPhone} />
            <CityMap city={city} run={null} runtime={runtime} />
          </div>
        </div>
        <Toasts toasts={toasts} />
        <BottomBar runtime={runtime} run={null} now={now} isPhone={isPhone} walking={walking} nearChimney={null} nearSleigh={nearSleigh} onAction={onAction} />
      </div>
    );
  }

  const elapsed = (now - Date.parse(run.started_at)) / 1000;
  const left = Math.max(0, city.night_seconds - elapsed);
  const mm = Math.floor(left / 60);
  const ss = String(Math.floor(left % 60)).padStart(2, "0");
  const sack = run.gifts_taken - run.delivered;

  return (
    <div className="pointer-events-none absolute inset-0 p-4">
      {/* red flash when spotted */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: bustFlash,
          background:
            "radial-gradient(circle, transparent 40%, rgba(239,90,106,0.55))",
        }}
        aria-hidden
      />
      <div className="flex items-start justify-between gap-4">
        <section
          className="panel pointer-events-auto w-72 px-4 py-3"
          aria-label="Tonight"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold">{city.name}</h2>
            <span
              className={`font-mono text-lg font-bold tabular-nums ${left < 30 ? "text-danger" : "text-text"}`}
            >
              {mm}:{ss}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-night-950/50 py-1.5">
              <div className="text-xl font-bold tabular-nums text-accent">
                {sack}
              </div>
              <div className="text-[11px] text-text-muted">in the sack</div>
            </div>
            <div className="rounded-lg bg-night-950/50 py-1.5">
              <div className="text-xl font-bold tabular-nums text-success">
                {run.delivered}
              </div>
              <div className="text-[11px] text-text-muted">delivered</div>
            </div>
            <div className="rounded-lg bg-night-950/50 py-1.5">
              <div className="text-xl font-bold tabular-nums text-danger">
                {run.busted}/{city.max_busts}
              </div>
              <div className="text-[11px] text-text-muted">busted</div>
            </div>
          </div>
          <p className="mt-2 text-xs leading-snug text-text-muted">
            Drop gifts from the air (E: the ring turns green over a chimney), or
            land on a roof, climb out and drop one in by hand. Never pick a
            house with lit windows, and keep out of the searchlights. The portal
            home is in the northern sky.
          </p>
          <button
            type="button"
            onClick={onEnd}
            className="mt-2 text-xs text-text-muted underline-offset-2 hover:text-text hover:underline"
          >
            End the night and fly home
          </button>
        </section>
        <div className="flex items-start gap-2">
          <FullscreenButton isPhone={isPhone} />
          <CityMap city={city} run={run} runtime={runtime} />
        </div>
      </div>

      <Toasts toasts={toasts} />

      <BottomBar
        runtime={runtime}
        run={run}
        now={now}
        isPhone={isPhone}
        walking={walking}
        nearChimney={nearChimney}
        nearSleigh={nearSleigh}
        onAction={onAction}
      />
    </div>
  );
}
