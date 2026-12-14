import React, { useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { Molecule } from '../../../chem/Molecule';
import type { MolId } from '../../../chem/elements';
import type { CaseId, MethodId, MixtureCase } from '../../../data/pemisahan';
import { evaporationAt, magnetAt, smooth, chromatogram, type DistillState } from '../../../math/pemisahan';
import { grainPath, lerp, rnd } from './common';

/* ============================================================================
 * Lensa Partikel for Modul 4: a custom micro-view per method that shows WHY a
 * method works or fails (ions slipping through filter-paper pores, molecules
 * escaping a liquid surface, pigments travelling along paper fibres, iron
 * domains pulled by a magnet). Not to scale: molecules are ~10⁵× smaller than
 * the pores.
 * ========================================================================== */

type Kind = { mol?: MolId; pigment?: string; grain?: 'sand' | 'clay' | 'iron' };

/** small (molecular) particles of a case */
function smallOf(id: CaseId): Kind[] {
  switch (id) {
    case 'air_keruh':
      return Array.from({ length: 10 }, () => ({ mol: 'H2O' as MolId }));
    case 'air_laut_asin':
      return [...Array.from({ length: 7 }, () => ({ mol: 'H2O' as MolId })), ...Array.from({ length: 4 }, (_, i) => ({ mol: (i % 2 ? 'Cl-' : 'Na+') as MolId })), { mol: 'Na+' }, { mol: 'Cl-' }];
    case 'air_alkohol':
      return [...Array.from({ length: 7 }, () => ({ mol: 'H2O' as MolId })), ...Array.from({ length: 5 }, () => ({ mol: 'C2H5OH' as MolId }))];
    case 'tinta_spidol':
      return [...Array.from({ length: 6 }, () => ({ mol: 'H2O' as MolId })), ...['#eab308', '#e11d48', '#2563eb', '#eab308', '#e11d48', '#2563eb', '#e11d48', '#2563eb'].map((c) => ({ pigment: c }))];
    case 'besi_pasir':
      return [];
  }
}
function grainsOf(id: CaseId): Kind[] {
  if (id === 'air_keruh') return [{ grain: 'sand' }, { grain: 'clay' }, { grain: 'sand' }, { grain: 'clay' }, { grain: 'sand' }, { grain: 'clay' }];
  if (id === 'besi_pasir') return [{ grain: 'iron' }, { grain: 'sand' }, { grain: 'iron' }, { grain: 'sand' }, { grain: 'iron' }, { grain: 'sand' }, { grain: 'iron' }];
  return [];
}

const GRAIN_FILL = { sand: '#d6b47a', clay: '#8a5a2b', iron: '#3f4652' } as const;

const Particle: React.FC<{ k: Kind; x: number; y: number; s: number; ang?: number; seed: number; opacity?: number }> = ({ k, x, y, s, ang = 0, seed, opacity = 1 }) => {
  if (k.mol) return <Molecule id={k.mol} x={x} y={y} size={s} angle={ang} label={s >= 9} opacity={opacity} />;
  if (k.pigment)
    return (
      <g opacity={opacity}>
        <circle cx={x} cy={y} r={s * 1.25} fill={k.pigment} stroke="#0f172a" strokeOpacity={0.35} strokeWidth={1.2} />
        <circle cx={x - s * 0.4} cy={y - s * 0.4} r={s * 0.35} fill="#fff" opacity={0.6} />
      </g>
    );
  const g = k.grain!;
  const r = g === 'clay' ? s * 2.6 : s * 4.2;
  return (
    <g opacity={opacity}>
      <path d={grainPath(x, y, r, seed, 8)} fill={GRAIN_FILL[g]} stroke="#44403c" strokeWidth={1.4} />
      {g === 'iron' && (
        <>
          <path d={`M${x - r * 0.45} ${y} L${x + r * 0.35} ${y}`} stroke="#f8fafc" strokeWidth={2.2} />
          <path d={`M${x + r * 0.15} ${y - r * 0.2} L${x + r * 0.45} ${y} L${x + r * 0.15} ${y + r * 0.2}`} stroke="#f8fafc" strokeWidth={2.2} fill="none" />
        </>
      )}
      {g === 'sand' && <text x={x} y={y + s * 0.5} fontSize={s * 1.3} fontWeight={800} fill="#78350f" textAnchor="middle">SiO₂</text>}
    </g>
  );
};

export function lensNote(method: MethodId, c: MixtureCase, ds?: DistillState): string {
  const id = c.mixture_id;
  const notes: Record<MethodId, Record<CaseId, string>> = {
    filtrasi: {
      air_keruh: 'Butir pasir (±200 µm) dan lumpur (±20 µm) lebih besar dari pori kertas (±10 µm) → tertahan. Molekul air lolos.',
      air_laut_asin: 'Ion Na⁺ dan Cl⁻ (±0,0002 µm) jauh lebih kecil dari pori kertas (±10 µm) → ikut lolos bersama air.',
      air_alkohol: 'Molekul air dan etanol sama-sama jauh lebih kecil dari pori → lolos bersama-sama.',
      tinta_spidol: 'Molekul zat warna terlarut lolos lewat pori → filtrat tetap berwarna.',
      besi_pasir: 'Tidak ada cairan pembawa; butir besi dan pasir sama-sama terlalu besar → semua tertahan.',
    },
    evaporasi: {
      air_keruh: 'Molekul air lepas ke udara; butir pasir dan lumpur tertinggal di dasar.',
      air_laut_asin: 'Molekul air lepas ke udara; ion Na⁺ dan Cl⁻ tertinggal lalu tersusun menjadi kristal NaCl.',
      air_alkohol: 'Molekul etanol dan air sama-sama lepas ke udara → tidak ada yang tersisa.',
      tinta_spidol: 'Air lepas; molekul zat warna tertinggal bersama-sama, warnanya tidak terpisah.',
      besi_pasir: 'Atom besi dan butir pasir hanya bergetar lebih cepat; tidak ada yang menguap.',
    },
    destilasi: {
      air_keruh: 'Pada 100 °C molekul air menguap; butir pasir dan lumpur tidak ikut menguap.',
      air_laut_asin: 'Pada 100 °C molekul air menguap; ion Na⁺ dan Cl⁻ (titik didih NaCl 1.413 °C) tertinggal.',
      air_alkohol:
        ds && ds.T >= 77
          ? 'Pada ±78 °C molekul etanol paling mudah lepas menjadi uap; sebagian kecil air ikut.'
          : 'Etanol mendidih pada 78 °C, air pada 100 °C: etanol akan menguap lebih dulu.',
      tinta_spidol: 'Pada 100 °C hanya molekul air yang menguap; semua zat warna tertinggal bersama.',
      besi_pasir: 'Titik didih besi 2.862 °C dan pasir 2.230 °C — jauh di atas suhu pembakar.',
    },
    kromatografi: {
      air_keruh: 'Butir pasir dan lumpur tidak larut → tertinggal di garis awal; hanya air yang merambat.',
      air_laut_asin: 'Ion garam ikut merambat bersama air, tetapi tidak berwarna → tidak terbentuk pita.',
      air_alkohol: 'Hanya molekul pelarut yang merambat; tidak ada zat warna yang bisa dipisahkan.',
      tinta_spidol: 'Pelarut merambat naik; zat warna kuning paling mudah terbawa, biru paling kuat terserap serat kertas.',
      besi_pasir: 'Butir besi dan pasir tidak larut dalam air → tertinggal di garis awal.',
    },
    magnetik: {
      air_keruh: 'Tidak ada partikel feromagnetik (Fe) → magnet tidak menarik apa pun.',
      air_laut_asin: 'Ion Na⁺ dan Cl⁻ tidak tertarik magnet → tidak ada yang terpisah.',
      air_alkohol: 'Molekul air dan etanol tidak tertarik magnet.',
      tinta_spidol: 'Zat warna dan air tidak tertarik magnet.',
      besi_pasir: 'Domain magnet di dalam butir besi menyearah dan tertarik; butir pasir (SiO₂) tidak.',
    },
  };
  return notes[method][id];
}

export interface PisahLensProps {
  x: number;
  y: number;
  r: number;
  method: MethodId;
  c: MixtureCase;
  p: number;
  burner: boolean;
  ds: DistillState;
}

export const PisahLens: React.FC<PisahLensProps> = (props) => {
  const [t, setT] = useState(0);
  useFrame((_, tt) => setT(tt));
  const { x, y, r, method } = props;
  const clip = 'pisah-lens-clip';
  const title = {
    filtrasi: 'Lensa Partikel · pori kertas saring',
    evaporasi: 'Lensa Partikel · permukaan larutan',
    destilasi: 'Lensa Partikel · labu didih',
    kromatografi: 'Lensa Partikel · serat kertas',
    magnetik: 'Lensa Partikel · dekat magnet',
  }[method];
  const ring = { filtrasi: '#0284c7', evaporasi: '#ea580c', destilasi: '#7c3aed', kromatografi: '#db2777', magnetik: '#dc2626' }[method];
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <circle cx={x} cy={y} r={r} />
        </clipPath>
      </defs>
      <circle cx={x} cy={y} r={r + 10} fill="#fff" filter="url(#card-shadow)" />
      <g clipPath={`url(#${clip})`}>
        <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="#f8fafc" />
        {method === 'filtrasi' && <FiltrasiMicro {...props} t={t} />}
        {(method === 'evaporasi' || method === 'destilasi') && <VapourMicro {...props} t={t} />}
        {method === 'kromatografi' && <KromaMicro {...props} t={t} />}
        {method === 'magnetik' && <MagnetMicro {...props} t={t} />}
        <ellipse cx={x - r * 0.42} cy={y - r * 0.55} rx={r * 0.3} ry={r * 0.12} fill="#fff" opacity={0.35} transform={`rotate(-35 ${x - r * 0.42} ${y - r * 0.55})`} />
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke={ring} strokeWidth={7} />
      <circle cx={x} cy={y} r={r + 8} fill="none" stroke="#e2e8f0" strokeWidth={3} />
      <g>
        <rect x={x - title.length * 5.4 - 16} y={y - r - 36} width={title.length * 10.8 + 32} height={38} rx={19} fill={ring} />
        <text x={x} y={y - r - 10} fontSize={20} fontWeight={800} fill="#fff" textAnchor="middle">
          {title}
        </text>
      </g>
    </g>
  );
};

type MicroProps = PisahLensProps & { t: number };

/* filter paper: fibres with pores; small particles pass, grains rest on top */
const FiltrasiMicro: React.FC<MicroProps> = ({ x, y, r, c, t }) => {
  const y0 = y + r * 0.08;
  const th = r * 0.2;
  const pores = [-0.62, -0.2, 0.22, 0.64].map((f) => x + f * r);
  const pw = r * 0.11;
  const small = smallOf(c.mixture_id);
  const grains = grainsOf(c.mixture_id);
  const s = r * 0.045;
  const liquid = c.liquid;
  const filtrate = grains.length && liquid ? 'rgba(186,226,246,0.45)' : liquid;
  const segs: Array<[number, number]> = [];
  let from = x - r;
  for (const px of pores) {
    segs.push([from, px - pw / 2]);
    from = px + pw / 2;
  }
  segs.push([from, x + r]);
  return (
    <g>
      {liquid && <rect x={x - r} y={y - r} width={2 * r} height={r + (y0 - y)} fill={liquid} opacity={0.35} />}
      {filtrate && <rect x={x - r} y={y0} width={2 * r} height={r} fill={filtrate} opacity={0.4} />}
      {/* fibres */}
      {[0, 1, 2].map((row) =>
        segs.map(([a, b], i) => (
          <rect
            key={`${row}-${i}`}
            x={a + (row === 1 ? -6 : 0)}
            y={y0 - th / 2 + row * (th / 3)}
            width={Math.max(0, b - a + (row === 1 ? 12 : 0))}
            height={th / 3.4}
            rx={th / 7}
            fill={row === 1 ? '#e7dcc4' : '#f1e9d6'}
            stroke="#bfae8a"
            strokeWidth={1.5}
          />
        )),
      )}
      {small.map((k, i) => {
        const v = 0.22 + rnd(i * 3.7) * 0.12;
        const ph = rnd(i * 1.3);
        const u = (t * v + ph) % 1;
        const py = y - r + u * 2 * r;
        const xw = x + (rnd(i * 5.1) - 0.5) * 1.6 * r + Math.sin(t * 1.3 + i) * r * 0.05;
        const pore = pores[i % pores.length];
        const close = 1 - smooth(0, r * 0.42, Math.abs(py - y0));
        const px = lerp(xw, pore, close);
        return <Particle key={i} k={k} x={px} y={py} s={s} ang={t * 50 + i * 40} seed={i} />;
      })}
      {grains.map((k, i) => {
        const gx = x + (-0.72 + (i / Math.max(1, grains.length - 1)) * 1.44) * r * 0.92;
        const gr = k.grain === 'clay' ? s * 2.6 : s * 4.2;
        const gy = y0 - th / 2 - gr * 0.85 + Math.sin(t * 6 + i) * 1.2;
        return <Particle key={`g${i}`} k={k} x={gx} y={gy} s={s} seed={i + 20} />;
      })}
      <text x={pores[1]} y={y0 + th / 2 + 28} fontSize={17} fontWeight={800} fill="#78350f" textAnchor="middle">
        pori
      </text>
      <text x={x + r * 0.55} y={y0 + th / 2 + 28} fontSize={17} fontWeight={800} fill="#78350f" textAnchor="middle">
        serat kertas
      </text>
    </g>
  );
};

/* liquid surface with molecules escaping (evaporation / boiling flask) */
const VapourMicro: React.FC<MicroProps> = ({ x, y, r, c, p, burner, t, method, ds }) => {
  const id = c.mixture_id;
  const s = r * 0.045;
  const evap = method === 'evaporasi' ? evaporationAt(c, p) : null;
  const total = method === 'destilasi' ? Object.values(ds.flask).reduce((a, b) => a + b, 0) / 100 : evap?.level ?? 0;
  const lv = method === 'destilasi' ? total : evap?.level ?? 0;
  const level = id === 'besi_pasir' || lv < 0.01 ? 0 : method === 'destilasi' ? 0.25 + 0.6 * lv : 0.15 + 0.75 * lv;
  const ys = y + r - 2 * r * level * 0.62;
  const heat = burner ? 1 : 0.25;
  const small = smallOf(id);
  const grains = grainsOf(id);
  // which molecules escape
  const escapes = (k: Kind) => {
    if (!k.mol || !burner) return false;
    if (method === 'evaporasi') return k.mol === 'H2O' || k.mol === 'C2H5OH';
    if (ds.boiling === 'C₂H₅OH') return k.mol === 'C2H5OH';
    if (ds.boiling === 'H₂O') return k.mol === 'H2O';
    return false;
  };
  const residue = evap ? evap.residue : ds.done ? 1 : 0;
  const lattice = id === 'air_laut_asin' && residue > 0.05;
  return (
    <g>
      {c.liquid && level > 0.02 && <rect x={x - r} y={ys} width={2 * r} height={y + r - ys} fill={c.liquid} opacity={0.35} />}
      {c.liquid && level > 0.02 && <line x1={x - r} x2={x + r} y1={ys} y2={ys} stroke="#0ea5e9" strokeWidth={3} opacity={0.6} />}
      {small.map((k, i) => {
        const esc = escapes(k) && (k.mol !== 'H2O' || method === 'destilasi' || i % 2 === 0 || id !== 'air_alkohol');
        const v = (k.mol === 'C2H5OH' ? 0.32 : 0.22) * heat;
        const ph = rnd(i * 2.3);
        if (esc && level > 0.03) {
          const u = (t * v + ph) % 1;
          const py = lerp(ys + r * 0.15, y - r * 1.05, u);
          const px = x + (rnd(i * 7.1) - 0.5) * 1.5 * r + Math.sin(t * 2 + i) * r * 0.06;
          return <Particle key={i} k={k} x={px} y={py} s={s} ang={t * 90 + i * 30} seed={i} />;
        }
        if (k.mol === 'Na+' || k.mol === 'Cl-') {
          if (lattice && i % 1 === 0) {
            // ions packed into a NaCl lattice on the floor
            const ions = small.filter((q) => q.mol === 'Na+' || q.mol === 'Cl-');
            const j = ions.indexOf(k);
            const col = j % 3;
            const row = Math.floor(j / 3);
            const lx = x - s * 2.7 + col * s * 2.7;
            const ly = y + r * 0.62 - row * s * 2.7;
            const tgt = { mol: ((col + row) % 2 ? 'Cl-' : 'Na+') as MolId };
            return <Particle key={i} k={tgt} x={lerp(x + (rnd(i) - 0.5) * r, lx, smooth(0, 0.6, residue))} y={lerp(ys + r * 0.3, ly, smooth(0, 0.6, residue))} s={s} seed={i} />;
          }
        }
        if (level <= 0.03 && k.mol && (k.mol === 'H2O' || k.mol === 'C2H5OH')) return null;
        const top = Math.max(ys + s * 2, y - r);
        const bot = y + r * 0.9;
        const py = lerp(top, bot, (rnd(i * 4.3) + Math.sin(t * 0.7 * (1 + heat) + i) * 0.1 + 1) % 1);
        const px = x + (rnd(i * 6.7) - 0.5) * 1.6 * r + Math.sin(t * (1 + heat) + i * 2) * r * 0.08;
        const settle = k.pigment && residue > 0.2 ? smooth(0.2, 0.8, residue) : 0;
        return <Particle key={i} k={k} x={lerp(px, x + (rnd(i) - 0.5) * r * 0.9, settle)} y={lerp(py, y + r * 0.8, settle)} s={s} ang={t * 40 + i * 50} seed={i} />;
      })}
      {grains.map((k, i) => {
        const gx = x + (-0.7 + (i / Math.max(1, grains.length - 1)) * 1.4) * r * 0.85;
        const gr = k.grain === 'clay' ? s * 2.6 : s * 4.2;
        const amp = (burner ? 3.5 : 1.2);
        return <Particle key={`g${i}`} k={k} x={gx + Math.sin(t * 9 + i) * amp} y={y + r * 0.82 - gr * 0.4 - (i % 2) * gr * 1.3 + Math.cos(t * 11 + i) * amp} s={s} seed={i + 30} />;
      })}
      {method === 'destilasi' && (
        <g>
          <rect x={x - 70} y={y - r * 0.62} width={140} height={40} rx={20} fill="#fff" stroke="#dc2626" strokeWidth={2.5} />
          <text x={x} y={y - r * 0.62 + 28} fontSize={22} fontWeight={800} fill="#b91c1c" textAnchor="middle">
            {Math.round(ds.T)} °C
          </text>
        </g>
      )}
      {lattice && residue > 0.5 && (
        <text x={x} y={y + r * 0.62 - s * 7} fontSize={18} fontWeight={800} fill="#0f766e" textAnchor="middle">
          kristal NaCl
        </text>
      )}
      {level === 0 && c.liquid && !lattice && grains.length === 0 && !small.some((k) => k.pigment) && (
        <text x={x} y={y + 6} fontSize={20} fontWeight={800} fill="#b91c1c" textAnchor="middle">
          semua molekul sudah menguap
        </text>
      )}
      {burner && level > 0.03 && (
        <text x={x} y={y - r * 0.8} fontSize={17} fontWeight={800} fill="#475569" textAnchor="middle">
          ↑ fase uap
        </text>
      )}
    </g>
  );
};

/* paper fibres; solvent carries pigments upward at different speeds */
const KromaMicro: React.FC<MicroProps> = ({ x, y, r, c, p, t }) => {
  const { front, bands } = chromatogram(c, p);
  const s = r * 0.045;
  const yAt = (f: number) => y + r * 0.88 - f * r * 1.7;
  const fy = yAt(front);
  const id = c.mixture_id;
  const small = smallOf(id).filter((k) => !k.pigment);
  const grains = grainsOf(id);
  return (
    <g>
      <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="#fbf7ee" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${x - r + (i + 0.5) * (r / 4.5)} ${y - r} q 10 ${r * 0.5} 0 ${r} t 0 ${r}`} stroke="#e7dcc4" strokeWidth={10} fill="none" />
      ))}
      <rect x={x - r} y={fy} width={2 * r} height={y + r - fy} fill="#93c5fd" opacity={0.3} />
      <line x1={x - r} x2={x + r} y1={fy} y2={fy} stroke="#2563eb" strokeWidth={2.5} strokeDasharray="8 6" />
      <line x1={x - r} x2={x + r} y1={yAt(0)} y2={yAt(0)} stroke="#64748b" strokeWidth={2} strokeDasharray="5 5" />
      {small.map((k, i) => {
        const u = rnd(i * 3.1);
        const py = lerp(y + r, fy, (u + t * 0.15) % 1);
        if (p <= 0) return null;
        return <Particle key={i} k={k} x={x + (rnd(i * 5.5) - 0.5) * 1.6 * r} y={py} s={s * 0.85} ang={t * 60 + i * 20} seed={i} />;
      })}
      {bands.map((b, bi) =>
        Array.from({ length: 4 }, (_, j) => {
          const stuck = Math.sin(t * 2.2 + j * 1.7 + bi) > 0.2;
          const py = yAt(b.pos) + (rnd(bi * 10 + j) - 0.5) * r * 0.16 - (stuck ? 0 : 4);
          const px = x + (-0.6 + (j / 3) * 1.2) * r * 0.8 + bi * 6;
          return <Particle key={`${bi}-${j}`} k={{ pigment: b.color }} x={px} y={py} s={s} seed={bi * 4 + j} />;
        }),
      )}
      {grains.map((k, i) => (
        <Particle key={`g${i}`} k={k} x={x + (-0.6 + (i / Math.max(1, grains.length - 1)) * 1.2) * r * 0.85} y={yAt(0) - 6} s={s * 0.8} seed={i + 40} />
      ))}
      {bands.length > 0 && p > 0.1 && (
        <text x={x + r * 0.05} y={yAt(0) + 30} fontSize={16} fontWeight={800} fill="#475569" textAnchor="middle">
          garis awal
        </text>
      )}
    </g>
  );
};

/* magnet above; iron grains with aligned domains get pulled up */
const MagnetMicro: React.FC<MicroProps> = ({ x, y, r, c, p, t }) => {
  const m = magnetAt(c, p);
  const s = r * 0.045;
  const id = c.mixture_id;
  const grains = grainsOf(id);
  const small = smallOf(id);
  const magY = y - r * 0.45;
  return (
    <g>
      {c.liquid && <rect x={x - r} y={y + r * 0.1} width={2 * r} height={r} fill={c.liquid} opacity={0.3} />}
      <rect x={x - r} y={magY - r * 0.4} width={r} height={r * 0.4} fill="#ef4444" stroke="#7f1d1d" strokeWidth={2} opacity={0.4 + 0.6 * m.lower} />
      <rect x={x} y={magY - r * 0.4} width={r} height={r * 0.4} fill="#3b82f6" stroke="#1e3a8a" strokeWidth={2} opacity={0.4 + 0.6 * m.lower} />
      <text x={x - r * 0.5} y={magY - r * 0.12} fontSize={22} fontWeight={900} fill="#fff" textAnchor="middle">U</text>
      <text x={x + r * 0.5} y={magY - r * 0.12} fontSize={22} fontWeight={900} fill="#fff" textAnchor="middle">S</text>
      {[0.35, 0.6, 0.85].map((f, i) => (
        <path
          key={i}
          d={`M${x - r * 0.7} ${magY} C ${x - r * 0.7} ${magY + r * f}, ${x + r * 0.7} ${magY + r * f}, ${x + r * 0.7} ${magY}`}
          fill="none"
          stroke="#94a3b8"
          strokeWidth={2}
          strokeDasharray="7 6"
          strokeDashoffset={-t * 18}
          opacity={0.35 + 0.5 * m.lower}
        />
      ))}
      {small.map((k, i) => (
        <Particle
          key={i}
          k={k}
          x={x + (rnd(i * 6.7) - 0.5) * 1.6 * r + Math.sin(t + i * 2) * r * 0.06}
          y={y + r * 0.18 + rnd(i * 4.3) * r * 0.65 + Math.cos(t * 0.8 + i) * r * 0.04}
          s={s}
          ang={t * 40 + i * 50}
          seed={i}
        />
      ))}
      {grains.map((k, i) => {
        const bx = x + (-0.7 + (i / Math.max(1, grains.length - 1)) * 1.4) * r * 0.85;
        const by = y + r * 0.72 - (i % 2) * s * 4;
        const lift = k.grain === 'iron' ? smooth(i * 0.08, i * 0.08 + 0.55, m.lifted) : 0;
        const ty = magY + s * 4.5;
        return <Particle key={`g${i}`} k={k} x={bx} y={lerp(by, ty, lift) + Math.sin(t * 8 + i) * 1.2} s={s} seed={i + 50} />;
      })}
    </g>
  );
};
