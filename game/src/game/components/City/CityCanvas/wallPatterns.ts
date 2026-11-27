// Wall designs for the city houses, painted procedurally on a canvas: a colour map
// and a matching bump map (light = raised) so mortar joints, board laps and timber
// beams catch the light. Patterns tile seamlessly; each knows its real size in metres.
// Greyscale styles are tinted by the house's wall colour (vertex colours); brick and
// stone carry their own colour and only take a light tint.
import { CanvasTexture, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from "three";
import { mulberry32 } from "../../../../utils/random";

export const WALL_STYLES = ["brick", "siding", "stone", "timber", "shingle"] as const;
export type WallStyle = (typeof WALL_STYLES)[number];

const SIZE = 512;

interface Painter {
  /** Real size of one tile (m): width, height. */
  tile: [number, number];
  /** Draw the colour (ctx) and the height (bump) for one tile. */
  paint: (c: CanvasRenderingContext2D, b: CanvasRenderingContext2D, rand: () => number) => void;
  /** Does the colour map carry its own colour (true) or just shade the tint (false)? */
  coloured: boolean;
}

const shade = (v: number) => {
  const n = Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${n},${n},${n})`;
};

const PAINTERS: Record<WallStyle, Painter> = {
  // running-bond brick with recessed mortar, each brick a slightly different red
  brick: {
    tile: [2.4, 1.6],
    coloured: true,
    paint(c, b, rand) {
      const rows = 12;
      const cols = 6;
      const bh = SIZE / rows;
      const bw = SIZE / cols;
      const mortar = 5;
      c.fillStyle = "#cbbfae";
      c.fillRect(0, 0, SIZE, SIZE);
      b.fillStyle = shade(40);
      b.fillRect(0, 0, SIZE, SIZE);
      for (let r = 0; r < rows; r++) {
        const off = r % 2 ? bw / 2 : 0;
        for (let k = -1; k <= cols; k++) {
          const x = k * bw + off;
          const tone = rand();
          const R = 150 + tone * 50;
          const G = 60 + tone * 25 + rand() * 10;
          const B = 45 + tone * 18;
          c.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
          c.fillRect(x + mortar / 2, r * bh + mortar / 2, bw - mortar, bh - mortar);
          b.fillStyle = shade(200 + rand() * 40);
          b.fillRect(x + mortar / 2, r * bh + mortar / 2, bw - mortar, bh - mortar);
        }
      }
    },
  },
  // painted clapboard: overlapping horizontal boards with a shadow under each lap
  siding: {
    tile: [2, 2],
    coloured: false,
    paint(c, b) {
      const boards = 9;
      const h = SIZE / boards;
      for (let i = 0; i < boards; i++) {
        const y = i * h;
        const grad = c.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, shade(255));
        grad.addColorStop(0.85, shade(228));
        grad.addColorStop(1, shade(150));
        c.fillStyle = grad;
        c.fillRect(0, y, SIZE, h);
        const bg = b.createLinearGradient(0, y, 0, y + h);
        bg.addColorStop(0, shade(90));
        bg.addColorStop(1, shade(235));
        b.fillStyle = bg;
        b.fillRect(0, y, SIZE, h);
      }
    },
  },
  // cut stone blocks in courses of varying height, warm grey
  stone: {
    tile: [3, 3],
    coloured: true,
    paint(c, b, rand) {
      c.fillStyle = "#8f877c";
      c.fillRect(0, 0, SIZE, SIZE);
      b.fillStyle = shade(30);
      b.fillRect(0, 0, SIZE, SIZE);
      const courses = [70, 52, 64, 58, 76, 50, 72, 70];
      let y = 0;
      for (const ch of courses) {
        let x = -rand() * 80;
        while (x < SIZE) {
          const w = 70 + rand() * 90;
          const t = rand();
          const R = 165 + t * 40;
          c.fillStyle = `rgb(${R | 0},${(R - 8 - rand() * 10) | 0},${(R - 22 - rand() * 12) | 0})`;
          c.beginPath();
          c.roundRect(x + 4, y + 4, w - 8, ch - 8, 6);
          c.fill();
          b.fillStyle = shade(180 + rand() * 60);
          b.beginPath();
          b.roundRect(x + 4, y + 4, w - 8, ch - 8, 8);
          b.fill();
          // wrap the last block so the tile is seamless
          if (x + w > SIZE) {
            c.fillRect(x - SIZE + 4, y + 4, w - 8, ch - 8);
            b.fillRect(x - SIZE + 4, y + 4, w - 8, ch - 8);
          }
          x += w;
        }
        y += ch;
      }
    },
  },
  // half-timbered: pale plaster between dark oak posts, rails and diagonal braces
  timber: {
    tile: [4, 3.2],
    coloured: false,
    paint(c, b) {
      c.fillStyle = shade(246);
      c.fillRect(0, 0, SIZE, SIZE);
      b.fillStyle = shade(120);
      b.fillRect(0, 0, SIZE, SIZE);
      const beam = 26;
      const dark = "#3a2a20";
      const drawBeam = (fn: (ctx: CanvasRenderingContext2D) => void) => {
        c.fillStyle = dark;
        c.strokeStyle = dark;
        b.fillStyle = shade(240);
        b.strokeStyle = shade(240);
        fn(c);
        fn(b);
      };
      drawBeam((ctx) => {
        ctx.fillRect(0, 0, SIZE, beam); // top rail
        ctx.fillRect(0, SIZE / 2 - beam / 2, SIZE, beam); // middle rail
        ctx.fillRect(0, SIZE - beam, SIZE, beam); // sill
        for (const x of [0, SIZE / 2]) ctx.fillRect(x - beam / 2, 0, beam, SIZE); // posts
        ctx.fillRect(SIZE - beam / 2, 0, beam, SIZE);
        ctx.lineWidth = beam * 0.8;
        ctx.beginPath();
        // braces: an X in the lower half, a chevron above
        ctx.moveTo(0, SIZE);
        ctx.lineTo(SIZE / 2, SIZE / 2);
        ctx.moveTo(SIZE / 2, SIZE);
        ctx.lineTo(SIZE, SIZE / 2);
        ctx.moveTo(0, SIZE / 2);
        ctx.lineTo(SIZE / 4, 0);
        ctx.moveTo(SIZE / 2, SIZE / 2);
        ctx.lineTo(SIZE / 4, 0);
        ctx.moveTo(SIZE / 2, SIZE / 2);
        ctx.lineTo((SIZE * 3) / 4, 0);
        ctx.moveTo(SIZE, SIZE / 2);
        ctx.lineTo((SIZE * 3) / 4, 0);
        ctx.stroke();
      });
      // a little plaster grain
      const rand = mulberry32(7);
      for (let i = 0; i < 2400; i++) {
        c.fillStyle = `rgba(0,0,0,${rand() * 0.05})`;
        c.fillRect(rand() * SIZE, rand() * SIZE, 2, 2);
      }
    },
  },
  // decorative fish-scale shingles, rows offset, each scale shaded at its lower lip
  shingle: {
    tile: [1.8, 1.8],
    coloured: false,
    paint(c, b) {
      const rows = 8;
      const cols = 6;
      const h = SIZE / rows;
      const w = SIZE / cols;
      c.fillStyle = shade(210);
      c.fillRect(0, 0, SIZE, SIZE);
      b.fillStyle = shade(60);
      b.fillRect(0, 0, SIZE, SIZE);
      for (let r = -1; r <= rows; r++) {
        const off = r % 2 ? w / 2 : 0;
        for (let k = -1; k <= cols; k++) {
          const cx = k * w + off + w / 2;
          const top = r * h;
          for (const [ctx, light, edge] of [
            [c, 250, 175],
            [b, 235, 110],
          ] as const) {
            const g = ctx.createLinearGradient(0, top, 0, top + h * 1.4);
            g.addColorStop(0, shade(light));
            g.addColorStop(1, shade(edge));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(cx - w / 2, top);
            ctx.lineTo(cx - w / 2, top + h * 0.6);
            ctx.arc(cx, top + h * 0.6, w / 2, Math.PI, 0, true);
            ctx.lineTo(cx + w / 2, top);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    },
  },
};

const cache = new Map<WallStyle, MeshStandardMaterial>();

/** The (shared) material for one wall style. */
export function wallMaterial(style: WallStyle): MeshStandardMaterial {
  const hit = cache.get(style);
  if (hit) return hit;
  const p = PAINTERS[style];
  const make = () => {
    const el = document.createElement("canvas");
    el.width = el.height = SIZE;
    return el;
  };
  const colour = make();
  const bump = make();
  p.paint(colour.getContext("2d")!, bump.getContext("2d")!, mulberry32(style.length * 97));
  const tex = (el: HTMLCanvasElement, srgb: boolean) => {
    const t = new CanvasTexture(el);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(1 / p.tile[0], 1 / p.tile[1]);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = SRGBColorSpace;
    return t;
  };
  const m = new MeshStandardMaterial({
    map: tex(colour, true),
    bumpMap: tex(bump, false),
    bumpScale: style === "siding" || style === "shingle" ? 2.5 : 3.5,
    vertexColors: true,
    roughness: style === "timber" ? 0.9 : 0.85,
  });
  cache.set(style, m);
  return m;
}

/** Brick and stone show their own colour; only take a hint of the house colour. */
export const ownColour = (style: WallStyle) => PAINTERS[style].coloured;
