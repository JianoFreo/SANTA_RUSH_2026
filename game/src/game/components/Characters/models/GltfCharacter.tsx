// Renders an artist-made .glb as a character:
//  - auto-fit: scaled to the slot's real size, feet on the ground, centred
//  - cloned per instance (skeleton-aware), so ten elves can share one file
//  - rigged models: crossfade between their own idle / walk / work / talk clips
//  - static sculpts: procedural bob, lean, sway and nod driven by the same Motion
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { Box3, Color, Mesh, MeshStandardMaterial, Vector3, type AnimationAction, type Group, type Material } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { MotionRef } from "../motion";
import { DEFAULT_CLIPS, SLOTS, type SlotId } from "./modelSlots";

interface Props {
  slot: SlotId;
  motion?: MotionRef;
  /** Outfit colour for materials listed in the slot's tintMaterials. */
  tint?: string;
  /** Multiplies the slot's fit size (taller / shorter elves). */
  sizeScale?: number;
  seed?: number;
}

export default function GltfCharacter({ slot, motion, tint, sizeScale = 1, seed = 0 }: Props) {
  const config = SLOTS[slot];
  const gltf = useGLTF(config.file);
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);

  // per-instance copy (skinned meshes need SkeletonUtils.clone), plus shadows + tint
  const { scene, fit } = useMemo(() => {
    const copy = cloneSkinned(gltf.scene) as Group;
    const tintColor = tint ? new Color(tint) : null;
    const patterns = (config.tintMaterials ?? []).map((p) => p.toLowerCase());
    copy.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false; // skinned bounds are unreliable once animated
      if (tintColor && patterns.length) {
        const swap = (m: Material) => {
          if (!(m instanceof MeshStandardMaterial)) return m;
          if (!patterns.some((p) => m.name.toLowerCase().includes(p))) return m;
          const c = m.clone();
          c.color = tintColor.clone();
          return c;
        };
        o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
      }
    });

    // fit: scale to the slot's size, stand on y = 0, centre on x/z
    const box = new Box3().setFromObject(copy);
    const size = box.getSize(new Vector3());
    const scale =
      "height" in config.fit
        ? (config.fit.height * sizeScale) / Math.max(size.y, 1e-3)
        : (config.fit.length * sizeScale) / Math.max(size.x, size.z, 1e-3);
    const centre = box.getCenter(new Vector3());
    return { scene: copy, fit: { scale, offset: new Vector3(-centre.x, -box.min.y, -centre.z) } };
  }, [gltf.scene, config, tint, sizeScale]);

  const { actions, names } = useAnimations(gltf.animations, body);
  const clips = useMemo(() => {
    const pats = { ...DEFAULT_CLIPS, ...config.clips };
    const find = (re: RegExp) => names.find((n) => re.test(n));
    return { idle: find(pats.idle) ?? names[0], walk: find(pats.walk), work: find(pats.work), talk: find(pats.talk) };
  }, [names, config.clips]);
  const current = useRef<AnimationAction | null>(null);

  const play = (name: string | undefined) => {
    const next = name ? actions[name] : null;
    if (!next || next === current.current) return;
    next.reset().fadeIn(0.25).play();
    current.current?.fadeOut(0.25);
    current.current = next;
  };

  useEffect(() => {
    play(clips.idle);
  }, [clips.idle]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state) => {
    const m = motion?.current;
    const t = state.clock.elapsedTime + seed;
    const speed = m?.speed ?? 0;
    const rigged = names.length > 0;

    if (rigged) {
      const want = m?.working && clips.work ? clips.work : speed > 0.4 && clips.walk ? clips.walk : m?.talking && clips.talk ? clips.talk : clips.idle;
      play(want);
      if (current.current && want === clips.walk) current.current.timeScale = Math.max(0.6, Math.min(2.2, speed / 3));
    }

    // procedural motion: full for static sculpts, a light touch on top of rigged clips
    const g = body.current;
    if (!g) return;
    const sw = Math.min(1, speed / (slot === "santa" ? 6 : 1.8));
    const amount = rigged ? 0.25 : 1;
    g.position.y = (Math.abs(Math.sin(t * 9)) * 0.06 * sw + Math.sin(t * 1.7) * 0.008) * amount;
    g.rotation.x = (sw * 0.12 + (m?.working ? Math.max(0, Math.sin(t * 7)) * 0.12 : 0)) * amount;
    g.rotation.z = (Math.sin(t * 9) * 0.06 * sw + (m?.talking ? Math.sin(t * 3) * 0.03 : 0)) * amount;
    g.rotation.y = m?.talking && !rigged ? Math.sin(t * 2.3) * 0.08 : 0;
  });

  return (
    <group ref={root} rotation={[0, config.yaw ?? 0, 0]}>
      <group ref={body}>
        <group scale={fit.scale}>
          <primitive object={scene} position={fit.offset} />
        </group>
      </group>
    </group>
  );
}
