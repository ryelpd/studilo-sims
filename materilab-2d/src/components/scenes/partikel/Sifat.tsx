import React from 'react';
import { Atom } from '../../../chem/Molecule';
import { MicroLens } from '../../../chem/MicroLens';
import type { HeapId } from '../../../data/partikel';
import type { PartikelState } from '../../../store/partikelStore';
import { KIND_COLOR, STATUS } from '../../../theme';
import { Heap, KIT, WadahBack, WadahGlass, WadahMask, href, lay, wadahGeom } from './Wadah';

/* ============================================================================
 * Modul 1 · "Uji Sifat": a compound's properties differ from its elements
 * (Na + Cl₂ → NaCl), while a mixture keeps its components' properties
 * (Fe + S stays magnetic) until it is heated into the compound FeS.
 * ========================================================================== */

export const NACL_DUR = 4.5;
export const FES_DUR = 5;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

const SLOT_X = [24, 334, 644, 954];
const SLOT_W = 240;
const ROW_Y = [92, 546];
const CARD_H = 396;

type Tone = 'danger' | 'safe' | 'magnet' | 'plain' | 'no';
const TONE_COLOR: Record<Tone, string> = { danger: STATUS.bad, safe: STATUS.good, magnet: '#2563eb', plain: '#64748b', no: '#94a3b8' };

interface CardDef {
  title: string;
  formula: string;
  kind: keyof typeof KIND_COLOR;
  heap?: HeapId;
  gas?: string;
  props: Array<[Tone, string]>;
}

const NA: CardDef = { title: 'Natrium', formula: 'Na', kind: 'unsur', heap: 'natrium', props: [['plain', 'Logam lunak'], ['danger', 'Meledak bila kena air'], ['plain', 'Disimpan dalam minyak']] };
const CL: CardDef = { title: 'Klorin', formula: 'Cl₂', kind: 'unsur', gas: '#bef264', props: [['plain', 'Gas kuning-kehijauan'], ['danger', 'Beracun bila terhirup'], ['plain', 'Berbau tajam']] };
const NACL: CardDef = { title: 'Garam dapur', formula: 'NaCl', kind: 'senyawa', heap: 'garam', props: [['plain', 'Kristal putih (kubus)'], ['safe', 'Aman dimakan'], ['plain', 'Larut dalam air']] };
const FE: CardDef = { title: 'Besi', formula: 'Fe', kind: 'unsur', heap: 'besi', props: [['plain', 'Serbuk logam abu-abu'], ['magnet', 'Tertarik magnet']] };
const S: CardDef = { title: 'Belerang', formula: 'S', kind: 'unsur', heap: 'belerang', props: [['plain', 'Serbuk kuning'], ['no', 'Tidak tertarik magnet']] };
const FES_MIX: CardDef = { title: 'Campuran', formula: 'Fe + S', kind: 'campuran', heap: 'besi_belerang', props: [['plain', 'Butir Fe & S terlihat'], ['magnet', 'Fe tetap tertarik magnet'], ['plain', 'Perbandingan bebas']] };
const FES: CardDef = { title: 'Besi(II) sulfida', formula: 'FeS', kind: 'senyawa', heap: 'fes', props: [['plain', 'Padatan hitam (zat baru)'], ['no', 'Tidak tertarik magnet'], ['plain', 'Selalu Fe : S = 1 : 1']] };

const Card: React.FC<{ x: number; y: number; def: CardDef; reveal?: number; glow?: number; id: string }> = ({ x, y, def, reveal = 1, glow = 0, id }) => {
  const color = KIND_COLOR[def.kind];
  const cx = x + SLOT_W / 2;
  const g = wadahGeom('toples', cx, y + 76, 124);
  const floor = g.inner.y + g.inner.h - 3;
  const hidden = reveal < 0.02;
  return (
    <g>
      <rect x={x} y={y} width={SLOT_W} height={CARD_H} rx={24} fill="#fff" filter="url(#card-shadow)" />
      <rect x={x} y={y} width={SLOT_W} height={CARD_H} rx={24} fill="none" stroke={hidden ? '#cbd5e1' : color} strokeWidth={hidden ? 2.5 : 3} strokeDasharray={hidden ? '10 8' : undefined} />
      <rect x={x + 18} y={y + 16} width={def.kind.length * 10.5 + 22} height={26} rx={13} fill={color} opacity={hidden ? 0.35 : 1} />
      <text x={x + 29} y={y + 34} fontSize={14} fontWeight={800} fill="#fff" letterSpacing={1.2}>
        {def.kind.toUpperCase()}
      </text>
      {hidden ? (
        <>
          <text x={cx} y={y + 200} fontSize={80} fontWeight={800} fill="#cbd5e1" textAnchor="middle">
            ?
          </text>
          <text x={cx} y={y + 250} fontSize={16} fontWeight={600} fill="#94a3b8" textAnchor="middle">
            Belum terbentuk
          </text>
        </>
      ) : (
        <g opacity={reveal}>
          <text x={x + SLOT_W - 18} y={y + 36} fontSize={24} fontWeight={800} fill={color} textAnchor="end">
            {def.formula}
          </text>
          <text x={x + 18} y={y + 68} fontSize={19} fontWeight={800} fill="#0f172a">
            {def.title}
          </text>
          <defs>
            <WadahMask g={g} id={`sf-${id}`} />
          </defs>
          <WadahBack g={g} />
          <g mask={`url(#sf-${id})`}>
            {def.gas && <rect x={g.inner.x} y={g.inner.y} width={g.inner.w} height={g.inner.h} fill={def.gas} opacity={0.75} />}
            {def.heap && <Heap id={def.heap} cx={cx} floor={floor} w={g.inner.w * (def.heap === 'fes' || def.heap === 'natrium' ? 0.6 : 0.82)} />}
            {glow > 0 && <Heap id="membara" cx={cx} floor={floor} w={g.inner.w * 0.82} opacity={glow} />}
          </g>
          <WadahGlass g={g} />
          {def.props.map(([tone, text], i) => (
            <g key={i}>
              <circle cx={x + 26} cy={y + 300 + i * 32} r={7} fill={TONE_COLOR[tone]} />
              {tone === 'danger' && (
                <text x={x + 26} y={y + 304.5 + i * 32} fontSize={11} fontWeight={900} fill="#fff" textAnchor="middle">
                  !
                </text>
              )}
              {tone === 'safe' && <path d={`M ${x + 22.5} ${y + 300 + i * 32} l 2.5 3 l 5 -6`} fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />}
              {tone === 'no' && <path d={`M ${x + 23} ${y + 297 + i * 32} l 6 6 m 0 -6 l -6 6`} stroke="#fff" strokeWidth={2} strokeLinecap="round" />}
              <text x={x + 42} y={y + 306 + i * 32} fontSize={15.5} fontWeight={tone === 'danger' || tone === 'safe' ? 800 : 600} fill={tone === 'danger' ? '#b91c1c' : tone === 'safe' ? '#15803d' : '#334155'}>
                {text}
              </text>
            </g>
          ))}
        </g>
      )}
    </g>
  );
};

const Plus: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <text x={x} y={y + 14} fontSize={44} fontWeight={800} fill="#94a3b8" textAnchor="middle">
    +
  </text>
);

const Arrow: React.FC<{ x: number; y: number; label: string; active: number; flame?: boolean; t: number }> = ({ x, y, label, active, flame, t }) => {
  const api = lay(KIT, 'api');
  const fw = 26;
  const fh = (fw * api.bbox[3]) / api.bbox[2];
  const flick = 1 + Math.sin(t * 17) * 0.07;
  return (
    <g pointerEvents="none">
      <path d={`M ${x - 22} ${y} L ${x + 18} ${y}`} stroke={active > 0 ? '#0f172a' : '#94a3b8'} strokeWidth={5} strokeLinecap="round" />
      <path d={`M ${x + 10} ${y - 11} L ${x + 24} ${y} L ${x + 10} ${y + 11}`} fill="none" stroke={active > 0 ? '#0f172a' : '#94a3b8'} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      {flame && (
        <image
          href={href(KIT, api)}
          x={x - fw / 2}
          y={y - 28 - fh}
          width={fw}
          height={fh}
          opacity={active > 0 && active < 1 ? 1 : 0.35}
          transform={`translate(${x} ${y - 28}) scale(1 ${active > 0 && active < 1 ? flick : 1}) translate(${-x} ${-(y - 28)})`}
        />
      )}
      <text x={x} y={y + 34} fontSize={13} fontWeight={700} fill="#475569" textAnchor="middle">
        {label}
      </text>
    </g>
  );
};

/* ---------------------------------------------------------------- Na + Cl₂ lens */

const LENS_X = 1404;

/** 4 × 4 NaCl lattice formed from 8 Na atoms (metal) and 4 Cl₂ molecules. */
const NaClLens: React.FC<{ cy: number; p: number; t: number }> = ({ cy, p, t }) => {
  const r = 150;
  const cx = LENS_X;
  const pitch = 44;
  const cells: Array<{ el: 'Na' | 'Cl'; x: number; y: number }> = [];
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 4; col++) cells.push({ el: (row + col) % 2 ? 'Cl' : 'Na', x: cx + (col - 1.5) * pitch, y: cy + 18 + (row - 1.5) * pitch });
  const na = cells.filter((c) => c.el === 'Na');
  const cl = cells.filter((c) => c.el === 'Cl');
  return (
    <g>
      <LensFrame cx={cx} cy={cy} r={r} id="nacl" color={KIND_COLOR.senyawa} title={p >= 1 ? 'NaCl: ion berselang-seling' : 'Na + Cl₂ bereaksi'}>
        {na.map((c, i) => {
          const sx = cx - 88 + (i % 3) * 34 + (Math.floor(i / 3) % 2) * 17;
          const sy = cy + 30 + Math.floor(i / 3) * 30 - 30;
          const q = ease((p - i * 0.04) / 0.7);
          const jx = Math.sin(t * 9 + i) * 1.4;
          return <Atom key={`n${i}`} el="Na" x={sx + (c.x - sx) * q + jx} y={sy + (c.y - sy) * q} r={17} label charge={q > 0.9 ? '+' : undefined} />;
        })}
        {cl.map((c, i) => {
          const pair = Math.floor(i / 2);
          const side = i % 2 ? 1 : -1;
          const ang = t * 0.8 + pair * 1.7;
          const px = cx + 70 + Math.cos(pair * 2.1 + t * 0.6) * 30;
          const py = cy - 70 + pair * 42 + Math.sin(t * 0.9 + pair) * 8;
          const sx = px + Math.cos(ang) * 15 * side;
          const sy = py + Math.sin(ang) * 15 * side;
          const q = ease((p - 0.05 - i * 0.04) / 0.7);
          return <Atom key={`c${i}`} el="Cl" x={sx + (c.x - sx) * q} y={sy + (c.y - sy) * q} r={19} label charge={q > 0.9 ? '−' : undefined} />;
        })}
        {p > 0 && p < 0.85 && <circle cx={cx} cy={cy} r={r * (0.4 + p * 0.6)} fill="#fde68a" opacity={0.35 * Math.sin(p * Math.PI)} />}
      </LensFrame>
    </g>
  );
};

const LensFrame: React.FC<{ cx: number; cy: number; r: number; id: string; color: string; title: string; children: React.ReactNode }> = ({ cx, cy, r, id, color, title, children }) => (
  <g>
    <defs>
      <clipPath id={`lf-${id}`}>
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
    </defs>
    <circle cx={cx} cy={cy} r={r + 10} fill="#fff" filter="url(#card-shadow)" />
    <g clipPath={`url(#lf-${id})`}>
      <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} fill="#f1f5f9" />
      {children}
    </g>
    <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={6} />
    <circle cx={cx} cy={cy} r={r + 7} fill="none" stroke="#e2e8f0" strokeWidth={3} />
    <rect x={cx - title.length * 4.6 - 14} y={cy - r - 26} width={title.length * 9.2 + 28} height={30} rx={15} fill={color} />
    <text x={cx} y={cy - r - 5} fontSize={16} fontWeight={800} fill="#fff" textAnchor="middle">
      {title}
    </text>
  </g>
);

/* ---------------------------------------------------------------- view */

export const SifatView: React.FC<{ s: PartikelState; now: number; t: number; micro: boolean }> = ({ s, now, t, micro }) => {
  const pNa = s.naclT == null ? 0 : clamp01((now - s.naclT) / NACL_DUR);
  const pFe = s.fesT == null ? 0 : clamp01((now - s.fesT) / FES_DUR);
  const naclReveal = ease((pNa - 0.75) / 0.25);
  const fesGlow = clamp01(pFe * 3) * (1 - clamp01((pFe - 0.6) / 0.3));
  const fesReveal = ease((pFe - 0.55) / 0.35);
  const y1 = ROW_Y[0];
  const y2 = ROW_Y[1];
  const mid1 = y1 + 170;
  const mid2 = y2 + 170;
  return (
    <g>
      <text x={SLOT_X[0]} y={y1 - 22} fontSize={22} fontWeight={800} fill="#0f172a">
        ① Sifat senyawa berbeda dari unsur penyusunnya
      </text>
      <Card x={SLOT_X[0]} y={y1} def={NA} id="na" />
      <Plus x={SLOT_X[1] - 35} y={mid1} />
      <Card x={SLOT_X[1]} y={y1} def={CL} id="cl" />
      <Arrow x={SLOT_X[2] - 35} y={mid1} label="bereaksi" active={pNa} t={t} />
      <Card x={SLOT_X[2]} y={y1} def={NACL} reveal={naclReveal} id="nacl" />
      <Summary
        x={SLOT_X[3]}
        y={y1}
        done={naclReveal > 0.9}
        color={KIND_COLOR.senyawa}
        idle="Tekan “Reaksikan Na + Cl₂” di dock bawah."
        lines={['Logam reaktif + gas', 'beracun → garam aman.', '', 'Sifat senyawa sama', 'sekali berbeda dari', 'unsurnya, dan tidak', 'bisa dipisah lagi', 'secara fisik.']}
      />
      {micro && <NaClLens cy={y1 + 210} p={pNa} t={t} />}

      <text x={SLOT_X[0]} y={y2 - 22} fontSize={22} fontWeight={800} fill="#0f172a">
        ② Campuran mempertahankan sifat komponennya, sedangkan senyawa tidak
      </text>
      <Card x={SLOT_X[0]} y={y2} def={FE} id="fe" />
      <Plus x={SLOT_X[1] - 35} y={mid2} />
      <Card x={SLOT_X[1]} y={y2} def={S} id="s" />
      <Arrow x={SLOT_X[2] - 35} y={mid2} label="dicampur" active={1} t={t} />
      <Card x={SLOT_X[2]} y={y2} def={FES_MIX} glow={fesGlow} id="mix" />
      <Arrow x={SLOT_X[3] - 35} y={mid2} label="dipanas" active={pFe} flame t={t} />
      <Card x={SLOT_X[3]} y={y2} def={FES} reveal={fesReveal} id="fes" />
      {micro && (
        <MicroLens
          id="m1-fes"
          x={LENS_X}
          y={y2 + 210}
          r={150}
          t={t}
          speed={1 + fesGlow * 2}
          title={fesReveal > 0.5 ? 'FeS: Fe & S terikat 1 : 1' : 'Fe + S: butiran terpisah'}
          ringColor={fesReveal > 0.5 ? KIND_COLOR.senyawa : KIND_COLOR.campuran}
          fill="#f1f5f9"
          species={
            fesReveal > 0.5
              ? [{ mol: 'Fe', count: 70, phase: 'solid', label: true, size: 15, mix: { alt: 'S', frac: 0.5 } }]
              : [{ mol: 'S', count: 70, phase: 'settled', label: true, size: 15, region: [0.06, 0.95], mix: { alt: 'Fe', frac: 0.5, grain: 2.2 } }]
          }
        />
      )}
    </g>
  );
};

const Summary: React.FC<{ x: number; y: number; done: boolean; color: string; idle: string; lines: string[] }> = ({ x, y, done, color, idle, lines }) => (
  <g>
    <rect x={x} y={y} width={SLOT_W} height={CARD_H} rx={24} fill={done ? '#fff' : '#f8fafc'} stroke={done ? color : '#e2e8f0'} strokeWidth={done ? 3 : 2} />
    <text x={x + 20} y={y + 40} fontSize={18} fontWeight={800} fill={done ? color : '#94a3b8'}>
      Kesimpulan
    </text>
    {done ? (
      lines.map((l, i) => (
        <text key={i} x={x + 20} y={y + 84 + i * 28} fontSize={17} fontWeight={600} fill="#1e293b">
          {l}
        </text>
      ))
    ) : (
      <foreignObject x={x + 16} y={y + 60} width={SLOT_W - 32} height={120}>
        <p style={{ fontSize: 16, color: '#64748b', margin: 0, lineHeight: 1.4 }}>{idle}</p>
      </foreignObject>
    )}
  </g>
);
