// Camera-like finishing: denoised ambient occlusion grounds every object (no more
// "floating primitives"), bloom makes lamps and windows glow, ACES tone mapping gives
// filmic highlights, and a soft vignette frames the shot.
import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { N8AOPostPass } from "n8ao";
import { Color } from "three";

function AmbientOcclusion() {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const pass = useMemo(() => {
    const p = new N8AOPostPass(scene, camera, size.width, size.height);
    p.setQualityMode("Medium");
    Object.assign(p.configuration, {
      aoRadius: 2.2,
      distanceFalloff: 0.6,
      intensity: 2.6,
      color: new Color("#0b1430"), // occlusion picks up the night sky's blue
      gammaCorrection: false, // tone mapping happens later in the chain
      halfRes: true,
    });
    return p;
  }, [scene, camera]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    pass.setSize(size.width, size.height);
  }, [pass, size.width, size.height]);

  useEffect(() => () => pass.dispose(), [pass]);
  return <primitive object={pass} />;
}

export default function PostFX() {
  return (
    <EffectComposer multisampling={0}>
      <AmbientOcclusion />
      <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.9} radius={0.75} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={0.55} />
      <SMAA />
    </EffectComposer>
  );
}
