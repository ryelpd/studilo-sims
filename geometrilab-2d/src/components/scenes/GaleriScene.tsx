import React, { useRef } from 'react';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Angka, Jatuh, Kertas, Tanda, ketukan, useSeret } from '../three/kertas';
import { Bangunan, Goresan, Luncur, Stiker, muat } from '../three/karton';
import { KELUARGA, bangun, galeri as daftar, type BangunId, type Keluarga } from '../../math/bangun';
import { putar, type Poli, type Pt } from '../../math/geom';
import { banyakSisi, galeri, masukLaci, pilah, pilihBangun, pilihKartu, type Kartu } from '../../store/labStore';

/* Modul 1: gallery of shapes, and drawers to sort them into. */

/** Any gallery shape as card; the open curve is an ink line. */
const Rupa: React.FC<{ id: BangunId; p: Poli; y?: number; h?: number; w?: number }> = ({ id, p, y, h, w }) => {
  const b = bangun(id);
  return b.garis === 'terbuka' ? <Goresan p={p} warna={b.warna} w={(w ?? 0.06) * 3} y={(y ?? 0.045) + 0.02} /> : <Bangunan p={p} warna={b.warna} y={y} h={h} w={w} />;
};
/** Drag to turn: calls back with the change of angle since the start. */
export function usePutar(cx: number, cz: number, rot: number, set: (r: number) => void) {
  const awal = useRef<{ a: number; rot: number } | null>(null);
  const { mulai } = useSeret(0.1, (_x, _z, geser) => {
    if (geser) set((((Math.round(rotKini.current / 15) * 15) % 360) + 360) % 360);
  });
  const rotKini = useRef(rot);
  return (e: Parameters<typeof mulai>[0]) => {
    awal.current = null;
    rotKini.current = rot;
    mulai(e, (x, z) => {
      const a = Math.atan2(-(z - cz), x - cx);
      awal.current ??= { a, rot };
      rotKini.current = awal.current.rot + ((a - awal.current.a) * 180) / Math.PI;
      set(rotKini.current);
    });
  };
}

const LX = -3.1;
const LZ = -1.5;
const Galeri: React.FC = () => {
  const s = galeri.use((x) => x);
  const b = bangun(s.id);
  const grid = useUi((u) => u.grid);
  const p = muat(b.p, 6.4, 4.4);
  const putarSeret = usePutar(LX, LZ + 0.2, s.rot, (rot) => galeri.set({ rot }));
  const ids = daftar(s.k, s.teratur);
  const jari = Math.max(...p.map((q) => Math.hypot(...q)));
  return (
    <>
      <Kertas x={LX} z={LZ} w={10.6} d={7.6} judul={b.nama} catatan={KELUARGA[b.k].nama} titik={grid ? 0.8 : undefined} titikZ={0.2} />
      <group position={[LX, 0, LZ + 0.35]} rotation={[0, (s.rot * Math.PI) / 180, 0]}>
        <Jatuh key={s.id} dari={0.8}>
          <Rupa id={s.id} p={p} h={0.16} w={0.08} />
        </Jatuh>
        <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerDown={putarSeret} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
          <circleGeometry args={[jari, 32]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {Array.from({ length: s.hitung }, (_, i) => {
          const [a, d] = [p[i], p[(i + 1) % p.length]];
          const m: Pt = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2];
          return (
            <React.Fragment key={i}>
              <Goresan p={[a, d]} warna="#26477d" w={0.17} y={0.22} />
              <group position={[m[0], 0, -m[1]]} rotation={[0, (-s.rot * Math.PI) / 180, 0]}>
                <Angka n={i + 1} x={0} y={0.25} z={0} s={0.72} />
              </group>
            </React.Fragment>
          );
        })}
      </group>
      <Kertas x={5.6} z={LZ} w={5.4} d={7.6} judul="Di sekitarmu" />
      {b.foto ? (
        <group key={b.foto.id}>
          <Stiker id={b.foto.id} x={5.6} z={LZ + 0.3} w={3.9} h={4.2} />
          <Tanda at={[5.6, 0.1, LZ + 3.1]}>{b.foto.nama}</Tanda>
        </group>
      ) : (
        <Tanda kecil at={[5.6, 0.1, LZ + 0.3]}>Coba cari contohnya!</Tanda>
      )}
      {ids.map((id, i) => {
        const x = (i - (ids.length - 1) / 2) * 2.75;
        const on = id === s.id;
        return (
          <group key={id} position={[x, 0, 4.15]} {...ketukan(() => pilihBangun(id))}>
            <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.45, 0.05, 2.45]} />
              <meshStandardMaterial color={on ? '#dfe9f7' : '#fbfaf7'} roughness={0.95} emissive="#c9dcf2" emissiveIntensity={0.1} />
            </mesh>
            {on && <Goresan p={[[-1.18, -1.18], [1.18, -1.18], [1.18, 1.18], [-1.18, 1.18]]} tutup warna="#26477d" w={0.07} y={0.062} />}
            <Rupa id={id} p={muat(bangun(id).p, 1.7, 1.7)} y={0.055} h={0.08} w={0.045} />
          </group>
        );
      })}
    </>
  );
};

/* ------------------------------------------------- sorting board */
const LACI: Keluarga[] = ['segitiga', 'segiempat', 'segibanyak', 'bukan'];
const LW = 4.35;
const LD = 6.3;
const LCZ = -2.35;
const lx = (i: number) => (i - 1.5) * (LW + 0.25);
const laciDi = (x: number, z: number) => (z > LCZ + LD / 2 + 0.3 ? null : (LACI.find((_, i) => Math.abs(x - lx(i)) < LW / 2 + 0.1) ?? null));
const KartuBangun: React.FC<{ i: number; k: Kartu; rumah: [number, number]; pilih: boolean }> = ({ i, k, rumah, pilih }) => {
  const { pos, mulai } = useSeret(0.3, (x, z, geser) => {
    if (!geser) return pilihKartu(i);
    const l = laciDi(x, z);
    if (l) masukLaci(i, l);
    else if (k.laci) pilihKartu(i);
  });
  const b = bangun(k.id);
  const n = banyakSisi(k.id);
  const p = putar(muat(b.p, 1.75 * k.s, 1.75 * k.s), k.rot);
  const [x, z] = pos ? [pos.x, pos.z] : rumah;
  const angkat = pos || pilih ? 0.35 : 0;
  return (
    <Luncur x={x} z={z} y={angkat}>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerDown={mulai} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
        <circleGeometry args={[1.02, 24]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Rupa id={k.id} p={p} w={0.05} />
      {(pos || pilih) && b.garis !== 'terbuka' && <Goresan p={p} tutup warna="#26477d" w={0.12} y={0.16} />}
      {(pos || pilih || k.laci) && <Tanda kecil at={[0, 0.2, k.laci && !pos ? 0.95 : -1.15]}>{n ? `${n} sisi` : b.garis === 'terbuka' ? 'terbuka' : 'melengkung'}</Tanda>}
    </Luncur>
  );
};
const Pilah: React.FC = () => {
  const { kartu, pilih, no } = pilah.use((x) => x);
  return (
    <>
      {LACI.map((k, i) => (
        <group key={k}>
          <Kertas x={lx(i)} z={LCZ} w={LW} d={LD} judul={k === 'bukan' ? 'Bukan' : KELUARGA[k].nama} pita="tengah" />
          <Tanda kecil at={[lx(i), 0.05, LCZ - LD / 2 + 1.35]}>{KELUARGA[k].ket}</Tanda>
          <mesh position={[lx(i), 0.05, LCZ]} rotation={[-Math.PI / 2, 0, 0]} {...ketukan(() => masukLaci(pilih, k))}>
            <planeGeometry args={[LW, LD]} />
            <meshBasicMaterial transparent opacity={pilih !== null ? 0.07 : 0} color="#26477d" depthWrite={false} />
          </mesh>
        </group>
      ))}
      {kartu.map((k, i) => {
        const j = k.laci ? kartu.slice(0, i).filter((q) => q.laci === k.laci).length : 0;
        const rumah: [number, number] = k.laci ? [lx(LACI.indexOf(k.laci)) + (j % 2 ? 1.02 : -1.02), LCZ - 0.6 + Math.floor(j / 2) * 2.35] : [(i - 3.5) * 2.28, 3.3];
        return <KartuBangun key={`${no}-${i}`} i={i} k={k} rumah={rumah} pilih={pilih === i} />;
      })}
    </>
  );
};

const BINGKAI: Record<string, Bingkai> = {
  galeri: { w: 18, h: 11.7, at: [0, 0, 0], iso: [0, 16, 2.6] },
  pilah: { w: 19.4, h: 11, at: [0, 0, -0.4], iso: [0, 16, 2.6] },
};
export const GaleriScene: React.FC = () => {
  const sub = useUi((s) => s.sub.galeri);
  return <Ruang bingkai={BINGKAI[sub]}>{sub === 'galeri' ? <Galeri /> : <Pilah />}</Ruang>;
};
