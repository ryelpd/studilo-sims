import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Benda, useBawa, type Bawa, type Tempat } from '../three/bawa';
import { Datar, KepingB, TEBAL, geoKeping } from '../three/keping';
import { Miring, Sentuh } from '../three/adegan';
import { type V3 } from '../three/model';
import { ambil, bebasStore, kalimatBebas, kalimatPola, ketukBayang, letakKini, pasang, pilihKarya, pilihPotong, pindahkan, polaJadi, polaStore } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { KOTAK, POLA, dasar, pusat, tingkat, titik, type Keping, type PolaId } from '../../math/bentuk';
import { Lereng, PapanMagnet, Tepi, TidakDifoto, Zona, bersandar, rad } from './panggung';
import { CY, PAPAN, S, potret } from './cetakan';

/* Module 3: a standing magnet board. Pieces click onto the shadows of a pattern, or anywhere on the free board. */

const BINGKAI: Bingkai = { w: 13.4, h: 10.3, at: [0, 2.35, 0.9], iso: [0, 5.0, 13] };
const Z0 = PAPAN.z + 0.045;
const [RD, RZ, RY, MIR] = [2.3, 2.45, 0.68, rad(30)];
const KECIL = 0.5;
const lapis = (l: number) => Z0 + l * TEBAL * S;
/** Grows a piece as soon as it is picked up. */
function useAngkat(b: Bawa): [Bawa, string | null] {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const lepas = () => setId(null);
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', lepas);
    return () => { window.removeEventListener('pointerup', lepas); window.removeEventListener('pointercancel', lepas); };
  }, []);
  return [{ ...b, mulai: (e, i, p) => { setId(i); b.mulai(e, i, p); } }, id];
}
/** The finished picture comes alive for a moment. */
const GERAK: Record<PolaId, (t: number, k: number) => [number, number, number]> = {
  rumah: (t, k) => [0, Math.abs(Math.sin(t * 5)) * 0.16 * k, Math.sin(t * 5) * 0.012 * k],
  perahu: (t, k) => [Math.sin(t * 1.6) * 0.5 * k, Math.sin(t * 3.2) * 0.08 * k, Math.sin(t * 2.6) * 0.07 * k],
  cemara: (t, k) => [0, 0, Math.sin(t * 3.4) * 0.05 * k],
  ikan: (t, k) => [Math.sin(t * 1.8) * 0.7 * k, Math.sin(t * 3.6) * 0.12 * k, Math.sin(t * 5.2) * 0.05 * k],
  roket: (t, k) => [Math.sin(t * 40) * 0.012 * k, (0.5 - 0.5 * Math.cos(t * 2.1)) * 0.42 * k, 0],
};
const Hidup: React.FC<{ pola: PolaId; jadi: boolean; children: React.ReactNode }> = ({ pola, jadi, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(jadi ? 9 : -1);
  useFrame(({ invalidate }, dt) => {
    if (!jadi) t.current = -1;
    else if (t.current < 6) t.current += Math.min(dt, 0.05);
    const u = t.current;
    const k = potret.diam || u <= 0 || u >= 6 ? 0 : Math.min(1, u * 1.4, (6 - u) * 1.2);
    const [x, y, r] = GERAK[pola](Math.max(0, u), k);
    // the turn is around the middle of the board
    g.current!.rotation.z = r;
    g.current!.position.set(x + Math.sin(r) * CY, y + (1 - Math.cos(r)) * CY, 0);
    if (k) invalidate();
  });
  return <group ref={g}>{children}</group>;
};
const Pola: React.FC<{ pola: PolaId }> = ({ pola }) => {
  const s = polaStore.use((v) => v);
  const { isi } = POLA[pola];
  const letak = letakKini(s);
  const poli = useMemo(() => isi.map(titik), [isi]);
  const lv = useMemo(() => tingkat(poli), [poli]);
  const penuh = Object.values(letak);
  const jadi = polaJadi(s);
  const di = (j: number): V3 => [isi[j].x * S, CY + isi[j].y * S, lapis(lv[j])];
  const tempat = useMemo<Tempat[]>(() => isi.map((_, j) => ({ id: String(j), p: [isi[j].x * S, CY + isi[j].y * S, lapis(lv[j])] })), [isi, lv]);
  const [b, angkat] = useAngkat(useBawa(tempat.filter((t) => !penuh.includes(+t.id)), [0, CY, 0.4], (id) => pilihPotong(+id), (id, ke) => pasang(+id, ke === null ? null : +ke), 95, undefined, 0.2));
  // the tray: widths side by side, small pieces between large ones
  const baki = useMemo(() => {
    const urut = isi.map((_, i) => i).sort((p, q) => ((p * 5 + 2) % isi.length) - ((q * 5 + 2) % isi.length) || p - q);
    const l = urut.map((i) => Math.max(isi[i].w, isi[i].h * 0.8) * KECIL + 0.5);
    const total = l.reduce((p, q) => p + q, 0);
    let x = -total / 2;
    return Object.fromEntries(urut.map((i, k) => { const m = x + l[k] / 2; x += l[k]; return [i, bersandar([m, 0], [0, RY, RZ], MIR, 0.1)]; })) as Record<number, V3>;
  }, [isi]);
  return (
    <>
      <PapanMagnet w={PAPAN.w} h={PAPAN.h} z={PAPAN.z} judul={POLA[pola].nama} />
      {isi.map((_, j) => {
        if (penuh.includes(j)) return null;
        // on top of a piece that is there already the shadow shows as well
        const z = lapis(lv[j] && penuh.some((k) => lv[k] < lv[j]) ? lv[j] : 0) + 0.006 + lv[j] * 0.012;
        const kena = b.dekat === String(j);
        return (
          <group key={j}>
            <group position={[0, CY, z]} scale={S}><Datar p={poli[j]} warna={kena ? '#ffd76a' : lv[j] ? '#9fb0c6' : '#c6d1df'} /></group>
            <group position={[0, CY, z + 0.008]} scale={S}><Tepi p={poli[j]} r={0.018} warna={kena ? '#ee8433' : '#7489a8'} terang={1} /></group>
            <group position={[isi[j].x * S, CY + isi[j].y * S, z + 0.05 + lv[j] * 0.05]} rotation={[0, 0, rad(isi[j].r)]}><Sentuh w={Math.max(1, isi[j].w * S)} h={Math.max(1, isi[j].h * S)} d={0.04} {...ketukan(() => ketukBayang(j))} /></group>
          </group>
        );
      })}
      {isi.map((q, i) => i in letak ? null : <Zona key={i} id={String(i)} b={b} at={baki[i]} w={Math.max(q.w, q.h * 0.8) * KECIL + 0.46} d={2} miring={MIR} />)}
      <Hidup pola={pola} jadi={jadi}>
        {isi.map((q0, i) => {
          const j = letak[i];
          const ada = j !== undefined;
          const q: Keping = ada ? isi[j] : q0;
          const bentuk = dasar(q.b, q.w, q.h);
          const besar = ada || angkat === String(i) ? S : KECIL;
          const putar = ada ? q.r + 360 * Math.round((-s.putar - q.r) / 360) : -s.putar;
          return (
            <Benda key={i} id={String(i)} b={b} ke={ada ? di(j) : baki[i]} s={besar} pilih={s.pilih === i} kaku={ada} tinggi={0} sasaran={{ g: geoKeping(bentuk, q.warna), s: besar * 1.12, r: rad(putar), x: ada || angkat === String(i) ? 0 : MIR - Math.PI / 2 }}>
              <Miring x={ada || angkat === String(i) ? 0 : MIR - Math.PI / 2}><Miring z={rad(putar)}><KepingB p={bentuk} warna={q0.warna} /></Miring></Miring>
            </Benda>
          );
        })}
      </Hidup>
      <TidakDifoto><Lereng w={9.6} d={RD} z={RZ} y={RY} miring={MIR} /></TidakDifoto>
      <Kilau at={[0, CY, 0.4]} no={jadi ? s.no : 0} r={3} s={0.17} />
      <Kertas x={0} z={2.45} w={11.2} d={2.9} />
      <Papan z={5.35} w={11.6} {...kalimatPola(s)} />
    </>
  );
};
const Bebas: React.FC = () => {
  const s = bebasStore.use((v) => v);
  const lv = useMemo(() => tingkat(s.isi.map((q) => titik(q.k))), [s.isi]);
  const taruh = (id: string, _ke: string | null, p: THREE.Vector3) => {
    const [x, y] = [p.x / S, (p.y - CY) / S];
    if (id[0] !== 'k') return pindahkan(+id, x, y);
    if (Math.abs(x) < 6.7 && Math.abs(y) < 3.9) ambil(+id.split('-')[0].slice(1), x, y);
  };
  const [b, angkat] = useAngkat(useBawa([], [0, CY, 0.4], (id) => (id[0] === 'k' ? ambil(+id.split('-')[0].slice(1)) : pilihKarya(+id)), taruh, 0, undefined, 0.2));
  return (
    <>
      <PapanMagnet w={PAPAN.w} h={PAPAN.h} z={PAPAN.z} titik />
      <Sentuh w={PAPAN.w} h={PAPAN.h} d={0.02} position={[0, CY, Z0]} {...ketukan(() => bebasStore.set({ pilih: null }))} />
      {s.isi.map(({ id, k }, i) => {
        const bentuk = dasar(k.b, k.w, k.h);
        const [cx, cy] = pusat(bentuk);
        const pilih = s.pilih === id;
        return (
          <Benda key={id} id={String(id)} b={b} ke={[k.x * S, CY + k.y * S, lapis(lv[i])]} dari={s.dari?.id === id ? [s.dari.x * S, CY + s.dari.y * S, 0.5] : undefined} s={S} tinggi={0} sasaran={{ g: geoKeping(bentuk, k.warna), s: S * 1.03, r: rad(k.r) }}>
            <Miring z={rad(k.r)}><KepingB p={bentuk} warna={k.warna} />{pilih && <group position={[cx, cy, TEBAL + 0.02]}><Tepi p={bentuk} r={0.045} warna="#ffffff" terang={1.5} /></group>}</Miring>
          </Benda>
        );
      })}
      <TidakDifoto>
      <Lereng w={9.6} d={RD} z={RZ} y={RY} miring={MIR} />
      {KOTAK.map((q, i) => {
        const id = `k${i}-${s.no}`;
        const bentuk = dasar(q.b, q.w, q.h);
        const warna = s.warna ?? q.warna;
        const besar = angkat === id ? S : 0.72;
        return (
          <Benda key={id} id={id} b={b} ke={bersandar([[-3.85, -2.1, -0.35, 1.8, 3.9][i], 0], [0, RY, RZ], MIR, 0.1)} s={besar} tinggi={0} sasaran={{ g: geoKeping(bentuk, warna), s: besar * 1.1, r: 0, x: angkat === id ? 0 : MIR - Math.PI / 2 }}>
            <Miring x={angkat === id ? 0 : MIR - Math.PI / 2}><KepingB p={bentuk} warna={warna} /></Miring>
          </Benda>
        );
      })}
      </TidakDifoto>
      <Kertas x={0} z={2.45} w={11.2} d={2.9} />
      <Papan z={5.35} w={11.6} {...kalimatBebas(s)} />
    </>
  );
};
export const SusunScene: React.FC = () => {
  const sub = useUi((s) => s.sub.susun);
  const pola = polaStore.use((s) => s.pola);
  return <Ruang bingkai={BINGKAI}><Hidupkan />{sub === 'pola' ? <Pola key={pola} pola={pola} /> : <Bebas />}</Ruang>;
};
