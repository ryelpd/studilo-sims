import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { cached } from "../pbr/canvas";
import { getEnamel, useMetals } from "../pbr/materials";
import { getLcdTexture } from "../pbr/printed";

function box(w: number, h: number, d: number, r: number) {
  return cached(
    `rbox:${w}:${h}:${d}:${r}`,
    () => new RoundedBoxGeometry(w, h, d, 3, r),
  );
}

/** Platter top height: things being weighed stand here. */
export const PAN_Y = 1.8;

/** A kitchen scale: glossy teal body, stainless platter and a backlit seven-segment display. */
export function Balance({ value }: { value: number }) {
  const metals = useMetals();
  const lcd = getLcdTexture(value, "g");
  const body = getEnamel("#2b827d", { roughness: 0.3, clearcoat: 1 });
  const button = getEnamel("#f2f0ea", { roughness: 0.35 });
  return (
    <group>
      <mesh geometry={box(4.2, 1.3, 2.85, 0.22)} material={body} position-y={0.65} castShadow receiveShadow />
      {/* display bezel and the lit glass */}
      <mesh geometry={box(3.05, 0.8, 0.12, 0.07)} material={metals.black} position={[-0.32, 0.7, 1.45]} castShadow />
      <mesh position={[-0.32, 0.7, 1.515]}>
        <planeGeometry args={[2.85, 0.62]} />
        <meshStandardMaterial
          map={lcd.map}
          emissive="#ffffff"
          emissiveMap={lcd.emissive}
          emissiveIntensity={1.5}
          roughness={0.18}
          metalness={0}
          envMapIntensity={1.4}
        />
      </mesh>
      {/* two soft-touch buttons */}
      {[0, 1].map((k) => (
        <group key={k} position={[1.42 + k * 0.46, 0.7, 1.43]} rotation-x={Math.PI / 2}>
          <mesh material={metals.chrome} castShadow>
            <cylinderGeometry args={[0.17, 0.17, 0.05, 28]} />
          </mesh>
          <mesh material={button} position-y={0.032}>
            <cylinderGeometry args={[0.135, 0.135, 0.03, 28]} />
          </mesh>
        </group>
      ))}
      <mesh geometry={box(2, 0.28, 1.7, 0.08)} material={metals.steel} position-y={1.4} castShadow receiveShadow />
      <mesh geometry={box(4.45, 0.28, 3, 0.14)} material={metals.steel} position-y={1.66} castShadow receiveShadow />
    </group>
  );
}
