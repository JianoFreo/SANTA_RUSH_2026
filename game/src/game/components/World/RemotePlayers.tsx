// Other Santas in the same scene. Poses arrive ~10x a second; each avatar eases
// toward its latest pose so movement looks continuous, not steppy. A player riding
// along in someone's sleigh is drawn sitting in its back seat.
import { useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { Runtime } from "../../../interface/Game";
import type { SantaLook } from "../../../interface/Look";
import SantaModel from "../Characters/SantaModel";
import { useMotion } from "../Characters/motion";
import { FlyingSleigh } from "./WorldCanvas/Landmarks/Sleigh";
import NameTag from "./WorldCanvas/Villagers/NameTag";
import { BACK_SEAT } from "./RideAlong";

function angleLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function RemoteAvatar({
  id,
  runtime,
}: {
  id: string;
  runtime: RefObject<Runtime>;
}) {
  const group = useRef<Group>(null);
  const parked = useRef<Group>(null);
  const motion = useMotion();
  const [mode, setMode] = useState<"walk" | "fly" | "ride">("walk");
  const [name, setName] = useState("");
  const [hostName, setHostName] = useState("");
  const [look, setLook] = useState<SantaLook | undefined>(
    () => runtime.current.remotes.get(id)?.look,
  );

  useFrame((_, delta) => {
    const rt = runtime.current;
    const r = rt.remotes.get(id);
    if (!r || !group.current) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 10);
    const c = r.current;
    const t = r.target;
    c.x += (t.x - c.x) * k;
    c.y += (t.y - c.y) * k;
    c.z += (t.z - c.z) * k;
    c.h = angleLerp(c.h, t.h, k);
    c.s += (t.s - c.s) * k;

    // riding: sit in the back of the host's sleigh (another player's, or ours)
    let at = c;
    if (r.mode === "ride" && r.ride) {
      const host =
        r.ride === rt.selfId
          ? rt.mode === "fly"
            ? {
                x: rt.flight.x,
                y: rt.flight.y,
                z: rt.flight.z,
                h: rt.flight.heading,
              }
            : null
          : rt.remotes.get(r.ride)?.current;
      if (host) {
        at = {
          x: host.x + Math.sin(host.h) * BACK_SEAT.z,
          y: host.y + BACK_SEAT.y,
          z: host.z + Math.cos(host.h) * BACK_SEAT.z,
          h: host.h,
          s: 0,
        };
      }
      const hn =
        r.ride === rt.selfId ? "you" : (rt.remotes.get(r.ride)?.name ?? "");
      if (hn !== hostName) setHostName(hn);
    }
    // on foot in the city: their sleigh waits where they parked it
    if (parked.current) {
      parked.current.visible = !!r.park && r.mode === "walk";
      if (r.park) {
        parked.current.position.set(r.park[0], r.park[1], r.park[2]);
        parked.current.rotation.y = r.park[3];
      }
    }
    group.current.position.set(at.x, at.y, at.z);
    group.current.rotation.y = at.h;
    motion.current.speed = r.mode === "ride" ? 0 : c.s;
    if (r.mode !== mode) setMode(r.mode);
    if (r.name !== name) setName(r.name);
    if (r.look !== look) setLook(r.look);
  });

  return (
    <>
      <group ref={parked} visible={false}>
        <FlyingSleigh empty look={look} />
      </group>
      <group ref={group}>
        {mode === "walk" ? (
          <SantaModel motion={motion} sackFill={0.4} look={look} />
        ) : mode === "ride" ? (
          <SantaModel motion={motion} sackFill={0} seated look={look} />
        ) : (
          <FlyingSleigh look={look} />
        )}
        <NameTag
          name={name}
          title={
            mode === "fly"
              ? "in the sleigh"
              : mode === "ride"
                ? `riding with ${hostName || "a friend"}`
                : "Santa"
          }
          height={mode === "fly" ? 4.2 : mode === "ride" ? 2.4 : 3.1}
        />
      </group>
    </>
  );
}

export default function RemotePlayers({
  runtime,
  scene,
}: {
  runtime: RefObject<Runtime>;
  scene: "village" | "city";
}) {
  const [ids, setIds] = useState<string[]>([]);
  const key = useRef("");
  useFrame(() => {
    const list = [...runtime.current.remotes.values()]
      .filter((r) => r.scene === scene)
      .map((r) => r.id)
      .sort();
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
