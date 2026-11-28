import { Suspense } from "react";
import GltfCharacter from "./models/GltfCharacter";
import { useModelPresent } from "./models/availability";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { MotionRef } from "./motion";
import Sculpt from "./sculpt/Sculpt";
import Eyes from "./Eyes";
import type { SantaLook } from "../../../interface/Look";
import { useMyLook } from "../../myLook";

interface Props {
  motion: MotionRef;
  /** 0..1, how full the sack is. */
  sackFill: number;
  seated?: boolean;
  /** Outfit colours; defaults to this player's own look. */
  look?: SantaLook;
}

/** Per-piece region tints: the sculpt is white, the look's colours multiply in. */
function useSantaTints(look: SantaLook) {
  return useMemo(
    () => ({
      torso: { velvet: look.coat, fur: look.trim, leather: look.boots },
      arm: { velvet: look.coat, fur: look.trim, leather: look.boots },
      leg: { velvet: look.pants, fur: look.trim, leather: look.boots },
      head: { velvet: look.hat, fur: look.trim, hair: look.beard, skin: look.skin },
    }),
    [look],
  );
}

/**
 * Where the sack hangs: a pivot just inside Santa's back, tilted so the sack presses
 * flat against him and the tied neck leans in behind his head, over the left shoulder
 * (the hat's pompom flops to the right). It sinks a little into the coat on purpose,
 * so there is never a gap between them.
 */
const SACK_POS: [number, number, number] = [-0.05, 1.22, -0.4];
const SACK_TILT: [number, number, number] = [0.42, 0, 0.22];
/** The sack's centre sits behind the pivot (in sack units, so it stays against the back as it grows). */
const SACK_OFFSET: [number, number, number] = [0, 0, -0.5];
/** Big even when nearly empty, and properly heavy when full. */
const sackScale = (fill: number) => 0.78 + fill * 0.32;

/** Uses public/models/santa.glb when present, else the procedural sculpt. */
export default function SantaModel(props: Props) {
  const real = useModelPresent("santa");
  const fallback = <SculptedSanta {...props} />;
  if (!real) return fallback;
  return (
    <Suspense fallback={fallback}>
      <GltfCharacter slot="santa" motion={props.motion} />
      {!props.seated && (
        <group position={SACK_POS} rotation={SACK_TILT} scale={sackScale(props.sackFill)}>
          <Sculpt id="santaSack" position={SACK_OFFSET} />
        </group>
      )}
    </Suspense>
  );
}

/** Procedural fallback: a sculpted torso, head, arms and legs. */
function SculptedSanta({ motion, sackFill, seated = false, look: given }: Props) {
  const mine = useMyLook();
  const look = given ?? mine;
  const tint = useSantaTints(look);
  const body = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);
  const sack = useRef<Group>(null);

  useFrame((state, dt) => {
    const mo = motion.current;
    const t = state.clock.elapsedTime;
    const sw = Math.min(1.4, mo.speed / 6);
    const phase = t * (mo.speed > 9 ? 13 : 9.5);
    const legSwing = seated ? 0 : Math.sin(phase) * 0.7 * sw;
    if (legL.current && legR.current) {
      legL.current.rotation.x = seated ? -1.4 : mo.airborne ? -0.5 : legSwing;
      legR.current.rotation.x = seated ? -1.4 : mo.airborne ? 0.3 : -legSwing;
    }
    if (armL.current && armR.current) {
      const lift = mo.airborne ? -2.4 : seated ? -0.9 : 0;
      // at rest one hand drifts forward onto the belly, the other hangs back a touch
      const rest = 1 - Math.min(1, sw);
      armL.current.rotation.x = lift - Math.sin(phase) * 0.6 * sw + (mo.talking ? Math.sin(t * 3) * 0.1 : 0) - 0.35 * rest;
      armL.current.rotation.z = -0.16 + 0.12 * rest;
      armR.current.rotation.x = lift + Math.sin(phase) * 0.6 * sw + (mo.talking ? -0.6 + Math.sin(t * 4) * 0.2 : 0) + 0.08 * rest;
    }
    if (body.current) {
      // idle breathing + walk bounce + lean into the run
      body.current.position.y = seated ? -0.35 : Math.abs(Math.sin(phase)) * 0.07 * sw + Math.sin(t * 1.8) * 0.01;
      body.current.rotation.x = seated ? 0 : Math.min(0.22, mo.speed * 0.014);
      const breathe = 1 + Math.sin(t * 1.8) * 0.006;
      body.current.scale.set(breathe, 1, breathe);
    }
    if (head.current) {
      head.current.rotation.x = mo.talking ? Math.sin(t * 6) * 0.06 : Math.sin(t * 0.7) * 0.02;
      head.current.rotation.y = mo.talking ? 0 : Math.sin(t * 0.4) * 0.12 * (1 - Math.min(1, sw));
      head.current.rotation.z = 0.05 * (1 - Math.min(1, sw)); // a slight, easy head tilt
    }
    if (sack.current) {
      const target = sackScale(sackFill);
      const s = sack.current.scale.x + (target - sack.current.scale.x) * Math.min(1, dt * 3);
      sack.current.scale.setScalar(s);
      sack.current.visible = !seated;
      // heavy sway: swings side to side with the stride and bounces a little behind the step
      sack.current.rotation.z = SACK_TILT[2] + Math.sin(phase) * 0.08 * sw;
      sack.current.rotation.x = SACK_TILT[0] + Math.abs(Math.cos(phase)) * 0.05 * sw + Math.sin(t * 1.8) * 0.01;
    }
  });

  return (
    <group ref={body}>
      <Sculpt id="santaTorso" tint={tint.torso} />
      <group ref={legL} position={[-0.22, 0.86, 0]}>
        <Sculpt id="santaLeg" scale={[-1, 1, 1]} tint={tint.leg} />
      </group>
      <group ref={legR} position={[0.22, 0.86, 0]}>
        <Sculpt id="santaLeg" tint={tint.leg} />
      </group>
      <group ref={armL} position={[-0.54, 1.66, 0]} rotation={[0, 0, -0.16]}>
        <Sculpt id="santaArm" scale={[-1, 1, 1]} tint={tint.arm} />
      </group>
      <group ref={armR} position={[0.54, 1.66, 0]} rotation={[0, 0, 0.16]}>
        <Sculpt id="santaArm" tint={tint.arm} />
      </group>
      <group ref={head} position={[0, 2.12, 0.02]}>
        <Sculpt id="santaHead" tint={tint.head} />
        {/* smaller, half-lidded and pushed up by his cheeks: a jolly twinkle, not a stare */}
        <Eyes spread={0.17} size={0.036} position={[0, 0.055, 0.232]} iris={look.eyes} lid={look.skin} upperLid={0.42} lowerLid={0.3} />
      </group>
      {/* gift sack slung over the right shoulder, grows as toys are made */}
      <group ref={sack} position={SACK_POS} rotation={SACK_TILT} scale={sackScale(sackFill)}>
        <Sculpt id="santaSack" position={SACK_OFFSET} />
      </group>
    </group>
  );
}
