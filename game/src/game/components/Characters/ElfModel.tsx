import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { BOOT, GOLD, SKIN, SNOW_WHITE, useMat, type MotionRef } from "./motion";

interface Props {
  color: string;
  motion: MotionRef;
  /** Phase offset so a crowd of elves does not move in lockstep. */
  seed?: number;
}

export default function ElfModel({ color, motion, seed = 0 }: Props) {
  const body = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const head = useRef<Group>(null);
  const hammer = useRef<Group>(null);

  const tunic = useMat(color);
  const skin = useMat(SKIN);
  const white = useMat(SNOW_WHITE);
  const boot = useMat(BOOT);
  const belt = useMat("#1c1410");
  const gold = useMat(GOLD, { roughness: 0.35 });
  const dark = useMat("#1a1a1a");
  const wood = useMat("#8a5a34");
  const cheek = useMat("#e89a8a");

  useFrame((state) => {
    const m = motion.current;
    const t = state.clock.elapsedTime + seed;
    const sw = Math.min(1, m.speed / 1.6);
    const phase = t * 10;
    if (legL.current && legR.current) {
      legL.current.rotation.x = Math.sin(phase) * 0.7 * sw;
      legR.current.rotation.x = -Math.sin(phase) * 0.7 * sw;
    }
    if (armL.current) armL.current.rotation.x = -Math.sin(phase) * 0.6 * sw + (m.talking ? Math.sin(t * 3) * 0.15 - 0.2 : 0);
    if (armR.current) {
      armR.current.rotation.x = m.working
        ? -1.5 + Math.max(0, Math.sin(t * 7)) * 1.1
        : Math.sin(phase) * 0.6 * sw + (m.talking ? -0.5 + Math.sin(t * 4) * 0.25 : 0);
    }
    if (hammer.current) hammer.current.visible = m.working;
    if (body.current) body.current.position.y = Math.abs(Math.sin(phase)) * 0.06 * sw + Math.sin(t * 2) * 0.012;
    if (head.current) {
      head.current.rotation.x = m.talking ? Math.sin(t * 7) * 0.08 : m.working ? 0.25 : 0;
      head.current.rotation.z = Math.sin(t * 0.7) * 0.05;
    }
  });

  return (
    <group ref={body}>
      {/* legs */}
      {[
        [legL, -0.1],
        [legR, 0.1],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof legL} position={[x as number, 0.5, 0]}>
          <mesh position={[0, -0.2, 0]} material={tunic} castShadow>
            <boxGeometry args={[0.13, 0.4, 0.15]} />
          </mesh>
          <mesh position={[0, -0.44, 0.05]} material={boot} castShadow>
            <boxGeometry args={[0.16, 0.12, 0.26]} />
          </mesh>
          <mesh position={[0, -0.36, 0.2]} rotation={[0.9, 0, 0]} material={boot}>
            <coneGeometry args={[0.05, 0.16, 6]} />
          </mesh>
        </group>
      ))}

      {/* torso */}
      <mesh position={[0, 0.78, 0]} material={tunic} castShadow>
        <cylinderGeometry args={[0.22, 0.32, 0.55, 10]} />
      </mesh>
      <mesh position={[0, 0.55, 0]} material={tunic} castShadow>
        <cylinderGeometry args={[0.34, 0.36, 0.12, 10]} />
      </mesh>
      <mesh position={[0, 0.66, 0]} material={belt}>
        <cylinderGeometry args={[0.305, 0.31, 0.07, 12]} />
      </mesh>
      <mesh position={[0, 0.66, 0.3]} material={gold}>
        <boxGeometry args={[0.1, 0.08, 0.03]} />
      </mesh>
      <mesh position={[0, 1.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={white}>
        <torusGeometry args={[0.17, 0.05, 6, 12]} />
      </mesh>

      {/* arms */}
      {[
        [armL, -0.3],
        [armR, 0.3],
      ].map(([ref, x], i) => (
        <group key={i} ref={ref as typeof armL} position={[x as number, 0.98, 0]} rotation={[0, 0, (x as number) * 0.5]}>
          <mesh position={[0, -0.2, 0]} material={tunic} castShadow>
            <cylinderGeometry args={[0.06, 0.07, 0.4, 6]} />
          </mesh>
          <mesh position={[0, -0.42, 0]} material={skin}>
            <sphereGeometry args={[0.07, 8, 8]} />
          </mesh>
          {i === 1 && (
            <group ref={hammer} position={[0, -0.46, 0.06]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
              <mesh position={[0, 0.12, 0]} material={wood}>
                <cylinderGeometry args={[0.02, 0.02, 0.3, 5]} />
              </mesh>
              <mesh position={[0, 0.28, 0]} rotation={[0, 0, Math.PI / 2]} material={dark}>
                <cylinderGeometry args={[0.05, 0.05, 0.16, 6]} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* head */}
      <group ref={head} position={[0, 1.27, 0]}>
        <mesh material={skin} castShadow>
          <sphereGeometry args={[0.23, 14, 12]} />
        </mesh>
        <mesh position={[0, -0.02, 0.22]} material={skin}>
          <sphereGeometry args={[0.05, 8, 8]} />
        </mesh>
        {[-0.08, 0.08].map((x) => (
          <mesh key={x} position={[x, 0.05, 0.2]} material={dark}>
            <sphereGeometry args={[0.03, 6, 6]} />
          </mesh>
        ))}
        {[-0.14, 0.14].map((x) => (
          <mesh key={`c${x}`} position={[x, -0.05, 0.17]} material={cheek}>
            <sphereGeometry args={[0.04, 6, 6]} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`e${s}`} position={[s * 0.25, 0.02, 0]} rotation={[0, 0, -s * 1.25]} material={skin}>
            <coneGeometry args={[0.06, 0.22, 6]} />
          </mesh>
        ))}
        {/* hat */}
        <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]} material={white}>
          <torusGeometry args={[0.2, 0.05, 6, 14]} />
        </mesh>
        <mesh position={[0, 0.38, -0.05]} rotation={[-0.35, 0, 0]} material={tunic} castShadow>
          <coneGeometry args={[0.21, 0.52, 10]} />
        </mesh>
        <mesh position={[0, 0.62, -0.15]} material={white}>
          <sphereGeometry args={[0.07, 8, 8]} />
        </mesh>
      </group>
    </group>
  );
}
