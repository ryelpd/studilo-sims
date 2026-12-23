import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { N, TAMPAK, type P3, type TampakId } from '../../math/kubus';
import * as S from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { lukisTampak } from '../hud/gambar';
import { Cetak, tulis } from '../three/adegan';
import { Hidupkan } from '../three/efek';
import { Kertas } from '../three/kertas';
import { Bayangan, Kubuskubus, PAPAN_W, PapanSusun, U, Y0, useLewat } from '../three/kubusHidup';
import { Ruang, mata, type Bingkai } from '../three/Ruang';

/* Module 2: the same solid and its three drawings. Two of them stand behind it like a stage set. */

const [KIRI, ATAS] = [0.34, 0.98];
const [DW, DH] = [N * U + KIRI * 2, N * U + ATAS + 0.12];
/** Upright drawing on the far side of the board; it steps aside when somebody looks at its back. */
const Dinding: React.FC<{ t: TampakId }> = ({ t }) => {
  const { ks, sorot } = S.tampakStore.use((q) => q);
  const pandang = useUi((q) => q.pandang);
  const g = useRef<THREE.Group>(null);
  const J = PAPAN_W / 2 + 0.3;
  const [p, r, n] = useMemo((): [P3, number, THREE.Vector3] => (t === 'depan' ? [[0, 0, -J], 0, new THREE.Vector3(0, 0, 1)] : t === 'kanan' ? [[-J, 0, 0], Math.PI / 2, new THREE.Vector3(1, 0, 0)] : [[J, 0, 0], -Math.PI / 2, new THREE.Vector3(-1, 0, 0)]), [t, J]);
  useFrame(() => void (g.current!.visible = mata.dot(n) > 0.04 && mata.y < 0.985));
  const s = sorot?.t === t ? sorot : null;
  const lurus = S.tampakDari(pandang) === t;
  return (
    <group ref={g} position={p} rotation={[0, r, 0]}>
      <mesh position={[0, Y0 + DH / 2 - 0.12, -0.05]} castShadow receiveShadow><boxGeometry args={[DW + 0.12, DH + 0.12, 0.08]} /><meshStandardMaterial color="#e3c08d" roughness={0.7} /></mesh>
      <Cetak w={DW} h={DH} p={150} position={[0, Y0 + DH / 2 - 0.12, 0]} deps={[ks, s, lurus]}
        onClick={(e) => {
          if (e.delta > 7 || !g.current!.visible) return;
          const q = g.current!.worldToLocal(e.point.clone());
          const [k, b] = [Math.floor(q.x / U + N / 2), N - 1 - Math.floor((q.y - Y0) / U)];
          e.stopPropagation();
          if (k >= 0 && b >= 0 && k < N && b < N) S.sorotPetak(t, k, b); else S.lihatTampak(t);
        }}
        gambar={(c, W, H, P) => {
          c.fillStyle = '#ffffff';
          c.fillRect(0, 0, W, H);
          tulis(c, TAMPAK[t].nama, W / 2, ATAS * P * 0.52, 0.62 * P, W - 0.6 * P, '#26477d');
          lukisTampak(c, ks, t, KIRI * P, ATAS * P, U * P, s);
        }} />
    </group>
  );
};
const Isi: React.FC = () => {
  const s = S.tampakStore.use((q) => q);
  const { xray, pandang } = useUi((q) => q);
  const [lewat, setLewat] = useLewat();
  const hapus = s.alat === 'hapus';
  const baris = useMemo(() => (s.sorot ? new Set(S.dalamBaris(s).map((k) => k.id)) : null), [s]);
  const pasti = (p: P3) => (p.every((v) => v >= 0 && v < N) ? p : null);
  return (
    <>
      <Kertas w={15.4} d={10.6} titik={0.62} pita="sudut" />
      <PapanSusun sorot={S.tampakDari(pandang)} onKetuk={(p) => { setLewat(null); S.ketukTampak(p, null); }} onLewat={(p) => setLewat(p && !hapus ? { p, hapus: false } : null)} />
      <Dinding t="depan" />
      <Dinding t={s.sisi} />
      <Kubuskubus ks={s.ks} warna={() => '#ffffff'} muka xray={xray} hantu={baris && ((k) => !baris.has(k.id))}
        onKena={(k, n) => { setLewat(null); S.ketukTampak([k.p[0] + n[0], k.p[1] + n[1], k.p[2] + n[2]], k.id); }}
        onLewat={(k, n) => { if (!k) return setLewat(null); const p = hapus ? k.p : pasti([k.p[0] + n[0], k.p[1] + n[1], k.p[2] + n[2]]); setLewat(p && { p, hapus }); }} />
      <Bayangan p={lewat?.p ?? null} warna={lewat?.hapus ? '#d8432f' : '#26477d'} isi={!lewat?.hapus} />
      <Hidupkan />
    </>
  );
};
const bingkai = (k: 1 | -1): Bingkai => ({ w: 11.6, h: 9.9, at: [-0.5 * k, 2.45, -0.5], iso: [0.72 * k, 0.6, 1], lurus: { w: 9.2, h: 7.5, at: [0, 3.25, 0] }, denah: { w: 9.4, h: 8.4, at: [0, 0.4, 0] } });
const [KE_KANAN, KE_KIRI] = [bingkai(1), bingkai(-1)];
export const TampakScene: React.FC = () => { const sisi = S.tampakStore.use((q) => q.sisi); return <Ruang bingkai={sisi === 'kanan' ? KE_KANAN : KE_KIRI}><Isi /></Ruang>; };
