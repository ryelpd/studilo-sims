import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useVibra } from '../../store/VibraContext';

/**
 * Advances simulation clock smoothly on play/slow-mo or one fixed frame on Step Frame.
 */
export const SimTimeDriver: React.FC = () => {
  const { isPlaying, slowMo, stepNonce, simTimeRef } = useVibra();
  const prevStepRef = useRef(stepNonce);

  useEffect(() => {
    if (stepNonce !== prevStepRef.current) {
      prevStepRef.current = stepNonce;
      simTimeRef.current += (1 / 60) * 2.5 * slowMo;
    }
  }, [stepNonce, slowMo, simTimeRef]);

  useFrame((_, delta) => {
    if (!isPlaying) return;
    const clampedDelta = Math.min(0.05, delta);
    simTimeRef.current += clampedDelta * slowMo;
  });

  return null;
};
