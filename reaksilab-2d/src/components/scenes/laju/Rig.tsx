import React, { useMemo } from 'react';
import { ArtLayer, ArtMask, artMap, getManifest, getSheet } from '../../canvas/art';
import { Vessel } from '../../kit/Vessel';
import { BenchShadow } from '../../kit/LabBench';
import { useUi } from '../../../store/uiStore';
import {
  BEAKER_COLOR,
  beakerKey,
  select,
  setTemperature,
  setupOf,
  useLaju,
  type BeakerId,
} from '../../../store/lajuStore';
import { SYRINGE_ML, TARGET_ML, beakerResult, fmt, progress, rateAt, reactionOf, volumeAt } from '../../../science/laju';
import { FLASK_W, SYR_PX_PER_ML, SYR_ZERO_PX, mirrorX, rigGeom, type RigGeom } from './geom';

/* ============================================================================
 * One fair-test rig standing on the worktop: erlenmeyer (shared Nano Banana
 * glass) on a hot plate, rubber stopper with a delivery tube to a horizontal
 * gas syringe (set m4-spuit, plunger layer slides with the gas volume) held
 * by the clamp of a retort stand (m4-meja/statif_klem), and a small vial
 * hanging inside the flask that holds the solid until "Mulai Reaksi
 * Bersamaan" tips it over. Wadah B is the mirror image (syringe points left).
 * ========================================================================== */

export function sheetHref(set: string, id: string): string | null {
  const it = getSheet(set)?.items[id];
  return it ? `${import.meta.env.BASE_URL}assets/layers/${set}/${it.file}` : null;
}

function sheetSize(set: string, id: string, size: number): { w: number; h: number } {
  const it = getSheet(set)?.items[id];
  if (!it) return { w: size, h: size };
  const k = size / Math.max(it.w, it.h);
  return { w: it.w * k, h: it.h * k };
}

/** sheet sprite with its BOTTOM centre at (cx, by) */
const Sprite: React.FC<{ set: string; id: string; cx: number; by: number; size: number; opacity?: number; transform?: string }> = ({ set, id, cx, by, size, opacity, transform }) => {
  const href = sheetHref(set, id);
  if (!href) return null;
  const { w, h } = sheetSize(set, id, size);
  return <image href={href} x={cx - w / 2} y={by - h} width={w} height={h} opacity={opacity} transform={transform} preserveAspectRatio="none" />;
};

const SOLID_ID = { bongkahan: 'marmer_bongkahan', kepingan: 'marmer_kepingan', serbuk_halus: 'marmer_serbuk' } as const;
const SOLID_SIZE = { bongkahan: 43, kepingan: 53, serbuk_halus: 60 } as const;

const ease = (u: number) => u * u;
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

export const Rig: React.FC<{ id: BeakerId }> = ({ id }) => {
  const g = useMemo(() => rigGeom(id), [id]);
  const s = useLaju((st) => st);
  const colorLabels = useUi((u) => u.colorLabels);
  const b = s[beakerKey(id)];
  const factor = s.independent_variable;
  const reaction = reactionOf(factor);
  const setup = setupOf(s, id);
  const res = beakerResult(reaction, setup);
  const live = s.phase === 'running' || s.phase === 'done';
  const t = live ? s.t : 0;
  const V = live ? volumeAt(t, res.k, res.pmax) : 0;
  const p = live ? progress(t, res.k) : 0;
  const rate = s.phase === 'running' ? rateAt(t, res.k, res.pmax) : 0;
  const drop = s.phase === 'staging' ? 0 : s.drop;
  const fallen = drop > 0.3;
  const selected = s.selected && 'id' in s.selected && s.selected.id === id ? s.selected.kind : null;

  // what sits in the vial / falls into the flask
  const isH2O2 = reaction === 'h2o2';
  const solidId = isH2O2 ? (b.catalyst === 'MnO2' ? 'mno2' : b.catalyst === 'KI' ? 'ki' : null) : b.form ? SOLID_ID[b.form] : null;
  const solidSize = isH2O2 ? (b.catalyst === 'MnO2' ? 50 : 45) : b.form ? SOLID_SIZE[b.form] : 43;
  const hasLiquid = isH2O2 ? b.h2o2 : b.hcl_concentration_m !== null;

  // vial tilt and solid fall
  const tilt = clamp01(drop / 0.35) * 128;
  const fallU = ease(clamp01((drop - 0.3) / 0.7));
  const vialCx = g.vial.x + g.vial.w / 2;
  const inVialBy = g.vial.y + g.vial.h - 5;
  const restBy = g.bottom + 2;
  // the marble is used up; a catalyst stays (KI dissolves but is not used up)
  const shrink = isH2O2 ? 1 : Math.cbrt(Math.max(0, 1 - p));
  const solidOpacity = isH2O2 && b.catalyst === 'KI' && live ? clamp01(1 - t / 4) : !isH2O2 && p > 0.97 ? clamp01((1 - p) / 0.03) : 1;

  // liquid look
  const kiTint = isH2O2 && b.catalyst === 'KI' && live ? clamp01(p * 1.4) : 0;
  const liquidColor = isH2O2 ? (kiTint > 0 ? mix('#e0f2fe', '#fbbf24', kiTint * 0.7) : '#e0f2fe') : '#e0f2fe';
  const cloudy = !isH2O2 && b.form === 'serbuk_halus' && fallen ? 0.55 * (1 - p) : isH2O2 && b.catalyst === 'MnO2' && fallen ? 0.25 : 0;
  const bubbles = Math.min(46, rate * (isH2O2 ? 7 : 6));
  const foam = isH2O2 ? clamp01(rate / 3.2) : 0;

  const T = b.temperature_c;
  const heat = clamp01((T - 25) / 45);
  const tempEditable = s.phase === 'staging';

  return (
    <g>
      <BenchShadow cx={g.neckX} y={g.hot.y + g.hot.h - 4} w={g.hot.w * 0.96} />
      {/* hot plate (temperature control) */}
      <g onClick={() => select({ kind: 'hotplate', id })} style={{ cursor: 'pointer' }}>
        {sheetHref('m4-bahan', 'hotplate') && <image href={sheetHref('m4-bahan', 'hotplate')!} x={g.hot.x} y={g.hot.y} width={g.hot.w} height={g.hot.h} preserveAspectRatio="none" />}
        {heat > 0 && <ellipse cx={g.neckX} cy={g.hot.y + 26 * g.hot.s} rx={g.hot.w * 0.4} ry={8} fill="#f97316" opacity={0.18 + heat * 0.45} />}
        {/* LCD readout */}
        <rect x={g.hot.x + 80 * g.hot.s} y={g.hot.y + 249 * g.hot.s} width={176 * g.hot.s} height={56 * g.hot.s} rx={4} fill="#0f172a" />
        <text x={g.hot.x + 168 * g.hot.s} y={g.hot.y + 279 * g.hot.s} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={800} fill={T > 25 ? '#fdba74' : T < 25 ? '#7dd3fc' : '#86efac'} className="font-mono-tech">
          {Math.round(T)} °C
        </text>
        {/* knob pointer */}
        <line
          x1={g.hot.x + 380 * g.hot.s}
          y1={g.hot.y + 277 * g.hot.s}
          x2={g.hot.x + 380 * g.hot.s + Math.cos(((-220 + (T - 20) * 5.2) * Math.PI) / 180) * 11}
          y2={g.hot.y + 277 * g.hot.s + Math.sin(((-220 + (T - 20) * 5.2) * Math.PI) / 180) * 11}
          stroke="#ea580c"
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      </g>
      {tempEditable && <TempButtons g={g} id={id} T={T} />}
      {heat > 0.05 && <HeatWaves g={g} heat={heat} />}

      {/* the flask with its contents */}
      <Vessel
        kind="erlenmeyer"
        x={g.x}
        y={g.y}
        w={FLASK_W}
        level={hasLiquid ? 0.22 : 0}
        color={liquidColor}
        opacity={0.5}
        cloudy={cloudy}
        bubbles={bubbles}
        onClick={() => select({ kind: 'beaker', id })}
      >
        {/* thread + vial */}
        <g transform={`rotate(${tilt} ${vialCx} ${g.vial.y})`}>
          <line x1={vialCx} y1={g.stopperBottom - 2} x2={vialCx} y2={g.vial.y + 3} stroke="#475569" strokeWidth={1.4} />
          {solidId && !fallen && <Sprite set="m4-bahan" id={solidId} cx={vialCx} by={inVialBy} size={17} />}
          {sheetHref('m4-bahan', 'vial') && <image href={sheetHref('m4-bahan', 'vial')!} x={g.vial.x} y={g.vial.y} width={g.vial.w} height={g.vial.h} preserveAspectRatio="none" opacity={0.95} />}
        </g>
        {/* falling / resting solid */}
        {solidId && fallen && (
          <g>
            {fallU < 1 ? (
              <Sprite set="m4-bahan" id={solidId} cx={vialCx + (g.neckX - vialCx) * fallU} by={inVialBy + (restBy - inVialBy) * fallU} size={17 + (solidSize - 17) * fallU} />
            ) : (
              <g opacity={solidOpacity}>
                <Sprite set="m4-bahan" id={solidId} cx={g.neckX} by={restBy} size={solidSize * Math.max(0.12, shrink)} />
              </g>
            )}
          </g>
        )}
        {/* foam of O2 on the surface */}
        {foam > 0.02 && <Foam g={g} amount={foam} />}
      </Vessel>

      {/* stopper + glass tube */}
      {sheetHref('m4-bahan', 'sumbat') && <image href={sheetHref('m4-bahan', 'sumbat')!} x={g.stopper.x} y={g.stopper.y} width={g.stopper.w} height={g.stopper.h} preserveAspectRatio="none" />}

      {/* rubber tubing from the delivery tube to the syringe nozzle, then the syringe */}
      <Tubing g={g} />
      <GasSyringe g={g} volume={V} gas={isH2O2 ? 'O2' : 'CO2'} onClick={() => select({ kind: 'syringe', id })} highlight={selected === 'syringe'} />

      {/* beaker badge */}
      <g onClick={() => select({ kind: 'beaker', id })} style={{ cursor: 'pointer' }}>
        <circle cx={g.neckX - g.dir * 50} cy={g.y + 52} r={19} fill={BEAKER_COLOR[id]} stroke="#fff" strokeWidth={3} filter="url(#soft-shadow)" />
        <text x={g.neckX - g.dir * 50} y={g.y + 53} textAnchor="middle" dominantBaseline="middle" fontSize={21} fontWeight={900} fill="#fff">
          {id.toUpperCase()}
        </text>
      </g>
      {selected === 'beaker' && <rect x={g.x + 6} y={g.y - 8} width={FLASK_W - 12} height={g.hot.y - g.y + 30} rx={18} fill="none" stroke={BEAKER_COLOR[id]} strokeWidth={3} strokeDasharray="8 6" />}
      {selected === 'hotplate' && <rect x={g.hot.x - 4} y={g.hot.y + 20} width={g.hot.w + 8} height={g.hot.h - 18} rx={14} fill="none" stroke={BEAKER_COLOR[id]} strokeWidth={3} strokeDasharray="8 6" />}

      {/* colour labels for the liquid */}
      {colorLabels && hasLiquid && (
        <g pointerEvents="none">
          <rect x={g.neckX - 78} y={g.hot.y + g.hot.h + 4} width={156} height={24} rx={12} fill="#ffffff" stroke="#94a3b8" opacity={0.95} />
          <text x={g.neckX} y={g.hot.y + g.hot.h + 17} textAnchor="middle" dominantBaseline="middle" fontSize={14} fontWeight={800} fill="#334155">
            {isH2O2 && kiTint > 0.2 ? 'kuning kecokelatan' : cloudy > 0.15 ? 'keruh putih' : 'bening (tak berwarna)'}
          </text>
        </g>
      )}
    </g>
  );
};

const TempButtons: React.FC<{ g: RigGeom; id: BeakerId; T: number }> = ({ g, id, T }) => {
  const y = g.hot.y + 277 * g.hot.s;
  const btn = (dx: number, label: string, dT: number) => (
    <g
      transform={`translate(${g.hot.x + dx} ${y})`}
      style={{ cursor: 'pointer' }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        setTemperature(id, T + dT);
        select({ kind: 'hotplate', id });
      }}
    >
      <circle r={14} fill="#fff" stroke="#94a3b8" strokeWidth={2} filter="url(#soft-shadow)" />
      <text y={1} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={800} fill="#334155">
        {label}
      </text>
    </g>
  );
  return (
    <g>
      {btn(-18, '−', -5)}
      {btn(g.hot.w + 18, '+', 5)}
    </g>
  );
};

const HeatWaves: React.FC<{ g: RigGeom; heat: number }> = ({ g, heat }) => (
  <g opacity={0.25 + heat * 0.5} pointerEvents="none">
    {[-g.hot.w * 0.45, g.hot.w * 0.45].map((dx, i) => (
      <path
        key={i}
        d={`M ${g.neckX + dx} ${g.hot.y + 10} q 8 -14 0 -28 q -8 -14 0 -28 q 8 -14 0 -28`}
        fill="none"
        stroke="#f97316"
        strokeWidth={3}
        strokeLinecap="round"
      >
        <animateTransform attributeName="transform" type="translate" values="0 6; 0 -6; 0 6" dur="1.6s" repeatCount="indefinite" />
      </path>
    ))}
  </g>
);

const Foam: React.FC<{ g: RigGeom; amount: number }> = ({ g, amount }) => {
  const hw = 54;
  const n = 14;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const u = i / (n - 1);
        const r = 6 + ((i * 37) % 8) * amount;
        return <circle key={i} cx={g.neckX - hw + u * hw * 2} cy={g.surface - r * 0.5 - (i % 3) * 5 * amount} r={r} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1} opacity={0.4 + amount * 0.55} />;
      })}
    </g>
  );
};

/* ------------------------------------------------------- gas syringe --- */

/** rubber tubing: up out of the delivery tube, over and into the nozzle */
const Tubing: React.FC<{ g: RigGeom }> = ({ g }) => {
  const t = g.tubeTop;
  const n = g.nozzle;
  const d = `M ${t.x} ${t.y + 6} C ${t.x} ${t.y - 46}, ${n.x - g.dir * 40} ${n.y - 6}, ${n.x + g.dir * 6} ${n.y}`;
  return (
    <g pointerEvents="none">
      <path d={d} fill="none" stroke="#1e293b" strokeWidth={8.5} strokeLinecap="round" />
      <path d={d} fill="none" stroke="#f59e0b" strokeWidth={4.8} strokeLinecap="round" />
    </g>
  );
};

/** retort stand whose clamp holds the syringe barrel (drawn behind the syringe) */
export const RigStand: React.FC<{ id: BeakerId }> = ({ id }) => {
  const g = useMemo(() => rigGeom(id), [id]);
  const href = sheetHref('m4-meja', 'statif_klem');
  if (!href) return null;
  const st = g.stand;
  const baseCx = mirrorX(g, st.x + 192 * st.k);
  return (
    <g pointerEvents="none">
      <BenchShadow cx={baseCx} y={st.bottom} w={st.w * 0.95} />
      <g transform={g.dir === 1 ? undefined : `translate(${2 * g.nozzle.x} 0) scale(-1 1)`}>
        <defs>
          {/* the rod ends a little above the boss-head (keeps the wall monitor free) */}
          <clipPath id={`stand-clip-${id}`}>
            <rect x={st.x - 10} y={st.y + 118 * st.k} width={st.w + 20} height={st.h} />
          </clipPath>
        </defs>
        <image href={href} x={st.x} y={st.y} width={st.w} height={st.h} preserveAspectRatio="none" clipPath={`url(#stand-clip-${id})`} />
        {/* rounded rod top */}
        <rect x={st.x + 295 * st.k} y={st.y + 112 * st.k} width={23 * st.k} height={14 * st.k} rx={11 * st.k} fill="#cbd5e1" stroke="#1e293b" strokeWidth={1.6} />
      </g>
    </g>
  );
};

export const GasSyringe: React.FC<{ g: RigGeom; volume: number; gas: 'CO2' | 'O2'; onClick?: () => void; highlight?: boolean }> = ({ g, volume, gas, onClick, highlight }) => {
  const m = getManifest('m4-spuit');
  const a = useMemo(() => (m ? artMap(m, g.syr.x, g.syr.y, g.syr.w) : null), [m, g.syr.x, g.syr.y, g.syr.w]);
  const maskId = `spuit-${g.id}`;
  if (!a) return null;
  const V = Math.min(SYRINGE_ML, volume);
  const shift = V * SYR_PX_PER_ML * a.s;
  const bore = a.box(a.layer('rongga'));
  const headLeft = a.x(236) + shift;
  const mx = (x: number) => mirrorX(g, x);
  const readX = mx(a.x(SYR_ZERO_PX + V * SYR_PX_PER_ML));
  const barrelTop = a.y(190);
  const mirror = g.dir === 1 ? undefined : `translate(${2 * g.nozzle.x} 0) scale(-1 1)`;
  const tick = (ml: number) => mx(a.x(SYR_ZERO_PX + ml * SYR_PX_PER_ML));
  return (
    <g onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined}>
      <g transform={mirror}>
        <defs>
          <ArtMask a={a} id="rongga" maskId={maskId} />
        </defs>
        <g mask={`url(#${maskId})`}>
          <rect x={bore.x} y={bore.y} width={Math.max(0, headLeft - bore.x)} height={bore.height} fill={gas === 'CO2' ? '#bae6fd' : '#c7d2fe'} opacity={0.55} />
        </g>
        <ArtLayer a={a} id="piston" transform={`translate(${shift} 0)`} />
        <ArtLayer a={a} id="barel" />
        {/* 50 mL mark */}
        <line x1={a.x(SYR_ZERO_PX + TARGET_ML * SYR_PX_PER_ML)} x2={a.x(SYR_ZERO_PX + TARGET_ML * SYR_PX_PER_ML)} y1={barrelTop} y2={a.y(410)} stroke="#16a34a" strokeWidth={1.6} strokeDasharray="4 3" opacity={0.8} />
        {/* reading edge */}
        <line x1={a.x(SYR_ZERO_PX + V * SYR_PX_PER_ML)} x2={a.x(SYR_ZERO_PX + V * SYR_PX_PER_ML)} y1={a.y(200)} y2={a.y(400)} stroke="#dc2626" strokeWidth={1.6} opacity={volume > 0 ? 0.9 : 0} />
      </g>
      {/* scale numbers every 20 mL (never mirrored) */}
      {Array.from({ length: 5 }, (_, i) => (
        <text key={i} x={tick(i * 20)} y={barrelTop - 6} textAnchor="middle" fontSize={14} fontWeight={800} fill="#334155">
          {i * 20}
        </text>
      ))}
      <text x={tick(80) + g.dir * 18} y={barrelTop - 6} textAnchor={g.dir === 1 ? 'start' : 'end'} fontSize={13} fontWeight={700} fill="#64748b">
        mL
      </text>
      {/* value under the reading edge */}
      <g transform={`translate(${readX} ${a.y(424)})`}>
        <rect x={-40} y={0} width={80} height={25} rx={8} fill="#0f172a" />
        <text x={0} y={13.5} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={800} fill="#fff" className="font-mono-tech">
          {fmt(volume, 1)} mL
        </text>
      </g>
      {highlight && (
        <rect
          x={Math.min(mx(a.x(40)), mx(a.x(1360) + shift))}
          y={a.y(130)}
          width={(1320 * a.s + shift)}
          height={350 * a.s}
          rx={14}
          fill="none"
          stroke="#7c3aed"
          strokeWidth={3}
          strokeDasharray="8 6"
        />
      )}
    </g>
  );
};

/** mix two hex colours */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a);
  const B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
