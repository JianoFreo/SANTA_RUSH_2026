import ReindeerModel from "../../../Characters/ReindeerModel";
import SignBoard from "./SignBoard";

/** Open-fronted stable (16x9) with the rest of the team asleep in the hay. Opens to local +Z. */
export default function Stable() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[16, 0.2, 9]} />
        <meshStandardMaterial color="#b89b5e" roughness={1} />
      </mesh>
      <mesh position={[0, 2.5, -4.3]} castShadow receiveShadow>
        <boxGeometry args={[16, 5, 0.4]} />
        <meshStandardMaterial color="#7a3a2a" />
      </mesh>
      {[-7.8, 7.8].map((x) => (
        <mesh key={x} position={[x, 2.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 5, 9]} />
          <meshStandardMaterial color="#7a3a2a" />
        </mesh>
      ))}
      {[-4, 0, 4].map((x) => (
        <mesh key={x} position={[x, 2.5, 4.2]} castShadow>
          <boxGeometry args={[0.35, 5, 0.35]} />
          <meshStandardMaterial color="#4a2f1c" />
        </mesh>
      ))}
      <mesh position={[0, 5.4, 0.3]} rotation={[0.18, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[17, 0.4, 10.4]} />
        <meshStandardMaterial color="#5a2a22" />
      </mesh>
      <mesh position={[0, 5.7, 0.3]} rotation={[0.18, 0, 0]}>
        <boxGeometry args={[16.6, 0.25, 10]} />
        <meshStandardMaterial color="#f4f8ff" roughness={1} />
      </mesh>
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
