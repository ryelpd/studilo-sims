import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Box,
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  EyeOff,
  Grid3X3,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BASE_SIDE_NAMES,
  BaseSides,
  ModuleId,
  PiMode,
  RealWorldScenarioId,
  SOLID_LABELS,
  SolidType,
  computeBallsInTube,
  computeConeTreat,
  computePackaging,
  computeScaleComparison,
  computeSolidMetrics,
  computeTank,
  computeTentRoof,
  formatIDR,
  formatNumID,
  formatPiMeasure,
} from '../../math/solidEngine';
import { getNets } from '../../geometry/netBuilder';
import { CameraPreset, RenderMode, useRuang } from '../../store/RuangContext';
import { KatexMath, formulaToLatex, stepToLatex } from './KatexMath';

const MODULES: { id: ModuleId; label: string; short: string }[] = [
  { id: 'anatomi', label: 'Anatomi & Istimewa', short: 'Anatomi' },
  { id: 'jaring', label: 'Jaring & Luas', short: 'Jaring & Luas' },
  { id: 'volume', label: 'Pembuktian Volume', short: 'Volume' },
  { id: 'skala', label: 'Skala & Kasus Nyata', short: 'Skala & Kasus' },
];

const SOLIDS: SolidType[] = ['kubus', 'balok', 'prisma', 'limas', 'tabung', 'kerucut', 'bola'];

const SCENARIOS: { id: RealWorldScenarioId; label: string }[] = [
  { id: 'kemasan', label: '1. Kemasan' },
  { id: 'tenda', label: '2. Tenda/Atap' },
  { id: 'tandon', label: '3. Tandon/Kaleng' },
  { id: 'eskrim', label: '4. Topi/Es Krim' },
  { id: 'bola_tabung', label: '5. Bola-Tabung' },
];

function SliderRow({
  label,
  valueText,
  min,
  max,
  step = 0.5,
  value,
  onChange,
}: {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-mono-tech font-semibold text-slate-900">{valueText}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600"
      />
    </label>
  );
}

/** Compact SVG chart comparing linear (k), surface area (k^2), and volume (k^3) growth. */
const ScaleGrowthChart: React.FC<{ k: number }> = ({ k }) => {
  const W = 270;
  const H = 96;
  const padL = 22;
  const padB = 16;
  const padT = 8;
  const padR = 10;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxY = 64; // 4^3 = 64

  const toX = (kv: number) => padL + ((kv - 0.5) / 3.5) * plotW;
  const toY = (val: number) => padT + plotH - (Math.min(maxY, val) / maxY) * plotH;

  const makeCurve = (pow: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 28; i++) {
      const kv = 0.5 + (i / 28) * 3.5;
      pts.push(`${i === 0 ? 'M' : 'L'} ${toX(kv).toFixed(1)} ${toY(Math.pow(kv, pow)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const curX = toX(k);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-slate-200 bg-white">
      <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#cbd5e1" strokeWidth={1} />
      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#cbd5e1" strokeWidth={1} />
      <path d={makeCurve(1)} fill="none" stroke="#64748b" strokeWidth={1.6} />
      <path d={makeCurve(2)} fill="none" stroke="#0284c7" strokeWidth={2} />
      <path d={makeCurve(3)} fill="none" stroke="#ea580c" strokeWidth={2.2} />
      <line x1={curX} y1={padT} x2={curX} y2={padT + plotH} stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 2" />
      <circle cx={curX} cy={toY(k)} r={3} fill="#64748b" />
      <circle cx={curX} cy={toY(k * k)} r={3.5} fill="#0284c7" />
      <circle cx={curX} cy={toY(k * k * k)} r={4} fill="#ea580c" />
      <text x={W - 6} y={16} textAnchor="end" fontSize="9" fontWeight={700} fill="#ea580c">V (k³)</text>
      <text x={W - 6} y={27} textAnchor="end" fontSize="9" fontWeight={700} fill="#0284c7">L (k²)</text>
      <text x={W - 6} y={38} textAnchor="end" fontSize="9" fontWeight={700} fill="#64748b">r/s (k)</text>
      <text x={curX} y={H - 3} textAnchor="middle" fontSize="9" fontWeight={700} fill="#0f172a">
        k={formatNumID(k, 2)}
      </text>
    </svg>
  );
};

export const RuangHud: React.FC = () => {
  const s = useRuang();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [presetName, setPresetName] = useState('');

  const metrics = useMemo(
    () => computeSolidMetrics(s.solid, s.dims, s.baseSides, s.piMode),
    [s.solid, s.dims, s.baseSides, s.piMode],
  );

  const isPoly = s.solid === 'kubus' || s.solid === 'balok' || s.solid === 'prisma' || s.solid === 'limas';
  const netPatterns = useMemo(() => {
    if (!isPoly) return [];
    return getNets(s.solid as 'kubus' | 'balok' | 'prisma' | 'limas', s.dims, s.baseSides);
  }, [isPoly, s.solid, s.dims, s.baseSides]);

  const activePattern = netPatterns.find((p) => p.id === s.netPatternId) ?? netPatterns[0];

  const scaleComp = useMemo(
    () => computeScaleComparison(s.solid, s.dims, s.baseSides, s.k, s.piMode),
    [s.solid, s.dims, s.baseSides, s.k, s.piMode],
  );

  const pkg = useMemo(
    () => computePackaging({ shape: s.pkgShape, p: s.pkgP, l: s.pkgL, t: s.pkgT, lidless: s.pkgLidless, costPerCm2: s.pkgCostPerCm2 }),
    [s.pkgShape, s.pkgP, s.pkgL, s.pkgT, s.pkgLidless, s.pkgCostPerCm2],
  );
  const tent = useMemo(
    () => computeTentRoof({ mode: s.tentMode, b: s.tentB, h: s.tentH, p: s.tentP, s: s.roofS, t: s.roofT }),
    [s.tentMode, s.tentB, s.tentH, s.tentP, s.roofS, s.roofT],
  );
  const tank = useMemo(
    () => computeTank({ mode: s.tankMode, r: s.tankR, t: s.tankT, dome: s.tankDome, fillPct: s.tankFillPct, piMode: s.piMode }),
    [s.tankMode, s.tankR, s.tankT, s.tankDome, s.tankFillPct, s.piMode],
  );
  const cone = useMemo(
    () => computeConeTreat({ mode: s.coneMode, r: s.coneR, t: s.coneT, piMode: s.piMode }),
    [s.coneMode, s.coneR, s.coneT, s.piMode],
  );
  const balls = useMemo(
    () => computeBallsInTube({ r: s.ballsR, count: s.ballsCount, piMode: s.piMode }),
    [s.ballsR, s.ballsCount, s.piMode],
  );

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const renderDimensionSliders = () => (
    <div className="space-y-2 rounded-xl bg-slate-100/75 p-2.5">
      <div className="text-[11px] font-bold text-slate-700">Dimensi Bangun</div>
      {s.solid === 'kubus' && (
        <SliderRow label="Rusuk (s)" valueText={`${formatNumID(s.dims.s, 1)} cm`} min={2} max={7} step={0.5} value={s.dims.s} onChange={(v) => s.setDim('s', v)} />
      )}
      {s.solid === 'balok' && (
        <>
          <SliderRow label="Panjang (p)" valueText={`${formatNumID(s.dims.p, 1)} cm`} min={2} max={9} step={0.5} value={s.dims.p} onChange={(v) => s.setDim('p', v)} />
          <SliderRow label="Lebar (l)" valueText={`${formatNumID(s.dims.l, 1)} cm`} min={2} max={8} step={0.5} value={s.dims.l} onChange={(v) => s.setDim('l', v)} />
          <SliderRow label="Tinggi (t)" valueText={`${formatNumID(s.dims.t, 1)} cm`} min={2} max={8} step={0.5} value={s.dims.t} onChange={(v) => s.setDim('t', v)} />
        </>
      )}
      {(s.solid === 'prisma' || s.solid === 'limas') && (
        <>
          <SliderRow label="Sisi Alas (a)" valueText={`${formatNumID(s.dims.a, 1)} cm`} min={2} max={6} step={0.5} value={s.dims.a} onChange={(v) => s.setDim('a', v)} />
          <SliderRow label="Tinggi (t)" valueText={`${formatNumID(s.dims.t, 1)} cm`} min={2} max={8} step={0.5} value={s.dims.t} onChange={(v) => s.setDim('t', v)} />
        </>
      )}
      {(s.solid === 'tabung' || s.solid === 'kerucut') && (
        <>
          <SliderRow label="Jari-jari (r)" valueText={`${formatNumID(s.dims.r, 1)} cm`} min={1.5} max={5} step={0.5} value={s.dims.r} onChange={(v) => s.setDim('r', v)} />
          <SliderRow label="Tinggi (t)" valueText={`${formatNumID(s.dims.t, 1)} cm`} min={2} max={8} step={0.5} value={s.dims.t} onChange={(v) => s.setDim('t', v)} />
        </>
      )}
      {s.solid === 'bola' && (
        <SliderRow label="Jari-jari (r)" valueText={`${formatNumID(s.dims.r, 1)} cm`} min={1.5} max={5} step={0.5} value={s.dims.r} onChange={(v) => s.setDim('r', v)} />
      )}
    </div>
  );

  if (!s.hudVisible) {
    return (
      <div className="no-print fixed top-4 right-4 z-30">
        <button
          type="button"
          onClick={() => s.setHudVisible(true)}
          className="frosted-hud flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-white"
        >
          <Eye className="h-4 w-4 text-sky-600" />
          <span>Tampilkan HUD</span>
        </button>
      </div>
    );
  }

  return (
    <>
      {/* ==================== UNIFIED RESPONSIVE TOP BAR ==================== */}
      <header className="no-print pointer-events-none fixed top-3 right-3 left-3 z-30 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-col items-start gap-1.5">
          <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1">
            <div className="flex items-center gap-1.5 px-2 py-1">
              <Box className="h-4 w-4 shrink-0 text-sky-600" />
              <span className="text-sm font-bold tracking-tight text-slate-900">Eksplorasi Jaring-Jaring, Volume & Faktor Skala Bangun Ruang</span>
            </div>

            <div className="h-4 w-px bg-slate-200" />

            <nav className="flex flex-wrap items-center gap-0.5">
              {MODULES.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => s.setActiveModule(m.id)}
                  className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-[11.5px] font-semibold transition 2xl:px-2.5 2xl:text-xs ${
                    s.activeModule === m.id
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900'
                  }`}
                >
                  <span className="hidden 2xl:inline">{`${idx + 1}. ${m.label}`}</span>
                  <span className="2xl:hidden">{`${idx + 1}. ${m.short}`}</span>
                </button>
              ))}
            </nav>

            <div className="h-4 w-px bg-slate-200" />

            {/* 7 Solids Selector */}
            <select
              value={s.solid}
              onChange={(e) => s.setSolid(e.target.value as SolidType)}
              className="rounded-xl bg-sky-50 px-2 py-1.5 text-[11.5px] font-bold text-sky-800 outline-none"
              title="Pilih Bangun Ruang"
            >
              {SOLIDS.map((sol) => (
                <option key={sol} value={sol}>
                  {SOLID_LABELS[sol]}
                </option>
              ))}
            </select>

            {(s.solid === 'prisma' || s.solid === 'limas') && (
              <div className="flex items-center rounded-xl bg-slate-100 p-0.5 text-[11px] font-bold">
                {([3, 4, 5, 6] as BaseSides[]).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => s.setBaseSides(n)}
                    className={`rounded-lg px-1.5 py-0.5 transition ${
                      s.baseSides === n ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-500'
                    }`}
                    title={`Alas ${BASE_SIDE_NAMES[n]}`}
                  >
                    S{n}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sub-lab switcher for Module 3 & Module 4 */}
          {s.activeModule === 'volume' && (
            <div className="frosted-hud flex items-center gap-1 rounded-xl p-1 text-[11px] font-semibold">
              {(
                [
                  { id: '3a', label: '3A. Kubus Satuan & Lapisan' },
                  { id: '3b', label: '3B. Tuang Cairan 1/3' },
                  { id: '3c', label: '3C. Archimedes Bola' },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => s.setVolumeSub(sub.id)}
                  className={`rounded-lg px-2 py-1 transition ${
                    s.volumeSub === sub.id ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}

          {s.activeModule === 'skala' && (
            <div className="frosted-hud flex items-center gap-1 rounded-xl p-1 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => s.setScaleSub('4a')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  s.scaleSub === '4a' ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                4A. Faktor Skala (k, k², k³)
              </button>
              <button
                type="button"
                onClick={() => s.setScaleSub('4b')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  s.scaleSub === '4b' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                4B. Sandbox Masalah Nyata
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Cluster */}
        <div className="pointer-events-auto ml-auto flex items-center">
          <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1 text-xs font-semibold text-slate-700">
            {/* Render Mode */}
            <div className="flex items-center rounded-xl bg-slate-100 p-0.5 text-[11px]">
              {(
                [
                  { id: 'solid', label: 'Solid' },
                  { id: 'xray', label: 'X-Ray' },
                  { id: 'wire', label: 'Rangka' },
                ] as { id: RenderMode; label: string }[]
              ).map((rm) => (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => s.setRenderMode(rm.id)}
                  className={`rounded-lg px-2 py-1 transition ${
                    s.renderMode === rm.id ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {rm.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => s.setShowGrid(!s.showGrid)}
              className={`rounded-xl p-1.5 transition ${s.showGrid ? 'bg-slate-800 text-white' : 'hover:bg-slate-900/5'}`}
              title="Toggle Grid Lantai"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </button>

            <div className="h-4 w-px bg-slate-200" />

            {/* Pi Mode */}
            <div className="flex items-center rounded-xl bg-slate-100 p-0.5">
              {(
                [
                  { id: '22/7', label: '22/7' },
                  { id: '3.14', label: '3,14' },
                  { id: 'pi', label: 'π' },
                ] as { id: PiMode; label: string }[]
              ).map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => s.setPiMode(pm.id)}
                  className={`rounded-lg px-1.5 py-1 font-mono-tech text-[11px] font-bold transition ${
                    s.piMode === pm.id ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>

            <div className="hidden h-4 w-px bg-slate-200 lg:block" />

            {/* Camera presets */}
            <div className="hidden items-center rounded-xl bg-slate-100 p-0.5 lg:flex">
              {(
                [
                  { id: 'iso', label: 'Iso' },
                  { id: 'depan', preset: 'front', label: 'Depan' },
                  { id: 'atas', preset: 'top', label: 'Atas' },
                  { id: 'samping', preset: 'side', label: 'Samping' },
                ] as { id: string; preset?: CameraPreset; label: string }[]
              ).map((cam) => {
                const p = cam.preset ?? ('iso' as CameraPreset);
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => s.setCameraPreset(p)}
                    className={`rounded-lg px-1.5 py-1 text-[11px] font-semibold transition ${
                      s.cameraPreset === p ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {cam.label}
                  </button>
                );
              })}
            </div>

            <button type="button" onClick={s.resetActiveModule} className="rounded-xl p-1.5 hover:bg-slate-900/5" title="Reset Modul & Kamera">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={toggleFullscreen} className="rounded-xl p-1.5 hover:bg-slate-900/5" title="Layar Penuh">
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={() => s.setHudVisible(false)} className="rounded-xl p-1.5 hover:bg-slate-900/5" title="Sembunyikan HUD">
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* ==================== RIGHT FLOATING INSPECTOR CARD ==================== */}
      <aside className="no-print inspector-adaptive frosted-hud fixed top-[112px] right-3 z-20 flex w-[298px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl xl:top-[64px] xl:right-4 xl:w-[324px]">
        <button
          type="button"
          onClick={() => s.setInspectorOpen(!s.inspectorOpen)}
          className="flex w-full items-center justify-between border-b border-slate-200/70 px-3.5 py-2.5 text-left"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-600" />
            <span className="text-xs font-bold tracking-wide text-slate-800 uppercase">
              {s.activeModule === 'anatomi'
                ? `Anatomi: ${metrics.title}`
                : s.activeModule === 'jaring'
                  ? `Jaring & Luas: ${metrics.title}`
                  : s.activeModule === 'volume'
                    ? `Eksperimen Volume (${s.volumeSub.toUpperCase()})`
                    : s.scaleSub === '4a'
                      ? 'Analisis Faktor Skala'
                      : 'Masalah Nyata Bangun'}
            </span>
          </div>
          {s.inspectorOpen ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
        </button>

        {s.inspectorOpen && (
          <div className="lab-scroll max-h-[calc(100vh-200px)] space-y-3 overflow-y-auto p-3.5 text-xs xl:max-h-[calc(100vh-158px)]">
            {/* ---------- MODUL 1 ---------- */}
            {s.activeModule === 'anatomi' && (
              <>
                {renderDimensionSliders()}

                {/* Unsur Counts & Euler Relation */}
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-2.5">
                  <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tech">
                    <div className="rounded-lg bg-sky-50 py-1.5">
                      <div className="text-[10px] text-slate-500">Sisi (S)</div>
                      <div className="text-sm font-bold text-sky-800">{metrics.counts.sisi}</div>
                    </div>
                    <div className="rounded-lg bg-amber-50 py-1.5">
                      <div className="text-[10px] text-slate-500">Rusuk (R)</div>
                      <div className="text-sm font-bold text-amber-800">
                        {metrics.counts.rusukTotal}
                        <span className="block text-[9px] font-normal">
                          {metrics.counts.rusukLurus > 0 ? `${metrics.counts.rusukLurus} lurus` : `${metrics.counts.rusukLengkung} lengkung`}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-lg bg-emerald-50 py-1.5">
                      <div className="text-[10px] text-slate-500">Titik (T)</div>
                      <div className="text-sm font-bold text-emerald-800">{metrics.counts.titikSudut}</div>
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-100 px-2 py-1 text-center text-[11px] font-semibold text-slate-700">
                    {metrics.counts.eulerApplies ? (
                      <span>
                        Teorema Euler:{' '}
                        <KatexMath
                          tex={`S + T - R = ${metrics.counts.sisi} + ${metrics.counts.titikSudut} - ${metrics.counts.rusukTotal} = ${metrics.counts.eulerValue}`}
                        />
                      </span>
                    ) : (
                      'Bangun sisi lengkung (bukan polihedron)'
                    )}
                  </div>
                </div>

                {/* Element Toggles */}
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-medium">
                  {[
                    { label: 'Tampilkan Sisi', val: s.showFaces, set: s.setShowFaces },
                    { label: 'Tampilkan Rusuk', val: s.showEdges, set: s.setShowEdges },
                    { label: 'Titik Sudut', val: s.showVertices, set: s.setShowVertices },
                    { label: 'Garis Istimewa', val: s.showSpecial, set: s.setShowSpecial },
                  ].map((item) => (
                    <label key={item.label} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                      <input type="checkbox" checked={item.val} onChange={(e) => item.set(e.target.checked)} className="accent-sky-600" />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>

                {s.showSpecial && (
                  <div className="space-y-1.5 rounded-xl bg-slate-100/80 p-2.5 text-[11px]">
                    <div className="font-bold text-slate-700">Sorotan Garis & Bidang Istimewa</div>
                    {(s.solid === 'kubus' || s.solid === 'balok') && (
                      <>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Diagonal Bidang ({formatNumID(metrics.special.faceDiag ?? 0, 2)} cm)</span>
                          <input type="checkbox" checked={s.showFaceDiag} onChange={(e) => s.setShowFaceDiag(e.target.checked)} className="accent-blue-600" />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Diagonal Ruang ({formatNumID(metrics.special.spaceDiag ?? 0, 2)} cm)</span>
                          <input type="checkbox" checked={s.showSpaceDiag} onChange={(e) => s.setShowSpaceDiag(e.target.checked)} className="accent-red-600" />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Bidang Diagonal (Ungu)</span>
                          <input type="checkbox" checked={s.showDiagPlane} onChange={(e) => s.setShowDiagPlane(e.target.checked)} className="accent-violet-600" />
                        </label>
                      </>
                    )}
                    {s.solid === 'prisma' && (
                      <>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Tinggi Prisma ({formatNumID(s.dims.t, 1)} cm)</span>
                          <input type="checkbox" checked={s.showHeight} onChange={(e) => s.setShowHeight(e.target.checked)} className="accent-teal-600" />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Diagonal Alas & Sisi Tegak</span>
                          <input type="checkbox" checked={s.showFaceDiag} onChange={(e) => s.setShowFaceDiag(e.target.checked)} className="accent-blue-600" />
                        </label>
                      </>
                    )}
                    {s.solid === 'limas' && (
                      <>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Tinggi Limas t ({formatNumID(s.dims.t, 1)} cm)</span>
                          <input type="checkbox" checked={s.showHeight} onChange={(e) => s.setShowHeight(e.target.checked)} className="accent-teal-600" />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Tinggi Sisi Tegak ts ({formatNumID(metrics.special.slantFaceHeight ?? 0, 2)} cm)</span>
                          <input type="checkbox" checked={s.showApothem} onChange={(e) => s.setShowApothem(e.target.checked)} className="accent-red-600" />
                        </label>
                      </>
                    )}
                    {(s.solid === 'tabung' || s.solid === 'kerucut') && (
                      <>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Jari-jari r ({formatNumID(s.dims.r, 1)} cm)</span>
                          <input type="checkbox" checked={s.showRadius} onChange={(e) => s.setShowRadius(e.target.checked)} className="accent-blue-600" />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Tinggi t ({formatNumID(s.dims.t, 1)} cm)</span>
                          <input type="checkbox" checked={s.showHeight} onChange={(e) => s.setShowHeight(e.target.checked)} className="accent-teal-600" />
                        </label>
                        {s.solid === 'kerucut' && (
                          <label className="flex cursor-pointer items-center justify-between">
                            <span>Garis Pelukis s ({formatNumID(metrics.special.slant ?? 0, 2)} cm)</span>
                            <input type="checkbox" checked={s.showSlant} onChange={(e) => s.setShowSlant(e.target.checked)} className="accent-red-600" />
                          </label>
                        )}
                      </>
                    )}
                    {s.solid === 'bola' && (
                      <>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Jari-jari r ({formatNumID(s.dims.r, 1)} cm)</span>
                          <input type="checkbox" checked={s.showRadius} onChange={(e) => s.setShowRadius(e.target.checked)} className="accent-blue-600" />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between">
                          <span>Lingkaran Besar (Great Circle)</span>
                          <input type="checkbox" checked={s.showGreatCircle} onChange={(e) => s.setShowGreatCircle(e.target.checked)} className="accent-red-600" />
                        </label>
                      </>
                    )}
                  </div>
                )}
              </>
            )}

            {/* ---------- MODUL 2 ---------- */}
            {s.activeModule === 'jaring' && (
              <>
                {renderDimensionSliders()}

                <SliderRow
                  label="Buka Jaring-Jaring"
                  valueText={`${Math.round(s.unfold * 100)}%`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.unfold}
                  onChange={(v) => {
                    s.setUnfoldPlaying(false);
                    s.setUnfold(v);
                  }}
                />

                {isPoly && netPatterns.length > 0 && (
                  <div className="space-y-1">
                    <span className="font-semibold text-slate-700">Variasi Pola Jaring-Jaring</span>
                    <div className="grid grid-cols-2 gap-1">
                      {netPatterns.map((pat) => (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => s.setNetPatternId(pat.id)}
                          className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition ${
                            activePattern?.id === pat.id
                              ? pat.valid
                                ? 'border-sky-500 bg-sky-50 text-sky-900'
                                : 'border-red-400 bg-red-50 text-red-800'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {pat.name}
                        </button>
                      ))}
                    </div>
                    {activePattern && !activePattern.valid && (
                      <div className="rounded-xl border border-red-300 bg-red-50 p-2 text-[11px] font-semibold text-red-700">
                        {activePattern.warning}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-2.5">
                  <div className="font-bold text-slate-800">Penurunan Luas Permukaan</div>
                  {metrics.faceBreakdown.map((fb) => (
                    <div key={fb.label} className="flex items-center justify-between border-b border-slate-100 pb-1 text-[11px]">
                      <div>
                        <div className="font-semibold text-slate-700">{fb.label}</div>
                        <div className="text-[10.5px] text-slate-600">
                          {fb.count} × (<KatexMath tex={formulaToLatex(fb.formula)} />)
                        </div>
                      </div>
                      <span className="font-mono-tech font-bold text-slate-900">{formatNumID(fb.totalArea, 2)}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-1 text-xs font-bold text-sky-800">
                    <span>
                      Total (<KatexMath tex={formulaToLatex(metrics.surfaceFormulaSummary)} />)
                    </span>
                    <span className="font-mono-tech">
                      {metrics.surfaceAreaPiCoeff !== null
                        ? formatPiMeasure(metrics.surfaceAreaPiCoeff, s.piMode, 'cm²', 2)
                        : `${formatNumID(metrics.surfaceArea, 2)} cm²`}
                    </span>
                  </div>
                </div>
              </>
            )}

            {/* ---------- MODUL 3 ---------- */}
            {s.activeModule === 'volume' && (
              <>
                {renderDimensionSliders()}

                {s.volumeSub === '3a' && (
                  <>
                    <SliderRow
                      label="Pengisian Lapisan"
                      valueText={`${Math.round(s.fillProgress * 100)}%`}
                      min={0}
                      max={1}
                      step={0.01}
                      value={s.fillProgress}
                      onChange={(v) => {
                        s.setFillPlaying(false);
                        s.setFillProgress(v);
                      }}
                    />
                    <div className="space-y-1.5 rounded-xl bg-sky-50/80 p-2.5 text-[11px] text-slate-800">
                      <div className="font-bold text-sky-900">
                        Bukti <KatexMath tex="V = L_{\text{alas}} \times t" />
                      </div>
                      {metrics.formulaSteps.flatMap((st, idx) =>
                        stepToLatex(st).map((tex, j) => (
                          <div key={`${idx}-${j}`} className="leading-relaxed">
                            <KatexMath tex={tex} />
                          </div>
                        )),
                      )}
                    </div>
                  </>
                )}

                {s.volumeSub === '3b' && (
                  <>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => s.setPourPair('limas')}
                        className={`rounded-lg py-1 ${s.pourPair === 'limas' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}
                      >
                        Limas → Prisma
                      </button>
                      <button
                        type="button"
                        onClick={() => s.setPourPair('kerucut')}
                        className={`rounded-lg py-1 ${s.pourPair === 'kerucut' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}
                      >
                        Kerucut → Tabung
                      </button>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-[11px]">
                      <div className="mb-1 font-sans font-bold text-slate-700">
                        Catatan Eksperimen Tuang (<KatexMath tex="\frac{1}{3}" />)
                      </div>
                      {[1, 2, 3].map((step) => (
                        <div
                          key={step}
                          className={`flex items-center justify-between rounded px-2 py-1 ${
                            s.pourCount >= step ? 'bg-sky-50 font-bold text-sky-800' : 'text-slate-400'
                          }`}
                        >
                          <span>Tuangan ke-{step}</span>
                          <span>
                            <KatexMath tex={`\\frac{${step}}{3}`} /> = {formatNumID((step / 3) * 100, 1)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {s.volumeSub === '3c' && (
                  <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-2.5 text-[11px]">
                    <div className="font-bold text-slate-800">Pembuktian Archimedes (2 × Kerucut)</div>
                    <p className="leading-relaxed text-slate-600">
                      Kerucut (<KatexMath tex="r, t = r" />) bervolume{' '}
                      <KatexMath tex="\frac{1}{3}\pi r^3" className="font-bold text-slate-800" />. Dua kali tuangan mengisi penuh setengah bola (
                      <KatexMath tex="\frac{2}{3}\pi r^3" className="font-bold text-slate-800" />), maka 1 bola penuh ={' '}
                      <KatexMath tex="\frac{4}{3}\pi r^3" className="font-bold text-emerald-700" />.
                    </p>
                    <div className="rounded-lg bg-violet-50 px-2.5 py-1.5 font-bold text-violet-900">
                      Status: {s.archCount}/2 Kerucut (
                      <KatexMath tex={`${formatNumID(s.archCount * (1 / 3), 2)}\\pi r^3`} />)
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ---------- MODUL 4A ---------- */}
            {s.activeModule === 'skala' && s.scaleSub === '4a' && (
              <>
                {renderDimensionSliders()}
                <SliderRow
                  label="Faktor Skala (k)"
                  valueText={`${formatNumID(s.k, 2)}×`}
                  min={0.5}
                  max={4}
                  step={0.25}
                  value={s.k}
                  onChange={s.setK}
                />

                {s.solid === 'kubus' && Math.abs(s.k - Math.round(s.k)) < 0.01 && Math.round(s.k) >= 2 && (
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-sky-200 bg-sky-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-sky-900">
                    <span>Pecah Jadi {Math.pow(Math.round(s.k), 3)} Kubus Kecil (k³)</span>
                    <input
                      type="checkbox"
                      checked={s.explodeCubes}
                      onChange={(e) => s.setExplodeCubes(e.target.checked)}
                      className="h-4 w-4 accent-sky-600"
                    />
                  </label>
                )}

                {/* Real-Time Comparison Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white font-mono-tech text-[11px]">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-2 py-1">Besaran</th>
                        <th className="px-2 py-1">k=1</th>
                        <th className="px-2 py-1">k={formatNumID(s.k, 2)}</th>
                        <th className="px-2 py-1">Faktor</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-t border-slate-100">
                        <td className="px-2 py-1 font-sans">Dimensi</td>
                        <td className="px-2 py-1">1×</td>
                        <td className="px-2 py-1">{formatNumID(s.k, 2)}×</td>
                        <td className="px-2 py-1 font-bold text-slate-700">
                          <KatexMath tex="k" />
                        </td>
                      </tr>
                      <tr className="border-t border-slate-100">
                        <td className="px-2 py-1 font-sans">Luas (cm²)</td>
                        <td className="px-2 py-1">{formatNumID(scaleComp.original.surfaceArea, 1)}</td>
                        <td className="px-2 py-1">{formatNumID(scaleComp.scaled.surfaceArea, 1)}</td>
                        <td className="px-2 py-1 font-bold text-sky-700">
                          <KatexMath tex={`k^2=${formatNumID(scaleComp.multipliers.areaK2, 2)}\\times`} />
                        </td>
                      </tr>
                      <tr className="border-t border-slate-100">
                        <td className="px-2 py-1 font-sans">Vol (cm³)</td>
                        <td className="px-2 py-1">{formatNumID(scaleComp.original.volume, 1)}</td>
                        <td className="px-2 py-1">{formatNumID(scaleComp.scaled.volume, 1)}</td>
                        <td className="px-2 py-1 font-bold text-amber-700">
                          <KatexMath tex={`k^3=${formatNumID(scaleComp.multipliers.volumeK3, 2)}\\times`} />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <ScaleGrowthChart k={s.k} />

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Log Eksperimen Skala</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={s.recordScaleExperiment}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Plus className="h-3 w-3" /> Catat
                      </button>
                      {s.scaleRecords.length > 0 && (
                        <button type="button" onClick={s.clearScaleRecords} className="rounded p-1 text-slate-400 hover:text-red-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {s.scaleRecords.length > 0 && (
                    <div className="max-h-28 overflow-y-auto rounded-xl border border-slate-200 bg-white font-mono-tech text-[10.5px]">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-2 py-1">Bangun</th>
                            <th className="px-2 py-1">k</th>
                            <th className="px-2 py-1">L' / L</th>
                            <th className="px-2 py-1">V' / V</th>
                          </tr>
                        </thead>
                        <tbody>
                          {s.scaleRecords.map((r) => (
                            <tr key={r.id} className="border-t border-slate-100">
                              <td className="px-2 py-1 font-sans">{r.solidLabel}</td>
                              <td className="px-2 py-1">{formatNumID(r.k, 2)}</td>
                              <td className="px-2 py-1 text-sky-700">{formatNumID(r.areaRatio, 2)}×</td>
                              <td className="px-2 py-1 font-bold text-amber-700">{formatNumID(r.volumeRatio, 2)}×</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ---------- MODUL 4B ---------- */}
            {s.activeModule === 'skala' && s.scaleSub === '4b' && (
              <>
                {s.rwScenario === 'kemasan' && (
                  <>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                      {(
                        [
                          { id: 'balok', label: 'Balok' },
                          { id: 'kubus', label: 'Kubus' },
                          { id: 'prisma3', label: 'Prisma △' },
                        ] as const
                      ).map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => s.setPkgShape(sh.id)}
                          className={`rounded-lg py-1 ${s.pkgShape === sh.id ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>
                    <SliderRow label={s.pkgShape === 'kubus' ? 'Rusuk (s)' : s.pkgShape === 'prisma3' ? 'Alas Segitiga (a)' : 'Panjang (p)'} valueText={`${s.pkgP} cm`} min={6} max={40} step={2} value={s.pkgP} onChange={s.setPkgP} />
                    {s.pkgShape === 'balok' && (
                      <SliderRow label="Lebar (l)" valueText={`${s.pkgL} cm`} min={6} max={30} step={2} value={s.pkgL} onChange={s.setPkgL} />
                    )}
                    {s.pkgShape !== 'kubus' && (
                      <SliderRow label="Tinggi (t)" valueText={`${s.pkgT} cm`} min={4} max={30} step={2} value={s.pkgT} onChange={s.setPkgT} />
                    )}
                    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold">
                      <span>Kotak Tanpa Tutup</span>
                      <input type="checkbox" checked={s.pkgLidless} onChange={(e) => s.setPkgLidless(e.target.checked)} className="accent-sky-600" />
                    </label>
                    <SliderRow label="Biaya Karton / cm²" valueText={formatIDR(s.pkgCostPerCm2)} min={5} max={50} step={5} value={s.pkgCostPerCm2} onChange={s.setPkgCostPerCm2} />
                    <div className="space-y-2 rounded-xl bg-amber-50/80 p-2.5 text-[11px] text-slate-800">
                      <TexSteps steps={pkg.formulaSteps} />
                    </div>
                  </>
                )}

                {s.rwScenario === 'tenda' && (
                  <>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                      <button type="button" onClick={() => s.setTentMode('tenda')} className={`rounded-lg py-1 ${s.tentMode === 'tenda' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}>Tenda Kemah</button>
                      <button type="button" onClick={() => s.setTentMode('atap')} className={`rounded-lg py-1 ${s.tentMode === 'atap' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}>Atap Limas</button>
                    </div>
                    {s.tentMode === 'tenda' ? (
                      <>
                        <SliderRow label="Lebar Alas (b)" valueText={`${s.tentB} cm`} min={100} max={400} step={20} value={s.tentB} onChange={s.setTentB} />
                        <SliderRow label="Tinggi Tenda (h)" valueText={`${s.tentH} cm`} min={80} max={260} step={10} value={s.tentH} onChange={s.setTentH} />
                        <SliderRow label="Panjang Tenda (p)" valueText={`${s.tentP} cm`} min={150} max={500} step={25} value={s.tentP} onChange={s.setTentP} />
                      </>
                    ) : (
                      <>
                        <SliderRow label="Sisi Persegi Atap (s)" valueText={`${s.roofS} cm`} min={200} max={1000} step={50} value={s.roofS} onChange={s.setRoofS} />
                        <SliderRow label="Tinggi Atap (t)" valueText={`${s.roofT} cm`} min={100} max={600} step={50} value={s.roofT} onChange={s.setRoofT} />
                      </>
                    )}
                    <div className="space-y-2 rounded-xl bg-orange-50/80 p-2.5 text-[11px] text-slate-800">
                      <TexSteps steps={tent.formulaSteps} />
                    </div>
                  </>
                )}

                {s.rwScenario === 'tandon' && (
                  <>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                      <button type="button" onClick={() => s.setTankMode('tandon')} className={`rounded-lg py-1 ${s.tankMode === 'tandon' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}>Tandon Air</button>
                      <button type="button" onClick={() => s.setTankMode('kaleng')} className={`rounded-lg py-1 ${s.tankMode === 'kaleng' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}>Kaleng Minuman</button>
                    </div>
                    <SliderRow label="Jari-jari (r)" valueText={`${s.tankR} cm`} min={s.tankMode === 'tandon' ? 20 : 2} max={s.tankMode === 'tandon' ? 100 : 8} step={s.tankMode === 'tandon' ? 5 : 0.5} value={s.tankR} onChange={s.setTankR} />
                    <SliderRow label="Tinggi Silinder (t)" valueText={`${s.tankT} cm`} min={s.tankMode === 'tandon' ? 60 : 6} max={s.tankMode === 'tandon' ? 250 : 24} step={s.tankMode === 'tandon' ? 10 : 1} value={s.tankT} onChange={s.setTankT} />
                    <SliderRow label="Isi Cairan" valueText={`${s.tankFillPct}%`} min={0} max={100} step={5} value={s.tankFillPct} onChange={s.setTankFillPct} />
                    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold">
                      <span>Gabungan Kubah ½ Bola</span>
                      <input type="checkbox" checked={s.tankDome} onChange={(e) => s.setTankDome(e.target.checked)} className="accent-sky-600" />
                    </label>
                    <div className="space-y-2 rounded-xl bg-sky-50/80 p-2.5 text-[11px] text-slate-800">
                      <TexSteps steps={tank.formulaSteps} />
                    </div>
                  </>
                )}

                {s.rwScenario === 'eskrim' && (
                  <>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                      <button type="button" onClick={() => s.setConeMode('eskrim')} className={`rounded-lg py-1 ${s.coneMode === 'eskrim' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}>Es Krim Cone</button>
                      <button type="button" onClick={() => s.setConeMode('topi')} className={`rounded-lg py-1 ${s.coneMode === 'topi' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}>Topi Pesta</button>
                    </div>
                    <SliderRow label="Jari-jari (r)" valueText={`${s.coneR} cm`} min={2} max={15} step={0.5} value={s.coneR} onChange={s.setConeR} />
                    <SliderRow label="Tinggi Kerucut (t)" valueText={`${s.coneT} cm`} min={4} max={30} step={1} value={s.coneT} onChange={s.setConeT} />
                    <div className="space-y-2 rounded-xl bg-pink-50/80 p-2.5 text-[11px] text-slate-800">
                      <TexSteps steps={cone.formulaSteps} />
                    </div>
                  </>
                )}

                {s.rwScenario === 'bola_tabung' && (
                  <>
                    <SliderRow label="Jari-jari Bola (r)" valueText={`${formatNumID(s.ballsR, 1)} cm`} min={2} max={8} step={0.1} value={s.ballsR} onChange={s.setBallsR} />
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                      <button type="button" onClick={() => s.setBallsCount(1)} className={`rounded-lg py-1 ${s.ballsCount === 1 ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}>1 Bola</button>
                      <button type="button" onClick={() => s.setBallsCount(3)} className={`rounded-lg py-1 ${s.ballsCount === 3 ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}>3 Bola Tenis</button>
                    </div>
                    <div className="space-y-2 rounded-xl bg-lime-50/80 p-2.5 text-[11px] text-slate-800">
                      <TexSteps steps={balls.formulaSteps} />
                    </div>
                  </>
                )}

                {/* Preset Save / Load */}
                <div className="space-y-1.5 border-t border-slate-200 pt-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="Simpan preset soal..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        s.saveCurrentRwPreset(presetName);
                        setPresetName('');
                      }}
                      className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-900"
                    >
                      <BookmarkPlus className="h-3 w-3" /> Simpan
                    </button>
                  </div>
                  {s.rwPresets.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {s.rwPresets.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => s.loadRwPreset(p.id)}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-700 hover:bg-sky-100 hover:text-sky-800"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </aside>

      {/* ==================== BOTTOM-CENTER FLOATING DOCK ==================== */}
      <div className="no-print fixed bottom-3 left-1/2 z-30 w-max max-w-[calc(100vw-24px)] -translate-x-1/2">
        <div className="frosted-hud flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-semibold">
          {s.activeModule === 'anatomi' && (
            <>
              <button
                type="button"
                onClick={() => s.setShowFaces(!s.showFaces)}
                className={`rounded-xl px-2.5 py-1 ${s.showFaces ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                Sisi ({metrics.counts.sisi})
              </button>
              <button
                type="button"
                onClick={() => s.setShowEdges(!s.showEdges)}
                className={`rounded-xl px-2.5 py-1 ${s.showEdges ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                Rusuk ({metrics.counts.rusukTotal})
              </button>
              <button
                type="button"
                onClick={() => s.setShowVertices(!s.showVertices)}
                className={`rounded-xl px-2.5 py-1 ${s.showVertices ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                Titik ({metrics.counts.titikSudut})
              </button>
              <button
                type="button"
                onClick={() => s.setShowSpecial(!s.showSpecial)}
                className={`rounded-xl px-2.5 py-1 ${s.showSpecial ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                Garis Istimewa
              </button>
            </>
          )}

          {s.activeModule === 'jaring' && (
            <>
              <button
                type="button"
                onClick={s.toggleUnfoldAnim}
                className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-white hover:bg-sky-700"
              >
                {s.unfoldPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{s.unfold >= 0.99 ? 'Lipat Kembali' : 'Buka Jaring-Jaring'}</span>
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={s.unfold}
                onChange={(e) => {
                  s.setUnfoldPlaying(false);
                  s.setUnfold(Number(e.target.value));
                }}
                className="h-1.5 w-36 cursor-pointer accent-sky-600"
              />
              <span className="font-mono-tech text-[11px] text-slate-700">{Math.round(s.unfold * 100)}%</span>
            </>
          )}

          {s.activeModule === 'volume' && s.volumeSub === '3a' && (
            <>
              <button
                type="button"
                onClick={s.toggleFillAnim}
                className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-white hover:bg-sky-700"
              >
                {s.fillPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>Susun Kubus / Lapisan</span>
              </button>
              <span className="px-2 text-[11.5px] font-semibold text-slate-700">
                <KatexMath tex={formulaToLatex(metrics.volumeFormulaSummary)} />
              </span>
            </>
          )}

          {s.activeModule === 'volume' && s.volumeSub === '3b' && (
            <>
              <button
                type="button"
                disabled={s.isPouring || s.pourCount >= 3}
                onClick={s.triggerPour3B}
                className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Droplets className="h-3.5 w-3.5" />
                <span>{s.pourCount >= 3 ? 'Penuh (3/3)' : `Tuang Cairan (+1/3)`}</span>
              </button>
              <button type="button" onClick={s.resetPour3B} className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700 hover:bg-slate-200">
                Ulangi
              </button>
            </>
          )}

          {s.activeModule === 'volume' && s.volumeSub === '3c' && (
            <>
              <button
                type="button"
                disabled={s.isArchPouring || s.archCount >= 2}
                onClick={s.triggerArchPour}
                className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Droplets className="h-3.5 w-3.5" />
                <span>
                  {s.archCount >= 2 ? (
                    'Setengah Bola Penuh (2/2)'
                  ) : (
                    <>
                      Tuang Kerucut (<KatexMath tex="+\frac{1}{3}\pi r^3" />)
                    </>
                  )}
                </span>
              </button>
              <button type="button" onClick={s.resetArchPour} className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700 hover:bg-slate-200">
                Ulangi
              </button>
            </>
          )}

          {s.activeModule === 'skala' && s.scaleSub === '4a' && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="px-1.5 text-[11px] text-slate-500">Cepat Skala k:</span>
              {[0.5, 1, 1.5, 2, 3, 4].map((kv) => (
                <button
                  key={kv}
                  type="button"
                  onClick={() => s.setK(kv)}
                  className={`rounded-xl px-2.5 py-1 font-mono-tech text-[11px] ${
                    s.k === kv ? 'bg-sky-600 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {formatNumID(kv, 2)}×
                </button>
              ))}
            </div>
          )}

          {s.activeModule === 'skala' && s.scaleSub === '4b' && (
            <div className="flex flex-wrap items-center gap-1">
              {SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => s.setRwScenario(sc.id)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] transition ${
                    s.rwScenario === sc.id ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

/** Worked-solution steps: a short plain label, then the calculation typeset in KaTeX. */
const TexSteps: React.FC<{ steps: string[] }> = ({ steps }) => (
  <>
    {steps.map((st, i) => {
      const cut = st.indexOf(' = ');
      const label = cut > 0 ? st.slice(0, cut) : '';
      const body = cut > 0 ? `= ${st.slice(cut + 3)}` : st;
      return (
        <div key={i} className="leading-snug">
          {label && <div className="text-[10.5px] font-semibold text-slate-600">{label}</div>}
          {stepToLatex(body).map((tex, j) => (
            <div key={j} className="[&_.katex]:text-[12.5px]">
              <KatexMath tex={tex} />
            </div>
          ))}
        </div>
      );
    })}
  </>
);
