// The night watch: stone towers with searchlights sweeping the rooftops. The beam
// footprint follows towerSpot(), the same rule the bust check uses.
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CylinderGeometry, Object3D, Vector3, type Group, type Mesh, type SpotLight } from "three";
import type { Runtime } from "../../../../interface/Game";
import type { CityWatchtower } from "../../../../interface/World";
import { SPOT_RADIUS, towerSpot } from "../../../../utils/city";
import { stone } from "../../World/surfaces";

function Tower({ tower, runtime }: { tower: CityWatchtower; runtime: RefObject<Runtime> }) {
  const beam = useRef<Mesh>(null);
  const spot = useRef<Mesh>(null);
  const light = useRef<SpotLight>(null);
  const head = useRef<Group>(null);
  const target = useMemo(() => new Object3D(), []);
  const beamGeo = useMemo(() => {
    const g = new CylinderGeometry(0.4, SPOT_RADIUS, 1, 24, 1, true);
    g.translate(0, -0.5, 0); // top of the cone at the lamp
    g.rotateX(-Math.PI / 2); // point along -Z so lookAt aims it
    return g;
  }, []);
  const lamp = useMemo(() => new Vector3(tower.x, tower.height + 1.5, tower.z), [tower]);

  useFrame(() => {
    const t = Date.now() / 1000 + runtime.current.serverOffset;
    const s = towerSpot(tower, t);
    const ground = new Vector3(s.x, 0, s.z);
    if (beam.current) {
      beam.current.position.copy(lamp);
      beam.current.lookAt(ground);
      beam.current.rotateY(Math.PI); // geometry points -Z, lookAt points +Z
      beam.current.scale.set(1, 1, lamp.distanceTo(ground));
    }
    if (spot.current) spot.current.position.set(s.x, 0.08, s.z);
    if (head.current) head.current.rotation.y = -s.angle + Math.PI / 2;
    target.position.copy(ground);
    target.updateMatrixWorld();
  });

  return (
    <group>
      <mesh position={[tower.x, tower.height / 2, tower.z]} material={stone("#8a8580")} castShadow receiveShadow>
        <cylinderGeometry args={[1.6, 2.2, tower.height, 16]} />
      </mesh>
      <mesh position={[tower.x, tower.height + 0.3, tower.z]} material={stone("#6f6a64")} castShadow>
        <cylinderGeometry args={[2.4, 2.0, 0.6, 16]} />
      </mesh>
      <group ref={head} position={[tower.x, tower.height + 1.5, tower.z]}>
        <mesh>
          <cylinderGeometry args={[0.6, 0.8, 1.2, 16]} />
          <meshStandardMaterial color="#2a2a33" metalness={0.6} roughness={0.4} />
        </mesh>
      </group>
      <mesh ref={beam} geometry={beamGeo}>
        <meshBasicMaterial color="#fff4c8" transparent opacity={0.12} blending={AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={spot} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[SPOT_RADIUS, 40]} />
        <meshBasicMaterial color="#fff1b8" transparent opacity={0.35} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <spotLight
        ref={light}
        position={lamp}
        target={target}
        angle={0.22}
        penumbra={0.5}
        intensity={2500}
        distance={160}
        decay={1.6}
        color="#fff1c8"
      />
      <primitive object={target} />
    </group>
  );
}

export default function Watchtowers({ towers, runtime }: { towers: CityWatchtower[]; runtime: RefObject<Runtime> }) {
  return (
    <group>
      {towers.map((t) => (
        <Tower key={t.tower_id} tower={t} runtime={runtime} />
      ))}
    </group>
  );
}
