import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { LACI, LAMA, MODE_B, SUHU_AWAL, TOPLES_A, UJI, UJI_ID, angka, derajat, suhuAkhir, suhuPada, type Laci, type Toples as T, type UjiId } from '../../math/iklim';
import { faktor, pilihUji, suhuA, suhuB, taruhUji, toples, toplesSelesai, ujiSelesai } from '../../store/labStore';
import { Diam } from '../three/alat';
import * as A from '../three/alam';
import { KapLampu, TOPLES_H, Termometer, TiangLampu, Timbul, Toples } from '../three/alas';
import { ASAP_MUDA, Butir, CO2, PANAS, SINAR } from '../three/gas';
import { Detak, dekat, halus, useDaya, useLaju, type Daya } from '../three/gerak';
import { Kertas, Tanda, ketukan, useKanvas, useSeret } from '../three/kertas';
import { DOF, kotak, part, silinder } from '../three/model';
import { Ruang, useKayu } from '../three/Ruang';
import { GAMBAR } from './laporan';

/* Modul 2: jars under a lamp. Yellow light goes in, red heat wants to go out. */

const [BAWAH, JARI] = [0.86, 1.27];
const BULAT = new THREE.SphereGeometry(1, 14, 10);
const O = new THREE.Object3D();
interface Titik { x: number; y: number; z: number; vx: number; vy: number; vz: number; u: number; lama: number }
/** Heat: leaves the soil, flies about, and gets out only when the jar is open. Gas sends part of it back. */
const Panas: React.FC<{ on: boolean; tutup: Daya; gas: boolean }> = ({ on, tutup, gas }) => {
  const N = 90;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const k = useMemo<Titik[]>(() => Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, u: 1, lama: 1 })), []);
  const sisa = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [on, invalidate]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    const rapat = tutup.current > 0.75;
    sisa.current += on ? dt * 9 : 0;
    while (sisa.current >= 1) {
      sisa.current--;
      const b = k.find((q) => q.u >= 1);
      if (!b) continue;
      const [f, r] = [Math.random() * 6.283, Math.sqrt(Math.random()) * 1.1];
      Object.assign(b, { x: Math.cos(f) * r, y: BAWAH, z: Math.sin(f) * r, vx: (Math.random() - 0.5) * 0.9, vy: 0.95 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.9, u: 0, lama: rapat ? (gas ? 13 : 7.5) : 4.6 });
    }
    let ada = false;
    k.forEach((b, i) => {
      if (b.u < 1) {
        ada = true;
        b.u += dt / b.lama;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        const r = Math.hypot(b.x, b.z);
        const dalam = b.y < TOPLES_H + 0.1;
        const R = b.y > 3.3 ? 1.05 : JARI;
        if (dalam && r > R) {
          const [nx, nz] = [b.x / r, b.z / r];
          const v = b.vx * nx + b.vz * nz;
          if (v > 0) { b.vx -= 2 * v * nx; b.vz -= 2 * v * nz; }
          b.x = nx * R;
          b.z = nz * R;
        }
        if (rapat && b.y > TOPLES_H - 0.12 && b.y < TOPLES_H + 0.3 && b.vy > 0) { b.vy *= -1; b.y = TOPLES_H - 0.12; }
        else if (rapat && gas && b.y > 2.5 && b.vy > 0 && Math.random() < dt * 0.9) b.vy *= -1;
        if (b.y < BAWAH && b.vy < 0) b.vy *= -1;
        // outside the jar it spreads out and is gone soon
        if (b.y > TOPLES_H + 0.3) b.u += dt * 0.55;
      }
      const s = b.u < 1 ? 0.072 * Math.min(1, b.u * 14, (1 - b.u) * 7) : 0;
      O.position.set(b.x, b.y, b.z);
      O.scale.setScalar(s);
      O.updateMatrix();
      mesh.current!.setMatrixAt(i, O.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
    if (on || ada) invalidate();
  });
  return <instancedMesh ref={mesh} args={[BULAT, PANAS, N]} frustumCulled={false} />;
};
const Lampu: React.FC<{ on: boolean }> = ({ on }) => {
  const k = useDaya(on, 0, 7);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: '#efe9d9', emissive: '#ffc63d', emissiveIntensity: 0, roughness: 0.3 }), []);
  const [l, c] = [useRef<THREE.SpotLight>(null), useRef<THREE.MeshBasicMaterial>(null)];
  useEffect(() => () => m.dispose(), [m]);
  useFrame(() => {
    m.emissiveIntensity = k.current * 2.4;
    l.current!.intensity = k.current * 60;
    c.current!.opacity = k.current * 0.13;
  });
  return (
    <>
      <KapLampu />
      <mesh material={m} position={[0, 0.1, 0]}><sphereGeometry args={[0.36, 28, 20]} /></mesh>
      <mesh position={[0, -1.95, 0]} renderOrder={6}><cylinderGeometry args={[0.9, 1.35, 3.6, 48, 1, true]} /><meshBasicMaterial ref={c} color="#ffd75e" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      <spotLight ref={l} position={[0, 0.2, 0.2]} angle={0.42} penumbra={0.6} intensity={0} distance={9} decay={1.7} color="#ffe2a0"><object3D attach="target" position={[0, -6, 0]} /></spotLight>
    </>
  );
};
/** One jar with all it holds; the origin is the table under it. */
const Alat: React.FC<{ t: T; on: boolean; suhu: () => number }> = ({ t, on, suhu }) => {
  const tutup = useDaya(t.tutup, 0, 6);
  const hijau = useDaya(t.tanaman > 0, 0, 5);
  const daun = useRef<THREE.Group>(null);
  useFrame(() => {
    daun.current!.scale.setScalar(Math.max(0.001, hijau.current));
    daun.current!.visible = hijau.current > 0.02;
  });
  return (
    <group>
      <Diam n="tatakan" m={DOF} b={() => [part(silinder(1.72, 1.78, 0.14, 60), '#c99b62', { p: [0, 0.07, 0] }), part(silinder(1.56, 1.56, 0.02, 60), '#e7c596', { p: [0, 0.145, 0] })]} />
      <group position={[0, 0.14, 0]}>
        <group position={[0.42, 0.52, -0.2]}><Termometer h={3.25} papan={false} s={0.25} isi={() => (suhu() - 20) / 25} tanda={[[0, '20'], [0.2, ''], [0.4, '30'], [0.6, ''], [0.8, '40']]} /></group>
        <group ref={daun} visible={false}><Diam n="tanaman-toples" m={A.DUASISI} b={() => [[-0.62, 0.35, 1.7, 0], [-0.35, -0.55, 1.35, 2], [0.2, 0.72, 1.15, 4]].flatMap(([x, z, s, r]) => A.geser([...A.bibit(), ...[0.6, 1.9, 3.3, 5].map((f, i) => A.pelepah([0, 0.5 + i * 0.09, 0], f, 0.36, 0.2, 0.14, 0.11, '#2f8a3a', '#8fd05f'))], [x, 0.68, z], s, r))} /></group>
        <Toples tutup={tutup} />
        <Butir n={14} m={SINAR} r={0.062} lama={1.5} on={on} jalur={(a, b, _c, u, o) => { const [f, r] = [a * 6.283, Math.sqrt(b)]; const q = r * (0.42 + 0.78 * u); o.set(Math.cos(f) * q, 5.35 - (5.35 - BAWAH) * u, Math.sin(f) * q); }} />
        <Panas on={on} tutup={tutup} gas={t.gas} />
        <Butir n={26} m={CO2} r={0.085} lama={7} on={t.gas} jalur={(a, b, c, u, o) => { const f = a * 6.283 + u * 1.6; const q = 0.25 + 0.92 * Math.sqrt(b); o.set(Math.cos(f) * q, 2.15 + 1.15 * c + 0.16 * Math.sin(u * 9 + a * 5), Math.sin(f) * q); }} />
        <Butir n={10} m={ASAP_MUDA} r={0.42} lama={5} on={t.gas} jalur={(a, b, c, u, o) => { const f = a * 6.283 + u; o.set(Math.cos(f) * 0.6 * b, 2.35 + 0.8 * c, Math.sin(f) * 0.6 * b); }} />
      </group>
    </group>
  );
};

export const ToplesScene: React.FC = () => {
  const { mode, menit, jalan } = toples.use((s) => s);
  const t = useRef(menit);
  const tulis = useRef(menit);
  const detak = (dt: number) => {
    if (menit !== tulis.current) t.current = tulis.current = menit; // moved by the slider or a new jar
    if (!jalan) return false;
    t.current = Math.min(LAMA, t.current + dt * (LAMA / 13));
    const ke = Math.floor(t.current * 2) / 2;
    if (t.current >= LAMA) {
      tulis.current = LAMA;
      toplesSelesai();
    } else if (ke !== tulis.current) {
      tulis.current = ke;
      toples.set({ menit: ke });
    }
    return true;
  };
  const nyala = jalan || menit > 0;
  const akhir = suhuAkhir(MODE_B[mode].t);
  return (
    <Ruang bingkai={{ w: 16.8, h: 9.8, at: [0, 3.5, 0], iso: [0, 4.6, 18], tepat: [0, 0.8, 18] }}>
      <Detak f={detak} d={[menit, jalan, mode]} />
      <Kertas w={15.2} d={7.4} z={0.6} bawah judul="Percobaan Dua Toples" catatan="Kuning = sinar masuk · Merah = panas keluar" />
      <group position={[0, 0.04, -0.4]}><TiangLampu x={6.4} h={7.7} /></group>
      {[-3.5, 3.5].map((x, i) => (
        <group key={x} position={[x, 0.04, -0.4]}>
          <group position={[0, 6, 0]}><Lampu on={nyala} /></group>
          <Alat t={i ? MODE_B[mode].t : TOPLES_A} on={nyala} suhu={() => suhuPada(t.current, i ? akhir : suhuAkhir(TOPLES_A))} />
          <Tanda at={[i ? 2.45 : -2.45, 3.2, 0.4]} kuat>{derajat(i ? suhuB({ mode, menit }) : suhuA(menit))}</Tanda>
          <Tanda at={[0, 0.1, 2.3]} kecil>{i ? `Toples B · ${MODE_B[mode].nama}` : 'Toples A · Terbuka'}</Tanda>
        </group>
      ))}
    </Ruang>
  );
};

/* ------------------------------------------------- test board */
const [KW, KD] = [2.35, 2.5];
const RAK: Record<Laci, number> = { naik: -6.35, tahan: 6.35 };
const RW = 6.3;
const KECIL = 0.82;
const Kartu: React.FC<{ id: UjiId; at: [number, number, number]; pilih: boolean; beres: boolean; teruji: boolean }> = ({ id, at, pilih, beres, teruji }) => {
  const [im, setIm] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const i = new Image();
    i.onload = () => setIm(i);
    i.src = GAMBAR(`alam:${id}`);
  }, [id]);
  const naik = suhuAkhir(UJI[id].ke) > suhuAkhir(UJI[id].dari);
  const P = 160;
  const tex = useKanvas(KW * P, KD * P, (g) => {
    const { width: W, height: H } = g.canvas;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = pilih ? '#26477d' : beres ? LACI[UJI[id].laci].warna : '#dcd8d0';
    g.lineWidth = pilih || beres ? 11 : 5;
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
    if (im) {
      const k = Math.min(214 / im.height, 240 / im.width);
      g.drawImage(im, W / 2 - (im.width * k) / 2, 134 - (im.height * k) / 2, im.width * k, im.height * k);
    }
    if (teruji) {
      // what the thermometer did
      const c = naik ? LACI.naik : LACI.tahan;
      g.fillStyle = c.warna;
      g.beginPath();
      g.arc(W - 38, 40, 24, 0, 7);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      const s = naik ? 1 : -1;
      g.moveTo(W - 38, 40 - 14 * s);
      g.lineTo(W - 25, 40 + 9 * s);
      g.lineTo(W - 51, 40 + 9 * s);
      g.fill();
    }
    g.fillStyle = '#222120';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let px = 50; ; px--) {
      g.font = `700 ${px}px "Google Sans", Arial, sans-serif`;
      const b: string[] = [''];
      for (const kata of UJI[id].kartu.split(' ')) {
        const c = `${b[b.length - 1]} ${kata}`.trim();
        if (g.measureText(c).width > W - 30 && b[b.length - 1]) b.push(kata);
        else b[b.length - 1] = c;
      }
      if ((b.length > 2 || b.some((t) => g.measureText(t).width > W - 22)) && px > 22) continue;
      b.forEach((t, i) => g.fillText(t, W / 2, 322 + (i - (b.length - 1) / 2) * px * 1.1, W - 20));
      break;
    }
  }, [im, pilih, beres, teruji]);
  const g = useRef<THREE.Group>(null);
  const p = useRef({ x: at[0], y: at[1], z: at[2], m: beres ? 0 : 1 });
  const seret = useSeret(0.6, (x, z, geser) => {
    if (!geser) return pilihUji(id);
    const laci: Laci | null = z < 1.1 ? (x < -3.1 ? 'naik' : x > 3.1 ? 'tahan' : null) : null;
    if (laci) taruhUji(id, laci);
    else if (z < 1.1 && Math.abs(x) < 3.1) pilihUji(id);
  });
  useLaju((dt) => {
    const q = p.current;
    const [kx, ky, kz] = seret.pos && !beres ? [seret.pos.x, 0.85, seret.pos.z] : [at[0], at[1] + (pilih ? 0.3 : 0), at[2]];
    const cepat = seret.pos ? 30 : 8;
    const xl = q.x;
    q.x = dekat(q.x, kx, dt, cepat);
    q.z = dekat(q.z, kz, dt, cepat);
    q.y = dekat(q.y, ky, dt, 11);
    q.m = dekat(q.m, beres ? 0 : 1, dt, 9);
    g.current!.rotation.x = 0.36 + 0.2 * q.m;
    g.current!.scale.setScalar(KECIL + (1 - KECIL) * q.m);
    g.current!.position.set(q.x, q.y, q.z);
    g.current!.rotation.z = Math.max(-0.3, Math.min(0.3, -((q.x - xl) / Math.max(dt, 1e-3)) * 0.02));
    return q.x !== kx || q.z !== kz || q.y !== ky || q.m !== (beres ? 0 : 1);
  }, [...at, pilih, beres, seret.pos?.x, seret.pos?.z]);
  return (
    <group ref={g} position={at} onPointerDown={(e) => seret.mulai(e as never)} onPointerOver={() => void (document.body.style.cursor = 'pointer')} onPointerOut={() => void (document.body.style.cursor = '')}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[KW, 0.07, KD]} />
        {[0, 1, 3, 4, 5].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color="#efece5" roughness={0.9} />)}
        <meshStandardMaterial attach="material-2" map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.12} roughness={0.85} envMapIntensity={0.55} />
      </mesh>
    </group>
  );
};
const LaciKayu: React.FC<{ l: Laci; ajak: boolean }> = ({ l, ajak }) => {
  const kayu = useKayu(0.9, 0.5);
  const m = LACI[l];
  const label = useKanvas(620, 96, (g) => {
    g.fillStyle = m.warna;
    g.beginPath();
    g.roundRect(0, 0, 620, 96, 20);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '700 50px "Google Sans", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(m.nama, 310, 51);
  }, [l]);
  return (
    <group position={[RAK[l], 0.04, -1.35]} {...ketukan(() => { const k = faktor.get().kini; if (k) taruhUji(k, l); })}>
      <mesh position={[0, 0.09, 0]} receiveShadow castShadow><boxGeometry args={[RW, 0.14, 3]} /><meshStandardMaterial map={kayu} color="#f0d8b4" roughness={0.75} /></mesh>
      <mesh position={[0, 0.165, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[RW - 0.3, 2.7]} /><meshStandardMaterial color={m.alas} roughness={0.95} emissive={m.warna} emissiveIntensity={ajak ? 0.16 : 0} /></mesh>
      <Diam n="laci-bibir" m={DOF} b={() => [part(kotak(RW + 0.1, 0.5, 0.16, 0.04), '#c99b62', { p: [0, 0.27, -1.5] }), ...[-1, 1].map((k) => part(kotak(0.16, 0.5, 3.1, 0.04), '#c99b62', { p: [(k * RW) / 2, 0.27, 0] })), part(kotak(RW + 0.1, 0.52, 0.18, 0.04), '#b98a55', { p: [0, 0.27, 1.54] })]} />
      <mesh position={[0, 0.28, 1.642]}><planeGeometry args={[3.1, 0.46]} /><meshBasicMaterial map={label} transparent toneMapped={false} /></mesh>
    </group>
  );
};
export const FaktorScene: React.FC = () => {
  const { kini, jalan, teruji, letak } = faktor.use((s) => s);
  const [ke, setKe] = useState(false);
  const w = useRef(0);
  const suhu = useRef(SUHU_AWAL);
  const lama = useRef<UjiId | null>(null);
  const uji = kini ? UJI[kini] : null;
  useEffect(() => {
    if (!jalan) return;
    w.current = 0;
    lama.current = kini;
    setKe(false);
  }, [jalan, kini]);
  const detak = (dt: number) => {
    if (!uji) return false;
    const [a, b] = [suhuAkhir(uji.dari), suhuAkhir(uji.ke)];
    if (!jalan) {
      suhu.current = b;
      return false;
    }
    w.current += dt;
    if (w.current < 1.3) suhu.current += (a - suhu.current) * (1 - Math.exp(-dt * 5));
    else {
      if (!ke) setKe(true);
      suhu.current = a + (b - a) * halus((w.current - 1.7) / 2.6);
    }
    if (w.current > 4.7) ujiSelesai();
    return true;
  };
  const t = uji ? (ke || !jalan ? uji.ke : uji.dari) : { tutup: false, gas: false, tanaman: 0, lampu: false };
  const belum = UJI_ID.filter((i) => !letak[i]);
  const urut = (l: Laci) => Object.keys(letak).filter((i) => letak[i as UjiId] === l);
  const siap = !!kini && !jalan && !letak[kini];
  return (
    <Ruang bingkai={{ w: 20.6, h: 10.8, at: [0, 2.5, 0.6], iso: [0, 9, 16], tepat: [0, 16, 3.2] }}>
      <Detak f={detak} d={[uji, jalan, ke]} />
      <Kertas w={19.4} d={9.6} z={1.2} bawah judul="Naik atau Turun?" catatan="Ketuk kartu untuk menguji, lalu seret ke lacinya" />
      <group position={[0, 0.04, -1.75]} scale={0.92}>
        <group position={[0, 5.9, 0]}><Lampu on={t.lampu} /></group>
        <group position={[0, 0, -0.6]}><TiangLampu x={2.35} h={7.55} /></group>
        <Alat t={t} on={t.lampu} suhu={() => suhu.current} />
        {uji && !jalan && <Timbul key={kini}><Tanda at={[0, 4.75, 1.6]} kuat>{`${angka(suhuAkhir(uji.dari))} → ${derajat(suhuAkhir(uji.ke))}`}</Tanda></Timbul>}
      </group>
      <LaciKayu l="naik" ajak={siap} />
      <LaciKayu l="tahan" ajak={siap} />
      {UJI_ID.map((id) => {
        const l = letak[id];
        const n = l ? urut(l).indexOf(id) : belum.indexOf(id);
        const at: [number, number, number] = l ? [RAK[l] + (n - 1) * 2, 0.62, -1.3] : [(n - (belum.length - 1) / 2) * 2.55, 0.74, 3.75];
        return <Kartu key={id} id={id} at={at} pilih={kini === id && !l} beres={!!l} teruji={teruji.includes(id)} />;
      })}
    </Ruang>
  );
};
