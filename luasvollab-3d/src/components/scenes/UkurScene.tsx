import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { AirTegak, Dinding, Penuang, type Tuangan } from '../three/air';
import { GelasUkur, Sumber, garisMl } from '../three/benda';
import * as V from '../../math/volume';
import { mlDari, pindah, sampaiBentuk, sampaiSumber, tuangSumber, ukur } from '../../store/labStore';

/* Modul 4: read mL and L on a measuring glass; the same 500 mL in three glasses. */

/* The containers wait at the back; pouring happens in front of them. */
const GX = -4;
const GZ = 0.6;
const SZ = -1.9;
const SX: Record<V.SumberId, number> = { susu: 0.9, minum: 4.2, sirup: 8 };
const Gelas: React.FC = () => {
  const s = ukur.use((x) => x);
  const { invalidate } = useThree();
  const vol = useRef(0);
  const no = useRef(0);
  const [order, setOrder] = useState<(Tuangan & { dari: V.SumberId }) | null>(null);
  const berikut = () => {
    const q = ukur.get();
    const dari = q.tuangan[q.tiba];
    return dari ? { id: ++no.current, dari, ke: { x: GX, z: GZ, rim: V.UKUR.H + 0.05, r: V.UKUR.R }, arah: -1 as const, lama: 0.7 + V.SUMBER[dari].ml / 450, datang: true, pulang: true } : null;
  };
  useLayoutEffect(() => {
    vol.current = mlDari(ukur.get().tuangan.slice(0, ukur.get().tiba)) * V.ML;
    invalidate();
  }, [s.tuangan.length === 0]); // eslint-disable-line
  useEffect(() => {
    if (!s.tuangan.length) setOrder(null);
    else if (!order || s.tiba === 0) setOrder((o) => (o && s.tiba > 0 ? o : berikut()));
  }, [s.tuangan]); // eslint-disable-line
  return (
    <>
      <Kertas x={GX} w={6.4} d={9} judul="Gelas Ukur" bawah />
      <Kertas x={4.7} z={-0.8} w={10.4} d={7.4} judul="Isi Wadah" bawah />
      <group position={[GX, 0.05, GZ]}>
        <GelasUkur />
        <AirTegak w={V.UKUR} v={vol} />
      </group>
      {V.SUMBERS.map((id) => (
        <React.Fragment key={id}>
          <group {...ketukan(() => tuangSumber(id))}>
            <Penuang
              w={V.SUMBER[id]}
              rest={[SX[id], 0.05, SZ]}
              tuang={order?.dari === id ? order : null}
              dasar={() => 0.05 + V.tinggiAir(V.UKUR, vol.current)}
              onAlir={(f) => (vol.current = (mlDari(ukur.get().tuangan.slice(0, ukur.get().tiba)) + f * V.SUMBER[id].ml) * V.ML)}
              onHabis={sampaiSumber}
              onSelesai={() => setOrder(berikut())}
            >
              <Sumber id={id} />
            </Penuang>
          </group>
          <Tanda at={[SX[id], 0.1, 0.35]}>{V.SUMBER[id].ml === 1000 ? '1 L' : `${V.SUMBER[id].ml} mL`}</Tanda>
        </React.Fragment>
      ))}
    </>
  );
};

const BX: Record<V.BentukId, number> = { tinggi: -6.2, sedang: -0.7, lebar: 5.9 };
const Bentuk: React.FC = () => {
  const s = ukur.use((x) => x);
  const vol = useRef(0);
  const no = useRef(0);
  const { invalidate } = useThree();
  const [order, setOrder] = useState<Tuangan | null>(null);
  useLayoutEffect(() => {
    vol.current = 0;
    if (!s.ke) setOrder(null);
    else {
      const arah = BX[s.ke] < BX[s.di] ? -1 : 1;
      setOrder({ id: ++no.current, ke: { x: BX[s.ke], z: 0.2, rim: V.BENTUK[s.ke].H + 0.05, r: V.BENTUK[s.ke].R }, arah, lama: 2.4, datang: true, pulang: true });
    }
    invalidate();
  }, [s.di, s.ke, invalidate]);
  return (
    <>
      <Kertas x={-0.2} z={0.4} w={19} d={10.2} judul="Air yang sama, wadah berbeda" bawah />
      {V.BENTUKS.map((id) => {
        const w = V.BENTUK[id];
        const x = BX[id];
        const di = s.di === id;
        return (
          <React.Fragment key={id}>
            <group {...ketukan(() => pindah(id))}>
              <Penuang w={w} rest={[x, 0.05, 0.2]} tuang={di ? order : null} penuh={di} dasar={() => 0.05 + (s.ke ? V.tinggiAir(V.BENTUK[s.ke], vol.current) : 0)} onAlir={(f) => (vol.current = f * w.cap)} onSelesai={sampaiBentuk}>
                <Dinding w={w} />
              </Penuang>
              {s.ke === id && (
                <group position={[x, 0.05, 0.2]}>
                  <AirTegak w={w} v={vol} />
                </group>
              )}
            </group>
            {/* level mark stays behind on every glass that has held the water */}
            {s.pernah.includes(id) && (
              <group position={[x, 0.05, 0.2]}>
                <mesh position={[0, w.isiY, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[w.R + 0.07, 0.03, 8, 56]} />
                  <meshStandardMaterial color="#d9483b" roughness={0.5} />
                </mesh>
                <mesh position={[w.R + 0.42, w.isiY / 2, 0]}>
                  <boxGeometry args={[0.04, w.isiY, 0.04]} />
                  <meshStandardMaterial color="#d9483b" />
                </mesh>
                {[0.02, w.isiY].map((y) => (
                  <mesh key={y} position={[w.R + 0.42, y, 0]}>
                    <boxGeometry args={[0.3, 0.04, 0.04]} />
                    <meshStandardMaterial color="#d9483b" />
                  </mesh>
                ))}
                <Tanda at={[w.R + 1.05, w.isiY / 2, 0]} kecil>{w.cm} cm</Tanda>
              </group>
            )}
            <Tanda at={[x, 0.1, 2.95]} kecil={!di}>{di && !s.ke ? '500 mL' : w.nama}</Tanda>
          </React.Fragment>
        );
      })}
    </>
  );
};

export const UkurScene: React.FC = () => {
  const sub = useUi((s) => s.sub.ukur);
  const ml = ukur.use((s) => mlDari(s.tuangan));
  const gelas: Bingkai = { w: 18.6, h: 9.6, at: [1.2, 2.9, 0], iso: [0.8, 4.4, 13], skala: [GX, garisMl(Math.max(150, Math.min(900, ml)))] };
  const bentuk: Bingkai = { w: 20.6, h: 9.6, at: [-0.5, 2.9, 0], iso: [0.6, 4.6, 13] };
  return <Ruang bingkai={sub === 'gelas' ? gelas : bentuk}>{sub === 'gelas' ? <Gelas /> : <Bentuk />}</Ruang>;
};
