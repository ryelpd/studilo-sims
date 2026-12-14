import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeElements } from '@react-three/fiber';
import { Galvanometer, type GalvanometerProps } from '../../kit/Galvanometer';

/**
 * Kit galvanometer driven by a per-frame value source. The kit needle takes a
 * `value` prop, so the live value is pushed into React state at most ~30×/s
 * (only when it changes visibly); the kit's damped spring smooths the rest.
 */
export const LiveGalvanometer: React.FC<Omit<GalvanometerProps, 'value'> & { source: () => number } & ThreeElements['group']> = ({ source, ...rest }) => {
  const [value, setValue] = useState(0);
  const acc = useRef(0);
  const last = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 1 / 30) return;
    acc.current = 0;
    const v = Math.round(Math.max(-1.1, Math.min(1.1, source())) * 400) / 400;
    if (v !== last.current) {
      last.current = v;
      setValue(v);
    }
  });
  return <Galvanometer value={value} {...rest} />;
};
