// Other Santas in the same scene. Poses arrive ~10x a second; each avatar eases
// toward its latest pose so movement looks continuous, not steppy.
import { useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { Runtime } from "../../../interface/Game";
import SantaModel from "../Characters/SantaModel";
import { useMotion } from "../Characters/motion";
import { FlyingSleigh } from "./WorldCanvas/Landmarks/Sleigh";
import NameTag from "./WorldCanvas/Villagers/NameTag";

function angleLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function RemoteAvatar({ id, runtime }: { id: string; runtime: RefObject<Runtime> }) {
  const group = useRef<Group>(null);
  const motion = useMotion();
  const [mode, setMode] = useState<"walk" | "fly">("walk");
  const [name, setName] = useState("");

  useFrame((_, delta) => {
    const r = runtime.current.remotes.get(id);
    if (!r || !group.current) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 10);
    const c = r.current;
    const t = r.target;
    c.x += (t.x - c.x) * k;
    c.y += (t.y - c.y) * k;
    c.z += (t.z - c.z) * k;
    c.h = angleLerp(c.h, t.h, k);
    c.s += (t.s - c.s) * k;
    group.current.position.set(c.x, c.y, c.z);
    group.current.rotation.y = c.h;
    motion.current.speed = c.s;
    if (r.mode !== mode) setMode(r.mode);
    if (r.name !== name) setName(r.name);
  });

  return (
    <group ref={group}>
      {mode === "walk" ? <SantaModel motion={motion} sackFill={0.4} /> : <FlyingSleigh />}
      <NameTag name={name} title={mode === "fly" ? "in the sleigh" : "Santa"} height={mode === "fly" ? 4.2 : 3.1} />
    </group>
  );
}

export default function RemotePlayers({ runtime, scene }: { runtime: RefObject<Runtime>; scene: "village" | "city" }) {
  const [ids, setIds] = useState<string[]>([]);
  const key = useRef("");
  useFrame(() => {
    const list = [...runtime.current.remotes.values()].filter((r) => r.scene === scene).map((r) => r.id).sort();
    const next = list.join("|");
    if (next !== key.current) {
      key.current = next;
      setIds(list);
    }
  });
  return (
    <group>
      {ids.map((id) => (
        <RemoteAvatar key={id} id={id} runtime={runtime} />
      ))}
    </group>
  );
}
