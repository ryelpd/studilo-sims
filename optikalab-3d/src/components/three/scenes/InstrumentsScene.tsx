import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Billboard, Edges, Text } from '@react-three/drei';
import {
  CM_PER_UNIT,
  computeMagnifier,
  computePeriscopeStatus,
  PERISCOPE_LAYOUT,
  LUP_FOCAL_CM,
} from '../../../physics/opticsEngine';
import { useOptics } from '../../../store/OpticsContext';
import { TABLE_TOP_BY_MODULE } from '../tableLayout';
import { ObserverEye3D } from '../ObserverEye3D';
import {
  CandleOrArrow3D,
  CurvedMirror3D,
  DashedRay3D,
  GlassLens3D,
  OpticalRail3D,
  RayBeam3D,
} from '../OpticalPrimitives';

export const InstrumentsScene: React.FC = () => {
  const {
    instrumentId,
    cameraFocusPos,
    cameraAperture,
    lupObjectCm,
    microscopeShift,
    telescopeTubeDelta,
    periscopeAngle1,
    periscopeAngle2,
    showTools,
  } = useOptics();

  // Hooks must run on every render, before any instrument-specific early return.
  const status = useMemo(
    () => computePeriscopeStatus(periscopeAngle1, periscopeAngle2),
    [periscopeAngle1, periscopeAngle2]
  );

  // 1. KAMERA
  if (instrumentId === 'kamera') {
    const lensX = -1.1 + cameraFocusPos * 1.1; // optimal around x = -1.1 when sensor at +1.9
    const focusError = Math.abs(cameraFocusPos);
    const isFocused = focusError < 0.14;
    const sensorX = 1.9;
    const convergenceX = sensorX + cameraFocusPos * 1.6;
    const apertureRadius = 0.25 + cameraAperture * 0.75;

    return (
      <group>
        <OpticalRail3D length={15} y={-1.95} showRuler={showTools} />
        {/* Translucent Camera Cutaway Box */}
        <mesh position={[0.45, 0, 0]}>
          <boxGeometry args={[3.4, 3.0, 2.8]} />
          <meshPhysicalMaterial
            color="#dbe4ee"
            transparent
            opacity={0.14}
            roughness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.03}
            envMapIntensity={1.4}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
          <Edges threshold={20} color="#334155" />
        </mesh>

        {/* Movable Convex Lens */}
        <GlassLens3D variant="convex" height={2.4} thickness={0.36} position={[lensX, 0, 0]} mounted />
        <Text position={[lensX, 1.75, 0]} fontSize={0.24} color="#0284c7" anchorX="center">
          Lensa Cembung
        </Text>

        {/* Diaphragm Aperture Ring */}
        <mesh position={[lensX + 0.5, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <ringGeometry args={[apertureRadius, 1.25, 24]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} side={THREE.DoubleSide} />
        </mesh>

        {/* Rear CMOS Sensor */}
        <mesh position={[sensorX, 0, 0]}>
          <boxGeometry args={[0.14, 2.2, 2.0]} />
          <meshStandardMaterial
            color={isFocused ? '#16a34a' : '#334155'}
            emissive={isFocused ? '#16a34a' : '#000000'}
            emissiveIntensity={0.45}
          />
        </mesh>
        <Text position={[sensorX, 1.55, 0]} fontSize={0.24} color="#0f172a" anchorX="center">
          Sensor / Film
        </Text>

        {/* Distant Object Candle */}
        <CandleOrArrow3D x={-5.8} heightU={1.4} isObject label="Objek" />
        <CandleOrArrow3D x={convergenceX} heightU={-0.65} isVirtual={!isFocused} label="Bayangan" />

        <RayBeam3D start={[-5.8, 1.4, 0]} end={[lensX, 0.85 * cameraAperture, 0]} color="#ef4444" />
        <RayBeam3D start={[lensX, 0.85 * cameraAperture, 0]} end={[convergenceX, -0.65, 0]} color="#ef4444" />
        <RayBeam3D start={[-5.8, 1.4, 0]} end={[lensX, -0.85 * cameraAperture, 0]} color="#2563eb" />
        <RayBeam3D start={[lensX, -0.85 * cameraAperture, 0]} end={[convergenceX, -0.65, 0]} color="#2563eb" />
      </group>
    );
  }

  // 2. LUP (KACA PEMBESAR)
  if (instrumentId === 'lup') {
    const fCm = LUP_FOCAL_CM;
    const lup = computeMagnifier(lupObjectCm, fCm);
    const sU = lupObjectCm / CM_PER_UNIT;
    const fU = fCm / CM_PER_UNIT;
    const objH = 0.7;
    const viewLeftX = -6.8;
    const eyeRayX = 4.1;

    // Ray 1: parallel to axis, refracted through F2 -> line y = objH * (1 - x/fU)
    // Ray 2: through optical centre (undeviated)   -> line y = -objH * x / sU
    const ray1Y = (x: number) => objH * (1 - x / fU);
    const ray2Y = (x: number) => (-objH * x) / sU;

    const imgXU = Number.isFinite(lup.imageDistanceCm) ? lup.imageDistanceCm / CM_PER_UNIT : -Infinity;
    const imageInView = imgXU >= viewLeftX;
    const imgH = imageInView ? objH * lup.lateralMagnification : 0;
    // Dashed back-extensions end at the virtual image if visible, otherwise at the view edge.
    const extX = imageInView ? imgXU : viewLeftX;

    const modeLabel: Record<typeof lup.mode, string> = {
      'akomodasi-maks': 'Akomodasi Maksimum',
      'tak-berakomodasi': 'Tidak Berakomodasi (bayangan di tak hingga)',
      berakomodasi: 'Berakomodasi',
      'terlalu-dekat': 'Bayangan terlalu dekat',
    };

    return (
      <group>
        <OpticalRail3D length={15} y={-1.95} showRuler={showTools} focalCm={fCm} showFocalMarkers />
        <GlassLens3D variant="convex" height={3.2} thickness={0.44} position={[0, 0, 0]} />
        {/* Magnifier Handle */}
        <mesh position={[0, -2.3, 0]}>
          <cylinderGeometry args={[0.14, 0.16, 1.6, 16]} />
          <meshStandardMaterial color="#334155" metalness={0.4} />
        </mesh>

        {/* Object inside (or at) the focal length */}
        <CandleOrArrow3D x={-sU} heightU={objH} isObject label={`Benda (s=${lupObjectCm.toFixed(1)}cm)`} />
        {imageInView && (
          <CandleOrArrow3D
            x={imgXU}
            heightU={imgH}
            isVirtual
            label={`Bayangan Maya (${lup.angularMagnification.toFixed(2)}×)`}
          />
        )}

        {/* Observer eye symbol on right */}
        <mesh position={[4.5, 0, 0]}>
          <sphereGeometry args={[0.42, 20, 20]} />
          <meshStandardMaterial color="#e0f2fe" />
        </mesh>
        <Text position={[4.5, 0.75, 0]} fontSize={0.24} color="#0f172a" anchorX="center">
          Mata Pengamat
        </Text>

        {/* Principal rays emerging toward eye + virtual back extensions */}
        <RayBeam3D start={[-sU, objH, 0]} end={[0, objH, 0]} color="#ef4444" />
        <RayBeam3D start={[0, objH, 0]} end={[eyeRayX, ray1Y(eyeRayX), 0]} color="#ef4444" />
        <DashedRay3D
          points={[
            [0, objH, 0],
            [extX, ray1Y(extX), 0],
          ]}
          color="#ef4444"
        />
        <RayBeam3D start={[-sU, objH, 0]} end={[0, 0, 0]} color="#2563eb" />
        <RayBeam3D start={[0, 0, 0]} end={[eyeRayX, ray2Y(eyeRayX), 0]} color="#2563eb" />
        <DashedRay3D
          points={[
            [0, 0, 0],
            [extX, ray2Y(extX), 0],
          ]}
          color="#2563eb"
        />
        <Text position={[-fU, -0.7, 0]} fontSize={0.2} color="#64748b" anchorX="center">
          {modeLabel[lup.mode]}
        </Text>
      </group>
    );
  }

  // 3. MIKROSKOP
  if (instrumentId === 'mikroskop') {
    const objX = -4.2 + microscopeShift;
    const obLensX = -2.4;
    const interX = 0.65 - microscopeShift * 1.4;
    const okLensX = 2.8;

    return (
      <group>
        <OpticalRail3D length={16} y={-1.95} showRuler={showTools} />
        {/* Cutaway microscope barrel */}
        <mesh position={[0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.65, 1.65, 5.8, 28, 1, true]} />
          <meshPhysicalMaterial
            color="#dbe4ee"
            transparent
            opacity={0.14}
            roughness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.03}
            envMapIntensity={1.4}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
          <Edges threshold={20} color="#334155" />
        </mesh>

        <GlassLens3D variant="convex" height={2.2} thickness={0.38} position={[obLensX, 0, 0]} mounted />
        <Text position={[obLensX, 1.55, 0]} fontSize={0.23} color="#0284c7" anchorX="center">
          Lensa Objektif
        </Text>

        <GlassLens3D variant="convex" height={2.8} thickness={0.34} position={[okLensX, 0, 0]} mounted />
        <Text position={[okLensX, 1.8, 0]} fontSize={0.23} color="#0284c7" anchorX="center">
          Lensa Okuler
        </Text>

        <CandleOrArrow3D x={objX} heightU={0.55} isObject label="Preparat" />
        <CandleOrArrow3D x={interX} heightU={-1.15} label="Bayangan Antara (Nyata)" />
        <CandleOrArrow3D x={-5.8} heightU={-2.2} isVirtual label="Bayangan Akhir (Maya)" />

        <RayBeam3D start={[objX, 0.55, 0]} end={[obLensX, 0.55, 0]} color="#ef4444" />
        <RayBeam3D start={[obLensX, 0.55, 0]} end={[interX, -1.15, 0]} color="#ef4444" />
        <RayBeam3D start={[interX, -1.15, 0]} end={[okLensX, -1.15, 0]} color="#16a34a" />
        <RayBeam3D start={[okLensX, -1.15, 0]} end={[5.6, -0.45, 0]} color="#16a34a" />
        <DashedRay3D
          points={[
            [okLensX, -1.15, 0],
            [-5.8, -2.2, 0],
          ]}
          color="#16a34a"
        />
      </group>
    );
  }

  // 4. TELESKOP (TEROPONG BINTANG)
  if (instrumentId === 'teleskop') {
    const obX = -3.4;
    const okX = 3.2 + telescopeTubeDelta * 1.4;
    const focalMeetX = 1.3;
    const isSharp = Math.abs(telescopeTubeDelta) < 0.14;

    return (
      <group>
        <OpticalRail3D length={16} y={-1.95} showRuler={showTools} />
        <mesh position={[(obX + okX) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.85, 1.4, okX - obX + 0.8, 28, 1, true]} />
          <meshPhysicalMaterial
            color="#dbe4ee"
            transparent
            opacity={0.14}
            roughness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.03}
            envMapIntensity={1.4}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
          <Edges threshold={20} color="#334155" />
        </mesh>

        <GlassLens3D variant="convex" height={3.5} thickness={0.36} position={[obX, 0, 0]} mounted />
        <Text position={[obX, 2.1, 0]} fontSize={0.24} color="#0284c7" anchorX="center">
          Objektif (f_ob besar)
        </Text>

        <GlassLens3D variant="convex" height={2.1} thickness={0.34} position={[okX, 0, 0]} mounted />
        <Text position={[okX, 1.55, 0]} fontSize={0.24} color="#0284c7" anchorX="center">
          Okuler (f_ok kecil)
        </Text>

        {/* Focal junction indicator */}
        <mesh position={[focalMeetX, 0, 0]}>
          <sphereGeometry args={[0.12, 16, 16]} />
          <meshBasicMaterial color={isSharp ? '#16a34a' : '#f59e0b'} />
        </mesh>

        {/* Parallel starlight rays entering from infinity */}
        {[-1.1, 1.1].map((yVal) => {
          const outY = -yVal * 0.42;
          const exitSlope = isSharp ? 0 : telescopeTubeDelta * 0.35 * Math.sign(yVal);
          return (
            <group key={yVal}>
              <RayBeam3D start={[-7.2, yVal, 0]} end={[obX, yVal, 0]} color="#f59e0b" />
              <RayBeam3D start={[obX, yVal, 0]} end={[focalMeetX, 0, 0]} color="#f59e0b" />
              <RayBeam3D start={[focalMeetX, 0, 0]} end={[okX, outY, 0]} color="#2563eb" />
              <RayBeam3D
                start={[okX, outY, 0]}
                end={[6.5, outY + exitSlope, 0]}
                color={isSharp ? '#16a34a' : '#ef4444'}
              />
            </group>
          );
        })}
      </group>
    );
  }

  // 5. PERISKOP (2 CERMIN DATAR): traced with the law of reflection in computePeriscopeStatus.
  const P = PERISCOPE_LAYOUT;
  const tableTop = TABLE_TOP_BY_MODULE.instruments;
  const tubeH = P.tubeTop - P.tubeBottom;
  // A vertical plane mirror has its silver face towards −x; rotating it by (α − 90°) gives a
  // "/" mirror at α from the horizontal facing up-left (Cermin 2, towards the observer).
  // Cermin 1 is turned half a turn more so its silver faces down-right, towards the object.
  const rot2 = ((periscopeAngle2 - 90) * Math.PI) / 180;
  const rot1 = rot2 + ((periscopeAngle1 - periscopeAngle2) * Math.PI) / 180 + Math.PI;
  const path = status.points.map(([x, y]) => [x, y, 0] as [number, number, number]);
  const candleLift = P.yTop - 1.2; // flame of a 1.4-unit candle sits ~1.2 above its base

  return (
    <group>
      {/* Wall between the object and the observer */}
      <mesh position={[P.wallX, (tableTop + P.wallTop) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.7, P.wallTop - tableTop, 3.2]} />
        <meshStandardMaterial color="#a8552a" roughness={0.88} />
      </mesh>
      <Billboard position={[P.wallX, P.wallTop - 0.4, 1.95]}>
        <Text fontSize={0.24} color="#78350f" anchorX="center" outlineWidth={0.012} outlineColor="#ffffff">
          Penghalang
        </Text>
      </Billboard>

      {/* Periscope tube: clear acrylic so the mirrors are visible, on a base plate */}
      <mesh position={[P.tubeX, (P.tubeTop + P.tubeBottom) / 2, 0]}>
        <boxGeometry args={[P.tubeHalfW * 2, tubeH, P.tubeHalfW * 2]} />
        <meshPhysicalMaterial
          color="#dbe4ee"
          transparent
          opacity={0.14}
          roughness={0.04}
          clearcoat={1}
          clearcoatRoughness={0.03}
          envMapIntensity={1.4}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
        <Edges threshold={20} color="#334155" />
      </mesh>
      <mesh position={[P.tubeX, (P.tubeBottom + tableTop) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[P.tubeHalfW * 2 + 0.3, P.tubeBottom - tableTop, P.tubeHalfW * 2 + 0.3]} />
        <meshStandardMaterial color="#1d2025" metalness={0.6} roughness={0.45} />
      </mesh>
      {/* Openings: upper one faces the object, lower one faces the observer */}
      {[
        { x: P.tubeX + P.tubeHalfW + 0.005, y: P.yTop },
        { x: P.tubeX - P.tubeHalfW - 0.005, y: P.yBot },
      ].map((o) => (
        <mesh key={o.x} position={[o.x, o.y, 0]} rotation={[0, Math.PI / 2, 0]}>
          <ringGeometry args={[0.36, 0.42, 40]} />
          <meshStandardMaterial color="#1d2025" metalness={0.6} roughness={0.4} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Mirrors */}
      <group position={[P.tubeX, P.yTop, 0]} rotation={[0, 0, rot1]}>
        <CurvedMirror3D variant="plane" height={P.mirrorLen} />
      </group>
      <group position={[P.tubeX, P.yBot, 0]} rotation={[0, 0, rot2]}>
        <CurvedMirror3D variant="plane" height={P.mirrorLen} />
      </group>
      <Billboard position={[P.tubeX - P.tubeHalfW - 0.15, P.yTop + 0.55, P.tubeHalfW + 0.3]}>
        <Text fontSize={0.22} color="#0f172a" anchorX="right" outlineWidth={0.012} outlineColor="#ffffff">
          {`Cermin 1 (${periscopeAngle1}°)`}
        </Text>
      </Billboard>
      <Billboard position={[P.tubeX - P.tubeHalfW - 0.15, P.yBot - 0.6, P.tubeHalfW + 0.3]}>
        <Text fontSize={0.22} color="#0f172a" anchorX="right" outlineWidth={0.012} outlineColor="#ffffff">
          {`Cermin 2 (${periscopeAngle2}°)`}
        </Text>
      </Billboard>

      {/* Object behind the wall (raised so its flame is level with the upper opening) */}
      <group position={[0, candleLift, 0]}>
        <CandleOrArrow3D x={P.objectX} heightU={1.4} isObject label="Objek" standBaseY={tableTop - candleLift} />
      </group>

      {/* Observer on the far side of the periscope, level with the lower opening */}
      <ObserverEye3D
        position={[P.eyeX, P.eyeY, 0]}
        radius={P.eyeR}
        standBaseY={tableTop}
        label={status.hitsEye ? 'Mata Pengamat — melihat objek' : 'Mata Pengamat'}
        seesLight={status.hitsEye}
      />

      {/* Light path: object → Cermin 1 → Cermin 2 → out of the lower opening */}
      {path.slice(0, -1).map((pt, i) => {
        const last = i === path.length - 2;
        return (
          <RayBeam3D
            key={i}
            start={pt}
            end={path[i + 1]}
            color={last ? (status.hitsEye ? '#16a34a' : '#f97316') : '#ef4444'}
          />
        );
      })}
    </group>
  );
};
