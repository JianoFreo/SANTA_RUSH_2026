import { Html } from "@react-three/drei";

/** Name + role above a villager. Only mounted while Santa is nearby, so the DOM stays small. */
export default function NameTag({ name, title, height }: { name: string; title: string; height: number }) {
  return (
    <Html position={[0, height, 0]} center distanceFactor={14} zIndexRange={[10, 0]} pointerEvents="none">
      <div className="pointer-events-none whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1 text-center shadow-lg">
        <div className="font-display text-[15px] font-bold leading-tight text-accent">{name}</div>
        <div className="text-[11px] leading-tight text-text-muted">{title}</div>
      </div>
    </Html>
  );
}
