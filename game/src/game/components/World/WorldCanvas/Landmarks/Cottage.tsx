import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import type { Landmark } from "../../../../../interface/World";
import { buildCottage, CEILING_Y, DOOR_W, FLOOR_Y, isDoorOpen, STEP_D } from "../../../../../utils/cottages";
import { MBox, Roof, Window, Wreath } from "./parts";
import { paintedWood, stone, wood } from "../../surfaces";

type V3 = [number, number, number];

/** The interior is only drawn while the camera is this close (m). */
const INTERIOR_RANGE = 28;
/** How far the door swings in (rad). */
const DOOR_OPEN = 1.45;

/**
 * Elf cottage (8x7 footprint at scale 1). Door faces local +Z. No two are alike: the seed
 * picks proportions, wall paint, a settled lean, a sagging ridge, which side the chimney
 * is on, where the door sits and which windows it has. The walls are hollow and the door
 * opens (E), with a decorated room inside.
 */
export default function Cottage({ landmark, roof = "#b5452f", scale = 1 }: { landmark: Landmark; roof?: string; scale?: number }) {
  const info = useMemo(() => buildCottage(landmark), [landmark]);
  const v = info.variant;
  const door = useRef<Group>(null);
  const interior = useRef<Group>(null);
  const swing = useRef(0);

  useFrame((state, dt) => {
    const target = isDoorOpen(info.id) ? DOOR_OPEN : 0;
    swing.current += (target - swing.current) * Math.min(1, dt * 6);
    if (door.current) door.current.rotation.y = swing.current;
    if (interior.current) {
      const cam = state.camera.position;
      interior.current.visible = Math.abs(cam.x - info.x) < INTERIOR_RANGE && Math.abs(cam.z - info.z) < INTERIOR_RANGE;
    }
  });

  const doorX = v.door;
  const leftX = Math.min(-1.7, doorX - 1.9);
  const rightX = Math.max(1.7, doorX + 1.9);
  const hingeX = doorX - DOOR_W / 2;
  const openL = doorX - DOOR_W / 2;
  const openR = doorX + DOOR_W / 2;
  const walls = paintedWood(v.wall);

  return (
    <group scale={[scale * v.wide, scale * v.tall, scale]} rotation={[0, 0, v.lean]}>
      {/* plinth: reaches down to the lowest ground under the house */}
      <MBox size={[7.4, 0.2 + info.plinthDepth, 6.4]} material={stone("#b9b3ab")} position={[0, 0.2 - (0.2 + info.plinthDepth) / 2, 0]} />
      {/* steps up to the door, each one down to the ground */}
      {Array.from({ length: info.steps.n }, (_, i) => {
        const top = 0.2 - i * info.steps.h;
        const bottom = 0.2 - info.steps.n * info.steps.h - 0.1; // a little below the ground
        return (
          <MBox
            key={i}
            size={[2.2, top - bottom, STEP_D]}
            material={stone("#a9a39b")}
            position={[doorX, (top + bottom) / 2, 3.2 + STEP_D / 2 + i * STEP_D]}
          />
        );
      })}

      {/* hollow walls, with a doorway in the front */}
      <MBox size={[7, 4.2, 0.2]} material={walls} position={[0, 2.3, -2.9]} />
      <MBox size={[0.2, 4.2, 5.6]} material={walls} position={[-3.4, 2.3, 0]} />
      <MBox size={[0.2, 4.2, 5.6]} material={walls} position={[3.4, 2.3, 0]} />
      <MBox size={[openL + 3.5, 4.2, 0.2]} material={walls} position={[(-3.5 + openL) / 2, 2.3, 2.9]} />
      <MBox size={[3.5 - openR, 4.2, 0.2]} material={walls} position={[(openR + 3.5) / 2, 2.3, 2.9]} />
      <MBox size={[DOOR_W, 1.7, 0.2]} material={walls} position={[doorX, 3.55, 2.9]} />
      {[-3.5, 3.5].map((x) =>
        [-3, 3].map((z) => (
          <MBox key={`${x}${z}`} size={[0.32, 4.2, 0.32]} material={wood("#6b4a34")} position={[x, 2.3, z]} />
        )),
      )}
      {/* door frame */}
      <MBox size={[0.14, 2.6, 0.3]} material={wood("#5a3c28")} position={[openL - 0.07, 1.5, 2.9]} />
      <MBox size={[0.14, 2.6, 0.3]} material={wood("#5a3c28")} position={[openR + 0.07, 1.5, 2.9]} />
      <MBox size={[DOOR_W + 0.28, 0.14, 0.3]} material={wood("#5a3c28")} position={[doorX, 2.77, 2.9]} />

      <Roof length={8} span={7.4} height={3.6} color={roof} position={[v.roofShift, 4.4, 0]} sag={v.sag} />

      {/* the door, hinged on its left edge; swings into the room */}
      <group ref={door} position={[hingeX, 0, 2.9]}>
        <MBox size={[DOOR_W, 2.5, 0.12]} material={paintedWood(roof)} position={[DOOR_W / 2, FLOOR_Y + 1.25 - 0.04, 0]} />
        {[0.09, -0.09].map((z) => (
          <mesh key={z} position={[DOOR_W - 0.28, 1.3, z]}>
            <sphereGeometry args={[0.08, 12, 12]} />
            <meshStandardMaterial color="#e8b84a" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
        <Wreath position={[DOOR_W / 2, 2.0, 0.12]} />
      </group>

      {v.leftWindow && leftX > -3.1 && <Window position={[leftX, 2.4, 3.02]} />}
      {v.rightWindow && rightX < 3.1 && <Window position={[rightX, 2.4, 3.02]} size={[1.2, 1.3]} />}
      {v.sideWindow && <Window position={[3.52, 2.4, 0.4]} rotation={[0, Math.PI / 2, 0]} />}
      <Window position={[-3.52, 2.2, -0.6]} rotation={[0, -Math.PI / 2, 0]} size={[0.9, 1.1]} />
      {v.attic && <Window position={[0.2, 5.4, 3.02]} size={[0.7, 0.8]} />}
      <MBox
        size={[0.9, v.chimneyTall, 0.9]}
        material={stone("#b07462")}
        position={[v.chimneySide * 2.2, 5.5 + v.chimneyTall / 2, -1.2]}
      />
      <mesh position={[v.chimneySide * 2.2, 5.55 + v.chimneyTall, -1.2]}>
        <sphereGeometry args={[0.62, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#f4f8ff" roughness={1} />
      </mesh>
      {/* doorstep lantern */}
      <mesh position={[openL - 0.45, 2.9, 3.25]}>
        <boxGeometry args={[0.25, 0.35, 0.25]} />
        <meshStandardMaterial color="#ffd88a" emissive="#ffb347" emissiveIntensity={3} />
      </mesh>
      {/* firewood stacked against one wall */}
      <group position={[-v.chimneySide * 3.9, 0, -1.5]} rotation={[0, Math.PI / 2, 0]}>
        {[0, 1, 2].map((row) =>
          Array.from({ length: 4 - row }, (_, i) => (
            <mesh
              key={`${row}${i}`}
              position={[-0.9 + i * 0.42 + row * 0.21, 0.2 + row * 0.36, 0]}
              rotation={[Math.PI / 2, (i * 37 + row) % 3 * 0.05, 0]}
              castShadow
            >
              <cylinderGeometry args={[0.18, 0.2, 1.1, 10]} />
              <meshStandardMaterial color={(i + row) % 2 ? "#7a5238" : "#6b4630"} roughness={0.9} />
            </mesh>
          )),
        )}
      </group>

      <group ref={interior}>
        <Interior
          side={v.chimneySide}
          doorX={doorX}
          windows={{
            left: v.leftWindow && leftX > -3.1 ? leftX : null,
            right: v.rightWindow && rightX < 3.1 ? rightX : null,
            side: v.sideWindow,
          }}
          seed={info.id.length * 13 + Math.round(v.door * 100)}
        />
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ interior

function Box({ size, position, color, rotation, emissive, intensity = 1.5, rough = 0.8 }: {
  size: V3;
  position: V3;
  color: string;
  rotation?: V3;
  emissive?: string;
  intensity?: number;
  rough?: number;
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow={!emissive} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={rough} emissive={emissive ?? "#000000"} emissiveIntensity={emissive ? intensity : 0} toneMapped={!emissive} />
    </mesh>
  );
}

const BLANKETS = ["#b3202a", "#2f6b4f", "#3f5a9c", "#8a3b6e"];
const BAUBLES = ["#e04848", "#f0c24a", "#4aa3e0", "#f4f4f4", "#b05ce0"];
const LIGHTS = ["#ff5a5a", "#ffd35a", "#5aff9a", "#5ab4ff", "#ff8af0"];

/**
 * The room inside a cottage (local units, before the cottage's scale). The fireplace sits
 * under the chimney on the back wall; the bed is in the other back corner; the table,
 * the tree and the toy shelf keep clear of the door's swing.
 */
function Interior({ side, doorX, windows, seed }: { side: number; doorX: number; windows: { left: number | null; right: number | null; side: boolean }; seed: number }) {
  const flames = useRef<Mesh[]>([]);
  const fx = side * 1.9; // fireplace x
  const bx = -side * 2.3; // bed x
  const tx = -side * 1.7; // table x
  const blanket = BLANKETS[seed % BLANKETS.length];
  const y0 = FLOOR_Y;

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    flames.current.forEach((m, i) => {
      if (!m) return;
      const f = 0.85 + Math.sin(t * (9 + i * 2.3) + i) * 0.1 + Math.sin(t * 17 + i * 5) * 0.06;
      m.scale.set(1, f, 1);
    });
  });

  return (
    <group>
      {/* floor, rug, ceiling and beams */}
      <MBox size={[6.6, 0.04, 5.6]} material={wood("#a07a52", 1.2)} position={[0, y0 - 0.02, 0]} shadow={false} />
      <mesh position={[0, y0 + 0.01, 0.2]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.35, 1, 1]} receiveShadow>
        <circleGeometry args={[1.25, 40]} />
        <meshStandardMaterial color="#9e2a2a" roughness={1} />
      </mesh>
      <mesh position={[0, y0 + 0.015, 0.2]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.35, 1, 1]}>
        <ringGeometry args={[1.0, 1.1, 40]} />
        <meshStandardMaterial color="#e8c46a" roughness={1} />
      </mesh>
      <Box size={[6.6, 0.1, 5.6]} position={[0, CEILING_Y + 0.05, 0]} color="#8a6a4a" />
      {[-1.8, 0, 1.8].map((z) => (
        <Box key={z} size={[6.6, 0.22, 0.26]} position={[0, CEILING_Y - 0.11, z]} color="#5e4330" />
      ))}
      {/* fairy lights along the middle beam */}
      {Array.from({ length: 11 }, (_, i) => {
        const x = -3 + i * 0.6;
        return (
          <mesh key={i} position={[x, CEILING_Y - 0.3 - Math.sin((i / 10) * Math.PI * 3) ** 2 * 0.12, 0.16]}>
            <sphereGeometry args={[0.05, 8, 8]} />
            <meshStandardMaterial color={LIGHTS[i % LIGHTS.length]} emissive={LIGHTS[i % LIGHTS.length]} emissiveIntensity={3} toneMapped={false} />
          </mesh>
        );
      })}
      {/* hanging lantern */}
      <Box size={[0.03, 0.6, 0.03]} position={[0, CEILING_Y - 0.5, -0.9]} color="#2b2b2b" />
      <Box size={[0.34, 0.42, 0.34]} position={[0, CEILING_Y - 1.0, -0.9]} color="#ffd88a" emissive="#ffb347" intensity={2.2} />

      {/* fireplace under the chimney */}
      <group position={[fx, y0, -2.45]}>
        <MBox size={[2.0, 1.8, 0.7]} material={stone("#b07462")} position={[0, 0.9, 0]} />
        <MBox size={[1.2, 2.5, 0.5]} material={stone("#a86a58")} position={[0, 3.05, -0.1]} />
        <Box size={[1.1, 0.95, 0.06]} position={[0, 0.55, 0.33]} color="#140c08" rough={1} />
        {/* logs and flames */}
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.18, 0.2]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.7, 8]} />
            <meshStandardMaterial color="#4a2e1c" roughness={1} />
          </mesh>
        ))}
        {[-0.22, 0, 0.22].map((x, i) => (
          <mesh
            key={x}
            ref={(m) => {
              if (m) flames.current[i] = m;
            }}
            position={[x, 0.42, 0.22]}
          >
            <coneGeometry args={[0.14 + (i === 1 ? 0.05 : 0), 0.55 + (i === 1 ? 0.2 : 0), 8]} />
            <meshStandardMaterial color="#ffb347" emissive={i === 1 ? "#ffd06a" : "#ff7a2a"} emissiveIntensity={3.5} toneMapped={false} />
          </mesh>
        ))}
        {/* mantel, candles, stockings and a garland */}
        <MBox size={[2.4, 0.12, 0.5]} material={wood("#5e4330")} position={[0, 1.86, 0.1]} />
        {[-0.9, 0.9].map((x) => (
          <group key={x} position={[x, 1.92, 0.15]}>
            <Box size={[0.08, 0.26, 0.08]} position={[0, 0.13, 0]} color="#f4efe2" />
            <Box size={[0.05, 0.08, 0.05]} position={[0, 0.31, 0]} color="#ffd06a" emissive="#ffb347" intensity={4} />
          </group>
        ))}
        {[-0.6, 0, 0.6].map((x, i) => (
          <group key={x} position={[x, 1.55, 0.38]}>
            <Box size={[0.22, 0.42, 0.08]} position={[0, 0, 0]} color={["#b3202a", "#2f6b4f", "#b3202a"][i]} />
            <Box size={[0.3, 0.1, 0.09]} position={[0.04, -0.2, 0]} color={["#b3202a", "#2f6b4f", "#b3202a"][i]} />
            <Box size={[0.26, 0.08, 0.1]} position={[0, 0.2, 0]} color="#f6f3ec" />
          </group>
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[-1.1 + i * 0.275, 1.78 - Math.sin((i / 8) * Math.PI) * 0.12, 0.38]}>
            <sphereGeometry args={[0.09, 8, 6]} />
            <meshStandardMaterial color="#1b4a30" roughness={1} />
          </mesh>
        ))}
      </group>

      {/* armchair facing the fire */}
      <group position={[fx + side * 0.2, y0, -0.7]} rotation={[0, Math.PI + side * 0.35, 0]}>
        <Box size={[0.9, 0.45, 0.85]} position={[0, 0.25, 0]} color="#6e2a2a" />
        <Box size={[0.9, 0.8, 0.18]} position={[0, 0.75, -0.35]} color="#6e2a2a" />
        {[-0.4, 0.4].map((x) => (
          <Box key={x} size={[0.14, 0.32, 0.8]} position={[x, 0.6, 0]} color="#5e2222" />
        ))}
        <Box size={[0.5, 0.08, 0.5]} position={[0.05, 0.52, 0.05]} color="#e8c46a" />
      </group>

      {/* bed in the other back corner */}
      <group position={[bx, y0, -1.7]}>
        <Box size={[1.5, 0.4, 2.1]} position={[0, 0.25, 0]} color="#6b4a34" />
        <Box size={[1.4, 0.2, 2.0]} position={[0, 0.55, 0]} color="#f2ede2" />
        <Box size={[1.46, 0.1, 1.35]} position={[0, 0.69, 0.33]} color={blanket} />
        <Box size={[1.46, 0.11, 0.18]} position={[0, 0.7, -0.32]} color="#f6f3ec" />
        <Box size={[1.0, 0.16, 0.42]} position={[0, 0.72, -0.72]} color="#ffffff" rough={1} />
        <Box size={[1.6, 1.1, 0.12]} position={[0, 0.85, -1.06]} color="#5e4330" />
        <Box size={[1.6, 0.6, 0.1]} position={[0, 0.45, 1.06]} color="#5e4330" />
        {/* a stuffed bear on the pillow */}
        <group position={[0.35, 0.86, -0.62]}>
          <mesh>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshStandardMaterial color="#a06a3c" roughness={1} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <sphereGeometry args={[0.08, 10, 10]} />
            <meshStandardMaterial color="#a06a3c" roughness={1} />
          </mesh>
        </group>
      </group>
      {/* a painting above the bed */}
      <group position={[bx, y0 + 2.5, -2.78]}>
        <Box size={[1.2, 0.85, 0.05]} position={[0, 0, 0]} color="#5e4330" />
        <Box size={[1.02, 0.67, 0.02]} position={[0, 0, 0.03]} color="#2c4a7a" />
        <Box size={[1.02, 0.25, 0.02]} position={[0, -0.21, 0.035]} color="#eef3fa" />
        <mesh position={[0.25, 0.12, 0.045]}>
          <coneGeometry args={[0.16, 0.36, 3]} />
          <meshStandardMaterial color="#1b4a30" />
        </mesh>
      </group>

      {/* round table and two stools */}
      <group position={[tx, y0, 0.55]}>
        <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.6, 0.6, 0.06, 24]} />
          <meshStandardMaterial color="#7a5238" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.39, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.12, 0.76, 10]} />
          <meshStandardMaterial color="#5e4330" />
        </mesh>
        {/* cocoa mugs and a plate of cookies */}
        {[-0.22, 0.22].map((x, i) => (
          <mesh key={x} position={[x, 0.87, i ? 0.15 : -0.12]}>
            <cylinderGeometry args={[0.06, 0.055, 0.13, 12]} />
            <meshStandardMaterial color={i ? "#c41e2a" : "#f4efe2"} />
          </mesh>
        ))}
        <mesh position={[0.02, 0.82, 0.02]}>
          <cylinderGeometry args={[0.16, 0.16, 0.02, 16]} />
          <meshStandardMaterial color="#f4f4f4" />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0.02 + Math.cos(i * 2.1) * 0.07, 0.84, 0.02 + Math.sin(i * 2.1) * 0.07]}>
            <cylinderGeometry args={[0.045, 0.045, 0.02, 10]} />
            <meshStandardMaterial color="#c08a4a" />
          </mesh>
        ))}
        {[-0.85, 0.85].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 0.48, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.22, 0.06, 16]} />
              <meshStandardMaterial color="#8a6a4a" />
            </mesh>
            <mesh position={[0, 0.23, 0]}>
              <cylinderGeometry args={[0.05, 0.06, 0.46, 8]} />
              <meshStandardMaterial color="#5e4330" />
            </mesh>
          </group>
        ))}
      </group>

      {/* a little Christmas tree with presents, in the front corner on the fire's side */}
      <group position={[side * 2.6, y0, 2.2]}>
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.22, 0.26, 0.3, 12]} />
          <meshStandardMaterial color="#b3202a" />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 0.65 + i * 0.42, 0]} castShadow>
            <coneGeometry args={[0.62 - i * 0.16, 0.7, 12]} />
            <meshStandardMaterial color="#1f5a36" roughness={0.9} />
          </mesh>
        ))}
        {Array.from({ length: 10 }, (_, i) => {
          const a = i * 2.4;
          const h = 0.45 + (i % 5) * 0.27;
          const r = 0.5 - (h - 0.45) * 0.32;
          const c = BAUBLES[i % BAUBLES.length];
          return (
            <mesh key={i} position={[Math.cos(a) * r, h, Math.sin(a) * r]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.6} roughness={0.25} metalness={0.3} />
            </mesh>
          );
        })}
        <mesh position={[0, 1.78, 0]}>
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color="#ffd35a" emissive="#ffc23a" emissiveIntensity={3} toneMapped={false} />
        </mesh>
        {[
          [0.5, 0.12, 0.35, "#3f5a9c"],
          [-0.45, 0.1, 0.4, "#2f6b4f"],
          [0.1, 0.14, 0.6, "#b3202a"],
        ].map(([x, h, z, c]) => (
          <group key={String(c)} position={[x as number, (h as number), z as number]}>
            <Box size={[0.32, (h as number) * 2, 0.3]} position={[0, 0, 0]} color={c as string} />
            <Box size={[0.34, 0.04, 0.06]} position={[0, h as number, 0]} color="#f0c24a" />
          </group>
        ))}
      </group>

      {/* toy shelf against the side wall, front corner opposite the tree */}
      <group position={[-side * 3.05, y0, 1.9]} rotation={[0, side * Math.PI / 2, 0]}>
        <Box size={[1.4, 1.8, 0.38]} position={[0, 0.9, -0.02]} color="#6b4a34" />
        {[0.45, 0.95, 1.45].map((y) => (
          <Box key={y} size={[1.3, 0.05, 0.36]} position={[0, y, 0.02]} color="#8a6a4a" />
        ))}
        {[
          [-0.4, 0.55, "#e04848"],
          [0.0, 0.56, "#4aa3e0"],
          [0.4, 0.55, "#f0c24a"],
          [-0.3, 1.05, "#5ac46a"],
          [0.3, 1.06, "#b05ce0"],
          [0.0, 1.55, "#e07a3a"],
        ].map(([x, y, c], i) => (
          <Box key={i} size={[0.2, 0.2, 0.2]} position={[x as number, y as number, 0.08]} rotation={[0, i * 0.4, 0]} color={c as string} rough={0.5} />
        ))}
        {/* a toy drum */}
        <mesh position={[0.45, 1.06, 0.08]}>
          <cylinderGeometry args={[0.12, 0.12, 0.16, 14]} />
          <meshStandardMaterial color="#c41e2a" />
        </mesh>
      </group>

      {/* night-blue panes on the inside of every window */}
      {windows.left !== null && <InnerWindow position={[windows.left, 2.4, 2.79]} rotation={[0, Math.PI, 0]} />}
      {windows.right !== null && <InnerWindow position={[windows.right, 2.4, 2.79]} rotation={[0, Math.PI, 0]} size={[1.2, 1.3]} />}
      {windows.side && <InnerWindow position={[3.29, 2.4, 0.4]} rotation={[0, -Math.PI / 2, 0]} />}
      <InnerWindow position={[-3.29, 2.2, -0.6]} rotation={[0, Math.PI / 2, 0]} size={[0.9, 1.1]} />
      {/* doormat */}
      <Box size={[1.2, 0.02, 0.7]} position={[doorX, y0 + 0.01, 2.25]} color="#5a3c28" rough={1} />
    </group>
  );
}

function InnerWindow({ position, rotation, size = [1, 1.2] }: { position: V3; rotation: V3; size?: [number, number] }) {
  return (
    <group position={position} rotation={rotation}>
      <Box size={[size[0] + 0.2, size[1] + 0.2, 0.04]} position={[0, 0, 0]} color="#e9e2d4" />
      <mesh position={[0, 0, 0.025]}>
        <planeGeometry args={[size[0], size[1]]} />
        <meshStandardMaterial color="#1d2e55" emissive="#24407a" emissiveIntensity={0.5} roughness={0.1} />
      </mesh>
      <Box size={[0.05, size[1], 0.03]} position={[0, 0, 0.04]} color="#3c2a1c" />
      <Box size={[size[0], 0.05, 0.03]} position={[0, 0, 0.04]} color="#3c2a1c" />
      <Box size={[size[0] + 0.3, 0.06, 0.18]} position={[0, -size[1] / 2 - 0.1, 0.08]} color="#e9e2d4" />
    </group>
  );
}
