import React from 'react';
import { useExcreta } from '../../../store/ExcretaContext';
import { NanoReliefPlane } from '../NanoReliefPlane';

const asset = (path: string) => `/assets/${path}.webp`;

export const AnatomyScene: React.FC = () => {
  const { activeOrgan, layerPeel, xrayMode, wasteFilter, setSelectedStructureId } = useExcreta();

  const peelZ = layerPeel * 1.45;
  const matchTag = (tag: 'urine' | 'keringat' | 'gas' | 'empedu') =>
    wasteFilter === 'all' || wasteFilter === tag;

  if (activeOrgan === 'torso') {
    const dimOpacity = 0.25;
    return (
      <group position={[0, 0.05, 0]}>
        {/* Render solid internal organ layers back-to-front with baseline Z separation,
            and render the translucent body shell LAST with depthWrite={false} so Layer 0 never Z-fights */}
        <NanoReliefPlane
          albedoUrl={asset('torso/layer_urinary')}
          normalUrl={asset('torso/normal')}
          depthUrl={asset('torso/depth')}
          width={3.9}
          height={5.2}
          position={[0, 0, -0.18 - peelZ * 0.45]}
          reliefDepth={0.32}
          renderOrder={1}
          opacity={matchTag('urine') ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={(e) => {
            e.stopPropagation();
            const localY = e.point.y;
            if (localY > -0.2) setSelectedStructureId('ginjal');
            else if (localY > -1.0) setSelectedStructureId('ureter');
            else if (localY > -1.65) setSelectedStructureId('kandung_kemih');
            else setSelectedStructureId('uretra');
          }}
        />

        <NanoReliefPlane
          albedoUrl={asset('torso/layer_liver')}
          normalUrl={asset('torso/normal')}
          depthUrl={asset('torso/depth')}
          width={3.9}
          height={5.2}
          position={[0, 0, -0.02]}
          reliefDepth={0.28}
          renderOrder={2}
          opacity={matchTag('empedu') ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedStructureId('hati');
          }}
        />

        <NanoReliefPlane
          albedoUrl={asset('torso/layer_lungs')}
          normalUrl={asset('torso/normal')}
          depthUrl={asset('torso/depth')}
          width={3.9}
          height={5.2}
          position={[0, 0, 0.14 + peelZ * 0.35]}
          reliefDepth={0.3}
          renderOrder={3}
          opacity={matchTag('gas') ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedStructureId('paru_paru');
          }}
        />

        <NanoReliefPlane
          albedoUrl={asset('torso/layer_shell')}
          normalUrl={asset('torso/normal')}
          depthUrl={asset('torso/depth')}
          width={3.9}
          height={5.2}
          position={[0, 0, 0.32 + peelZ * 0.85]}
          reliefDepth={0.34}
          renderOrder={4}
          depthWrite={false}
          opacity={xrayMode ? 0.26 : Math.max(0.14, 0.42 - layerPeel * 0.25)}
          xrayMode={xrayMode}
        />
      </group>
    );
  }

  if (activeOrgan === 'ginjal') {
    const dimOpacity = 0.25;
    const isUrine = matchTag('urine');
    const selectKidney = (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setSelectedStructureId('ginjal');
    };
    return (
      <group position={[0, 0.1, 0]}>
        <NanoReliefPlane
          albedoUrl={asset('kidney/layer_pelvis')}
          normalUrl={asset('kidney/normal')}
          depthUrl={asset('kidney/depth')}
          width={4.6}
          height={4.6}
          position={[0, 0, -0.14 - peelZ * 0.55]}
          reliefDepth={0.34}
          renderOrder={1}
          opacity={isUrine ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={selectKidney}
        />
        <NanoReliefPlane
          albedoUrl={asset('kidney/layer_medulla')}
          normalUrl={asset('kidney/normal')}
          depthUrl={asset('kidney/depth')}
          width={4.6}
          height={4.6}
          position={[0, 0, 0]}
          reliefDepth={0.34}
          renderOrder={2}
          opacity={isUrine ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={selectKidney}
        />
        <NanoReliefPlane
          albedoUrl={asset('kidney/layer_capsule')}
          normalUrl={asset('kidney/normal')}
          depthUrl={asset('kidney/depth')}
          width={4.6}
          height={4.6}
          position={[0, 0, 0.14 + peelZ * 0.65]}
          reliefDepth={0.38}
          renderOrder={3}
          opacity={isUrine ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={selectKidney}
        />
      </group>
    );
  }

  if (activeOrgan === 'kulit') {
    const dimOpacity = 0.25;
    const isSweat = matchTag('keringat');
    const selectSkin = (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setSelectedStructureId('kulit');
    };
    return (
      <group position={[0, 0.1, 0]}>
        <NanoReliefPlane
          albedoUrl={asset('skin/layer_hypodermis')}
          normalUrl={asset('skin/normal')}
          depthUrl={asset('skin/depth')}
          width={4.6}
          height={4.6}
          position={[0, -peelZ * 0.42, -0.14 - peelZ * 0.42]}
          reliefDepth={0.34}
          renderOrder={1}
          opacity={isSweat ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={selectSkin}
        />
        <NanoReliefPlane
          albedoUrl={asset('skin/layer_dermis')}
          normalUrl={asset('skin/normal')}
          depthUrl={asset('skin/depth')}
          width={4.6}
          height={4.6}
          position={[0, 0, 0]}
          reliefDepth={0.36}
          renderOrder={2}
          opacity={isSweat ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={selectSkin}
        />
        <NanoReliefPlane
          albedoUrl={asset('skin/layer_epidermis')}
          normalUrl={asset('skin/normal')}
          depthUrl={asset('skin/depth')}
          width={4.6}
          height={4.6}
          position={[0, peelZ * 0.42, 0.14 + peelZ * 0.42]}
          reliefDepth={0.36}
          renderOrder={3}
          opacity={isSweat ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={selectSkin}
        />
      </group>
    );
  }

  if (activeOrgan === 'paru_paru') {
    const dimOpacity = 0.25;
    const isGas = matchTag('gas');
    return (
      <group position={[0, 0.1, 0]}>
        <NanoReliefPlane
          albedoUrl={asset('lungs/master')}
          normalUrl={asset('lungs/normal')}
          depthUrl={asset('lungs/depth')}
          width={4.7}
          height={4.7}
          reliefDepth={0.4}
          opacity={isGas ? 1 : dimOpacity}
          xrayMode={xrayMode}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedStructureId('paru_paru');
          }}
        />
      </group>
    );
  }

  const dimOpacity = 0.25;
  const isBile = matchTag('empedu');
  return (
    <group position={[0, 0.1, 0]}>
      <NanoReliefPlane
        albedoUrl={asset('liver/master')}
        normalUrl={asset('liver/normal')}
        depthUrl={asset('liver/depth')}
        width={4.7}
        height={4.7}
        reliefDepth={0.4}
        opacity={isBile ? 1 : dimOpacity}
        xrayMode={xrayMode}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedStructureId('hati');
        }}
      />
    </group>
  );
};
