// On-screen controls for phones (landscape). They feed the same input channel as the
// keyboard and mouse. Walking: the joystick holds W/A/S/D (Shift to run when pushed all
// the way). Flying: the joystick is an analog flight stick (bank and pitch), a lever
// sets the throttle and stays where you leave it, and a drag on the right side moves
// the aim ring the sleigh steers toward.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import type { Runtime } from "../../../interface/Game";
import { addLook, flightStick, heldKeys, tapKey } from "../../../lib/input";

interface Props {
  runtime: RefObject<Runtime>;
  /** walk: hop/run/talk; fly: stick, throttle (+ drop a gift in the city). */
  mode: "walk" | "fly";
  /** Show the "drop gift" button (city). */
  canDrop?: boolean;
  /** Show the "land" button (flying over the village). */
  canLand?: boolean;
}

const DEAD = 0.32;
const RADIUS = 56;

function Joystick({ mode }: { mode: "walk" | "fly" }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const origin = useRef<{ x: number; y: number; id: number } | null>(null);
  const held = useRef(new Set<string>());

  const apply = (nx: number, ny: number) => {
    const want = new Set<string>();
    if (mode === "fly") {
      // analog flight stick: up = nose up, sideways = bank, small dead zone, soft centre
      const curve = (v: number) => (Math.abs(v) < 0.12 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.12) / 0.88) ** 1.4);
      flightStick.bank = -curve(nx);
      flightStick.pitch = -curve(ny);
    } else {
      if (ny < -DEAD) want.add("KeyW");
      if (ny > DEAD) want.add("KeyS");
      if (nx < -DEAD) want.add("KeyA");
      if (nx > DEAD) want.add("KeyD");
      if (Math.hypot(nx, ny) > 0.92) want.add("ShiftLeft");
    }
    for (const k of held.current) if (!want.has(k)) heldKeys.delete(k);
    for (const k of want) heldKeys.add(k);
    held.current = want;
  };

  const release = () => {
    origin.current = null;
    setKnob({ x: 0, y: 0 });
    apply(0, 0);
    flightStick.bank = 0;
    flightStick.pitch = 0;
  };
  // switching between walking and flying (or leaving) lets go of everything
  useEffect(
    () => () => {
      flightStick.bank = 0;
      flightStick.pitch = 0;
      for (const k of held.current) heldKeys.delete(k);
      held.current = new Set();
    },
    [mode],
  );

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2, id: e.pointerId };
    onMove(e);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const o = origin.current;
    if (!o || o.id !== e.pointerId) return;
    let dx = e.clientX - o.x;
    let dy = e.clientY - o.y;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    setKnob({ x: dx, y: dy });
    apply(dx / RADIUS, dy / RADIUS);
  };

  return (
    <div
      className="pointer-events-auto absolute bottom-6 left-6 h-36 w-36 touch-none rounded-full border border-line bg-surface/60 backdrop-blur-sm"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={release}
      onPointerCancel={release}
      role="application"
      aria-label={mode === "walk" ? "Move joystick. Push all the way to run." : "Flight stick: up to climb, down to dive, sideways to bank."}
    >
      <div
        className="absolute left-1/2 top-1/2 h-16 w-16 rounded-full border-2 border-frost-200/60 bg-frost-200/25 shadow-lg"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}

function HoldButton({ code, label, children }: { code: string; label: string; children: ReactNode }) {
  const [down, setDown] = useState(false);
  const press = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    heldKeys.add(code);
    setDown(true);
  };
  const lift = () => {
    heldKeys.delete(code);
    setDown(false);
  };
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={press}
      onPointerUp={lift}
      onPointerCancel={lift}
      onContextMenu={(e) => e.preventDefault()}
      className={`pointer-events-auto flex h-16 w-16 touch-none select-none items-center justify-center rounded-full border text-xs font-bold shadow-lg backdrop-blur-sm ${
        down ? "border-accent bg-accent/40 text-text" : "border-line bg-surface/70 text-text"
      }`}
    >
      {children}
    </button>
  );
}

function TapButton({ label, onTap, accent, children }: { label: string; onTap: () => void; accent?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        onTap();
      }}
      className={`pointer-events-auto flex h-16 w-16 touch-none select-none items-center justify-center rounded-full border text-xs font-bold shadow-lg backdrop-blur-sm ${
        accent ? "border-accent bg-accent/80 text-night-950" : "border-line bg-surface/70 text-text"
      }`}
    >
      {children}
    </button>
  );
}

/** Throttle lever: drag up for more power. It stays where you leave it. */
function ThrottleLever({ runtime }: { runtime: RefObject<Runtime> }) {
  const [value, setValue] = useState(() => runtime.current.flight.throttle);
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);

  // follow the real throttle (portal exits and crash restarts reset it)
  useEffect(() => {
    const id = setInterval(() => {
      if (dragging.current === null) setValue(runtime.current.flight.throttle);
    }, 120);
    return () => clearInterval(id);
  }, [runtime]);

  const set = (clientY: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return;
    const v = Math.max(0, Math.min(1, (r.bottom - clientY) / r.height));
    const snapped = v < 0.05 ? 0 : v > 0.95 ? 1 : v;
    runtime.current.flight.throttle = snapped;
    setValue(snapped);
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        ref={track}
        role="slider"
        aria-label="Throttle. Drag up for more power; all the way down brakes on the ground."
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        className="pointer-events-auto relative h-36 w-14 touch-none rounded-2xl border border-line bg-surface/60 backdrop-blur-sm"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragging.current = e.pointerId;
          set(e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragging.current === e.pointerId) set(e.clientY);
        }}
        onPointerUp={() => (dragging.current = null)}
        onPointerCancel={() => (dragging.current = null)}
      >
        <div className="absolute inset-x-2 bottom-2 rounded-xl bg-accent/45" style={{ height: `calc(${value} * (100% - 1rem))` }} />
        <div
          className="absolute inset-x-1 h-5 rounded-lg border-2 border-frost-200/70 bg-frost-200/40 shadow-lg"
          style={{ bottom: `calc(${value} * (100% - 1.25rem))` }}
        />
      </div>
      <span className="text-[10px] font-bold uppercase tracking-wider text-text drop-shadow">Throttle</span>
    </div>
  );
}

/** Drag anywhere on the right side of the screen to look / steer. */
function LookPad() {
  const last = useRef<{ x: number; y: number; id: number } | null>(null);
  return (
    <div
      className="pointer-events-auto absolute bottom-0 right-0 top-24 w-[55%] touch-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
      }}
      onPointerMove={(e) => {
        const l = last.current;
        if (!l || l.id !== e.pointerId) return;
        addLook((e.clientX - l.x) * 1.8, (e.clientY - l.y) * 1.8);
        last.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
      }}
      onPointerUp={() => (last.current = null)}
      onPointerCancel={() => (last.current = null)}
      aria-hidden
    />
  );
}

export default function TouchControls({ runtime, mode, canDrop, canLand }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <LookPad />
      <Joystick mode={mode} />
      <div className="absolute bottom-6 right-6 flex items-end gap-3">
        {mode === "walk" ? (
          <>
            <HoldButton code="Space" label="Hop">
              Hop
            </HoldButton>
            <TapButton label="Talk or use" onTap={() => tapKey("KeyE", "e")} accent>
              Use
            </TapButton>
          </>
        ) : (
          <>
            {canLand && (
              <TapButton label="Get out of the sleigh (once stopped)" onTap={() => tapKey("KeyE", "e")} accent>
                Get out
              </TapButton>
            )}
            {canDrop && (
              <TapButton label="Drop a gift" onTap={() => tapKey("KeyE", "e")} accent>
                Drop
              </TapButton>
            )}
            <ThrottleLever runtime={runtime} />
          </>
        )}
      </div>
    </div>
  );
}
