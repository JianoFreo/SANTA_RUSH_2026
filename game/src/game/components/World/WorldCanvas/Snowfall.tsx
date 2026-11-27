// Snow that always surrounds the camera: particles wrap inside a box centred on it.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, CanvasTexture, type Points } from "three";

const DEFAULT_COUNT = 4000;
const BOX = { x: 90, y: 45, z: 90 };

function flakeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.8)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new CanvasTexture(c);
}

/** `count`: how many flakes fill the box around the camera (fewer = lighter snowfall). */
export default function Snowfall({ count = DEFAULT_COUNT }: { count?: number }) {
  const COUNT = count;
  const points = useRef<Points>(null);
  const { geometry, speeds, texture } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3);
    const speeds = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * BOX.x;
      positions[i * 3 + 1] = Math.random() * BOX.y;
      positions[i * 3 + 2] = (Math.random() - 0.5) * BOX.z;
      speeds[i] = 1.2 + Math.random() * 1.8;
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(positions, 3));
    return { geometry: geo, speeds, texture: flakeTexture() };
  }, [COUNT]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const cam = state.camera.position;
    const t = state.clock.elapsedTime;
    const attr = geometry.attributes.position as BufferAttribute;
    const a = attr.array as Float32Array;
    const wrap = (v: number, centre: number, size: number) => {
      const half = size / 2;
      let d = v - centre;
      if (d < -half) d += size;
      else if (d > half) d -= size;
      return centre + d;
    };
    for (let i = 0; i < COUNT; i++) {
      const j = i * 3;
      a[j] += Math.sin(t * 0.8 + i) * 0.4 * dt + 0.35 * dt;
      a[j + 1] -= speeds[i] * dt;
      a[j + 2] += Math.cos(t * 0.6 + i * 1.3) * 0.4 * dt;
      if (a[j + 1] < cam.y - BOX.y / 2) a[j + 1] += BOX.y;
      else if (a[j + 1] > cam.y + BOX.y / 2) a[j + 1] -= BOX.y;
      a[j] = wrap(a[j], cam.x, BOX.x);
      a[j + 2] = wrap(a[j + 2], cam.z, BOX.z);
    }
    attr.needsUpdate = true;
    if (points.current) points.current.frustumCulled = false;
  });

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial
        map={texture}
        size={0.32}
        sizeAttenuation
        transparent
        depthWrite={false}
        opacity={0.9}
        color="#ffffff"
      />
    </points>
  );
}
