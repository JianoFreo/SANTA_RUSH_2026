// Open-air toy stall where an elf works. Local +Z faces the plaza; the elf stands in
// front of the table. Once the stall's toy batch is made, the toys line the shelf.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace, type Group } from "three";
import SignBoard from "./SignBoard";
import { BlockStack, CandyTin, GiftBox, RockingHorse } from "./Toys";

const STYLES: Record<string, { awning: string; label: string }> = {
  carpentry: { awning: "#2f8a4c", label: "CARPENTRY" },
  paint: { awning: "#3c6fd8", label: "PAINT PAVILION" },
  wrapping: { awning: "#c23b67", label: "WRAPPING TENT" },
  candy: { awning: "#d8573c", label: "CANDY KITCHEN" },
};

function awningTexture(color: string) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 16;
  const g = c.getContext("2d")!;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? "#f4f0e6" : color;
    g.fillRect(i * 16, 0, 16, 16);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function Steam() {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.children.forEach((m, i) => {
      const u = (state.clock.elapsedTime * 0.4 + i / 3) % 1;
      m.position.set(Math.sin(u * 6 + i) * 0.1, u * 1.2, 0);
      m.scale.setScalar(0.12 + u * 0.25);
    });
  });
  return (
    <group ref={ref} position={[0, 1.55, 1]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function TableProps({ variant }: { variant: string }) {
  switch (variant) {
    case "carpentry":
      return (
        <group position={[0, 1.08, 1]}>
          {[-1.2, -0.9, -0.6].map((x, i) => (
            <mesh key={x} position={[x, 0.05 + i * 0.1, 0]} rotation={[0, 0.2 * i, 0]} castShadow>
              <boxGeometry args={[1.6, 0.08, 0.3]} />
              <meshStandardMaterial color="#d8b07a" />
            </mesh>
          ))}
          <mesh position={[1.2, 0.05, 0]} rotation={[0, 0.4, 0]}>
            <boxGeometry args={[0.9, 0.03, 0.25]} />
            <meshStandardMaterial color="#a8b0bc" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      );
    case "paint":
      return (
        <group position={[0, 1.05, 1]}>
          {["#d83c4a", "#3c7fd8", "#f0b43c", "#3cb878"].map((c, i) => (
            <mesh key={c} position={[-1.5 + i * 0.6, 0.15, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.15, 0.3, 10]} />
              <meshStandardMaterial color={c} />
            </mesh>
          ))}
          <mesh position={[1.4, 0.6, -0.1]} rotation={[-0.2, 0, 0]}>
            <boxGeometry args={[0.9, 1.1, 0.06]} />
            <meshStandardMaterial color="#f4f0e6" />
          </mesh>
        </group>
      );
    case "wrapping":
      return (
        <group position={[0, 1.05, 1]}>
          {["#c23b67", "#3c7fd8", "#f0b43c"].map((c, i) => (
            <mesh key={c} position={[-1.4 + i * 0.25, 0.12, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.12, 0.12, 1.2, 10]} />
              <meshStandardMaterial color={c} />
            </mesh>
          ))}
          <GiftBox position={[1, 0, 0]} color="#3cb878" />
        </group>
      );
    case "candy":
      return (
        <group position={[0, 1.05, 1]}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.38, 0.5, 14]} />
            <meshStandardMaterial color="#5a5f6b" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.4, 0.4, 0.04, 14]} />
            <meshStandardMaterial color="#ff9fb0" />
          </mesh>
          <Steam />
          {[-1.4, -1.15, 1.2, 1.45].map((x) => (
            <mesh key={x} position={[x, 0.3, 0]} castShadow>
              <cylinderGeometry args={[0.05, 0.05, 0.6, 6]} />
              <meshStandardMaterial color={x < 0 ? "#d42a3a" : "#f4f8ff"} />
            </mesh>
          ))}
        </group>
      );
    default:
      return null;
  }
}

function FinishedToys({ variant, count }: { variant: string; count: number }) {
  const xs = Array.from({ length: count }, (_, i) => -2 + (i * 4) / Math.max(1, count - 1));
  return (
    <group position={[0, 1.62, -1.05]}>
      {xs.map((x, i) => {
        const p: [number, number, number] = [x, 0, 0];
        if (variant === "carpentry") return <RockingHorse key={i} position={p} rotation={[0, Math.PI / 2, 0]} scale={1.1} />;
        if (variant === "paint") return <BlockStack key={i} position={p} />;
        if (variant === "wrapping") return <GiftBox key={i} position={p} color={["#c23b67", "#3c7fd8", "#f0b43c"][i % 3]} />;
        return <CandyTin key={i} position={p} />;
      })}
    </group>
  );
}

export default function Station({ variant, done, toys }: { variant: string; done: boolean; toys: number }) {
  const style = STYLES[variant] ?? STYLES.carpentry;
  const texture = useMemo(() => awningTexture(style.awning), [style.awning]);

  return (
    <group>
      {/* floor */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[6.2, 0.2, 3.2]} />
        <meshStandardMaterial color="#7a5a3c" />
      </mesh>
      {/* posts */}
      {[
        [-2.9, 1.4],
        [2.9, 1.4],
        [-2.9, -1.4],
        [2.9, -1.4],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 1.6, z]} castShadow>
          <boxGeometry args={[0.2, 3.2, 0.2]} />
          <meshStandardMaterial color="#5b3d27" />
        </mesh>
      ))}
      {/* back wall + shelf */}
      <mesh position={[0, 1.4, -1.45]} castShadow receiveShadow>
        <boxGeometry args={[5.8, 2.8, 0.15]} />
        <meshStandardMaterial color="#8a6a4a" />
      </mesh>
      <mesh position={[0, 1.55, -1.1]} castShadow>
        <boxGeometry args={[5.4, 0.1, 0.6]} />
        <meshStandardMaterial color="#5b3d27" />
      </mesh>
      {/* awning */}
      <mesh position={[0, 3.45, 0.2]} rotation={[0.28, 0, 0]} castShadow>
        <boxGeometry args={[6.6, 0.12, 3.8]} />
        <meshStandardMaterial map={texture} roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.62, 0.15]} rotation={[0.28, 0, 0]}>
        <boxGeometry args={[6.4, 0.08, 3.4]} />
        <meshStandardMaterial color="#f4f8ff" roughness={1} />
      </mesh>
      {/* table */}
      <mesh position={[0, 0.98, 1]} castShadow receiveShadow>
        <boxGeometry args={[5.4, 0.12, 0.9]} />
        <meshStandardMaterial color="#a8794c" />
      </mesh>
      {[-2.5, 2.5].map((x) => (
        <mesh key={x} position={[x, 0.5, 1]}>
          <boxGeometry args={[0.15, 0.95, 0.8]} />
          <meshStandardMaterial color="#5b3d27" />
        </mesh>
      ))}
      <TableProps variant={variant} />
      {done && <FinishedToys variant={variant} count={toys} />}
      <SignBoard text={style.label} width={3.6} height={0.7} position={[0, 2.85, 1.55]} bg={style.awning} fg="#fff6dc" />
      <pointLight position={[0, 2.6, 1.4]} color="#ffc27a" intensity={10} distance={9} decay={1.6} />
    </group>
  );
}
