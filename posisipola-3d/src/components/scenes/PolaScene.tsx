import React, { useEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda } from '../three/kertas';
import { Teks } from '../three/dasar';
import { Balok, NAMPAN_Y, Nampan, REL_DX, REL_Y, Rel } from '../three/mainan';
import { Benda, Magnet, useBawa } from '../three/bawa';
import type { V3 } from '../three/model';
import { cariInti, pilihan, sama, sebut } from '../../math/pola';
import { cabut3, intiTampak, ketukRak3, ketukTempat3, pasang3, polaStore, tetap, usePola } from '../../store/labStore';
import { nada } from '../../math/sfx';
import { sayText } from '../../math/speech';

/* Modul 3: blocks on a rail; the last places are empty and wait for the child. */

const BINGKAI: Bingkai = { w: 16.2, h: 9.4, at: [0, 0.7, 0.3], iso: [0, 0.6, 1], samping: { w: 13.4, at: [0, 1.2, 0] } };
const Z = -2.6;
const S = 1.12;
/** The two tints of the lens: this unit, the next unit. */
const TINT = ['#9cc3f0', '#ffd873'];
const SELANG = 0.78;

const Isi: React.FC = () => {
  const s = usePola((v) => v);
  const rak = useMemo(() => pilihan(s.mode, s.ragam), [s.mode, s.ragam]);
  const n = s.isi.length;
  const nT = tetap(s);
  const dx = 2.15;
  const x = (i: number) => (i - (n - 1) / 2) * REL_DX;
  const tempat = (i: number): V3 => [x(i), REL_Y + 0.03, Z];
  const rumah = (k: number): V3 => [(k - (rak.length - 1) / 2) * dx, NAMPAN_Y, 3.35];
  const [kali, setKali] = useState<number[]>([0, 0, 0, 0, 0]);
  const asal = useRef<Record<number, V3>>({});
  const jejak = useRef<'ketuk' | 'seret'>('ketuk');
  const kIsi = (i: number) => rak.findIndex((r) => sama(r, s.isi[i]));
  const slots = s.isi.map((_, i) => i).filter((i) => i >= nT);
  const b = useBawa(
    slots.map((i) => ({ id: String(i), p: tempat(i) })),
    [0, 1, 0],
    (id) => (id.startsWith('rak') ? ketukRak3(+id.slice(3)) : ketukTempat3(+id.slice(5))),
    (id, ke) => {
      const i = ke === null ? null : +ke;
      jejak.current = 'seret';
      if (id.startsWith('rak')) {
        const k = +id.slice(3);
        if (i !== null && pasang3(k, i)) setKali((v) => v.map((q, j) => (j === k ? q + 1 : q)));
      } else {
        const j = +id.slice(5);
        if (i === null) cabut3(j);
        else if (i !== j && pasang3(kIsi(j), i)) cabut3(j);
      }
      jejak.current = 'ketuk';
    },
  );
  // where a newly laid block comes from: the tray (tap) or straight from the finger (drag)
  const dulu = useRef(s.isi);
  if (dulu.current !== s.isi) {
    s.isi.forEach((q, i) => {
      if (q && !dulu.current[i] && i >= nT) asal.current[i] = jejak.current === 'seret' ? [x(i), REL_Y + 0.25, Z] : rumah(kIsi(i));
    });
    dulu.current = s.isi;
  }

  /* Putar Urutan: one block after the other hops, sounds and is named. */
  const hop = useMemo(() => Array.from({ length: 9 }, () => ({ current: 0 })), []);
  const jam = useRef(0);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => {
    jam.current = -0.25;
    invalidate();
  }, [s.main, invalidate]);
  useFrame((_, raw) => {
    const v = polaStore.get();
    let sisa = false;
    if (v.main) {
      jam.current += Math.min(raw, 0.05);
      const urut = v.isi.map((q, i) => (q ? i : -1)).filter((i) => i >= 0);
      const ke = Math.floor(jam.current / SELANG);
      const i = jam.current < 0 ? -1 : (urut[ke] ?? -1);
      if (ke >= urut.length) polaStore.set({ main: false, ke: -1 });
      else if (i !== v.ke && i >= 0) {
        const blok = v.isi[i]!;
        nada(Math.max(0, rak.findIndex((r) => sama(r, blok))));
        sayText(sebut(v.mode, blok));
        polaStore.set({ ke: i });
      }
      const u = (jam.current - ke * SELANG) / 0.46;
      hop.forEach((h, j) => (h.current = j === i && u < 1 ? 4 * u * (1 - u) : h.current * 0.7));
      sisa = true;
    } else
      for (const h of hop) {
        h.current = h.current < 0.005 ? 0 : h.current * 0.8;
        if (h.current) sisa = true;
      }
    if (sisa) invalidate();
  }, -1);

  const inti = intiTampak(s);
  const jumlah = s.isi.reduce((a, q, i) => (q ? i + 1 : a), 0);
  const unit = s.lensa && inti ? Array.from({ length: Math.ceil((s.inti === 'bebas' ? jumlah : n) / inti.p) }, (_, k) => ({ k, a: k * inti.p, z: Math.min(n, (k + 1) * inti.p) })) : [];
  const temuan = s.inti === 'bebas' ? cariInti(s.isi, sama) : null;
  const judul = s.inti === 'bebas' ? (temuan ? `Kamu membuat pola ${temuan.huruf}!` : 'Susun polamu sendiri di jalur.') : s.isi.every(Boolean) ? 'Polanya lengkap. Tekan Putar Urutan!' : 'Balok apa yang datang berikutnya?';
  return (
    <>
      <Kertas z={-1.8} w={16.8} d={7.8} />
      <Papan z={5.7} w={13} judul={judul} />
      <group position={[0, 0.04, Z]}><Rel n={n} /></group>
      <group position={[0, 0, 3.35]}><Nampan n={rak.length} dx={dx} /></group>
      {unit.map(({ k, a, z }) => {
        const w = (z - a) * REL_DX - 0.1;
        const cx = (x(a) + x(z - 1)) / 2;
        return (
          <group key={`${k}${a}${z}`}>
            <mesh position={[cx, REL_Y + 0.045, Z]} receiveShadow><boxGeometry args={[w, 0.03, 1.46]} /><meshStandardMaterial color={TINT[k % 2]} roughness={0.8} emissive={TINT[k % 2]} emissiveIntensity={0.18} /></mesh>
            <mesh position={[cx, 0.05, Z + 1.95]} receiveShadow><boxGeometry args={[w, 0.03, 1.35]} /><meshStandardMaterial color={TINT[k % 2]} roughness={0.85} /></mesh>
            {Array.from({ length: z - a }, (_, j) => <Teks key={j} at={[x(a + j), -(Z + 1.72)]} s={0.62} y={0.07} warna="#26477d">{inti!.huruf[j]}</Teks>)}
            <Teks at={[cx, -(Z + 2.34)]} s={0.36} y={0.07} maxW={w - 0.3}>{k === 0 ? 'inti pola' : 'diulang'}</Teks>
          </group>
        );
      })}
      {s.isi.map((q, i) => (
        <React.Fragment key={i}>
          {i >= nT && <Magnet p={[x(i), REL_Y + 0.05, Z]} ajak={s.pilih !== null} terang={b.dekat === String(i)} isi={!!q} r={0.66} warna="#ffffff" onKetuk={() => ketukTempat3(i)} />}
          {i >= nT && !q && <Bayangan p={[x(i), REL_Y + 0.05, Z]} />}
          {q && (
            <Benda key={`${s.mode}${s.inti}${s.ragam}${q.b}${q.w}`} id={`jalur${i}`} ke={tempat(i)} dari={i >= nT ? asal.current[i] : undefined} b={b} s={S} hop={hop[i]} kaku={i < nT}>
              <Balok b={q.b} w={q.w} />
            </Benda>
          )}
          {s.ke === i && q && <Tanda at={[x(i), REL_Y + 2.75, Z]} kuat>{sebut(s.mode, q)}</Tanda>}
        </React.Fragment>
      ))}
      {rak.map((q, k) => (
        <Benda key={`${s.mode}${s.ragam}${k}-${kali[k]}`} id={`rak${k}`} ke={rumah(k)} b={b} pilih={s.pilih === k} s={1.05}>
          <Balok b={q.b} w={q.w} />
        </Benda>
      ))}
    </>
  );
};
/** Half-transparent shadow of a block that is still missing; it does not give the shape away. */
const Bayangan: React.FC<{ p: V3 }> = ({ p }) => {
  const g = useRef<THREE.Mesh>(null);
  return (
    <group position={p}>
      <mesh ref={g} position={[0, 0.62, 0]}><capsuleGeometry args={[0.5, 0.24, 10, 28]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.42} roughness={0.6} depthWrite={false} /></mesh>
      <Tanda at={[0, 0.62, 0]} kuat>?</Tanda>
    </group>
  );
};
export const PolaScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
