import React, { useRef } from 'react';
import { Stage, useFrame } from '../canvas/Stage';
import { Card } from '../canvas/Card';
import { ExperimentView } from '../devices/ExperimentView';
import { SampleSpaceView, type MarkStyle } from '../sample/SampleSpaceView';
import { useDevice } from '../../store/deviceStore';
import { useUi } from '../../store/uiStore';
import { pickOutcome, settle, useRuang } from '../../store/ruangStore';
import { DEVICE_LABEL, buildEvent, deviceTitle, eventOutcomes, sampleSpace, stages, type Outcome } from '../../math/devices';
import { LIKELIHOOD_LABEL, likelihood, probText } from '../../math/fraction';

/* ============================================================================
 * Modul 1 — Ruang Sampel & Skala Kejadian (world 1600 × 1000).
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };
const GREEN: MarkStyle = { fill: '#dcfce7', stroke: '#16a34a', text: '#14532d' };
const PICK: MarkStyle = { fill: '#e0e7ff', stroke: '#4f46e5', text: '#312e81' };
const DIM: MarkStyle = { fill: '#f8fafc', stroke: '#e2e8f0', text: '#94a3b8' };

export const RuangScene: React.FC = () => {
  const sub = useRuang((s) => s.sub);
  return <Stage world={WORLD}>{sub === '1a' ? <SubLab1A /> : <SubLab1B />}</Stage>;
};

/* ------------------------------------------------------------------- 1A --- */

const SubLab1A: React.FC = () => {
  const cfg = useDevice((s) => s.cfg);
  const view = useUi((s) => s.sampleView);
  const { outcome, nonce, flashId } = useRuang((s) => s);
  const S = sampleSpace(cfg);
  const st = stages(cfg);
  const rule = st.length > 1 ? `${st.map((x, i) => (cfg.kind === 'kelereng' && !cfg.kelereng.replace && i > 0 ? Math.max(0, x.length - i) : x.length)).join(' × ')} = ${S.length}` : `${S.length}`;
  return (
    <g>
      <Card x={30} y={30} w={560} h={940} title="Meja Percobaan" subtitle={deviceTitle(cfg)}>
        <ExperimentView cfg={cfg} outcome={outcome} nonce={nonce} x={50} y={130} w={520} h={540} onSettled={settle} />
        <g>
          <rect x={60} y={720} width={500} height={110} rx={20} fill="#eef2ff" />
          <text x={310} y={760} textAnchor="middle" fontSize={22} fontWeight={700} fill="#4338ca">
            Banyak titik sampel
          </text>
          <text x={310} y={805} textAnchor="middle" fontSize={34} fontWeight={800} fill="#1e1b4b">
            n(S) = {rule}
          </text>
        </g>
        <text x={310} y={880} textAnchor="middle" fontSize={19} fill="#64748b">
          Klik titik sampel di ruang sampel untuk
        </text>
        <text x={310} y={906} textAnchor="middle" fontSize={19} fill="#64748b">
          melihat keadaan {DEVICE_LABEL[cfg.kind].toLowerCase()} tersebut.
        </text>
      </Card>
      <Card x={620} y={30} w={950} h={940} title="Ruang Sampel S" subtitle={view === 'himpunan' ? 'Daftar himpunan' : view === 'tabel' ? 'Tabel silang' : 'Diagram pohon'} accent="#0ea5e9">
        <SampleSpaceView
          cfg={cfg}
          view={view}
          x={650}
          y={130}
          w={890}
          h={810}
          flashId={flashId}
          mark={(o: Outcome) => (outcome && o.id === outcome.id ? PICK : null)}
          onPick={pickOutcome}
        />
      </Card>
    </g>
  );
};

/* ------------------------------------------------------------------- 1B --- */

const ZONES = [
  { at: 0, label: 'Mustahil', sub: '0 · 0%', color: '#e11d48' },
  { at: 0.25, label: 'Sangat Kecil', sub: '', color: '#f97316' },
  { at: 0.5, label: 'Seimbang', sub: '0,5 · 50%', color: '#64748b' },
  { at: 0.75, label: 'Sangat Besar', sub: '', color: '#0d9488' },
  { at: 1, label: 'Pasti', sub: '1 · 100%', color: '#16a34a' },
];

const ProbabilityLine: React.FC<{ p: number; text: string; word: string }> = ({ p, text, word }) => {
  const x0 = 130;
  const x1 = 1470;
  const yL = 228;
  const shown = useRef(p);
  const g = useRef<SVGGElement>(null);
  useFrame((dt) => {
    const k = 1 - Math.exp(-dt * 7);
    shown.current += (p - shown.current) * k;
    g.current?.setAttribute('transform', `translate(${x0 + (x1 - x0) * shown.current} 0)`);
  });
  return (
    <g>
      <defs>
        <linearGradient id="pl-grad" x1="0" x2="1">
          <stop offset="0" stopColor="#fda4af" />
          <stop offset="0.5" stopColor="#cbd5e1" />
          <stop offset="1" stopColor="#86efac" />
        </linearGradient>
      </defs>
      <rect x={x0} y={yL - 9} width={x1 - x0} height={18} rx={9} fill="url(#pl-grad)" />
      {ZONES.map((z) => {
        const x = x0 + (x1 - x0) * z.at;
        return (
          <g key={z.label}>
            <line x1={x} y1={yL - 22} x2={x} y2={yL + 22} stroke={z.color} strokeWidth={4} strokeLinecap="round" />
            <text x={x} y={yL + 48} textAnchor="middle" fontSize={22} fontWeight={800} fill={z.color}>
              {z.label}
            </text>
            {z.sub && (
              <text x={x} y={yL + 72} textAnchor="middle" fontSize={18} fontWeight={600} fill="#64748b">
                {z.sub}
              </text>
            )}
          </g>
        );
      })}
      <g ref={g} transform={`translate(${x0 + (x1 - x0) * p} 0)`}>
        <path d={`M 0 ${yL - 14} l -16 -26 h 32 Z`} fill="#0f172a" />
        <rect x={-120} y={yL - 100} width={240} height={60} rx={16} fill="#0f172a" />
        <text x={0} y={yL - 79} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={800} fill="#ffffff">
          P(A) = {text}
        </text>
        <text x={0} y={yL - 55} textAnchor="middle" dominantBaseline="middle" fontSize={16} fontWeight={600} fill="#cbd5e1">
          {word}
        </text>
      </g>
    </g>
  );
};

const SubLab1B: React.FC = () => {
  const cfg = useDevice((s) => s.cfg);
  const spec = useDevice((s) => s.eventA);
  const view = useUi((s) => s.sampleView);
  const fmt = useUi((s) => s.probFormat);
  const { outcome, nonce, flashId, lastHit } = useRuang((s) => s);
  const S = sampleSpace(cfg);
  const ev = buildEvent(cfg, spec);
  const A = eventOutcomes(S, ev);
  const p = S.length ? A.length / S.length : 0;
  const lk = likelihood(p);
  const inA = new Set(A.map((o) => o.id));
  const sectorHl = cfg.kind === 'spinner' ? S.filter((o) => inA.has(o.id)).map((o) => Number(o.parts[0].v)) : undefined;
  const verdict = A.length === 0 ? 'n(A) = 0  →  kejadian MUSTAHIL' : A.length === S.length ? 'n(A) = n(S)  →  kejadian PASTI' : `0 < n(A) < n(S)  →  ${LIKELIHOOD_LABEL[lk].toUpperCase()}`;
  return (
    <g>
      <Card x={30} y={30} w={1540} h={300} title="Skala Kemungkinan" subtitle={`A = “${ev.label}”`} accent="#16a34a">
        <ProbabilityLine p={p} text={probText(A.length, S.length, fmt)} word={LIKELIHOOD_LABEL[lk]} />
      </Card>
      <Card x={30} y={360} w={1050} h={610} title="Ruang Sampel S" subtitle={`Titik sampel A menyala hijau · n(A) = ${A.length} dari n(S) = ${S.length}`} accent="#0ea5e9">
        <SampleSpaceView cfg={cfg} view={view} x={60} y={460} w={990} h={490} flashId={flashId} mark={(o) => (inA.has(o.id) ? GREEN : DIM)} />
      </Card>
      <Card x={1110} y={360} w={460} h={610} title="Uji Kejadian" subtitle={deviceTitle(cfg)} accent="#f59e0b">
        <ExperimentView cfg={cfg} outcome={outcome} nonce={nonce} x={1130} y={450} w={420} h={330} highlightSectors={sectorHl} onSettled={settle} caption={false} />
        <rect x={1135} y={800} width={410} height={70} rx={18} fill={A.length === 0 ? '#ffe4e6' : A.length === S.length ? '#dcfce7' : '#f1f5f9'} />
        <text x={1340} y={836} textAnchor="middle" dominantBaseline="middle" fontSize={20} fontWeight={800} fill={A.length === 0 ? '#be123c' : A.length === S.length ? '#15803d' : '#334155'}>
          {verdict}
        </text>
        {outcome && lastHit !== null ? (
          <g>
            <text x={1340} y={905} textAnchor="middle" fontSize={21} fontWeight={700} fill="#0f172a">
              Hasil {outcome.label} {lastHit ? '∈ A' : '∉ A'}
            </text>
            <text x={1340} y={938} textAnchor="middle" fontSize={20} fontWeight={800} fill={lastHit ? '#16a34a' : '#e11d48'}>
              {lastHit ? 'Kejadian A terjadi' : 'Kejadian A tidak terjadi'}
            </text>
          </g>
        ) : (
          <text x={1340} y={920} textAnchor="middle" fontSize={19} fill="#64748b">
            Tekan “Lempar 1×” untuk menguji A.
          </text>
        )}
      </Card>
    </g>
  );
};
