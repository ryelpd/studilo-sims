import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Jatuh, Kertas, Tanda, ketukan } from '../three/kertas';
import { AirTegak, KACA, Penuang, type Tuangan } from '../three/air';
import { Takar, Target, kotakBulat } from '../three/benda';
import * as V from '../../math/volume';
import { sampaiTakar, setTakar, tambahKubus, tuang, tuangLagi } from '../../store/labStore';

/* Modul 3: count how many measures fill a vessel; fill a box with unit cubes. */

const TX = -4;
const Z = 0.2;
const RX: Record<V.TakarId, number> = { sendok: 1.5, cangkir: 5.2, gelas: 8.5 };
const Air: React.FC = () => {
  const s = tuang.use((x) => x);
  const { invalidate } = useThree();
  const w = V.TARGET[s.target];
  const k = V.TAKAR[s.takar];
  const vol = useRef(0);
  const [order, setOrder] = useState<Tuangan | null>(null);
  const no = useRef(0);
  const buat = (datang: boolean): Tuangan | null => {
    const q = tuang.get();
    const sisa = q.n - q.tiba;
    if (sisa <= 0) return null;
    const cepat = sisa > 1;
    return { id: ++no.current, ke: { x: TX, z: Z, rim: w.H + 0.06, r: w.R }, arah: -1, lama: cepat ? Math.max(0.16, Math.min(0.7, 5 / sisa)) : 0.5 + k.cap * 0.09, datang, pulang: !cepat };
  };
  useLayoutEffect(() => {
    vol.current = tuang.get().tiba * k.cap;
    invalidate();
  }, [s.target, s.takar, s.n === 0]); // eslint-disable-line
  useEffect(() => {
    if (s.n === 0) setOrder(null);
    else if (!order) setOrder(buat(true));
  }, [s.n]); // eslint-disable-line
  return (
    <>
      <Kertas x={TX - 0.2} z={0.4} w={8} d={10} judul={w.nama} bawah />
      <Kertas x={5.3} z={0.1} w={10.2} d={8.2} judul="Takaran" bawah />
      <group position={[TX, 0.06, Z]}>
        <Jatuh key={s.target} dari={0.7}>
          <Target id={s.target} />
          <AirTegak w={w} v={vol} />
        </Jatuh>
      </group>
      <Tanda at={[TX, 0.1, 3.2]} kuat>{s.tiba} {k.pendek}</Tanda>
      {V.TAKARS.map((id) => {
        const on = id === s.takar;
        return (
          <React.Fragment key={id}>
            <group {...ketukan(() => (on ? tuangLagi() : setTakar(id)))}>
              <Penuang
                w={V.TAKAR[id]}
                rest={[RX[id], 0.06, Z]}
                tuang={on ? order : null}
                dasar={() => 0.06 + V.tinggiAir(w, vol.current)}
                onAlir={(f) => (vol.current = Math.min(w.cap, (tuang.get().tiba + f) * k.cap))}
                onHabis={sampaiTakar}
                onSelesai={() => setOrder((o) => buat(o?.pulang ?? true))}
              >
                <Takar id={id} />
              </Penuang>
            </group>
            {on && (
              <mesh position={[RX[id], 0.05, Z]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[V.TAKAR[id].R + 0.2, V.TAKAR[id].R + 0.32, 48]} />
                <meshBasicMaterial color="#26477d" transparent opacity={0.85} polygonOffset polygonOffsetFactor={-2} />
              </mesh>
            )}
            <Tanda at={[RX[id], 0.1, 2.1]} kecil={!on}>{V.TAKAR[id].nama}</Tanda>
          </React.Fragment>
        );
      })}
    </>
  );
};

const C = 0.95;
const LAPIS = ['#f0a095', '#f4cf74', '#8fc7a2', '#8db9e2'];
const Kubusnya: React.FC<{ c: string }> = ({ c }) => (
  <mesh geometry={kotakBulat(C * 0.97, C * 0.97, C * 0.97, 0.055)} castShadow receiveShadow>
    <meshStandardMaterial color={c} roughness={0.62} />
  </mesh>
);
const Kubus: React.FC = () => {
  const { kotak, kubus } = tuang.use((x) => x);
  const { p, l, t } = kotak;
  const [W, D, H] = [p * C, l * C, t * C];
  const isi = V.isiKotak(kotak);
  const z = -0.3;
  return (
    <>
      <Kertas x={-1.4} w={11} d={9} judul="Kotak Transparan" bawah />
      <group position={[-1.4, 0.05, z]}>
        {/* box: glass walls with clear edges */}
        <mesh position={[0, H / 2 + 0.03, 0]} material={KACA} renderOrder={3}>
          <boxGeometry args={[W + 0.1, H + 0.06, D + 0.1]} />
        </mesh>
        {[-1, 1].flatMap((a) => [-1, 1].map((b) => [a, b] as const)).map(([a, b]) => (
          <React.Fragment key={`${a}${b}`}>
            {[
              { at: [0, a > 0 ? H + 0.06 : 0.02, (b * (D + 0.1)) / 2], s: [W + 0.14, 0.05, 0.05] },
              { at: [(b * (W + 0.1)) / 2, a > 0 ? H + 0.06 : 0.02, 0], s: [0.05, 0.05, D + 0.14] },
              { at: [(a * (W + 0.1)) / 2, H / 2 + 0.03, (b * (D + 0.1)) / 2], s: [0.05, H + 0.1, 0.05] },
            ].map((q, i) => (
              <mesh key={i} position={q.at as [number, number, number]}>
                <boxGeometry args={q.s as [number, number, number]} />
                <meshStandardMaterial color="#6b8fb0" roughness={0.3} />
              </mesh>
            ))}
          </React.Fragment>
        ))}
        {Array.from({ length: kubus }, (_, i) => {
          const q = V.tempatKubus(kotak, i);
          return (
            <group key={i} position={[(q.x + 0.5) * C - W / 2, (q.y + 0.5) * C + 0.03, (q.z + 0.5) * C - D / 2]}>
              <Jatuh dari={H + 1.2 - q.y * C}>
                <Kubusnya c={LAPIS[q.y % 4]} />
              </Jatuh>
            </group>
          );
        })}
        <Tanda at={[0, 0.05, D / 2 + 0.55]}>panjang {p}</Tanda>
        <Tanda at={[W / 2 + 0.95, 0.05, 0]}>lebar {l}</Tanda>
        <Tanda at={[-W / 2 - 0.75, H / 2, D / 2]}>tinggi {t}</Tanda>
      </group>
      {/* spare cubes: tap to put one into the box */}
      <group position={[6.4, 0, 0.6]} {...ketukan(() => tambahKubus())}>
        {isi > kubus &&
          [[0, 0, 0, 0.1], [1.15, 0, 0.15, -0.2], [0.45, 0, 1.15, 0.35], [0.55, 1, 0.25, 0.5], [-0.75, 0, 1.05, -0.4]].slice(0, isi - kubus).map(([x, y, q, a], i) => (
            <group key={i} position={[x, 0.48 + y * C, q]} rotation={[0, a, 0]}>
              <Kubusnya c={LAPIS[i % 4]} />
            </group>
          ))}
        {isi > kubus && <Tanda at={[0.2, 0.1, 2.3]} kecil>Ketuk untuk menambah</Tanda>}
      </group>
    </>
  );
};

const BINGKAI: Record<string, Bingkai> = {
  takar: { w: 19.6, h: 8.6, at: [1.1, 1.9, 0.3], iso: [1.4, 6, 12.5] },
  kubus: { w: 16, h: 7.6, at: [0.6, 1, 0.3], iso: [4.2, 7, 12] },
};
export const TuangScene: React.FC = () => {
  const sub = useUi((s) => s.sub.tuang);
  return <Ruang bingkai={BINGKAI[sub]}>{sub === 'takar' ? <Air /> : <Kubus />}</Ruang>;
};
