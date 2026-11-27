// Paved walkways along the village paths: a ribbon of stone flags that follows the
// ground, edged with granite kerbs, from the cobbled plaza out to every destination.
// The flagstone pattern is painted on a canvas (colour + bump), sized in metres.
import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, BoxGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PATHS, PLAZA_RADIUS } from "../../../../utils/paths";
import { heightAt } from "../../../../utils/terrain";
import { mulberry32 } from "../../../../utils/random";

/** Walkway width (m), not counting the kerbs. */
const WIDTH = 3.2;
const LIFT = 0.05;
const KERB_W = 0.26;
const KERB_H = 0.14;
const STEP = 1;

/** Irregular stone flags in staggered courses, with dark joints. */
function flagstoneMaterial() {
  const SIZE = 512;
  const make = () => {
    const el = document.createElement("canvas");
    el.width = el.height = SIZE;
    return el;
  };
  const colour = make();
  const bump = make();
  const c = colour.getContext("2d")!;
  const b = bump.getContext("2d")!;
  const rand = mulberry32(31);
  c.fillStyle = "#5b5752";
  c.fillRect(0, 0, SIZE, SIZE);
  b.fillStyle = "#202020";
  b.fillRect(0, 0, SIZE, SIZE);
  const rows = [118, 140, 126, 128];
  let y = 0;
  for (const rh of rows) {
    let x = -rand() * 120;
    while (x < SIZE) {
      const w = 100 + rand() * 120;
      const t = rand();
      const g = 150 + t * 45;
      const fill = `rgb(${g | 0},${(g - 4 - rand() * 8) | 0},${(g - 10 - rand() * 10) | 0})`;
      const lift = (190 + rand() * 50) | 0;
      const bumpFill = `rgb(${lift},${lift},${lift})`;
      for (const dx of [0, -SIZE]) {
        if (dx && x + w <= SIZE) continue;
        c.fillStyle = fill;
        c.beginPath();
        c.roundRect(x + dx + 5, y + 5, w - 10, rh - 10, 10);
        c.fill();
        b.fillStyle = bumpFill;
        b.beginPath();
        b.roundRect(x + dx + 5, y + 5, w - 10, rh - 10, 12);
        b.fill();
      }
      x += w;
    }
    y += rh;
  }
  // frost and grit
  for (let i = 0; i < 5000; i++) {
    const v = rand();
    c.fillStyle = v < 0.5 ? `rgba(255,255,255,${rand() * 0.12})` : `rgba(0,0,0,${rand() * 0.08})`;
    c.fillRect(rand() * SIZE, rand() * SIZE, 2, 2);
  }
  const tex = (el: HTMLCanvasElement, srgb: boolean) => {
    const t = new CanvasTexture(el);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(1 / 2.6, 1 / 2.6);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = SRGBColorSpace;
    return t;
  };
  return new MeshStandardMaterial({ map: tex(colour, true), bumpMap: tex(bump, false), bumpScale: 2.2, roughness: 0.92 });
}

/** A strip of flags along one path segment, draped over the ground. */
function ribbon(ax: number, az: number, bx: number, bz: number): BufferGeometry {
  const len = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / len;
  const uz = (bz - az) / len;
  const nx = -uz;
  const nz = ux;
  const steps = Math.max(1, Math.ceil(len / STEP));
  const across = 4;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * len;
    for (let j = 0; j <= across; j++) {
      const o = (j / across - 0.5) * WIDTH;
      const x = ax + ux * t + nx * o;
      const z = az + uz * t + nz * o;
      pos.push(x, heightAt(x, z) + LIFT, z);
      uv.push(t, o);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j;
      const b = a + across + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** A round pad where two walkways meet, so the corners are filled. */
function joint(x: number, z: number): BufferGeometry {
  const g = new CircleGeometry(WIDTH / 2, 20);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as BufferAttribute;
  const uv = g.attributes.uv as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i) + x;
    const pz = pos.getZ(i) + z;
    pos.setXYZ(i, px, heightAt(px, pz) + LIFT - 0.005, pz);
    uv.setXY(i, px, pz);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** Granite kerb blocks down both edges of a segment. */
function kerbs(ax: number, az: number, bx: number, bz: number, out: BufferGeometry[]) {
  const len = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / len;
  const uz = (bz - az) / len;
  const heading = Math.atan2(ux, uz);
  const piece = 1.2;
  for (let t = piece / 2; t < len; t += piece) {
    for (const side of [-1, 1]) {
      const o = side * (WIDTH / 2 + KERB_W / 2);
      const x = ax + ux * t - uz * o;
      const z = az + uz * t + ux * o;
      const g = new BoxGeometry(KERB_W, KERB_H, piece - 0.04);
      g.rotateY(heading);
      g.translate(x, heightAt(x, z) + KERB_H / 2, z);
      out.push(g.toNonIndexed());
    }
  }
}

export default function Pavements() {
  const { walk, kerb } = useMemo(() => {
    const walks: BufferGeometry[] = [];
    const kerbParts: BufferGeometry[] = [];
    const ends = new Map<string, { x: number; z: number }>();
    for (const [ax0, az0, bx, bz] of PATHS) {
      // start at the edge of the cobbled plaza, not across it
      let ax = ax0;
      let az = az0;
      if (Math.hypot(ax, az) < PLAZA_RADIUS) {
        const len = Math.hypot(bx - ax, bz - az);
        const t = (PLAZA_RADIUS - 0.4) / len;
        ax = ax + (bx - ax) * t;
        az = az + (bz - az) * t;
      } else {
        ends.set(`${ax},${az}`, { x: ax, z: az });
      }
      ends.set(`${bx},${bz}`, { x: bx, z: bz });
      walks.push(ribbon(ax, az, bx, bz));
      kerbs(ax, az, bx, bz, kerbParts);
    }
    for (const e of ends.values()) walks.push(joint(e.x, e.z));
    return { walk: mergeGeometries(walks, false)!, kerb: mergeGeometries(kerbParts, false)! };
  }, []);

  const mats = useMemo(() => ({ flags: flagstoneMaterial(), kerb: new MeshStandardMaterial({ color: "#8e8a85", roughness: 0.8 }) }), []);

  return (
    <group>
      <mesh geometry={walk} material={mats.flags} receiveShadow />
      <mesh geometry={kerb} material={mats.kerb} castShadow receiveShadow />
    </group>
  );
}
