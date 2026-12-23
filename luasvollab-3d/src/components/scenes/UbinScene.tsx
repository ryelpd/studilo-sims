import React, { useLayoutEffect } from 'react';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Jatuh, Kertas, Tanda, useSeret } from '../three/kertas';
import { Hamparan, Satuan, keSlot, setZ0 } from '../three/ubin';
import { Pensil, Permukaan, TINGGI } from '../three/benda';
import { PERMUKAAN, UBIN, type PermukaanId } from '../../math/luas';
import { ketukSlot, pasang, perluUbin, satuUbin, ubin } from '../../store/labStore';

/* Modul 1: cover a surface with squares, postcards or triangles; compare two units. */

/** side of one square, larger for the small surfaces, alone and side by side */
const SISI: Record<PermukaanId, number> = { buku: 1.9, kain: 1.9, papan: 1.6, meja: 1.45 };
const SISI2: Record<PermukaanId, number> = { buku: 1.7, kain: 1.7, papan: 1.4, meja: 1.2 };
const Z0 = 0.45;
const lebar1 = (id: PermukaanId) => PERMUKAAN[id].k * SISI[id] + 4;
const lebar2 = (id: PermukaanId) => PERMUKAAN[id].k * SISI2[id] + 1.8;

const Ukur: React.FC = () => {
  const s = ubin.use((x) => x);
  const p = PERMUKAAN[s.perm];
  const y = TINGGI[s.perm] + 0.04;
  const O = SISI[s.perm];
  const W = lebar1(s.perm);
  useLayoutEffect(() => void setZ0(Z0), []);
  const { pos, mulai } = useSeret(y, (x, z, geser) => {
    if (!geser) return satuUbin();
    const i = keSlot(p.k, p.b, s.unit, O, x, z);
    if (i >= 0) pasang(i);
  });
  const sisa = perluUbin(s.perm, s.unit) - s.isi.length;
  return (
    <>
      <Kertas z={-TINGGI[s.perm] / 2} w={W} d={p.b * O + 3.1 + TINGGI[s.perm]} judul={p.nama} catatan={`Satuan: ${UBIN[s.unit].nama}`} />
      <group position={[0, 0.04, Z0]}>
        <Jatuh key={s.perm} dari={0.8}>
          <Permukaan id={s.perm} o={O} />
        </Jatuh>
        <group position={[0, y - 0.04, 0]}>
          <Hamparan k={p.k} b={p.b} u={s.unit} o={O} isi={s.isi} onKetuk={ketukSlot} />
        </group>
      </group>
      {/* the pile to take tiles from */}
      <group
        position={[-W / 2 - 1.5, 0, 2.2]}
        onPointerDown={(e) => sisa && mulai(e)}
        onPointerOver={() => (document.body.style.cursor = 'grab')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        {Array.from({ length: Math.min(9, sisa) }, (_, i) => (
          <group key={i} position={[((i * 37) % 7) * 0.012 - 0.04, 0.04 + i * 0.065, ((i * 53) % 5) * 0.014 - 0.03]} rotation={[0, (((i * 29) % 11) - 5) * 0.012, 0]} scale={[O, 1, O]}>
            <Satuan u={s.unit} warna={i} s={{ x: 0, y: 0, w: 1, h: 1, t: s.unit === 'segitiga' ? 0 : undefined }} />
          </group>
        ))}
        {sisa > 0 && <Tanda at={[0, 0.3, 1.45]} kecil>Seret atau ketuk</Tanda>}
      </group>
      {pos && (
        <group position={[pos.x, y + 0.5, pos.z]} scale={[O, 1, O]}>
          <Satuan u={s.unit} s={{ x: 0, y: 0, w: 1, h: 1, t: s.unit === 'segitiga' ? 0 : undefined }} />
        </group>
      )}
      <Pensil at={[W / 2 + 1.2, 0.13, 1]} putar={1.2} />
      <Tanda at={[0, 0.05, Z0 + (p.b * O) / 2 + 0.72]} kuat>
        {s.isi.length} {UBIN[s.unit].satuan}
      </Tanda>
    </>
  );
};

const Banding: React.FC = () => {
  const s = ubin.use((x) => x);
  const p = PERMUKAAN[s.perm];
  const y = TINGGI[s.perm];
  const OB = SISI2[s.perm];
  const W = lebar2(s.perm);
  return (
    <>
      {([0, 1] as const).map((i) => {
        const u = s.dua[i];
        const n = s.isiDua[i];
        return (
          <group key={i} position={[(i ? 1 : -1) * (W / 2 + 0.35), 0, 0]}>
            <Kertas z={-TINGGI[s.perm] / 2} w={W} d={p.b * OB + 3.1 + TINGGI[s.perm]} judul={UBIN[u].nama} />
            <group position={[0, 0.04, Z0]}>
              <Permukaan id={s.perm} o={OB} />
              <group position={[0, y, 0]}>
                <Hamparan k={p.k} b={p.b} u={u} o={OB} isi={Array.from({ length: n }, (_, q) => q)} />
              </group>
            </group>
            <Tanda at={[0, 0.05, Z0 + (p.b * OB) / 2 + 0.72]} kuat>
              {n} {UBIN[u].satuan}
            </Tanda>
          </group>
        );
      })}
    </>
  );
};

export const UbinScene: React.FC = () => {
  const sub = useUi((s) => s.sub.ubin);
  const perm = ubin.use((s) => s.perm);
  const bingkai: Bingkai = sub === 'ukur' ? { w: lebar1(perm) + 6, h: 9.4, at: [-0.4, 0, 0.1], iso: [1.8, 11, 10.5] } : { w: 2 * lebar2(perm) + 1.8, h: 8.8, at: [0, 0, 0.1], iso: [0, 11.5, 10.5] };
  return <Ruang bingkai={bingkai}>{sub === 'ukur' ? <Ukur /> : <Banding />}</Ruang>;
};
