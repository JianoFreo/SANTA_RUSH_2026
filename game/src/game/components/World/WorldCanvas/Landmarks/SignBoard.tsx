// Painted wooden sign. Text is drawn to a CanvasTexture (no font downloads, and it is
// properly hidden behind geometry, unlike DOM overlays).
import { useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

interface Props {
  text: string;
  width: number;
  height: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  bg?: string;
  fg?: string;
  border?: string;
}

export default function SignBoard({
  text,
  width,
  height,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  bg = "#2b5c3a",
  fg = "#ffe3a3",
  border = "#e8b84a",
}: Props) {
  const texture = useMemo(() => {
    const px = 96;
    const c = document.createElement("canvas");
    c.width = Math.round(width * px);
    c.height = Math.round(height * px);
    const g = c.getContext("2d")!;
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = border;
    g.lineWidth = Math.max(4, c.height * 0.07);
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, c.width - g.lineWidth, c.height - g.lineWidth);
    let size = c.height * 0.55;
    g.font = `700 ${size}px Georgia, serif`;
    while (g.measureText(text).width > c.width * 0.86 && size > 8) {
      size -= 2;
      g.font = `700 ${size}px Georgia, serif`;
    }
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, c.width / 2, c.height / 2 + size * 0.04);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [text, width, height, bg, fg, border]);
  const board = useMemo(() => new RoundedBoxGeometry(width, height, 0.12, 2, 0.035), [width, height]);

  return (
    <mesh geometry={board} position={position} rotation={rotation} castShadow>
      <meshStandardMaterial attach="material-0" color="#4a2f1c" />
      <meshStandardMaterial attach="material-1" color="#4a2f1c" />
      <meshStandardMaterial attach="material-2" color="#4a2f1c" />
      <meshStandardMaterial attach="material-3" color="#4a2f1c" />
      <meshStandardMaterial attach="material-4" map={texture} roughness={0.8} />
      <meshStandardMaterial attach="material-5" color="#4a2f1c" />
    </mesh>
  );
}
