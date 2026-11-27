import ReindeerModel from "../../../Characters/ReindeerModel";
import SignBoard from "./SignBoard";
import { MBox, Roof } from "./parts";
import { paintedWood, wood } from "../../surfaces";

/** Open-fronted stable (16x9) with the rest of the team asleep in the hay. Opens to local +Z. */
export default function Stable() {
  return (
    <group>
      <MBox size={[16, 0.2, 9]} material={wood("#c9a66e")} position={[0, 0.05, 0]} />
      <MBox size={[16, 5, 0.4]} material={paintedWood("#7c2e22")} position={[0, 2.5, -4.3]} />
      {[-7.8, 7.8].map((x) => (
        <MBox key={x} size={[0.4, 5, 9]} material={paintedWood("#7c2e22")} position={[x, 2.5, 0]} />
      ))}
      {[-4, 0, 4].map((x) => (
        <MBox key={x} size={[0.35, 5, 0.35]} material={wood("#6b4a34")} position={[x, 2.5, 4.2]} />
      ))}
      <MBox size={[16.4, 0.4, 0.4]} material={wood("#6b4a34")} position={[0, 5, 4.2]} />
      <Roof length={17} span={10.4} height={2.6} color="#4a4a52" position={[0, 5.2, 0]} sag={0.28} />
      <SignBoard text="REINDEER STABLE" width={5} height={0.9} position={[0, 4.4, 4.45]} bg="#7a3a2a" />
      {/* hay */}
      {[-5.5, -2.5, 3, 6].map((x, i) => (
        <mesh key={x} position={[x, 0.55, -3 + (i % 2) * 0.6]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.7, 0.7, 1.4, 12]} />
          <meshStandardMaterial color="#d8b85a" roughness={1} />
        </mesh>
      ))}
      {/* sleeping team */}
      {[-4.5, -1.5, 1.5, 4.5].map((x, i) => (
        <group key={x} position={[x, 0, -0.5 + (i % 2) * 0.8]} rotation={[0, 0.5 - i * 0.35, 0]}>
          <ReindeerModel resting color={["#7a4e33", "#8b5a3c", "#6b4430", "#94603f"][i]} seed={i * 1.7} />
        </group>
      ))}
      <pointLight position={[0, 3.5, 1]} color="#ffb867" intensity={14} distance={14} decay={1.6} />
    </group>
  );
}
