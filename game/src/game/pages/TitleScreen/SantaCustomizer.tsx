// Dress your Santa: a turning 3D preview, a few ready-made outfits, then any part
// (coat, hat, trousers, trim, boots, beard, skin, eyes) in a swatch or a custom colour.
import { Suspense, useId, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import SantaModel from "../../components/Characters/SantaModel";
import { useMotion } from "../../components/Characters/motion";
import { DEFAULT_LOOK, type SantaLook } from "../../../interface/Look";

type Part = keyof SantaLook;

const OUTFIT = [
  ["#9e1220", "Classic red"],
  ["#c21f32", "Cherry"],
  ["#1f5b3a", "Evergreen"],
  ["#2f8a5c", "Pine"],
  ["#1d3a78", "Midnight blue"],
  ["#3552b8", "Royal blue"],
  ["#5b2a86", "Plum"],
  ["#d65a8a", "Candy pink"],
  ["#c99a2e", "Gold"],
  ["#1c1c22", "Black"],
  ["#e9e6df", "Snow white"],
] as const;

const SWATCHES: Record<Part, ReadonlyArray<readonly [string, string]>> = {
  coat: OUTFIT,
  hat: OUTFIT,
  pants: OUTFIT,
  trim: [
    ["#f6f3ec", "White fur"],
    ["#e8d7a8", "Cream"],
    ["#d9b24a", "Gold"],
    ["#9fd3ff", "Ice blue"],
    ["#c9c9cf", "Silver"],
    ["#2a2a2e", "Black"],
  ],
  boots: [
    ["#1b1411", "Black leather"],
    ["#5a3a22", "Brown"],
    ["#7a1420", "Oxblood"],
    ["#2b2f3a", "Slate"],
    ["#d9b24a", "Gold"],
    ["#e9e6df", "White"],
  ],
  beard: [
    ["#f1eee8", "Snowy"],
    ["#d8d2c6", "Silver"],
    ["#8c8780", "Grey"],
    ["#c25a2a", "Ginger"],
    ["#6b4a2b", "Brown"],
    ["#2a1f18", "Black"],
  ],
  skin: [
    ["#f6d2b8", "Fair"],
    ["#efbd98", "Light"],
    ["#d9a074", "Medium"],
    ["#b97b4e", "Tan"],
    ["#8d5634", "Brown"],
    ["#5e3a24", "Deep"],
  ],
  eyes: [
    ["#4f7ca8", "Blue"],
    ["#3f6b4a", "Green"],
    ["#7a8a99", "Grey"],
    ["#8a5a2b", "Hazel"],
    ["#5a3a22", "Brown"],
    ["#2a1f18", "Dark"],
  ],
};

const PARTS: Array<[Part, string]> = [
  ["coat", "Coat"],
  ["hat", "Hat"],
  ["pants", "Trousers"],
  ["trim", "Trim"],
  ["boots", "Boots"],
  ["beard", "Beard"],
  ["skin", "Skin"],
  ["eyes", "Eyes"],
];

const PRESETS: Array<[string, SantaLook]> = [
  ["Classic", DEFAULT_LOOK],
  ["Frost", { ...DEFAULT_LOOK, coat: "#1d3a78", hat: "#1d3a78", pants: "#1d3a78", trim: "#9fd3ff", boots: "#2b2f3a", beard: "#d8d2c6" }],
  ["Evergreen", { ...DEFAULT_LOOK, coat: "#1f5b3a", hat: "#1f5b3a", pants: "#5a3a22", trim: "#e8d7a8", boots: "#5a3a22", beard: "#c25a2a", eyes: "#3f6b4a" }],
  ["Midnight", { ...DEFAULT_LOOK, coat: "#1c1c22", hat: "#1c1c22", pants: "#1c1c22", trim: "#d9b24a", boots: "#1b1411", beard: "#2a1f18", skin: "#8d5634", eyes: "#5a3a22" }],
  ["Candy", { ...DEFAULT_LOOK, coat: "#d65a8a", hat: "#e9e6df", pants: "#d65a8a", trim: "#f6f3ec", boots: "#7a1420" }],
];

const same = (a: SantaLook, b: SantaLook) => (Object.keys(a) as Part[]).every((k) => a[k] === b[k]);

function Turntable({ look }: { look: SantaLook }) {
  const group = useRef<Group>(null);
  const motion = useMotion();
  const dragging = useRef<{ x: number; spin: number } | null>(null);
  const spin = useRef(0.35);
  useFrame((_, dt) => {
    if (!group.current) return;
    if (!dragging.current) spin.current += dt * 0.45;
    group.current.rotation.y = spin.current;
  });
  return (
    <group
      ref={group}
      onPointerDown={(e) => {
        dragging.current = { x: e.clientX, spin: spin.current };
        (e.target as Element | null)?.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (dragging.current) spin.current = dragging.current.spin + (e.clientX - dragging.current.x) * 0.012;
      }}
      onPointerUp={() => (dragging.current = null)}
      onPointerLeave={() => (dragging.current = null)}
    >
      <SantaModel motion={motion} sackFill={0.3} look={look} />
    </group>
  );
}

export function SantaPreview({ look }: { look: SantaLook }) {
  return (
    <div className="h-56 overflow-hidden rounded-lg border border-line bg-night-950/70" role="img" aria-label="Preview of your Santa">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 1.75, 5.2], fov: 34 }} onCreated={({ camera }) => camera.lookAt(0, 1.35, 0)}>
        <hemisphereLight args={["#cfdcf2", "#16244a", 0.9]} />
        <directionalLight position={[2.5, 4, 3.5]} intensity={2.4} color="#fff1dc" />
        <directionalLight position={[-3, 2, -2]} intensity={0.9} color="#9fb3d6" />
        <pointLight position={[0, 1.8, 2.2]} intensity={3} distance={6} color="#ffd88a" />
        <Suspense fallback={null}>
          <Turntable look={look} />
        </Suspense>
      </Canvas>
    </div>
  );
}

interface Props {
  value: SantaLook;
  onChange: (look: SantaLook) => void;
}

export default function SantaCustomizer({ value, onChange }: Props) {
  const [part, setPart] = useState<Part>("coat");
  const id = useId();
  const partLabel = PARTS.find(([p]) => p === part)![1];
  const swatches = SWATCHES[part];
  const custom = !swatches.some(([hex]) => hex === value[part]);

  return (
    <div className="flex flex-col gap-3">
      <SantaPreview look={value} />

      <div>
        <div className="mb-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-text-muted">Outfits</div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map(([name, look]) => (
            <button
              key={name}
              type="button"
              aria-pressed={same(value, look)}
              onClick={() => onChange(look)}
              className={`flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition ${
                same(value, look) ? "border-accent bg-surface-raised text-text" : "border-line text-text-muted hover:text-text"
              }`}
            >
              <span aria-hidden className="h-3 w-3 rounded-full border border-line" style={{ background: look.coat }} />
              {name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div id={`${id}-parts`} className="mb-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-text-muted">
          Customize
        </div>
        <div role="tablist" aria-labelledby={`${id}-parts`} className="grid grid-cols-4 gap-1">
          {PARTS.map(([p, label]) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={part === p}
              aria-controls={`${id}-swatches`}
              onClick={() => setPart(p)}
              className={`flex min-h-9 items-center justify-center gap-1.5 rounded-md px-1 text-xs font-semibold transition ${
                part === p ? "bg-surface-raised text-text ring-1 ring-accent" : "text-text-muted hover:text-text"
              }`}
            >
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full border border-line" style={{ background: value[p] }} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div id={`${id}-swatches`} role="tabpanel" aria-label={`${partLabel} colour`} className="flex flex-wrap items-center gap-2">
        {swatches.map(([hex, name]) => (
          <button
            key={hex}
            type="button"
            aria-label={`${partLabel}: ${name}`}
            aria-pressed={value[part] === hex}
            title={name}
            onClick={() => onChange({ ...value, [part]: hex })}
            className={`h-9 w-9 rounded-full border-2 transition ${value[part] === hex ? "scale-110 border-accent" : "border-line hover:scale-105"}`}
            style={{ background: hex }}
          />
        ))}
        <label
          className={`relative flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 text-xs font-semibold ${
            custom ? "border-accent text-text" : "border-line text-text-muted hover:text-text"
          }`}
        >
          <span aria-hidden className="h-4 w-4 rounded-full border border-line" style={{ background: value[part] }} />
          Custom
          <input
            type="color"
            value={value[part]}
            onChange={(e) => onChange({ ...value, [part]: e.target.value.toLowerCase() })}
            aria-label={`${partLabel}: custom colour`}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}
