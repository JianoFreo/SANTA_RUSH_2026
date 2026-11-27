import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { BOOT, GOLD, SKIN, SNOW_WHITE, useMat, type MotionRef } from "./motion";

interface Props {
  motion: MotionRef;
  /** 0..1, how full the sack is. */
  sackFill: number;
  seated?: boolean;
}

const COAT = "#c62828";

export default function SantaModel({ motion, sackFill, seated = false }: Props) {
  const body = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);
  const sack = useRef<Group>(null);

  const coat = useMat(COAT);
  const trim = useMat(SNOW_WHITE, { roughness: 0.95 });
  const skin = useMat(SKIN);
  const boot = useMat(BOOT, { roughness: 0.4 });
  const belt = useMat("#161010", { roughness: 0.4 });
  const gold = useMat(GOLD, { roughness: 0.3 });
  const dark = useMat("#1a1a1a");
  const burlap = useMat("#8b6a43", { roughness: 1 });
  const nose = useMat("#e8907a");

  useFrame((state, dt) => {
    const m = motion.current;
    const t = state.clock.elapsedTime;
    const sw = Math.min(1.4, m.speed / 6);
    const phase = t * (m.speed > 9 ? 13 : 9.5);
    const legSwing = seated ? 0 : Math.sin(phase) * 0.75 * sw;
    if (legL.current && legR.current) {
      legL.current.rotation.x = seated ? -1.4 : m.airborne ? -0.5 : legSwing;
      legR.current.rotation.x = seated ? -1.4 : m.airborne ? 0.3 : -legSwing;
    }
    if (armL.current && armR.current) {
      const lift = m.airborne ? -2.4 : seated ? -0.9 : 0;
      armL.current.rotation.x = lift - Math.sin(phase) * 0.65 * sw + (m.talking ? Math.sin(t * 3) * 0.1 : 0);
      armR.current.rotation.x = lift + Math.sin(phase) * 0.65 * sw + (m.talking ? -0.6 + Math.sin(t * 4) * 0.2 : 0);
    }
    if (body.current) {
      body.current.position.y = seated ? -0.35 : Math.abs(Math.sin(phase)) * 0.08 * sw + Math.sin(t * 1.8) * 0.01;
      body.current.rotation.x = seated ? 0 : Math.min(0.25, m.speed * 0.015);
    }
    if (head.current) head.current.rotation.x = m.talking ? Math.sin(t * 6) * 0.06 : 0;
    if (sack.current) {
      const target = 0.55 + sackFill * 0.75;
      const s = sack.current.scale.x + (target - sack.current.scale.x) * Math.min(1, dt * 3);
      sack.current.scale.setScalar(s);
      sack.current.visible = !seated;
    }
  });

  return (
    <group ref={body}>
      {/* legs */}
      {[
        [legL, -0.2],
        [legR, 0.2],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof legL} position={[x as number, 0.78, 0]}>
          <mesh position={[0, -0.3, 0]} material={coat} castShadow>
            <cylinderGeometry args={[0.13, 0.12, 0.55, 8]} />
          </mesh>
          <mesh position={[0, -0.62, 0.06]} material={boot} castShadow>
            <boxGeometry args={[0.24, 0.24, 0.38]} />
          </mesh>
          <mesh position={[0, -0.5, 0]} material={trim}>
            <cylinderGeometry args={[0.15, 0.15, 0.08, 8]} />
          </mesh>
        </group>
      ))}

      {/* body */}
      <mesh position={[0, 1.2, 0]} material={coat} castShadow>
        <sphereGeometry args={[0.55, 16, 14]} />
      </mesh>
      <mesh position={[0, 1.55, 0]} material={coat} castShadow>
        <cylinderGeometry args={[0.38, 0.5, 0.5, 14]} />
      </mesh>
      <mesh position={[0, 0.82, 0]} material={trim} castShadow>
        <cylinderGeometry args={[0.5, 0.52, 0.16, 16]} />
      </mesh>
      <mesh position={[0, 1.13, 0]} material={belt}>
        <cylinderGeometry args={[0.555, 0.555, 0.13, 18]} />
      </mesh>
      <mesh position={[0, 1.13, 0.55]} material={gold}>
        <boxGeometry args={[0.2, 0.16, 0.04]} />
      </mesh>
      <mesh position={[0, 1.3, 0.52]} rotation={[0.2, 0, 0]} material={trim}>
        <boxGeometry args={[0.12, 0.62, 0.05]} />
      </mesh>

      {/* arms */}
      {[
        [armL, -0.52],
        [armR, 0.52],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof armL} position={[x as number, 1.65, 0]} rotation={[0, 0, (x as number) * 0.35]}>
          <mesh position={[0, -0.28, 0]} material={coat} castShadow>
            <cylinderGeometry args={[0.11, 0.13, 0.55, 8]} />
          </mesh>
          <mesh position={[0, -0.56, 0]} material={trim}>
            <cylinderGeometry args={[0.13, 0.13, 0.08, 8]} />
          </mesh>
          <mesh position={[0, -0.66, 0]} material={dark}>
            <sphereGeometry args={[0.1, 8, 8]} />
          </mesh>
        </group>
      ))}

      {/* head */}
      <group ref={head} position={[0, 2.05, 0]}>
        <mesh material={skin} castShadow>
          <sphereGeometry args={[0.3, 16, 14]} />
        </mesh>
        <mesh position={[0, -0.16, 0.12]} scale={[1, 1.15, 0.8]} material={trim} castShadow>
          <sphereGeometry args={[0.3, 14, 12]} />
        </mesh>
        <mesh position={[0, -0.03, 0.28]} scale={[1.6, 0.5, 0.6]} material={trim}>
          <sphereGeometry args={[0.1, 10, 8]} />
        </mesh>
        <mesh position={[0, 0.03, 0.3]} material={nose}>
          <sphereGeometry args={[0.06, 8, 8]} />
        </mesh>
        {[-0.1, 0.1].map((x) => (
          <mesh key={x} position={[x, 0.11, 0.26]} material={dark}>
            <sphereGeometry args={[0.035, 6, 6]} />
          </mesh>
        ))}
        {[-0.1, 0.1].map((x) => (
          <mesh key={`b${x}`} position={[x, 0.18, 0.26]} rotation={[0, 0, x * -2]} material={trim}>
            <boxGeometry args={[0.12, 0.035, 0.03]} />
          </mesh>
        ))}
        {/* hat */}
        <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={trim}>
          <torusGeometry args={[0.28, 0.08, 8, 18]} />
        </mesh>
        <mesh position={[0, 0.45, -0.08]} rotation={[-0.45, 0, 0]} material={coat} castShadow>
          <coneGeometry args={[0.28, 0.6, 12]} />
        </mesh>
        <mesh position={[0, 0.68, -0.25]} material={trim}>
          <sphereGeometry args={[0.1, 8, 8]} />
        </mesh>
      </group>

      {/* gift sack, grows as toys are made */}
      <group ref={sack} position={[0, 1.6, -0.62]} scale={0.55}>
        <mesh position={[0, 0, -0.25]} material={burlap} castShadow>
          <sphereGeometry args={[0.6, 14, 12]} />
        </mesh>
        <mesh position={[0, 0.58, -0.25]} material={burlap}>
          <coneGeometry args={[0.22, 0.4, 8]} />
        </mesh>
        <mesh position={[0, 0.5, -0.25]} rotation={[Math.PI / 2, 0, 0]} material={gold}>
          <torusGeometry args={[0.16, 0.04, 6, 12]} />
        </mesh>
      </group>
    </group>
  );
}
