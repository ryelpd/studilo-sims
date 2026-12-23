import React from 'react';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Tanda, ketukan, useSeret } from '../three/kertas';
import { Bangunan, Bidang, Goresan, Luncur } from '../three/karton';
import { KEPING, TARGET, bentuk, penuh, type KepingId, type Letak, type Target } from '../../math/susun';
import { geser, kotak, putar, skala, type Pt } from '../../math/geom';
import { angkat, pilihKeping, sisaKeping, susun, taruh } from '../../store/labStore';

/* Modul 3: pieces from the tray snap onto the blueprint. */

const PZ = -1.75;
const TZ = 4.05;
const TINGGI = 0.25;
const muatU = (t: Target) => {
  const b = kotak(t.p);
  return Math.min(9.6 / b.w, 5.2 / b.h);
};
const RADIUS = 0.95;

/** A piece that is held: true size, above the paper. */
const Melayang: React.FC<{ l: Omit<Letak, 'x' | 'y'>; U: number }> = ({ l, U }) => <Bangunan p={skala(bentuk({ ...l, x: 0, y: 0 }), U)} warna={KEPING[l.id].warna} y={0.3} />;

const Nampan: React.FC<{ id: KepingId; x: number; t: Target; U: number; muat: number }> = ({ id, x, t, U, muat }) => {
  const s = susun.use((v) => v);
  const rot = s.rot[id] ?? 0;
  const balik = !!KEPING[id].balik && s.balik;
  const sisa = sisaKeping(s, t, id);
  const { pos, mulai } = useSeret(TINGGI, (px, pz, geserKah) => {
    if (!geserKah) return pilihKeping(id);
    taruh({ id, rot, balik, x: px / U, y: -(pz - PZ) / U }, RADIUS / U, null);
  });
  const k = kotak(KEPING[id].p);
  const u = Math.min(Math.min(muat, 2.5) / Math.hypot(k.w, k.h), 1.5 * U * 0.62);
  const on = s.pilih === id;
  const p = skala(bentuk({ id, rot, balik, x: 0, y: 0 }), u);
  return (
    <>
      <group position={[x, 0, TZ]}>
        {on && <Bidang p={[[-muat / 2 - 0.1, -1.4], [muat / 2 + 0.1, -1.4], [muat / 2 + 0.1, 1.4], [-muat / 2 - 0.1, 1.4]]} warna="#dfe9f7" y={0.045} />}
        {sisa > 0 ? (
          <>
            {sisa > 1 && <Bangunan p={geser(p, 0.07, 0.07)} warna={KEPING[id].warna} w={0.04} />}
            <Bangunan p={p} warna={KEPING[id].warna} y={on ? 0.24 : 0.15} w={0.05} />
          </>
        ) : (
          <Goresan p={p} tutup warna="#a3a09a" w={0.04} y={0.05} putus={0.3} />
        )}
        <Tanda kecil at={[0, 0.05, 1.42]}>{`${KEPING[id].nama.replace('Segitiga Siku-siku', 'Siku-siku')}${Number.isFinite(sisa) ? ` · ${sisa}` : ''}`}</Tanda>
        <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerDown={sisa > 0 ? mulai : undefined} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
          <planeGeometry args={[muat + 0.2, 2.8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      {pos && (
        <group position={[pos.x, 0, pos.z]}>
          <Melayang l={{ id, rot, balik }} U={U} />
        </group>
      )}
    </>
  );
};
const Terpasang: React.FC<{ l: Letak; i: number; U: number }> = ({ l, i, U }) => {
  const b = kotak(TARGET[susun.get().target[useUi((s) => s.sub.susun) as 'poligon' | 'tangram']].p);
  const { pos, mulai } = useSeret(TINGGI, (px, pz, geserKah) => {
    const [x, y] = [px / U, -(pz - PZ) / U];
    if (!geserKah || Math.abs(x) > b.w / 2 + 0.5 || Math.abs(y) > b.h / 2 + 0.5) return angkat(i);
    taruh({ ...l, x, y }, RADIUS / U, i);
  });
  const c = l;
  return (
    <Luncur x={pos ? pos.x : c.x * U} z={pos ? pos.z : PZ - c.y * U} y={pos ? 0.3 : 0}>
      <group onPointerDown={mulai} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
        <Bangunan p={skala(bentuk({ ...l, x: 0, y: 0 }), U)} warna={KEPING[l.id].warna} />
      </group>
    </Luncur>
  );
};
const Meja: React.FC<{ sub: 'poligon' | 'tangram' }> = ({ sub }) => {
  const s = susun.use((v) => v);
  const grid = useUi((u) => u.grid);
  const id = s.target[sub];
  const t = TARGET[id];
  const U = muatU(t);
  const p = skala(t.p, U);
  const jadi = penuh(t, s.letak);
  const n = t.keping.length;
  const petak = 15 / n;
  return (
    <>
      <Kertas z={PZ} w={13.4} d={8} judul={t.nama} biru />
      <group position={[0, 0, PZ]}>
        <Bidang
          p={p}
          warna="#ffffff"
          y={0.046}
          {...ketukan(({ point }) => {
            const { pilih, rot, balik } = susun.get();
            if (pilih) taruh({ id: pilih, rot: rot[pilih] ?? 0, balik: !!KEPING[pilih].balik && balik, x: point.x / U, y: -(point.z - PZ) / U }, RADIUS / U, null, true);
          })}
        />
        <Goresan p={p} tutup warna="#5e87bb" w={0.09} y={0.05} putus={0.4} />
        {grid && t.titik.map((q: Pt, i) => <Bidang key={i} p={putar([[-0.06, -0.06], [0.06, -0.06], [0.06, 0.06], [-0.06, 0.06]], 0).map(([x, y]): Pt => [x + q[0] * U, y + q[1] * U])} warna="#7ea3cf" y={0.052} />)}
      </group>
      {s.letak.map((l, i) => (
        <Terpasang key={`${id}${l.id}${l.x.toFixed(2)}${l.y.toFixed(2)}${l.rot}`} l={l} i={i} U={U} />
      ))}
      {jadi && <Tanda kuat at={[0, 0.3, PZ + (kotak(p).h / 2) + 0.55]}>Pas!</Tanda>}
      <Kertas z={TZ} w={15.6} d={3.4} pita="tanpa" />
      {t.keping.map((k, i) => <Nampan key={k} id={k} x={(i - (n - 1) / 2) * petak} t={t} U={U} muat={Math.min(3, petak - 0.5)} />)}
    </>
  );
};
const BINGKAI: Bingkai = { w: 16.8, h: 11.9, at: [0, 0, 0], iso: [0, 16, 2.6] };
export const SusunScene: React.FC = () => {
  const sub = useUi((s) => s.sub.susun) as 'poligon' | 'tangram';
  return (
    <Ruang bingkai={BINGKAI}>
      <Meja key={sub} sub={sub} />
    </Ruang>
  );
};
