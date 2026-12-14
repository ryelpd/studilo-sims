import React from 'react';
import { artMap, getManifest, SheetItem, sheetAspect } from '../../canvas/art';
import { Card } from '../../canvas/Card';
import { useWorldDrag } from '../../canvas/Stage';
import { ORGANS, PSYCH, SOCIAL, STAGES, clamp01, expressionWeights, healthIndex, organFunction, plateAlphas, psychIndex, psychLevel, socialLevel, type ProfileId } from '../../../science/dampak';
import { setDampak } from '../../../store/dampakStore';
import { Cursor, LevelBar, XTicks, YGrid, fx, levelColor, pathOf, type Frame } from './charts';

/* Grafik fungsi organ, kartu psikologis (ekspresi Raka) dan kartu sosial. */

export const CHART = { x: 648, y: 16, w: 928, h: 372 };
export const PSY = { x: 648, y: 404, w: 448, h: 580 };
export const SOC = { x: 1112, y: 404, w: 464, h: 580 };

const N = 60;

export const OrganChart: React.FC<{ profile: ProfileId; t: number }> = ({ profile, t }) => {
  const f: Frame = { x: CHART.x + 74, y: CHART.y + 130, w: 560, h: 190, x0: 0, x1: 1, y0: 0, y1: 1 };
  const drag = useWorldDrag((p) => setDampak({ t: clamp01((p.x - f.x) / f.w), playing: false }));
  const series = ORGANS.map((o) => ({ o, pts: Array.from({ length: N + 1 }, (_, i) => [i / N, organFunction(profile, o.id, i / N)] as [number, number]) }));
  const health = Array.from({ length: N + 1 }, (_, i) => [i / N, healthIndex(profile, i / N)] as [number, number]);
  const lx = f.x + f.w + 34;
  return (
    <g>
      <Card {...CHART} title="Grafik Fungsi Organ" subtitle="Fungsi organ (%) menurut lama paparan — geser grafik untuk mengubah waktu" accent="#0ea5e9" />
      <YGrid f={f} ticks={[0, 0.25, 0.5, 0.75, 1]} fmt={(v) => `${Math.round(v * 100)}%`} />
      {/* stage bands */}
      {[0.25, 0.75].map((v) => (
        <line key={v} x1={fx(f, v)} x2={fx(f, v)} y1={f.y} y2={f.y + f.h} stroke="#e2e8f0" strokeWidth={1.5} />
      ))}
      <XTicks f={f} ticks={STAGES.map((s, i) => ({ v: s.t, label: s.label, anchor: i === 0 ? 'start' : i === 2 ? 'end' : 'middle' }))} />
      <path d={pathOf(f, health)} fill="none" stroke="#0f172a" strokeWidth={3} strokeDasharray="10 7" opacity={0.55} />
      {series.map(({ o, pts }) => (
        <path key={o.id} d={pathOf(f, pts)} fill="none" stroke={o.color} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      <Cursor f={f} v={t} label={`${Math.round(t * 100)}% waktu`} />
      {series.map(({ o }) => (
        <circle key={o.id} cx={fx(f, t)} cy={f.y + f.h - organFunction(profile, o.id, t) * f.h} r={7} fill="#fff" stroke={o.color} strokeWidth={3.5} pointerEvents="none" />
      ))}
      <rect x={f.x - 10} y={f.y - 10} width={f.w + 20} height={f.h + 20} fill="transparent" style={{ cursor: 'ew-resize' }} {...drag.handlers} />
      {/* legend */}
      {ORGANS.map((o, i) => (
        <g key={o.id} transform={`translate(${lx} ${f.y - 6 + i * 36})`}>
          <rect width={26} height={8} y={6} rx={4} fill={o.color} />
          <text x={36} y={15} fontSize={15} fontWeight={700} fill="#334155">
            {o.id === 'pembuluh' ? 'Jantung & pembuluh' : o.label}
          </text>
          <text x={CHART.x + CHART.w - lx - 30} y={15} textAnchor="end" fontSize={16} fontWeight={800} fill={levelColor(1 - organFunction(profile, o.id, t))}>
            {Math.round(organFunction(profile, o.id, t) * 100)}%
          </text>
        </g>
      ))}
      <g transform={`translate(${lx} ${f.y - 6 + 5 * 36})`}>
        <line x1={0} x2={26} y1={10} y2={10} stroke="#0f172a" strokeWidth={3} strokeDasharray="7 4" opacity={0.6} />
        <text x={36} y={15} fontSize={16} fontWeight={800} fill="#0f172a">
          Indeks kesehatan
        </text>
        <text x={CHART.x + CHART.w - lx - 30} y={15} textAnchor="end" fontSize={16} fontWeight={800} fill="#0f172a">
          {Math.round(healthIndex(profile, t) * 100)}%
        </text>
      </g>
    </g>
  );
};

const MOOD = [
  { id: 'tenang', label: 'Tenang', color: '#16a34a' },
  { id: 'cemas', label: 'Cemas & mudah marah', color: '#d97706' },
  { id: 'murung', label: 'Murung & menarik diri', color: '#7c3aed' },
] as const;

export const PsychCard: React.FC<{ profile: ProfileId; t: number }> = ({ profile, t }) => {
  const m = getManifest('m3-raka');
  const w = expressionWeights(psychIndex(profile, t));
  const al = plateAlphas(w);
  const dominant = MOOD.reduce((b, x) => (w[x.id] > w[b.id] ? x : b), MOOD[0]);
  const size = 220;
  const bx = PSY.x + 28;
  const by = PSY.y + 104;
  const a = m ? artMap(m, bx - size * 0.1, by - size * 0.12, size * 1.2) : null;
  return (
    <g>
      <Card {...PSY} title="Dampak Psikologis" subtitle="Mental & perilaku" accent="#7c3aed" />
      <defs>
        <clipPath id="m3-bust-clip">
          <rect x={bx} y={by} width={size} height={size} rx={size / 2} />
        </clipPath>
      </defs>
      <rect x={bx - 5} y={by - 5} width={size + 10} height={size + 10} rx={size / 2 + 5} fill="#fff" stroke={dominant.color} strokeWidth={5} style={{ transition: 'stroke 0.3s' }} />
      {a && (
        <g clipPath="url(#m3-bust-clip)">
          <image href={a.href(a.m.base)} x={a.x(0)} y={a.y(0)} width={a.m.width * a.s} height={a.m.height * a.s} preserveAspectRatio="none" />
          <image href={a.href(a.layer('cemas'))} x={a.x(0)} y={a.y(0)} width={a.m.width * a.s} height={a.m.height * a.s} opacity={al.cemas} preserveAspectRatio="none" />
          <image href={a.href(a.layer('murung'))} x={a.x(0)} y={a.y(0)} width={a.m.width * a.s} height={a.m.height * a.s} opacity={al.murung} preserveAspectRatio="none" />
        </g>
      )}
      {/* mood meter */}
      <g transform={`translate(${bx + size + 26} ${by + 10})`}>
        <text fontSize={16} fontWeight={800} fill="#64748b" y={0}>
          EKSPRESI RAKA
        </text>
        {MOOD.map((x, i) => (
          <g key={x.id} transform={`translate(0 ${28 + i * 62})`}>
            <text fontSize={15} fontWeight={700} fill={x.id === dominant.id ? x.color : '#475569'} y={14}>
              {x.label}
            </text>
            <rect y={24} width={150} height={12} rx={6} fill="#f1f5f9" />
            <rect y={24} width={Math.max(12, 150 * w[x.id])} height={12} rx={6} fill={x.color} opacity={0.3 + 0.7 * w[x.id]} />
          </g>
        ))}
      </g>
      {PSYCH.map((x, i) => {
        const v = psychLevel(profile, x.id, t);
        const col = i % 2;
        const row = Math.floor(i / 2);
        const cw = (PSY.w - 56 - 24) / 2;
        return <LevelBar key={x.id} x={PSY.x + 28 + col * (cw + 24)} y={PSY.y + 372 + row * 66} w={cw} label={shortPsych(x.id)} v={v} color={levelColor(v)} size={16} />;
      })}
    </g>
  );
};

function shortPsych(id: string): string {
  return { emosi: 'Emosi labil', agresif: 'Agresif', paranoid: 'Paranoid', depresi: 'Depresi', motivasi: 'Hilang motivasi', psikosis: 'Psikosis' }[id] ?? id;
}

export const SocialCard: React.FC<{ profile: ProfileId; t: number }> = ({ profile, t }) => {
  const cw = (SOC.w - 56 - 20) / 2;
  const ch = cw * sheetAspect('m3-sosial', 'keluarga');
  return (
    <g>
      <Card {...SOC} title="Dampak Sosial & Masa Depan" subtitle="Keluarga, pergaulan, sekolah, hukum" accent="#0891b2" />
      {SOCIAL.map((x, i) => {
        const v = socialLevel(profile, x.id, t);
        const cx = SOC.x + 28 + (i % 2) * (cw + 20);
        const cy = SOC.y + 96 + Math.floor(i / 2) * (ch + 62);
        const vis = 0.3 + 0.7 * clamp01(v * 1.6);
        return (
          <g key={x.id}>
            <title>{x.desc}</title>
            <SheetItem set="m3-sosial" id={x.art} cx={cx + cw / 2} cy={cy + ch / 2} size={cw} opacity={vis} style={{ transition: 'opacity 0.3s' }} />
            <LevelBar x={cx} y={cy + ch + 22} w={cw} label={socialShort(x.id)} v={v} color={levelColor(v)} size={15} />
          </g>
        );
      })}
    </g>
  );
};

function socialShort(id: string): string {
  return { keluarga: 'Konflik keluarga', menarik: 'Menarik diri', prestasi: 'Prestasi turun', hukum: 'Konsekuensi hukum' }[id] ?? id;
}
