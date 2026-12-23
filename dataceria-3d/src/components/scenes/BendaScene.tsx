import React, { useRef } from 'react';
import { Stage, useStage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { H, ISI, SHEET, SOFT, W } from '../kit/token';
import { Judul, Lembar, Selotip, Teks } from '../kit/lembar';
import { AlasDaftar, AlasDiagram, AlasTabel, DaftarView, DiagramView, TabelView, banyakSel, barisDaftar, barisTabel, jenisDi, sel, slotDaftar } from '../kit/data';
import { useAmbil } from '../kit/gerak';
import { Benda3D, tengah, type Pose3 } from '../three/Benda3D';
import { Depan, Hiasan, Rak3D, terlihat } from '../three/Rak3D';
import { AlasKertas } from '../three/Panggung3D';
import { Petunjuk, tersebar } from './meja';
import { NAMA, baca, sorotan, type Lensa } from '../../math/data';
import { bukaAngka, diagram, isi, kembali, lab, pakai, pakaiJenis, perJenis, putar, setDiagramTab, tabel, taruh } from '../../store/labStore';

/* Modules 1–3: the same 3D objects on the table become a list, tally marks, or a picture diagram on the paper. */

const WORLD = { w: W, h: H };
export type Jenis = 'pilah' | 'hitung' | 'susun';
const BAKI = { x: 24, y: 812, w: 482, h: 124 };

/** Crown for the most, star for the fewest (only when the kinds differ). */
export const hiasan = (lensa: Lensa | null, counts: number[]) => {
  const b = baca(counts);
  if (!b.total || b.most.length === counts.length) return [];
  return lensa === 'most' ? b.most.map((c) => ({ c, id: 'mahkota' as const })) : lensa === 'least' ? b.least.map((c) => ({ c, id: 'bintang' as const })) : [];
};

/** What the drag layer (SVG) tells the 3D layer. */
interface Seret {
  id: string;
  x: number;
  y: number;
}
const seretStore = { set: (_: Seret | null) => {} };

const Tiga: React.FC<{ mode: Jenis }> = ({ mode }) => {
  const s = lab.use((x) => x);
  const d = diagram.use((x) => x);
  const [seret, setSeret] = React.useState<Seret | null>(null);
  seretStore.set = setSeret;
  const m = isi(s.tema);
  const per = perJenis(s, mode);
  const counts = per.map((x) => x.length);
  const n = m.cats.length;
  const R = banyakSel(counts);
  const rak = mode === 'susun' && d.tab === 'benda';
  const baru = s.baru && s[mode].includes(s.baru) ? Number(s.baru.split('-')[0]) : null;
  const lit = sorotan(d.lensa, counts);
  const hias = mode === 'susun' ? hiasan(d.lensa, counts) : [];

  const tujuan = (id: string, i: number): Pose3 => {
    const c = Number(id.split('-')[0]);
    const used = s[mode].indexOf(id);
    if (used < 0) return tersebar(s.items.length, i, 130, mode === 'hitung' ? 790 : 940);
    if (mode === 'hitung') return { x: BAKI.x + 34 + (used % 10) * 46, y: BAKI.y + 58 + Math.floor(used / 10) * 50, s: 0.44 };
    const k = per[c].indexOf(id);
    if (mode === 'pilah') {
      const q = slotDaftar(n, R, c, k);
      return tengah(m.cats[c], q.x, q.y, q.size / 100);
    }
    const q = sel(n, R, d.arah, c, k);
    const p = rak ? terlihat(q.x, q.y, d.putar) : q;
    return tengah(m.cats[c], p.x, p.y, (q.size / 100) * 0.82);
  };
  return (
    <>
      {!rak && <AlasKertas />}
      {mode === 'hitung' && <Baki />}
      {s.items.map((b, i) => {
        const used = s[mode].includes(b.id);
        const held = seret?.id === b.id;
        const to = held ? { x: seret.x, y: seret.y + 34, s: 1.05 } : tujuan(b.id, i);
        return <Benda3D key={`${s.tema}${b.id}`} id={m.cats[b.c]} to={to} pegang={held} hilang={used && mode !== 'hitung'} />;
      })}
      {rak && <Rak3D cats={m.cats} counts={counts} baru={baru} arah={d.arah} putar={d.putar} lit={lit} hitung={d.lensa === 'total' ? d.hitung || -1 : 0} hias={hias} />}
      {mode === 'susun' &&
        !rak &&
        hias.map(({ c, id }) => {
          const q = sel(n, R, d.arah, c, counts[c]);
          return (
            <Depan key={`${id}${c}`} x={q.x} y={q.y}>
              <Hiasan id={id} x={0} y={0} s={(q.size / 100) * 0.76} />
            </Depan>
          );
        })}
    </>
  );
};

/** Wooden tray for the objects that have been counted. */
const Baki: React.FC = () => {
  const S = Math.sin(0.72);
  const w = BAKI.w / 100;
  const d = BAKI.h / 100 / S;
  const x = (BAKI.x + BAKI.w / 2 - 700) / 100;
  const z = (BAKI.y + BAKI.h / 2 - 480) / 100 / S;
  const kayu = <meshStandardMaterial color="#d9ae74" roughness={0.6} />;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.02, 0]} receiveShadow castShadow>
        <boxGeometry args={[w, 0.04, d]} />
        <meshStandardMaterial color="#efd3a6" roughness={0.75} />
      </mesh>
      {[-1, 1].map((k) => (
        <React.Fragment key={k}>
          <mesh position={[0, 0.1, (k * d) / 2]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.08, 0.2, 0.08]} />
            {kayu}
          </mesh>
          <mesh position={[(k * w) / 2, 0.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.2, d]} />
            {kayu}
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
};

/** Turn the rack by dragging anywhere on the sheet. */
const PutarRak: React.FC = () => {
  const map = useStage();
  const st = useRef<{ x: number; p: number } | null>(null);
  return (
    <rect
      x={SHEET.x + 10}
      y={216}
      width={SHEET.w - 20}
      height={700}
      fill="transparent"
      aria-label="Putar rak"
      style={{ cursor: 'grab', touchAction: 'none' }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        st.current = { x: e.clientX, p: diagram.get().putar };
      }}
      onPointerMove={(e) => {
        if (st.current) putar(st.current.p + (e.clientX - st.current.x) / map.s / 380);
      }}
      onPointerUp={() => {
        st.current = null;
        if (Math.abs(diagram.get().putar) < 0.07) putar(0);
      }}
      onPointerCancel={() => (st.current = null)}
    />
  );
};

const AJAK: Record<Jenis, [string, string]> = {
  pilah: ['Ketuk atau seret bendanya!', 'Semua sudah dipilah!'],
  hitung: ['Ketuk satu, tulis satu turus!', 'Semua sudah dihitung!'],
  susun: ['Ubah benda menjadi gambar!', 'Diagramnya sudah jadi!'],
};

const Atas: React.FC<{ mode: Jenis }> = ({ mode }) => {
  const s = lab.use((x) => x);
  const d = diagram.use((x) => x);
  const t = tabel.use((x) => x);
  const m = isi(s.tema);
  const n = m.cats.length;
  const per = perJenis(s, mode);
  const counts = per.map((x) => x.length);
  const rak = mode === 'susun' && d.tab === 'benda';
  const baru = s.baru && s[mode].includes(s.baru) ? Number(s.baru.split('-')[0]) : null;
  const jenis = (x: number, y: number) => (x < SHEET.x ? null : mode === 'pilah' ? barisDaftar(n, y) : mode === 'hitung' ? barisTabel(n, y) : rak ? null : jenisDi(n, d.arah, x, y));
  const { drag, props } = useAmbil(
    (id) => pakai(mode, id),
    (id, x, y) => (rak && x > SHEET.x ? pakai(mode, id) : taruh(mode, id, jenis(x, y))),
  );
  React.useLayoutEffect(() => {
    seretStore.set(drag ? { id: drag.id, x: drag.x, y: drag.y } : null);
  }, [drag]);
  const balik = (c: number, i: number) => kembali(mode, per[c][i]);
  const view = { cats: m.cats, counts, baru, onAdd: (c: number) => pakaiJenis(mode, c) };
  return (
    <>
      <Petunjuk text={AJAK[mode][s[mode].length === s.items.length ? 1 : 0]} />
      <Judul x={ISI.x} y={160} text={m.judul} />
      {mode === 'pilah' && <DaftarView {...view} onBack={balik} />}
      {mode === 'hitung' && <TabelView {...view} tutup={t.sembunyi} buka={t.buka} onBuka={(c) => bukaAngka(c, counts[c])} />}
      {mode === 'susun' && !rak && <DiagramView {...view} onBack={balik} arah={d.arah} lit={sorotan(d.lensa, counts)} />}
      {mode === 'susun' && (
        <Teks x={ISI.x + ISI.w} y={160} anchor="end" size={24} color={SOFT}>
          {rak ? 'Geser untuk memutar' : '1 gambar = 1 benda'}
        </Teks>
      )}
      {rak && <PutarRak />}
      {s.items.map((b, i) => {
        if (s[mode].includes(b.id)) return null;
        const p = tersebar(s.items.length, i, 130, mode === 'hitung' ? 790 : 940);
        return <rect key={b.id} {...props(b.id)} x={p.x - 58} y={p.y - 86} width={116} height={116} rx={20} fill="transparent" role="button" aria-label={`Ambil ${NAMA[m.cats[b.c]]}`} />;
      })}
    </>
  );
};

/** What is printed on the paper, below the 3D objects. */
const Cetak: React.FC<{ mode: Jenis }> = ({ mode }) => {
  const s = lab.use((x) => x);
  const d = diagram.use((x) => x);
  const n = s.counts.length;
  if (mode === 'pilah') return <AlasDaftar n={n} />;
  if (mode === 'hitung') return <AlasTabel n={n} />;
  if (d.tab === 'benda') return null;
  const counts = perJenis(s, mode).map((x) => x.length);
  return <AlasDiagram counts={counts} arah={d.arah} lit={sorotan(d.lensa, counts)} hitung={d.lensa === 'total' ? d.hitung || -1 : 0} />;
};

const TABS = {
  pilah: [{ id: 'gambar' as const, label: 'Papan Daftar' }],
  hitung: [{ id: 'gambar' as const, label: 'Tabel Turus' }],
  susun: [
    { id: 'gambar' as const, label: 'Gambar 2D' },
    { id: 'benda' as const, label: 'Rak Benda 3D' },
  ],
};

export const BendaScene: React.FC<{ mode: Jenis }> = ({ mode }) => {
  const tab = diagram.use((s) => s.tab);
  return (
    <Stage world={WORLD} bg={MEJA_BG()} back={<><Lembar tabs={TABS[mode]} active={mode === 'susun' ? tab : 'gambar'} onTab={setDiagramTab} /><Cetak mode={mode} /></>} tiga={<Tiga mode={mode} />}>
      <Atas mode={mode} />
      <Selotip />
    </Stage>
  );
};
