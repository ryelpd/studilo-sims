import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { GAYA, SITUASI, SITUASI_ID, type Sisi, type SituasiId } from '../../math/gaya';
import { kiniLaporan, laporan, pilah, pilihKartu, taruhKartu } from '../../store/labStore';
import { Berdiri } from '../three/bahan';
import { dekat, useLaju } from '../three/gerak';
import { Ruas, Teks, kotakRuas } from '../three/dasar';
import { Kertas, Pita, ketukan, useKanvas, useSeret } from '../three/kertas';
import { Ruang } from '../three/Ruang';
import { GAMBAR, PH, PW, gambarCatatan, gambarKosong } from './laporan';

/* Modul 4: the report on its board, and the table where situations are sorted. */

const Lembar: React.FC<{ w: number; d: number }> = ({ w, d }) => {
  const s = laporan.use((x) => x);
  const c = kiniLaporan(s);
  const invalidate = useThree((x) => x.invalidate);
  const t = useMemo(() => {
    const k = document.createElement('canvas');
    k.width = PW;
    k.height = PH;
    const g = k.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, PW, PH);
    const x = new THREE.CanvasTexture(k);
    x.colorSpace = THREE.SRGBColorSpace;
    x.anisotropy = 16;
    return x;
  }, []);
  useEffect(() => () => t.dispose(), [t]);
  useEffect(() => {
    let kini = true;
    // drawn on a spare sheet first: fast typing never shows a half-drawn page
    const k = document.createElement('canvas');
    k.width = PW;
    k.height = PH;
    const g = k.getContext('2d')!;
    void (c ? gambarCatatan(g, c, s.penulis) : gambarKosong(g)).then(() => {
      if (!kini) return;
      (t.image as HTMLCanvasElement).getContext('2d')!.drawImage(k, 0, 0);
      t.needsUpdate = true;
      invalidate();
    });
    return () => void (kini = false);
  }, [t, c, s.penulis, invalidate]);
  return (
    <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial map={t} emissive="#fff6ea" emissiveMap={t} emissiveIntensity={0.2} roughness={0.95} envMapIntensity={0.55} />
    </mesh>
  );
};
export const TulisScene: React.FC = () => {
  const [w, d] = [14.4, (14.4 * PH) / PW];
  return (
    <Ruang bingkai={{ w: 15.4, h: 10.9, at: [0, 5.2, 0], iso: [0, 1.6, 18], tepat: [0, 0.4, 18] }}>
      <Berdiri z={-0.6} w={w} d={d}>
        <Lembar w={w} d={d} />
        <Pita x={-w / 2 + 0.15} z={-d / 2 + 0.15} putar={0.72} y={0.07} />
        <Pita x={w / 2 - 0.15} z={-d / 2 + 0.15} putar={-0.72} y={0.07} />
      </Berdiri>
    </Ruang>
  );
};

/* ------------------------------------------------- sorting */
const [KW, KD] = [2, 2.5];
const ZONA: Record<Sisi, [number, number]> = { manfaat: [-9.15, -2.65], rugi: [2.65, 9.15] };
const slot = (sisi: Sisi, n: number): [number, number] => [ZONA[sisi][0] + 1.1 + (n % 3) * 2.15, -1.35 + Math.floor(n / 3) * 2.75];
/** The next four cards wait in the middle. */
const tunggu = (n: number): [number, number] => (n < 4 ? [-1.1 + (n % 2) * 2.2, -1.35 + Math.floor(n / 2) * 2.75] : [0, -6.6]);

const Kartu: React.FC<{ id: SituasiId; at: [number, number]; pilih: boolean; tersembunyi: boolean; solusi: boolean; beres: boolean }> = ({ id, at, pilih, tersembunyi, solusi, beres }) => {
  const s = SITUASI[id];
  const [im, setIm] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const i = new Image();
    i.onload = () => setIm(i);
    i.src = GAMBAR(`situasi:${id}`);
  }, [id]);
  const P = 150;
  const tex = useKanvas(KW * P, KD * P, (g) => {
    const { width: W, height: H } = g.canvas;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = pilih ? '#26477d' : solusi ? '#23a455' : '#dcd8d0';
    g.lineWidth = pilih || solusi ? 12 : 5;
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
    if (im) {
      const k = Math.min(176 / im.height, 236 / im.width);
      g.drawImage(im, W / 2 - (im.width * k) / 2, 104 - (im.height * k) / 2, im.width * k, im.height * k);
    }
    g.fillStyle = GAYA[s.gaya].warna;
    g.beginPath();
    g.arc(W - 28, 30, 12, 0, 7);
    g.fill();
    // words in at most four lines
    g.fillStyle = '#222120';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let px = 41; ; px--) {
      g.font = `700 ${px}px "Google Sans", Arial, sans-serif`;
      const b: string[] = [''];
      for (const kata of s.teks.split(' ')) {
        const c = `${b[b.length - 1]} ${kata}`.trim();
        if (g.measureText(c).width > W - 36 && b[b.length - 1]) b.push(kata);
        else b[b.length - 1] = c;
      }
      if ((b.length > 4 || (b.length === 4 && px > 35) || b.some((t) => g.measureText(t).width > W - 20)) && px > 24) continue;
      b.forEach((t, i) => g.fillText(t, W / 2, 280 + (i - (b.length - 1) / 2) * px * 1.08, W - 24));
      break;
    }
    if (solusi) {
      g.fillStyle = '#23a455';
      g.beginPath();
      g.arc(32, 32, 22, 0, 7);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(22, 33);
      g.lineTo(30, 41);
      g.lineTo(43, 24);
      g.stroke();
    }
  }, [im, pilih, solusi]);
  const g = useRef<THREE.Group>(null);
  const p = useRef({ x: at[0], y: 0, z: at[1], v: 0 });
  const seret = useSeret(0.5, (x, _z, geser) => {
    if (!geser) return pilihKartu(id);
    const sisi: Sisi | null = x < -1.6 ? 'manfaat' : x > 1.6 ? 'rugi' : null;
    if (sisi && !beres) taruhKartu(id, sisi);
  });
  useLaju((dt) => {
    const q = p.current;
    const [kx, kz, ky] = seret.pos && !beres ? [seret.pos.x, seret.pos.z, 0.75] : [at[0], at[1], pilih ? 0.4 : 0];
    const cepat = seret.pos ? 30 : 9;
    const xl = q.x;
    q.x = dekat(q.x, kx, dt, cepat);
    q.z = dekat(q.z, kz, dt, cepat);
    q.y = dekat(q.y, ky, dt, 12);
    g.current!.position.set(q.x, 0.09 + q.y, q.z);
    // a card in the air leans into its motion
    g.current!.rotation.z = Math.max(-0.3, Math.min(0.3, -((q.x - xl) / Math.max(dt, 1e-3)) * 0.02)) * Math.min(1, q.y * 2 + 0.3);
    g.current!.visible = !tersembunyi || Math.abs(q.z - at[1]) > 0.05;
    return q.x !== kx || q.z !== kz || q.y !== ky;
  }, [at[0], at[1], pilih, tersembunyi, beres, seret.pos?.x, seret.pos?.z]);
  return (
    <group ref={g} position={[at[0], 0.09, at[1]]} onPointerDown={(e) => !tersembunyi && seret.mulai(e as never)} onPointerOver={() => void (document.body.style.cursor = 'pointer')} onPointerOut={() => void (document.body.style.cursor = '')}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[KW, 0.07, KD]} />
        {[0, 1, 3, 4, 5].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color="#efece5" roughness={0.9} />)}
        <meshStandardMaterial attach="material-2" map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.12} roughness={0.85} envMapIntensity={0.55} />
      </mesh>
    </group>
  );
};
export const PilahScene: React.FC = () => {
  const { letak, pilih, solusi } = pilah.use((s) => s);
  const belum = SITUASI_ID.filter((i) => !letak[i]);
  const urut = (sisi: Sisi) => Object.keys(letak).filter((i) => letak[i as SituasiId] === sisi);
  const zona = (sisi: Sisi) => {
    const [x0, x1] = ZONA[sisi];
    const c = sisi === 'manfaat' ? '#23a455' : '#ee8a1c';
    return (
      <group {...ketukan(() => pilih && !letak[pilih] && taruhKartu(pilih, sisi))}>
        <mesh position={[(x0 + x1) / 2, 0.05, 0.05]} rotation-x={-Math.PI / 2}><planeGeometry args={[x1 - x0, 5.7]} /><meshBasicMaterial color={sisi === 'manfaat' ? '#e9f6ee' : '#fdf0e1'} polygonOffset polygonOffsetFactor={-1} /></mesh>
        <Ruas r={kotakRuas(x0, -2.9, x1, 2.8, 0.36)} warna={c} w={0.07} />
        <Teks at={[(x0 + x1) / 2, 3.25]} s={0.56} tangan warna={sisi === 'manfaat' ? '#15743a' : '#a85a06'}>{sisi === 'manfaat' ? 'Manfaat' : 'Kerugian'}</Teks>
      </group>
    );
  };
  return (
    <Ruang bingkai={{ w: 19.6, h: 8.6, at: [0, 0, 0.1], iso: [0, 12.5, 8.4], tepat: [0, 16, 0.2] }}>
      <Kertas w={19.2} d={8.6} bawah judul="Manfaat atau Kerugian?" catatan="Seret kartunya, atau ketuk kartu lalu kotaknya" />
      {zona('manfaat')}
      {zona('rugi')}
      {!belum.length && <Teks at={[0, 0.3]} s={0.62} tangan warna="#26477d">Selesai!</Teks>}
      {SITUASI_ID.map((id) => {
        const sisi = letak[id];
        const n = sisi ? urut(sisi).indexOf(id) : belum.indexOf(id);
        return <Kartu key={id} id={id} at={sisi ? slot(sisi, n) : tunggu(n)} pilih={pilih === id} tersembunyi={!sisi && n > 3} solusi={solusi.includes(id)} beres={!!sisi} />;
      })}
    </Ruang>
  );
};
