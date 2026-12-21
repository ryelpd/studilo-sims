import React from 'react';
import { Box, CircleDot, FlipVertical2, Highlighter, PackageOpen, RotateCw, Ruler, ScanEye, Triangle } from 'lucide-react';
import { FLAT, INSPECT_FLATS, flatSentence, type FlatId } from '../../../math/shapes';
import { BASIC_SOLIDS, FACE_COLOR, LIMAS, SOLID, examplesOf, isLimas, limasN, solidSentence, type SolidId } from '../../../math/solids';
import { hasNet, limasAlas, netSentence, poseNote } from '../../../math/ciri';
import { countFlat, countSolid, flipFlat, pickSolid, placeFlat, setSub, toggleFaces, toggleNet, turnFlat, useCiri } from '../../../store/ciriStore';
import { setUi, useUi } from '../../../store/uiStore';
import { flatPath } from '../../kit/flat';
import { StickerImg } from '../../kit/sticker';
import { Chip, DockButton, Note, Section, SpeakButton } from '../ui';

/* ============================================================================
 * Modul 1 HUD: sub-lab chips (1A Bangun Datar / 1B Bangun Ruang), the feature
 * card with big numbers and the narrator button, the shape pickers, the
 * "Apa yang Terjadi?" note, and the dock (Hitung Sisi, Hitung Sudut, Putar
 * 45°, Balik / Sorot Sisi, Hitung Rusuk, Hitung Titik Sudut, Buka Jaring,
 * X-Ray).
 * ========================================================================== */

export const CiriNav: React.FC = () => {
  const sub = useCiri((s) => s.sub);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      <Chip active={sub === 'datar'} onClick={() => setSub('datar')}>
        1A. Bangun Datar
      </Chip>
      <Chip active={sub === 'ruang'} onClick={() => setSub('ruang')}>
        1B. Bangun Ruang
      </Chip>
    </div>
  );
};

/* ---------------------------------------------------------------- small pieces */

const FlatIcon: React.FC<{ id: FlatId; size?: number }> = ({ id, size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
    <path d={flatPath(id, 20, 20, id === 'persegi_panjang' ? 14 : 16)} fill={FLAT[id].color} stroke="#222120" strokeOpacity={0.5} strokeWidth={1.5} strokeLinejoin="round" />
  </svg>
);

const Num: React.FC<{ label: string; n: number; color?: string; on?: boolean; wide?: boolean }> = ({ label, n, color = '#222120', on, wide }) => (
  <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 transition ${on ? 'border-amber-300 bg-amber-100' : 'border-slate-200 bg-slate-50'} ${wide ? 'col-span-2' : ''}`}>
    <span className="text-[13px] font-semibold leading-tight text-slate-600">{label}</span>
    <span className="text-[34px] font-black leading-none tabular-nums" style={{ color: n === 0 ? '#a3a09a' : color }}>
      {n}
    </span>
  </div>
);

/** A little limas drawing: the base n-gon seen from the front-top, lines up to the apex. */
const LimasIcon: React.FC<{ n: number; color: string; size?: number }> = ({ n, color, size = 36 }) => {
  const off = n === 4 ? Math.PI / 4 : n === 3 ? Math.PI / 2 : n === 5 ? Math.PI / 2 : 0;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = off + (i / n) * Math.PI * 2;
    return [20 + Math.cos(a) * 15, 31 + Math.sin(a) * 6] as const;
  });
  const apex = [20, 5] as const;
  const front = pts.filter((p) => p[1] >= 30.5);
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <polygon points={pts.map((p) => p.join(',')).join(' ')} fill={color} opacity={0.55} />
      {pts.map((p, i) => (
        <polygon key={i} points={`${p.join(',')} ${pts[(i + 1) % n].join(',')} ${apex.join(',')}`} fill={color} stroke="#222120" strokeOpacity={0.5} strokeWidth={1.1} strokeLinejoin="round" opacity={front.includes(p) ? 1 : 0.9} />
      ))}
    </svg>
  );
};

/** Sticker of a real thing for the solid, or the limas drawing when there is none. */
const SolidIcon: React.FC<{ id: SolidId; className?: string; size?: number }> = ({ id, className = 'h-9 w-9', size = 36 }) => {
  const ex = examplesOf(id)[0];
  if (isLimas(id) && !ex) return <LimasIcon n={limasN(id)} color={SOLID[id].color} size={size} />;
  return ex ? <StickerImg id={ex.id} className={className} /> : null;
};

/* ---------------------------------------------------------------- 1A */

const DatarPanel: React.FC = () => {
  const flat = useCiri((s) => s.flat);
  const count = useCiri((s) => s.count);
  const lit = useCiri((s) => s.lit);
  const rot = useCiri((s) => s.rot);
  const flipped = useCiri((s) => s.flipped);
  const f = flat ? FLAT[flat] : null;
  const pose = flat ? poseNote(flat, rot, flipped) : null;

  let note: React.ReactNode = 'Ketuk sebuah bangun di rak, atau seret ke Meja Inspeksi.';
  if (flat && count && !count.done) note = count.kind === 'sisi' ? 'Sisi menyala satu per satu. Ikut berhitung bersama narator!' : 'Sudut dan titik sudut berkedip satu per satu. Ikut berhitung!';
  else if (flat && count?.done && count.total === 0) note = 'Lingkaran melengkung terus, tidak ada pojok. Jadi lingkaran tidak punya sudut.';
  else if (flat && count?.done) note = count.kind === 'sisi' ? `Sisi adalah garis tepi bangun. ${f!.name} punya ${count.total} sisi.` : `Sudut ada di tempat dua sisi bertemu. Titik pojoknya disebut titik sudut.`;
  else if (flat && lit) note = lit.kind === 'sisi' ? 'Satu sisi menyala. Ketuk sisi lain atau tekan Hitung Sisi.' : 'Satu sudut menyala. Titik merahnya adalah titik sudut.';
  else if (pose) note = `${pose} Nama bangun tidak berubah walau diputar atau dibalik.`;
  else if (flat) note = 'Tekan Hitung Sisi atau Hitung Sudut, atau ketuk sisi dan sudutnya langsung.';

  return (
    <>
      <Section title="Kartu Ciri" right={f ? <SpeakButton text={flatSentence(flat!)} /> : undefined}>
        {f ? (
          <>
            <div className="mb-2 flex items-center gap-2">
              <FlatIcon id={flat!} size={40} />
              <span className="font-hand text-[26px] font-bold leading-none text-slate-900">{f.name}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Num label="Sisi lurus" n={f.straight} on={count?.kind === 'sisi' && f.straight > 0} />
              <Num label="Sisi lengkung" n={f.curved} color="#c2410c" on={count?.kind === 'sisi' && f.curved > 0} />
              <Num label="Sudut" n={f.corners} color="#e11d48" on={count?.kind === 'sudut'} />
              <Num label="Titik sudut" n={f.corners} color="#e11d48" on={count?.kind === 'sudut'} />
            </div>
          </>
        ) : (
          <p className="text-[14px] text-slate-500">Meja masih kosong.</p>
        )}
      </Section>
      <Section title="Pilih Bangun Datar">
        <div className="grid grid-cols-3 gap-1.5">
          {INSPECT_FLATS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => placeFlat(id)}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 transition active:scale-95 ${flat === id ? 'border-[var(--mod)] bg-[var(--mod-tint)]' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
            >
              <FlatIcon id={id} />
              <span className="text-center text-[11.5px] font-bold leading-tight text-slate-700">{FLAT[id].name}</span>
            </button>
          ))}
        </div>
      </Section>
      <Note>{note}</Note>
    </>
  );
};

/* ---------------------------------------------------------------- 1B */

const RuangPanel: React.FC = () => {
  const solid = useCiri((s) => s.solid);
  const count = useCiri((s) => s.count);
  const net = useCiri((s) => s.net);
  const showFaces = useCiri((s) => s.showFaces);
  const xray = useUi((s) => s.xray);
  const s = SOLID[solid];

  let note: React.ReactNode = 'Geser bangun di meja untuk memutarnya 360°. Lihat semua sisinya!';
  if (count && !count.done) note = count.kind === 'sisi' ? 'Sisi menyala kuning satu per satu. Sisi datar biru, sisi lengkung oranye.' : count.kind === 'rusuk' ? 'Rusuk adalah garis tempat dua sisi bertemu. Lihat yang menyala!' : 'Titik sudut adalah pojok tempat rusuk-rusuk bertemu.';
  else if (count?.done && count.kind === 'titik' && isLimas(solid)) note = 'Titik puncak adalah titik sudut paling atas, tempat semua segitiga bertemu.';
  else if (count?.done && count.kind === 'sisi' && isLimas(solid)) note = `Semua sisi limas datar: segitiga di sekeliling dan satu alas ${limasAlas(limasN(solid))}.`;
  else if (count?.done && count.total === 0) note = count.kind === 'rusuk' ? `${s.name} tidak punya rusuk karena tidak ada dua sisi yang bertemu membentuk garis.` : `${s.name} tidak punya pojok, jadi tidak punya titik sudut.`;
  else if (net) note = hasNet(solid) ? `${netSentence(solid)} Kalau dilipat lagi, jadi ${s.name.toLowerCase()}.` : netSentence(solid);
  else if (xray) note = 'Mode X-Ray: bangun jadi tembus pandang, rusuk di belakang ikut terlihat.';
  else if (showFaces) note = 'Biru = sisi datar (bisa untuk berdiri). Oranye = sisi lengkung (bisa menggelinding).';

  return (
    <>
      <Section title="Kartu Ciri" right={<SpeakButton text={solidSentence(solid)} />}>
        <div className="mb-2 flex items-center gap-2">
          <SolidIcon id={solid} className="h-10 w-10" size={40} />
          <span className="font-hand text-[26px] font-bold leading-none text-slate-900">{s.name}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Num label="Sisi datar" n={s.sisiDatar} color={FACE_COLOR.datar} on={count?.kind === 'sisi' && s.sisiDatar > 0} />
          <Num label="Sisi lengkung" n={s.sisiLengkung} color={FACE_COLOR.lengkung} on={count?.kind === 'sisi' && s.sisiLengkung > 0} />
          <Num label="Rusuk" n={s.rusuk} color="#a16207" on={count?.kind === 'rusuk'} />
          <Num label="Titik sudut" n={s.titikSudut} color="#e11d48" on={count?.kind === 'titik' && s.titikSudut > 0} />
          <Num label="Titik puncak" n={s.titikPuncak} color="#e11d48" on={count?.kind === 'titik' && s.titikPuncak > 0} wide />
        </div>
      </Section>
      <Section title="Pilih Bangun Ruang">
        <div className="grid grid-cols-3 gap-1.5">
          {BASIC_SOLIDS.map((id: SolidId) => (
            <button
              key={id}
              type="button"
              onClick={() => pickSolid(id)}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 transition active:scale-95 ${solid === id ? 'border-[var(--mod)] bg-[var(--mod-tint)]' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
            >
              <SolidIcon id={id} />
              <span className="text-[12.5px] font-bold leading-tight text-slate-700">{SOLID[id].name}</span>
            </button>
          ))}
        </div>
        <div className="font-hand mb-1 mt-2.5 flex items-center gap-2 text-[16px] font-bold text-slate-800">
          Limas <span className="h-px flex-1 bg-slate-200" />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {LIMAS.map((id) => (
            <button
              key={id}
              type="button"
              title={SOLID[id].name}
              onClick={() => pickSolid(id)}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-0.5 py-1 transition active:scale-95 ${solid === id ? 'border-[var(--mod)] bg-[var(--mod-tint)]' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
            >
              <LimasIcon n={limasN(id)} color={SOLID[id].color} size={34} />
              <span className="text-[11.5px] font-bold leading-tight text-slate-700">{limasAlas(limasN(id))}</span>
            </button>
          ))}
        </div>
      </Section>
      <Note>{note}</Note>
    </>
  );
};

export const CiriPanel: React.FC = () => {
  const sub = useCiri((s) => s.sub);
  return sub === 'datar' ? <DatarPanel /> : <RuangPanel />;
};

/* ---------------------------------------------------------------- dock */

export const CiriDock: React.FC = () => {
  const sub = useCiri((s) => s.sub);
  const flat = useCiri((s) => s.flat);
  const count = useCiri((s) => s.count);
  const flipped = useCiri((s) => s.flipped);
  const showFaces = useCiri((s) => s.showFaces);
  const net = useCiri((s) => s.net);
  const solid = useCiri((s) => s.solid);
  const xray = useUi((s) => s.xray);
  if (sub === 'datar') {
    return (
      <>
        <DockButton onClick={() => countFlat('sisi')} disabled={!flat} active={count?.kind === 'sisi'}>
          <Ruler className="h-5 w-5" /> Hitung Sisi
        </DockButton>
        <DockButton onClick={() => countFlat('sudut')} disabled={!flat} active={count?.kind === 'sudut'}>
          <Triangle className="h-5 w-5" /> Hitung Sudut
        </DockButton>
        <DockButton onClick={turnFlat} disabled={!flat}>
          <RotateCw className="h-5 w-5" /> Putar 45°
        </DockButton>
        <DockButton onClick={flipFlat} disabled={!flat} active={flipped}>
          <FlipVertical2 className="h-5 w-5" /> Balik
        </DockButton>
      </>
    );
  }
  return (
    <>
      <DockButton onClick={toggleFaces} active={showFaces}>
        <Highlighter className="h-5 w-5" /> Sorot Sisi
      </DockButton>
      <DockButton onClick={() => countSolid('rusuk')} active={count?.kind === 'rusuk'}>
        <Box className="h-5 w-5" /> Hitung Rusuk
      </DockButton>
      <DockButton onClick={() => countSolid('titik')} active={count?.kind === 'titik'}>
        <CircleDot className="h-5 w-5" /> Hitung Titik Sudut
      </DockButton>
      <DockButton onClick={toggleNet} active={net}>
        <PackageOpen className="h-5 w-5" /> {net && hasNet(solid) ? 'Lipat Jaring' : 'Buka Jaring'}
      </DockButton>
      <DockButton onClick={() => setUi({ xray: !xray })} active={xray}>
        <ScanEye className="h-5 w-5" /> X-Ray
      </DockButton>
    </>
  );
};
