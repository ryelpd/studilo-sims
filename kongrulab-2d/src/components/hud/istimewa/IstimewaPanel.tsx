import React, { useState } from 'react';
import { Columns3, Copy, FlipHorizontal2, Magnet, Network, RotateCw, Undo2 } from 'lucide-react';
import { QUAD_LABEL, QuadProps, fmtDeg, fmtLen } from '../../../math/geom';
import { PROP_ROWS, PropGroup, SHAPES, TRAP_TYPES, propertyRecord, sepihakPairs } from '../../../math/istimewa';
import {
  Probes,
  resetActiveShape,
  selectShape,
  setIstimewa,
  startAnim,
  toggleOverlay,
  toggleProbe,
  useActiveShape,
  useIstimewa,
} from '../../../store/istimewaStore';
import { DockButton, Section, StatusBadge } from '../ui';
import { ValueCell } from './CompareMatrix';
import { MiniShape } from './MiniShape';

/* ============================================================================
 * Modul 4 — Segi Empat Istimewa: inspector (live property checklist), bottom
 * dock (symmetry tests, hierarchy tree, comparison) and the shape picker.
 * ========================================================================== */

const NAMES = ['A', 'B', 'C', 'D'];
const SIDE_NAMES = ['AB', 'BC', 'CD', 'DA'];

const PROBES: Array<{ k: keyof Probes; label: string; color: string }> = [
  { k: 'sisi', label: 'Sisi', color: '#0f172a' },
  { k: 'sudut', label: 'Sudut', color: '#e11d48' },
  { k: 'diagonal', label: 'Diagonal', color: '#7c3aed' },
  { k: 'simetri', label: 'Simetri', color: '#db2777' },
];

const Checklist: React.FC<{ group: PropGroup; props: QuadProps }> = ({ group, props }) => (
  <ul className="mt-2 space-y-1">
    {PROP_ROWS.filter((r) => r.group === group).map((r) => {
      const v = r.eval(props);
      return (
        <li key={r.id} className={`flex items-center justify-between gap-2 text-xs ${v.v === 'tidak' ? 'text-slate-400' : 'text-slate-700'}`}>
          <span className="font-medium">{r.label}</span>
          <ValueCell v={v} compact />
        </li>
      );
    })}
  </ul>
);

const Measure: React.FC<{ label: string; value: string; tone?: string }> = ({ label, value, tone }) => (
  <div className="flex items-baseline justify-between rounded-lg bg-slate-50 px-2 py-1">
    <span className="text-[11px] font-semibold italic text-slate-500">{label}</span>
    <span className="text-xs font-bold tabular-nums" style={{ color: tone ?? '#0f172a' }}>
      {value}
    </span>
  </div>
);

export const IstimewaPanel: React.FC = () => {
  const { key, props } = useActiveShape();
  const shape = useIstimewa((s) => s.shape);
  const trap = useIstimewa((s) => s.trap);
  const probes = useIstimewa((s) => s.probes);
  const snap = useIstimewa((s) => s.snap);
  const [copied, setCopied] = useState(false);
  const same = props.kind === key;
  const d = props.diagonals;
  const sumAngles = props.angles.reduce((s, a) => s + a, 0);

  const copyJson = () => {
    const rec = propertyRecord(props.kind.replace(/-/g, '_'), props);
    navigator.clipboard
      ?.writeText(JSON.stringify({ special_quadrilateral_properties: rec }, null, 2))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => {});
  };

  return (
    <div className="space-y-2.5">
      <Section title="Bangun Aktif" accent="#2563eb">
        <div className="flex items-center gap-2.5">
          <MiniShape kind={key} w={44} h={30} color="#2563eb" fill="rgba(37,99,235,0.12)" />
          <div className="min-w-0">
            <div className="text-base font-bold leading-tight text-slate-900">{QUAD_LABEL[key]}</div>
            <div className="mt-1">
              {same ? (
                <StatusBadge tone="info">Ciri terjaga saat diseret</StatusBadge>
              ) : (
                <StatusBadge tone="warn">Kini juga: {QUAD_LABEL[props.kind]}</StatusBadge>
              )}
            </div>
          </div>
        </div>
        {shape === 'trapesium' && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {TRAP_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectShape('trapesium', t.id)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                  trap === t.id ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-[11px] leading-snug text-slate-500">
          Seret titik sudut — titik di seberangnya tetap diam dan bangun tetap {QUAD_LABEL[key].toLowerCase()}. Seret bidangnya untuk menggeser.
        </p>
        <div className="mt-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIstimewa({ snap: !snap })}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
              snap ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
            title="Bulatkan panjang ke 0,5 cm dan sudut ke 1°"
          >
            <Magnet className="h-3.5 w-3.5" /> Snap {snap ? 'aktif' : 'mati'}
          </button>
          <button
            type="button"
            onClick={resetActiveShape}
            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            <Undo2 className="h-3.5 w-3.5" /> Bentuk awal
          </button>
        </div>
      </Section>

      <Section title="Probe Ciri">
        <div className="grid grid-cols-4 gap-1.5">
          {PROBES.map((p) => (
            <button
              key={p.k}
              type="button"
              onClick={() => toggleProbe(p.k)}
              aria-pressed={probes[p.k]}
              className={`rounded-xl px-1 py-1.5 text-xs font-semibold transition ${
                probes[p.k] ? 'text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              style={probes[p.k] ? { background: p.color } : undefined}
            >
              {p.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Sisi">
        <div className="grid grid-cols-2 gap-1">
          {props.sides.map((s, i) => (
            <Measure key={i} label={SIDE_NAMES[i]} value={fmtLen(s)} />
          ))}
        </div>
        <Checklist group="Sisi" props={props} />
      </Section>

      <Section title="Sudut">
        <div className="grid grid-cols-2 gap-1">
          {props.angles.map((a, i) => (
            <Measure key={i} label={`∠${NAMES[i]}`} value={fmtDeg(a)} tone={props.rightAngles[i] ? '#16a34a' : undefined} />
          ))}
        </div>
        <Checklist group="Sudut" props={props} />
        {sepihakPairs(props).length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {sepihakPairs(props).map(({ i, j, sum }) => (
              <span key={`${i}${j}`} className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200">
                ∠{NAMES[i]} + ∠{NAMES[j]} = {fmtDeg(sum)}
              </span>
            ))}
          </div>
        )}
        <p className="mt-1.5 text-[11px] text-slate-500">Jumlah keempat sudut = {fmtDeg(sumAngles)}</p>
      </Section>

      <Section title="Diagonal" accent="#7c3aed">
        <div className="grid grid-cols-2 gap-1">
          <Measure label="AC" value={fmtLen(d.ac)} tone="#7c3aed" />
          <Measure label="BD" value={fmtLen(d.bd)} tone="#ea580c" />
          {d.pieces && (
            <>
              <Measure label="AO · OC" value={`${fmtLen(d.pieces[0]).replace(' cm', '')} · ${fmtLen(d.pieces[1])}`} tone="#7c3aed" />
              <Measure label="BO · OD" value={`${fmtLen(d.pieces[2]).replace(' cm', '')} · ${fmtLen(d.pieces[3])}`} tone="#ea580c" />
            </>
          )}
          {d.angle !== null && <Measure label="∠AOB" value={fmtDeg(d.angle)} tone={d.perpendicular ? '#16a34a' : undefined} />}
        </div>
        <Checklist group="Diagonal" props={props} />
      </Section>

      <Section title="Simetri" accent="#db2777">
        <div className="grid grid-cols-2 gap-1">
          <Measure label="Simetri lipat" value={`${props.foldSymmetry}`} tone="#db2777" />
          <Measure label="Simetri putar" value={props.rotationalSymmetry > 1 ? `orde ${props.rotationalSymmetry}` : 'tidak ada'} tone="#7c3aed" />
        </div>
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={() => startAnim('lipat')}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-pink-50 px-2 py-1.5 text-xs font-semibold text-pink-700 ring-1 ring-pink-200 hover:bg-pink-100"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" /> Uji lipat
          </button>
          <button
            type="button"
            onClick={() => startAnim('putar')}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-violet-50 px-2 py-1.5 text-xs font-semibold text-violet-700 ring-1 ring-violet-200 hover:bg-violet-100"
          >
            <RotateCw className="h-3.5 w-3.5" /> Uji putar
          </button>
        </div>
      </Section>

      <button
        type="button"
        onClick={copyJson}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        title="Salin ciri bangun saat ini dalam format JSON"
      >
        <Copy className="h-3.5 w-3.5" /> {copied ? 'Tersalin!' : 'Salin data ciri (JSON)'}
      </button>
    </div>
  );
};

/** Contextual actions in the bottom dock. */
export const IstimewaDock: React.FC = () => {
  const anim = useIstimewa((s) => s.anim);
  const overlay = useIstimewa((s) => s.overlay);
  return (
    <>
      <DockButton active={anim?.kind === 'lipat'} onClick={() => startAnim('lipat')} title="Lipat bangun pada setiap sumbu simetri">
        <FlipHorizontal2 className="h-4 w-4" /> Uji Simetri Lipat
      </DockButton>
      <DockButton active={anim?.kind === 'putar'} onClick={() => startAnim('putar')} title="Putar bangun 0° → 360° di atas bingkainya">
        <RotateCw className="h-4 w-4" /> Simetri Putar
      </DockButton>
      <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" />
      <DockButton active={overlay === 'pohon'} onClick={() => toggleOverlay('pohon')}>
        <Network className="h-4 w-4" /> {overlay === 'pohon' ? 'Tutup Pohon Hierarki' : 'Buka Pohon Hierarki'}
      </DockButton>
      <DockButton active={overlay === 'banding'} onClick={() => toggleOverlay('banding')}>
        <Columns3 className="h-4 w-4" /> Bandingkan
      </DockButton>
      <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" />
      <DockButton onClick={resetActiveShape} title="Kembalikan bangun ke bentuk awal">
        <Undo2 className="h-4 w-4" /> Bentuk Awal
      </DockButton>
    </>
  );
};

/** Active-shape picker shown under the module pill. */
export const IstimewaNav: React.FC = () => {
  const shape = useIstimewa((s) => s.shape);
  const trap = useIstimewa((s) => s.trap);
  return (
    <div className="frosted-hud flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl p-1">
      {SHAPES.map((s) => {
        const on = shape === s.id;
        const icon = s.id === 'trapesium' ? (trap === 'sama-kaki' ? 'trapesium-sama-kaki' : trap === 'siku-siku' ? 'trapesium-siku-siku' : 'trapesium') : s.id;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => selectShape(s.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl py-1 pl-1.5 pr-2.5 text-xs font-semibold transition ${
              on ? 'bg-blue-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MiniShape kind={icon} w={22} h={15} />
            {s.label}
          </button>
        );
      })}
      {shape === 'trapesium' && (
        <>
          <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" />
          {TRAP_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => selectShape('trapesium', t.id)}
              className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                trap === t.id ? 'bg-sky-100 text-sky-800 ring-1 ring-sky-300' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </>
      )}
    </div>
  );
};
