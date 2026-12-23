import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { peristiwa, type PeristiwaId, type SubjekId } from '../../math/indra';
import { Diam, sinar } from './alat';
import { Barang, Uap } from './benda';
import { TETES_MINI, alasMini, awanGelap, isiSup, kompor, kuah, lidahApi, matahari, panci, payung, sinarMatahari } from './kejadian';
import { tetesRasa } from './organ';
import { pindah } from './model';
import { bunga } from './taman';
import { DAUN, pohonMini } from './pohon';

/* The three events as miniatures of the same size as the ten things. */

const Mini: React.FC<{ id: PeristiwaId }> = ({ id }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    g.current?.children.forEach((c, i) => {
      if (id === 'hujan') c.position.y = 0.25 + ((((TETES_MINI[i][1] + i * 0.13 - t.current * 0.9) % 1.05) + 1.05) % 1.05);
      else c.rotation.z = t.current * 0.25;
    });
  });
  if (id === 'hujan')
    return (
      <group>
        <Diam n="mn-alas" b={alasMini} /><Diam n="mn-awan" b={awanGelap()} position={[0, 1.55, 0]} scale={0.66} />
        <group ref={g}>{TETES_MINI.map((p, i) => <Diam key={i} n="ar-basah" b={tetesRasa('#6fc1ee')} position={p} scale={0.12} bayang={false} />)}</group>
        <Diam n="payung" b={payung} position={[0.2, 0.42, 0.3]} rotation={[0.12, 0, -0.2]} scale={0.46} />
      </group>
    );
  if (id === 'dapur')
    return (
      <group>
        <Diam n="kompor" b={kompor} position={[0, 0, 0]} /><Diam n="api-kompor" b={lidahApi} m={sinar('#5aa8ff', 1.3)} bayang={false} />
        <group position={[0, 0.24, 0]}><Diam n="panci" b={panci} /><Diam n="kuah" b={kuah} />{isiSup.map((b, i) => <Diam key={i} n={`sup-${i}`} b={b} position={[Math.cos(i * 1.257) * 0.4, 0.63, Math.sin(i * 1.257) * 0.4]} scale={1.1} />)}<Uap at={[0, 0.75, 0]} s={1.15} /></group>
      </group>
    );
  return (
    <group>
      <Diam n="mn-alas" b={alasMini} /><Diam n="mn-pohon" b={() => pohonMini(0.68)} m={DAUN} position={[-0.45, 0.16, -0.2]} />
      <Diam n="mn-bunga" b={() => [['#ef5a4f', 0.1, 0.45], ['#ffd23f', 0.42, 0.3], ['#f08cc6', 0.72, 0.1], ['#ffffff', 0.45, 0.62], ['#a77be0', -0.25, 0.62]].flatMap(([w, x, z]) => pindah(bunga(w as string, 1.05), { p: [x as number, 0.17, z as number] }))} />
      <group position={[0.68, 1.72, -0.35]} scale={0.34}><Diam n="matahari" b={matahari} /><group ref={g}><Diam n="sinar-m" b={sinarMatahari} /></group></group>
    </group>
  );
};
export const Subjek: React.FC<{ id: SubjekId; getar?: () => number }> = ({ id, getar }) => (peristiwa(id) ? <Mini id={id} /> : <Barang id={id} getar={getar} />);
