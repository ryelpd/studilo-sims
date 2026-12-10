import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import { computePeriscopeStatus } from '../../../physics/opticsEngine';
import { useOptics } from '../../../store/OpticsContext';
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
    lupAccommodated,
    lupObjectCm,
    microscopeShift,
    telescopeTubeDelta,
    periscopeAngle1,
    periscopeAngle2,
    showTools,
  } = useOptics();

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
          <meshPhysicalMaterial color="#1e293b" transparent opacity={0.16} roughness={0.3} />
        </mesh>

        {/* Movable Convex Lens */}
        <GlassLens3D variant="convex" height={2.4} thickness={0.36} position={[lensX, 0, 0]} />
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
    const fCm = 12;
    const sU = lupObjectCm / 5;
    const fU = fCm / 5;
    const m = lupAccommodated ? fCm / lupObjectCm + 1 : fCm / lupObjectCm;
    const virtX = -sU * m * 0.75;
    const objH = 0.7;
    const virtH = Math.min(3.3, objH * m * 0.7);

    return (
      <group>
        <OpticalRail3D length={15} y={-1.95} showRuler={showTools} focalCm={fCm} showFocalMarkers />
        <GlassLens3D variant="convex" height={3.2} thickness={0.44} position={[0, 0, 0]} />
        {/* Magnifier Handle */}
        <mesh position={[0, -2.3, 0]}>
          <cylinderGeometry args={[0.14, 0.16, 1.6, 16]} />
          <meshStandardMaterial color="#334155" metalness={0.4} />
        </mesh>

        {/* Tiny object inside focal length */}
        <CandleOrArrow3D x={-sU} heightU={objH} isObject label={`Benda (s=${lupObjectCm}cm)`} />
        <CandleOrArrow3D
          x={Math.max(-6.8, virtX)}
          heightU={virtH}
          isVirtual
          label={`Bayangan Maya (${m.toFixed(1)}×)`}
        />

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
        <RayBeam3D start={[0, objH, 0]} end={[4.1, -objH * 0.4, 0]} color="#ef4444" />
        <DashedRay3D
          points={[
            [0, objH, 0],
            [Math.max(-6.8, virtX), virtH, 0],
          ]}
          color="#ef4444"
        />
        <RayBeam3D start={[-sU, objH, 0]} end={[0, 0, 0]} color="#2563eb" />
        <RayBeam3D start={[0, 0, 0]} end={[4.1, -(objH / sU) * 4.1, 0]} color="#2563eb" />
        <DashedRay3D
          points={[
            [0, 0, 0],
            [Math.max(-6.8, virtX), virtH, 0],
          ]}
          color="#2563eb"
        />
        <Text position={[-fU, -0.7, 0]} fontSize={0.2} color="#64748b" anchorX="center">
          {lupAccommodated ? 'Akomodasi Maksimum' : 'Tidak Berakomodasi'}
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
          <meshStandardMaterial color="#334155" transparent opacity={0.14} side={THREE.DoubleSide} />
        </mesh>

        <GlassLens3D variant="convex" height={2.2} thickness={0.38} position={[obLensX, 0, 0]} />
        <Text position={[obLensX, 1.55, 0]} fontSize={0.23} color="#0284c7" anchorX="center">
          Lensa Objektif
        </Text>

        <GlassLens3D variant="convex" height={2.8} thickness={0.34} position={[okLensX, 0, 0]} />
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
          <meshStandardMaterial color="#1e293b" transparent opacity={0.14} side={THREE.DoubleSide} />
        </mesh>

        <GlassLens3D variant="convex" height={3.5} thickness={0.36} position={[obX, 0, 0]} />
        <Text position={[obX, 2.1, 0]} fontSize={0.24} color="#0284c7" anchorX="center">
          Objektif (f_ob besar)
        </Text>

        <GlassLens3D variant="convex" height={2.1} thickness={0.34} position={[okX, 0, 0]} />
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

  // 5. PERISKOP (2 CERMIN DATAR 45 DERAJAT)
  const status = useMemo(
    () => computePeriscopeStatus(periscopeAngle1, periscopeAngle2),
    [periscopeAngle1, periscopeAngle2]
  );

  // Mirror 1 at top-left (-2.2, 2.0), Mirror 2 at bottom-left (-2.2, -1.1)
  // Incoming horizontal ray from target object (+4.2, 2.0) -> Mirror 1 (-2.2, 2.0) -> Mirror 2 (-2.2, -1.1) -> Observer (+2.8, -1.1)
  const dev1Rad = ((periscopeAngle1 - 45) * 2 * Math.PI) / 180;
  const dev2Rad = ((periscopeAngle2 - 45) * 2 * Math.PI) / 180;

  const hit2X = -2.2 + Math.sin(dev1Rad) * 3.1;
  const hit2Y = -1.1;
  const exitEndX = 2.8;
  const exitEndY = -1.1 + Math.tan(dev1Rad + dev2Rad) * 5.0;

  return (
    <group>
      {/* Brick obstacle wall separating target object from observer */}
      <mesh position={[1.2, 0.2, -0.5]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 3.6, 3.4]} />
        <meshStandardMaterial color="#b45309" roughness={0.85} />
      </mesh>
      <Text position={[1.2, 2.35, -0.5]} fontSize={0.24} color="#78350f" anchorX="center">
        Penghalang
      </Text>

      {/* Cutaway Z-shaped Periscope Housing */}
      <mesh position={[-2.2, 0.45, 0]}>
        <boxGeometry args={[1.35, 4.4, 1.35]} />
        <meshPhysicalMaterial color="#334155" transparent opacity={0.14} />
      </mesh>

      {/* Top Mirror 1 */}
      <group position={[-2.2, 2.0, 0]} rotation={[0, 0, -(periscopeAngle1 * Math.PI) / 180]}>
        <CurvedMirror3D variant="plane" height={1.45} />
      </group>
      <Text position={[-3.45, 2.0, 0]} fontSize={0.22} color="#0f172a" anchorX="right">
        {`Cermin 1 (${periscopeAngle1}°)`}
      </Text>

      {/* Bottom Mirror 2 */}
      <group position={[-2.2, -1.1, 0]} rotation={[0, 0, -(periscopeAngle2 * Math.PI) / 180]}>
        <CurvedMirror3D variant="plane" height={1.45} />
      </group>
      <Text position={[-3.45, -1.1, 0]} fontSize={0.22} color="#0f172a" anchorX="right">
        {`Cermin 2 (${periscopeAngle2}°)`}
      </Text>

      {/* Target Object on top right & Observer Eye on bottom right */}
      <CandleOrArrow3D x={4.6} heightU={1.4} isObject label="Objek Atas" />
      <group position={[3.0, -1.1, 0]}>
        <mesh>
          <sphereGeometry args={[0.38, 20, 20]} />
          <meshStandardMaterial color={status.hitsEye ? '#16a34a' : '#94a3b8'} />
        </mesh>
        <Text position={[0, -0.65, 0]} fontSize={0.24} color="#0f172a" anchorX="center">
          Mata Pengamat
        </Text>
      </group>

      {/* Reflected Ray Path */}
      <RayBeam3D start={[4.6, 2.0, 0]} end={[-2.2, 2.0, 0]} color="#ef4444" />
      <RayBeam3D start={[-2.2, 2.0, 0]} end={[hit2X, hit2Y, 0]} color="#ef4444" />
      <RayBeam3D
        start={[hit2X, hit2Y, 0]}
        end={[exitEndX, exitEndY, 0]}
        color={status.hitsEye ? '#16a34a' : '#f97316'}
      />
    </group>
  );
};
