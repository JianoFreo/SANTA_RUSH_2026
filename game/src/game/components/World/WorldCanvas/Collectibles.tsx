// Quest items lying around the valley. They bob and spin, and while their quest is
// active a pale beam of light marks them so they can be found from far away.
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type Group } from "three";
import type { Runtime } from "../../../../interface/Game";
import type { Save } from "../../../../interface/Save";
import type { Item, Spawn, World } from "../../../../interface/World";
import { groundAt } from "../../../../utils/terrain";

function ItemShape({ item }: { item: Item }) {
  const mat = <meshStandardMaterial color={item.color} emissive={item.color} emissiveIntensity={0.45} roughness={0.35} metalness={item.shape === "gear" ? 0.7 : 0.1} />;
  switch (item.shape) {
    case "gear":
      return (
        <group rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.4, 0.4, 0.14, 10]} />
            {mat}
          </mesh>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={i} position={[Math.cos((i / 8) * Math.PI * 2) * 0.45, 0, Math.sin((i / 8) * Math.PI * 2) * 0.45]} rotation={[0, -(i / 8) * Math.PI * 2, 0]}>
              <boxGeometry args={[0.16, 0.14, 0.14]} />
              {mat}
            </mesh>
          ))}
          <mesh>
            <cylinderGeometry args={[0.12, 0.12, 0.16, 8]} />
            <meshStandardMaterial color="#3a2a10" />
          </mesh>
        </group>
      );
    case "log":
      return (
        <group rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.28, 0.28, 1.1, 10]} />
            {mat}
          </mesh>
          {[-0.56, 0.56].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.02, 10]} />
              <meshStandardMaterial color="#e3c08a" />
            </mesh>
          ))}
        </group>
      );
    case "paint":
      return (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.3, 0.3, 0.5, 14]} />
            <meshStandardMaterial color="#c0c6d0" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.04, 14]} />
            {mat}
          </mesh>
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.305, 0.305, 0.18, 14]} />
            {mat}
          </mesh>
          <mesh position={[0, 0.3, 0]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.26, 0.02, 6, 16, Math.PI]} />
            <meshStandardMaterial color="#2a2a33" />
          </mesh>
        </group>
      );
    case "ribbon":
      return (
        <group rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.32, 0.32, 0.3, 14]} />
            {mat}
          </mesh>
          {[-0.17, 0.17].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <cylinderGeometry args={[0.4, 0.4, 0.05, 14]} />
              <meshStandardMaterial color="#f4f0e6" />
            </mesh>
          ))}
        </group>
      );
    case "mint":
      return (
        <group>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.6, 5]} />
            <meshStandardMaterial color="#2f8a4c" />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[Math.cos(i * 1.3) * 0.18, -0.1 + i * 0.1, Math.sin(i * 1.3) * 0.18]} rotation={[i, i * 1.3, 0.6]} scale={[1, 0.35, 0.6]} castShadow>
              <sphereGeometry args={[0.22, 8, 6]} />
              {mat}
            </mesh>
          ))}
        </group>
      );
    case "carrot":
      return (
        <group rotation={[0, 0, 0.4]}>
          <mesh rotation={[Math.PI, 0, 0]} castShadow>
            <coneGeometry args={[0.2, 0.9, 10]} />
            {mat}
          </mesh>
          {[-0.4, 0, 0.4].map((r) => (
            <mesh key={r} position={[r * 0.15, 0.6, 0]} rotation={[0, 0, r]}>
              <coneGeometry args={[0.05, 0.35, 5]} />
              <meshStandardMaterial color="#3cb878" />
            </mesh>
          ))}
        </group>
      );
  }
}

function Collectible({
  spawn,
  item,
  beacon,
  runtime,
  collected,
}: {
  spawn: Spawn;
  item: Item;
  beacon: boolean;
  runtime: RefObject<Runtime>;
  collected: boolean;
}) {
  const group = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const ground = useMemo(() => groundAt(spawn.x, spawn.z), [spawn.x, spawn.z]);
  const seed = useMemo(() => spawn.x * 0.13 + spawn.z * 0.07, [spawn.x, spawn.z]);

  useFrame((state, dt) => {
    if (!group.current || !spin.current) return;
    group.current.visible = !collected && !runtime.current.pendingPickups.has(spawn.spawn_id);
    spin.current.rotation.y += dt * 1.6;
    spin.current.position.y = 1 + Math.sin(state.clock.elapsedTime * 2 + seed) * 0.18;
  });

  if (collected) return null;

  return (
    <group ref={group} position={[spawn.x, ground, spawn.z]}>
      <group ref={spin}>
        <ItemShape item={item} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[0.55, 0.85, 24]} />
        <meshBasicMaterial color={item.color} transparent opacity={0.55} depthWrite={false} />
      </mesh>
      {beacon && (
        <mesh position={[0, 22, 0]}>
          <cylinderGeometry args={[0.18, 0.5, 44, 8, 1, true]} />
          <meshBasicMaterial color={item.color} transparent opacity={0.22} blending={AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
      )}
    </group>
  );
}

export default function Collectibles({ world, save, runtime }: { world: World; save: Save | null; runtime: RefObject<Runtime> }) {
  const collected = useMemo(() => new Set(save?.collected_spawns ?? []), [save?.collected_spawns]);
  const itemById = useMemo(() => new Map(world.items.map((i) => [i.item_id, i])), [world.items]);
  const activeItems = useMemo(() => {
    const out = new Set<string>();
    for (const q of world.quests) if (save?.quests[q.quest_id] === "active") out.add(q.item_id);
    return out;
  }, [world.quests, save?.quests]);

  return (
    <group>
      {world.spawns.map((s) => {
        const item = itemById.get(s.item_id);
        if (!item) return null;
        return (
          <Collectible
            key={s.spawn_id}
            spawn={s}
            item={item}
            beacon={activeItems.has(s.item_id)}
            runtime={runtime}
            collected={collected.has(s.spawn_id)}
          />
        );
      })}
    </group>
  );
}
