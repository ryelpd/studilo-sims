import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Classroom, PaperTag, TABLE_TOP } from '../../kit/props';
import { canvasTexture } from '../../kit/canvasTex';
import { PbrMaterial } from '../../textures';
import { Label3D } from '../../Label3D';
import { setWarna, useWarna } from '../../../../store/warnaStore';
import { newtonBlend, SPECTRUM } from '../../../../science/optics';

/* ============================================================================
 * 3A · Cakram Newton — bright room. A 7-sector colour disc on a toy motor
 * stand. It spins at the chosen speed (eased spin-up/down); the material
 * smears the sectors over the angle the disc turns during the eye's
 * "afterimage" time and blends toward near-white with newtonBlend(rps).
 * ========================================================================== */

const Y = TABLE_TOP;
const R = 0.17;
const AXLE_Y = Y + 0.26;

function sectorTexture() {
  return canvasTexture(1024, 1024, (c, w) => {
    const cx = w / 2;
    const n = SPECTRUM.length;
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, w);
    SPECTRUM.forEach((b, i) => {
      c.beginPath();
      c.moveTo(cx, cx);
      c.arc(cx, cx, cx, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
      c.closePath();
      c.fillStyle = b.hex;
      c.fill();
    });
    // hub
    c.beginPath();
    c.arc(cx, cx, w * 0.07, 0, Math.PI * 2);
    c.fillStyle = '#f8fafc';
    c.fill();
  });
}

/** Standard PBR material whose map is smeared around the centre (motion blur) and blended to white. */
function useDiscMaterial() {
  const tex = useMemo(() => sectorTexture(), []);
  const uniforms = useMemo(() => ({ uBlur: { value: 0 }, uBlend: { value: 0 }, uWhite: { value: new THREE.Color('#f3f1ec') } }), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uBlur = uniforms.uBlur;
      shader.uniforms.uBlend = uniforms.uBlend;
      shader.uniforms.uWhite = uniforms.uWhite;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBlur;\nuniform float uBlend;\nuniform vec3 uWhite;')
        .replace(
          '#include <map_fragment>',
          /* glsl */ `
          #ifdef USE_MAP
            vec2 cc = vMapUv - 0.5;
            float rr = length(cc);
            float aa = atan(cc.y, cc.x);
            vec4 acc = vec4(0.0);
            for (int i = 0; i < 24; i++) {
              float o = (float(i) / 23.0 - 0.5) * uBlur;
              acc += texture2D(map, 0.5 + rr * vec2(cos(aa + o), sin(aa + o)));
            }
            vec4 sampledDiffuseColor = acc / 24.0;
            sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, uWhite, uBlend);
            diffuseColor *= sampledDiffuseColor;
          #endif
          `,
        );
    };
    m.customProgramCacheKey = () => 'warna-newton-disc';
    return m;
  }, [tex, uniforms]);
  return { mat, uniforms };
}

export const NewtonDiscBench: React.FC = () => {
  const spin = useWarna((s) => s.spin);
  const speed = useWarna((s) => s.speed);
  const disc = useRef<THREE.Group>(null);
  const knob = useRef<THREE.Mesh>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const rps = useRef(0);
  const { mat, uniforms } = useDiscMaterial();

  useFrame((_, dt) => {
    const goal = spin ? speed : 0;
    rps.current += (goal - rps.current) * (1 - Math.exp(-dt * 1.4));
    if (Math.abs(goal - rps.current) < 0.003) rps.current = goal;
    const r = rps.current;
    if (disc.current) disc.current.rotation.z -= r * Math.PI * 2 * Math.min(dt, 0.05);
    // the eye keeps an image for ~1/20 s: the disc smears over that angle
    uniforms.uBlur.value = Math.min(Math.PI * 2, (Math.max(0, r - 0.4) * Math.PI * 2) / 22);
    uniforms.uBlend.value = newtonBlend(r);
    if (knob.current) knob.current.rotation.y = -0.3 - (speed / 14) * 4.2;
    if (led.current) led.current.emissiveIntensity = spin ? 2.4 : 0.05;
  });

  return (
    <>
      <SceneCamera target={[0, Y + 0.2, 0]} dir={[0.32, 0.22, 1]} fit={[0.95, 0.62]} minDistance={0.5} maxDistance={6} />
      <Classroom />
      {/* base board */}
      <RoundedBox args={[0.44, 0.035, 0.24]} radius={0.01} smoothness={3} position={[0, Y + 0.0175, 0]} castShadow receiveShadow>
        <PbrMaterial tex="painted_wood" color="#fde047" roughness={0.45} clearcoat={0.5} />
      </RoundedBox>
      {/* post */}
      <mesh position={[0, (AXLE_Y - Y) / 2 + 0.017, -0.05]} castShadow>
        <boxGeometry args={[0.05, AXLE_Y - Y, 0.03]} />
        <PbrMaterial tex="painted_wood" color="#3b82f6" roughness={0.45} clearcoat={0.5} />
      </mesh>
      {/* toy motor box behind the disc */}
      <RoundedBox args={[0.1, 0.08, 0.08]} radius={0.012} smoothness={3} position={[0, AXLE_Y, -0.1]} castShadow>
        <PbrMaterial tex="toy_plastic" color="#22c55e" roughness={0.35} clearcoat={0.6} />
      </RoundedBox>
      <mesh position={[0.032, AXLE_Y + 0.044, -0.1]}>
        <sphereGeometry args={[0.007, 12, 8]} />
        <meshStandardMaterial ref={led} color="#ef4444" emissive="#ef4444" emissiveIntensity={0.05} toneMapped={false} />
      </mesh>
      {/* speed knob on the base (turns with the speed setting) */}
      <group position={[0.15, Y + 0.035, 0.05]}>
        <mesh position={[0, 0.008, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.032, 0.016, 28]} />
          <PbrMaterial tex="flashlight_metal" color="#e5e7eb" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh ref={knob} position={[0, 0.024, 0]} castShadow onClick={(e) => { e.stopPropagation(); setWarna({ spin: !spin }); }}>
          <cylinderGeometry args={[0.022, 0.024, 0.02, 24]} />
          <PbrMaterial tex="toy_plastic" color="#e11d74" roughness={0.3} clearcoat={0.7} />
          <mesh position={[0, 0.011, 0.012]}>
            <boxGeometry args={[0.005, 0.003, 0.018]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </mesh>
      </group>
      {/* axle */}
      <mesh position={[0, AXLE_Y, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 0.1, 12]} />
        <PbrMaterial tex="flashlight_metal" color="#cbd5e1" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* the colour disc */}
      <group ref={disc} position={[0, AXLE_Y, 0]}>
        <mesh position={[0, 0, -0.004]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[R + 0.004, R + 0.004, 0.006, 96]} />
          <PbrMaterial tex="cardboard" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0, 0.0005]} material={mat}>
          <circleGeometry args={[R, 128]} />
        </mesh>
        <mesh position={[0, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.01, 24]} />
          <PbrMaterial tex="flashlight_metal" color="#f1f5f9" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>
      <PaperTag text="Cakram Newton" color="#fbcfe8" position={[-0.08, Y + 0.035, 0.095]} width={0.2} />
      <Label3D position={[0.15, Y + 0.09, 0.05]} title="Tombol putar" side="right" small color="#be185d" />
    </>
  );
};
