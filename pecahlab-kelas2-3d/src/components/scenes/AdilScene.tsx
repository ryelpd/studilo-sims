import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { KartuPecah, Kertas, Papan, Tanda } from '../three/kertas';
import { ALAS_Y, Hangat, Talenan, siapkan, type Rupa } from '../three/makanan';
import { BidangPotong, Irisan, Pisau, useRapat } from '../three/potongan';
import type { V3 } from '../three/model';
import { BENDA, potong, samaBesar } from '../../math/pecahan';
import { geser1, kalimat1, mendarat1, terbelah1, useAdil } from '../../store/labStore';

/* Modul 1: the child places the knife, cuts, and lays one piece on the other. */

const BINGKAI: Bingkai = { w: 13.2, h: 10.2, at: [0, 0.5, 0.35], iso: [0, 1.12, 1], samping: { w: 12, at: [0, 0.8, 0] } };
const Z = -0.95;
const JARAK = 0.42;

const Isi: React.FC = () => {
  const s = useAdil((v) => v);
  const { benda: b, c, fase } = s;
  const belah = fase !== 'utuh' && fase !== 'iris';
  const { garis, rapat } = useRapat(b, useMemo(() => (belah ? [{ a: 0, d: c }] : []), [belah, c]));
  const p = useMemo(() => potong(b, garis), [b, garis]);
  useEffect(() => (fase === 'iris' ? siapkan(b, [{ a: 0, d: c }]) : undefined), [fase]); // eslint-disable-line
  const sama = p.length === 2 && samaBesar(p);
  const tumpuk = fase === 'tumpuk' || fase === 'cek';
  // the smaller piece always goes on top; what stays uncovered is the difference
  const atas = p.length === 2 && p[0].luas < p[1].luas - 1e-6 ? 0 : 1;
  const k = BENDA[b].kaki;
  const d = 'R' in k ? k.R * 2 : k.d;
  const di = (i: number): V3 => (p.length < 2 ? [0, ALAS_Y, Z] : [rapat ? 0 : (i ? 1 : -1) * JARAK, ALAS_Y, Z]);
  const diAtas = (): V3 => {
    const bawah = 1 - atas;
    const g = garis[0].d;
    // half a turn around the cut line, so the two cut edges meet
    return [di(bawah)[0] + 2 * (g - p[atas].pusat[0]), ALAS_Y + BENDA[b].tinggi + 0.02, Z - 2 * p[atas].pusat[1]];
  };
  const rupa = (i: number): Rupa => (fase === 'cek' ? (sama ? 'hijau' : i === atas ? 'tembus' : 'kuning') : fase === 'tumpuk' && i === atas ? 'tembus' : 'padat');
  const arahSisa = atas ? -1 : 1;
  const sisa = p.length === 2 && !sama ? di(1 - atas)[0] + garis[0].d + arahSisa * (lebarSisa(p[1 - atas].poly, garis[0].d) - 0.35) : 0;
  return (
    <>
      <Kertas z={-0.7} w={14.6} d={9.6} pita="sudut" />
      <Papan z={5.7} w={11.6} judul={kalimat1(s).judul} />
      <group position={[0, 0, Z]}><Talenan w={7.2} d={6} /></group>
      {p.map((q, i) => (
        <Irisan key={`${b}${q.id}${garis[0]?.d ?? ''}`} b={b} p={q} at={tumpuk && i === atas ? diAtas() : di(i)} putar={tumpuk && i === atas ? Math.PI : 0} dari={p.length === 2 ? [0, ALAS_Y, Z] : undefined} rupa={rupa(i)} onTiba={fase === 'tumpuk' && i === atas ? mendarat1 : undefined} />
      ))}
      {fase === 'utuh' && !rapat && <BidangPotong b={b} x={c} z={Z} d={d} tengah={c === 0} />}
      <Pisau tinggi={BENDA[b].tinggi} siap={fase === 'utuh' && !rapat ? { x: c, z: Z, a: 0 } : null} iris={fase === 'iris' ? { x: c, z: Z, a: 0 } : null} onTembus={terbelah1} />
      {fase === 'utuh' && <Geser tinggi={BENDA[b].tinggi} />}
      <KartuPecah at={[atas ? 2.1 : -2.1, ALAS_Y, Z + 0.9]} n={2} ada={fase === 'cek' && sama} nyala="#e3f5e8" s={1.15} />
      {fase === 'cek' && !sama && <Tanda at={[sisa, ALAS_Y + BENDA[b].tinggi + 0.3, Z + 0.2]} warna="#8a5b00">tidak tertutup</Tanda>}
    </>
  );
};
/** How far a piece reaches from the cut line. */
const lebarSisa = (poly: Array<[number, number]>, c: number) => Math.max(...poly.map((q) => Math.abs(q[0] - c)));

/** The finger drags the knife from left to right. */
const [RAY, PL] = [new THREE.Raycaster(), new THREE.Plane()];
const Geser: React.FC<{ tinggi: number }> = ({ tinggi }) => {
  const { camera, gl, controls } = useThree();
  const sibuk = useRef(false);
  const y = ALAS_Y + tinggi + 1.2;
  const mulai = (e: { stopPropagation: () => void; nativeEvent: PointerEvent; point: THREE.Vector3 }) => {
    e.stopPropagation();
    if (sibuk.current) return;
    sibuk.current = true;
    const no = e.nativeEvent.pointerId;
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    PL.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, y, 0));
    const x = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      RAY.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      return RAY.ray.intersectPlane(PL, new THREE.Vector3())?.x ?? 0;
    };
    const move = (ev: PointerEvent) => ev.pointerId === no && geser1(x(ev));
    const selesai = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      sibuk.current = false;
      if (ctl) ctl.enabled = true;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', selesai);
      window.removeEventListener('pointercancel', selesai);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', selesai);
    window.addEventListener('pointercancel', selesai);
    geser1(x(e.nativeEvent));
  };
  return (
    <mesh position={[0, ALAS_Y + (tinggi + 1.7) / 2, Z + 0.6]} onPointerDown={mulai} onPointerOver={() => (document.body.style.cursor = 'ew-resize')} onPointerOut={() => (document.body.style.cursor = '')}>
      <boxGeometry args={[6.8, tinggi + 1.7, 7]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
  );
};
export const AdilScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /><Hangat /></Ruang>;
