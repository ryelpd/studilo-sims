import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Kegiatan } from '../three/kegiatan';
import { G, HALUS, LOGAM, bola, part, type V3 } from '../three/model';
import { kuman } from '../three/tanganModel';
import { GIGI, engsel, gelasKumur, gusi, lidah, mahkota, papanRahang, pastaDiSikat, sikatGigi, sisaMakanan, tabungPasta } from '../three/gigiModel';
import { ambilPasta, berhentiGosok, gigiStore, kalimatGigi, kumur, mulaiSisi, tambahGosok } from '../../store/labStore';
import { SEMUA_SISI, SISI, gigiBersih, type SisiId } from '../../math/sehat';
import { useUi } from '../../store/uiStore';
import * as sfx from '../../math/sfx';

/* Module 1B: a dentist's model that opens wide, and a brush that follows the finger. */

const LAYAR: Bingkai = { w: 14.4, h: 9.6, at: [0, 1.35, 0.2], iso: [0, 7.2, 13] };
const MODEL: V3 = [0.75, 0.92, 1.15];
const BESAR = 1.18;
const ISTIRAHAT: V3 = [3.3, 0.3, 2.9];
const acak = (i: number, k = 1) => { const x = Math.sin(i * 57.3 * k + k * 21.9) * 43758.5453; return x - Math.floor(x); };
const BUSA = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 1, emissive: new THREE.Color('#dff1fb'), emissiveIntensity: 0.2 });
const [KOTOR, PUTIH] = [new THREE.Color('#f4e2a8'), new THREE.Color('#ffffff')];
const [V, N, H, Y, C, M4, QT] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color(), new THREE.Matrix4(), new THREE.Quaternion()];
const O = new THREE.Object3D();
const PER_SISI = Object.fromEntries(SEMUA_SISI.map((s) => [s, GIGI.map((g, i) => ({ g, i })).filter(({ g }) => g.sisi === s).sort((a, b) => a.g.rahang.localeCompare(b.g.rahang) || a.g.p[0] - b.g.p[0]).map(({ i }) => i)])) as Record<SisiId, number[]>;

const Mulut: React.FC = () => {
  const s = gigiStore.use((x) => x);
  const lensa = useUi((x) => x.lensa);
  const { camera, gl, controls, invalidate } = useThree();
  const gigi = useRef<Array<THREE.Group | null>>([]);
  const kotoran = useRef<Array<THREE.Group | null>>([]);
  const km = useRef<Array<THREE.Group | null>>([]);
  const busa = useRef<THREE.InstancedMesh>(null);
  const sikat = useRef<THREE.Group>(null);
  const bahan = useMemo(() => GIGI.map(() => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12 })), []);
  const jari = useRef<{ x: number; y: number; gerak: number; ke: number } | null>(null);
  const o = useRef({ b: Float32Array.from(GIGI, (g) => s.gosok[g.sisi]), f: new Float32Array(GIGI.length), t: 0, j: 0, bunyi: 0, k: 0, siap: false });
  useEffect(() => invalidate(), [s, lensa, invalidate]);
  useEffect(() => {
    // cleared by the reset button, or finished by the store
    GIGI.forEach((g, i) => { if (s.gosok[g.sisi] === 0) o.current.b[i] = 0; if (s.gosok[g.sisi] >= 1) o.current.b[i] = 1; });
  }, [s.gosok]);
  /** The tooth under (or next to) the finger. */
  const cari = (x: number, y: number) => {
    const r = gl.domElement.getBoundingClientRect();
    let [ke, d] = [-1, Math.max(70, r.width * 0.075)];
    GIGI.forEach((g, i) => {
      gigi.current[i]!.localToWorld(V.set(0, g.h * 0.5, g.d * 0.4));
      const dalam = V.distanceTo(camera.position);
      V.project(camera);
      const l = Math.hypot(((V.x + 1) / 2) * r.width - (x - r.left), ((1 - V.y) / 2) * r.height - (y - r.top)) + dalam * 1.6 - 22;
      if (l < d) [ke, d] = [i, l];
    });
    return ke;
  };
  const mulai = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
    e.stopPropagation();
    if (jari.current) return;
    const { pointerId: no, clientX, clientY } = e.nativeEvent;
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    jari.current = { x: clientX, y: clientY, gerak: 0, ke: cari(clientX, clientY) };
    if (jari.current.ke >= 0 && !mulaiSisi(GIGI[jari.current.ke].sisi, false)) jari.current.ke = -1;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== no || !jari.current) return;
      const q = jari.current;
      q.gerak += Math.hypot(ev.clientX - q.x, ev.clientY - q.y) * (1308 / gl.domElement.clientWidth);
      [q.x, q.y] = [ev.clientX, ev.clientY];
      const ke = cari(q.x, q.y);
      if (ke >= 0 && gigiStore.get().pasta) { q.ke = ke; mulaiSisi(GIGI[ke].sisi, false); }
      invalidate();
    };
    const lepas = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', lepas);
      window.removeEventListener('pointercancel', lepas);
      if (ctl) ctl.enabled = true;
      // a tap without a drag: the brush does this side by itself
      const q = jari.current;
      jari.current = null;
      if (q && q.gerak < 9 && q.ke >= 0) mulaiSisi(GIGI[q.ke].sisi, true);
      else berhentiGosok();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', lepas);
  };
  const bersihkan = (i: number, n: number) => {
    const p = o.current;
    const sisi = GIGI[i].sisi;
    const teman = PER_SISI[sisi];
    let tambah = 0;
    for (const q of teman) {
      // the bristles also reach the neighbours
      const dekat = GIGI[q].rahang === GIGI[i].rahang ? Math.hypot(GIGI[q].p[0] - GIGI[i].p[0], GIGI[q].p[2] - GIGI[i].p[2]) : 9;
      const k = q === i ? 1 : dekat < 0.75 ? 0.4 : 0;
      const v = Math.min(1, p.b[q] + n * k);
      tambah += v - p.b[q];
      p.b[q] = v;
    }
    const semua = teman.every((q) => p.b[q] > 0.93);
    if (tambah || semua) tambahGosok(sisi, semua ? 1 : (tambah / teman.length) * 0.99);
  };
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const p = o.current;
    p.t += dt;
    const g = gigiStore.get();
    let ke = -1;
    if (g.sendiri && g.sisi) {
      const teman = PER_SISI[g.sisi];
      ke = teman.find((q) => p.b[q] < 0.93) ?? teman[teman.length - 1];
      bersihkan(ke, dt * 1.9);
      p.k = 1;
    } else if (jari.current && jari.current.ke >= 0 && g.pasta) {
      ke = jari.current.ke;
      if (jari.current.gerak > 0) bersihkan(ke, Math.min(0.12, jari.current.gerak * 0.0042));
      p.k = Math.min(1, p.k * Math.exp(-dt * 6) + jari.current.gerak * 0.03);
      if (jari.current.gerak > 9) jari.current.gerak = 9.01;
    }
    if (jari.current && jari.current.gerak > 0 && ke >= 0) jari.current.gerak = jari.current.gerak > 9 ? 9.0001 : jari.current.gerak;
    if (ke >= 0 && p.k > 0.25 && p.t > p.bunyi) { sfx.sikat(); p.bunyi = p.t + 0.16; }
    // the brush: bristles look at the tooth, the handle comes towards the child
    const b = sikat.current!;
    const cepat = 1 - Math.exp(-dt * (ke >= 0 ? 13 : 6));
    if (ke >= 0) {
      const q = GIGI[ke];
      const t = gigi.current[ke]!;
      N.set(0, 0, 1).transformDirection(t.matrixWorld);
      H.set(0.8, -0.12, 0.55).addScaledVector(N, -N.dot(H.set(0.8, -0.12, 0.55))).normalize();
      Y.crossVectors(N, H);
      QT.setFromRotationMatrix(M4.makeBasis(H, Y, N));
      t.localToWorld(V.set(0, q.h * 0.5, q.d * 0.5));
      p.j += dt * 17 * p.k;
      V.addScaledVector(N, 0.13).addScaledVector(Y, Math.sin(p.j) * 0.13).addScaledVector(H, Math.cos(p.j * 0.5) * 0.07);
    } else {
      V.set(...ISTIRAHAT);
      QT.setFromEuler(O.rotation.set(Math.PI / 2, 0, -0.1));
    }
    b.position.lerp(V, p.siap ? cepat : 1);
    b.quaternion.slerp(QT, p.siap ? cepat : 1);
    p.siap = true;
    const m = busa.current!;
    GIGI.forEach((q, i) => {
      const v = p.b[i];
      bahan[i].color.copy(KOTOR).lerp(PUTIH, C.setScalar(Math.min(1, v * 1.2)).r);
      const kt = kotoran.current[i];
      if (kt) { kt.scale.setScalar(Math.max(0.001, 1 - v * 1.25)); kt.visible = v < 0.8; }
      const kk = km.current[i];
      if (kk) {
        const a = lensa && v < 0.45 ? 1 : 0;
        const l = kk.scale.x + (a * 0.95 - kk.scale.x) * (1 - Math.exp(-dt * 8));
        kk.scale.setScalar(Math.max(0.0001, l));
        kk.visible = l > 0.02;
        kk.rotation.z = 0.2 * Math.sin(p.t * 2.4 + i);
      }
      const mau = g.kumur ? 0 : Math.min(1, v * 1.4) * (v >= 1 && q.sisi !== g.sisi ? 0.6 : 1);
      p.f[i] += (mau - p.f[i]) * (1 - Math.exp(-dt * (g.kumur ? 4 : 6)));
      const t = gigi.current[i]!;
      for (let k = 0; k < 6; k++) {
        const n = i * 6 + k;
        O.position.set((acak(n) - 0.5) * q.w * 0.95, q.h * (0.1 + acak(n, 2) * 0.75), q.d * 0.5 + 0.02);
        O.quaternion.identity();
        O.scale.setScalar(Math.max(0.0001, p.f[i] * (0.06 + acak(n, 3) * 0.075) * (1 + 0.12 * Math.sin(p.t * 5 + n))));
        O.updateMatrix();
        m.setMatrixAt(n, M4.multiplyMatrices(t.matrixWorld, O.matrix));
      }
    });
    m.instanceMatrix.needsUpdate = true;
    invalidate();
  });
  return (
    <>
      <group position={MODEL} scale={BESAR}>
        <Diam n="g-engsel" b={engsel} m={LOGAM} />
        {(['bawah', 'atas'] as const).map((r) => (
          <group key={r} position={r === 'atas' ? [0, 1.78, -2.4] : [0, 0, 0]} rotation={[r === 'atas' ? -0.26 : 0, 0, 0]}>
            <group position={[0, 0, r === 'atas' ? 2.4 : 0]} rotation={[0, 0, r === 'atas' ? Math.PI : 0]}>
              <Diam n={`g-papan-${r}`} b={papanRahang('#8ec5e6')} />
              <Diam n={`g-gusi-${r}`} b={gusi(r)} />
              {r === 'bawah' && <Diam n="g-lidah" b={lidah} />}
              {GIGI.map((q, i) => q.rahang === r && (
                <group key={q.id} ref={(g) => void (gigi.current[i] = g)} position={q.p} rotation={[0, q.yaw, 0]}>
                  <mesh geometry={G(`g-${r}${q.n}`, mahkota(q.n, q.w, q.h, q.d))} material={bahan[i]} castShadow receiveShadow />
                  {i % 3 !== 1 && <group ref={(g) => void (kotoran.current[i] = g)} position={[(acak(i) > 0.5 ? 1 : -1) * q.w * 0.3, q.h * (0.12 + acak(i, 2) * 0.35), q.d * 0.52]}><Diam n={`g-sisa-${i % 3}`} b={sisaMakanan(i)} /></group>}
                  {i % 3 === 1 && <group position={[0, q.h * 0.5, q.d * 0.5]} rotation={[0, 0, r === 'atas' ? Math.PI : 0]}><group ref={(g) => void (km.current[i] = g)} scale={0.001}><Diam n={`kuman-${i % 2}`} b={kuman(i % 2)} /></group></group>}
                </group>
              ))}
            </group>
          </group>
        ))}
        <mesh position={[0, 0.85, -0.9]} onPointerDown={mulai} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}><boxGeometry args={[5.2, 2.9, 3.2]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
      </group>
      <instancedMesh ref={busa} args={[G('busa', () => [part(bola(16, 12), '#ffffff')]), BUSA, GIGI.length * 6]} frustumCulled={false} />
      <group ref={sikat} position={ISTIRAHAT}>
        <Diam n="g-sikat" b={sikatGigi} />
        {s.pasta && <Diam n="g-pasta" b={pastaDiSikat} />}
        <mesh position={[1.4, 0.1, 0.25]} onPointerDown={mulai}><boxGeometry args={[4, 1, 1]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
      </group>
    </>
  );
};
const Goyang: React.FC<{ no: number; at: V3; onKetuk: () => void; jari: V3; children: React.ReactNode }> = ({ no, at, onKetuk, jari, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(9);
  const awal = useRef(no);
  useEffect(() => { if (awal.current !== no) t.current = 0; awal.current = no; }, [no]);
  useFrame((_, dt) => {
    if (t.current > 1) return;
    t.current += Math.min(dt, 0.05);
    g.current!.position.y = Math.sin(Math.min(1, t.current / 0.45) * Math.PI) * 0.4;
    g.current!.rotation.z = Math.sin(t.current * 22) * 0.16 * Math.max(0, 1 - t.current);
  });
  return <group position={at} {...ketukan(onKetuk)}><group ref={g}>{children}</group><mesh position={[0, jari[1] / 2, 0]}><boxGeometry args={jari} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh></group>;
};
const Isi: React.FC = () => {
  const s = gigiStore.use((x) => x);
  const [np, nk] = [useRef(0), useRef(0)];
  const [lama] = [useRef({ pasta: s.pasta, kumur: s.kumur })];
  if (s.pasta && !lama.current.pasta) np.current++;
  if (s.kumur && !lama.current.kumur) nk.current++;
  lama.current = { pasta: s.pasta, kumur: s.kumur };
  const selesai = gigiBersih(s.gosok);
  return (
    <>
      <Kertas w={14.6} d={7.8} z={0.2} />
      <group position={[-5.0, 0.04, -0.5]} scale={1.42}><Kegiatan id="gigi" hidup={!!s.sisi} /></group>
      <Mulut />
      <Goyang no={np.current} at={[5.35, 0.05, -2.15]} onKetuk={ambilPasta} jari={[1.6, 2.7, 1.4]}><group scale={1.25}><Diam n="g-tabung" b={tabungPasta} /></group></Goyang>
      <Goyang no={nk.current} at={[5.45, 0.05, 1.5]} onKetuk={kumur} jari={[1.9, 1.7, 1.6]}><group scale={1.2}><Diam n="g-gelas" b={gelasKumur} m={HALUS} /></group></Goyang>
      <Tanda at={[5.35, 0.1, -1.3]} kecil={s.pasta || selesai} kuat={!s.pasta && !selesai}>Pasta Gigi</Tanda>
      <Tanda at={[5.45, 0.05, 2.4]} kecil={!selesai || s.kumur} kuat={selesai && !s.kumur}>Kumur</Tanda>
      {s.sisi && <Tanda at={[0.75, 4.55, -0.6]} kuat>{`Gigi ${SISI[s.sisi].nama}`}</Tanda>}
      <Kilau at={[0.75, 2.4, 1.8]} no={s.no > 1 ? s.no : 0} r={2.7} s={0.24} />
      <Papan z={5.0} w={12.6} {...kalimatGigi(s)} />
      <Hidupkan />
    </>
  );
};
export const GigiScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;
