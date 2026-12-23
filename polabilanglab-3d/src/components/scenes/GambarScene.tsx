import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, ketukan } from '../three/kertas';
import { Hidupkan, Kilau } from '../three/efek';
import { Diam } from '../three/alat';
import { useBawa, type Bawa, type Tempat } from '../three/bawa';
import { Sentuh } from '../three/adegan';
import { G, HALUS, gradasi, kotak, part, pindah, type Geo } from '../three/model';
import { MODEL } from '../three/benda';
import { gambarStore, isiRak, kalimatGambar, ketukRak, polaGambar, sukuGambar, tambahRak } from '../../store/labStore';
import { DIBERI, N_GAMBAR, janggal, lompatan, suku, tata, type BendaId } from '../../math/pola';
import { Alas, Busur, Kumpulan, RAK, Rak, TidakDifoto, jenisBusur } from './peraga';

/* Module 1: five cabinets. Every step of the pattern fills or empties one whole shelf. */

const BINGKAI: Bingkai = { w: 14.4, h: 10.4, at: [0, 2.75, 0.5], iso: [0, 5.0, 13] };
export const [PITCH, ALAS, RZ] = [2.8, 0.78, -1.3];
export const rx = (j: number) => (j - (N_GAMBAR - 1) / 2) * PITCH;
const DEPAN = RZ + RAK.d / 2 + 0.35;

/* crate with spare things */
const [PW, PD, PH, PZ] = [4.4, 1.5, 0.62, 1.55];
const peti = (): Geo => [
  part(kotak(PW, 0.1, PD, 0.03), '#b98146', { p: [0, 0.05, 0] }),
  ...[-1, 1].flatMap((s) => [part(kotak(PW, PH, 0.1, 0.04), (v) => gradasi('#c98f52', '#dfae70', v.y / PH + 0.5), { p: [0, PH / 2, s * (PD / 2)] }), part(kotak(0.1, PH, PD, 0.04), '#c48a4c', { p: [s * (PW / 2), PH / 2, 0] })]),
];
const cadangan = (b: BendaId) => (): Geo => Array.from({ length: 19 }, (_, i) => {
  const [k, atas] = [i % 11, i >= 11];
  const a = Math.sin(i * 12.9) * 0.5;
  const s = 0.62;
  return pindah(MODEL[b](true), { p: [((atas ? i - 14.5 : k - 5) * (atas ? 0.48 : 0.375)) * 1.0, atas ? 0.42 : 0.12, (atas ? -0.05 : (k % 2 ? 0.34 : -0.34)) + a * 0.12], r: [a * 0.5, a, a * 0.7], s });
}).flat();

/** The thing under the finger. */
const Terbawa: React.FC<{ b: Bawa; benda: BendaId; s: number }> = ({ b, benda, s }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(({ invalidate }, dt) => {
    const w = b.bawa.current;
    const o = g.current!;
    if (!w) return void (o.visible = false);
    if (!o.visible) o.position.copy(w.p);
    o.visible = true;
    o.position.lerp(w.p, 1 - Math.exp(-Math.min(dt, 0.05) * 22));
    o.rotation.z = Math.sin(performance.now() / 130) * 0.12;
    invalidate();
  });
  return <group ref={g} visible={false}><mesh geometry={G(`${benda}-false`, () => MODEL[benda](false))} material={HALUS} scale={s} position={[0, -s / 2, 0.1]} castShadow /></group>;
};

const Isi: React.FC = () => {
  const s = gambarStore.use((v) => v);
  const p = polaGambar(s);
  const isi = sukuGambar(s);
  const t = useMemo(() => {
    const m = suku(p.mulai, p.langkah, N_GAMBAR);
    return tata(p.mulai, p.langkah, Math.max(...m));
  }, [p]);
  // a child may put in more than the pattern needs: then the shelves are divided more finely
  const paling = Math.max(...isi.map((v) => v ?? 0));
  const muat = t.r + (t.baris - 1) * t.kol;
  const tt = useMemo(() => (paling > muat ? tata(p.mulai, p.langkah, paling, 7) : t), [paling, muat, t, p]);
  const d = lompatan(isi);
  const beda = janggal(isi, p.langkah);
  const lepas = useRef<Record<number, React.RefObject<THREE.Vector3 | null>>>({ 3: { current: null }, 4: { current: null } });
  const tempat = useMemo<Tempat[]>(() => [3, 4].map((j) => ({ id: String(j), p: [rx(j), ALAS + RAK.h / 2, DEPAN] })), []);
  const b = useBawa(tempat, [0, 2.4, DEPAN], (id) => (id === 'peti' ? tambahRak(1) : ketukRak(+id)), (id, ke, q) => {
    const asal = id === 'peti' ? null : +id;
    if (asal !== null && String(asal) === ke) return;
    const kini = gambarStore.get().isi;
    if (asal !== null && !kini[asal - DIBERI]) return;
    if (asal !== null) isiRak(asal, (kini[asal - DIBERI] ?? 0) - 1);
    if (ke === null) return;
    lepas.current[+ke].current = new THREE.Vector3(q.x - rx(+ke), q.y - ALAS - 0.3, q.z - RZ);
    isiRak(+ke, (gambarStore.get().isi[+ke - DIBERI] ?? 0) + 1);
  }, 128, undefined, DEPAN);
  return (
    <>
      <Hidupkan />
      {isi.map((n, j) => {
        const anak = j >= DIBERI;
        const pilih = anak && s.pilih === j;
        return (
          <group key={j} position={[rx(j), 0, RZ]}>
            <Alas h={ALAS} kecil={`Gambar ${j + 1}`} teks={n === null ? '?' : String(n)} warna={anak ? '#1f5fb0' : undefined} redup={n === null} />
            <group position={[0, ALAS + 0.13, 0]}>
              <Rak baris={tt.baris} pilih={pilih} dekat={b.dekat === String(j)} />
              <Kumpulan benda={s.benda} t={tt} n={n ?? 0} lalu={n === null || !j ? null : isi[j - 1]} lensa={s.lensa} hilang={anak ? () => (b.bawa.current?.id === String(j) ? 1 : 0) : undefined} dari={anak ? lepas.current[j] : undefined} />
              {anak ? <Sentuh w={RAK.w + 0.3} h={RAK.h + 0.3} d={0.05} position={[0, RAK.h / 2, RAK.d / 2 + 0.1]} onPointerDown={(e) => b.mulai(e, String(j))} onClick={(e) => e.stopPropagation()} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')} />
                : <Sentuh w={RAK.w + 0.3} h={RAK.h + 0.3} d={0.05} position={[0, RAK.h / 2, RAK.d / 2 + 0.1]} {...ketukan(() => ketukRak(j))} />}
            </group>
          </group>
        );
      })}
      {d.map((v, i) => <Busur key={i} x0={rx(i) + 0.22} x1={rx(i + 1) - 0.22} y={ALAS + RAK.h + 0.36} z={RZ} h={0.72} d={v} jenis={jenisBusur(v, p.langkah)} tampil={s.lensa || i === beda || i === beda - 1} />)}
      <Kilau at={[rx(4), ALAS + RAK.h / 2, DEPAN]} no={s.no} r={2} s={0.17} />
      <TidakDifoto><group position={[0, 0, PZ]}>
        <Diam n="peti" b={peti} />
        <Diam n={`cadangan-${s.benda}`} b={cadangan(s.benda)} />
        <Sentuh w={PW + 0.2} h={1.1} d={PD + 0.2} position={[0, 0.5, 0]} onPointerDown={(e) => b.mulai(e, 'peti')} onClick={(e) => e.stopPropagation()} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')} />
      </group></TidakDifoto>
      <Terbawa b={b} benda={s.benda} s={0.62} />
      <Kertas x={0} z={1.9} w={13.4} d={3.4} />
      <TidakDifoto><Papan z={5.0} w={12.4} {...kalimatGambar(s)} /></TidakDifoto>
    </>
  );
};
export const GambarScene: React.FC = () => {
  return <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
};
