import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { BenchLens } from '../../physics/lensSystem';
import { BENCH_RAIL_LENGTH_CM, DEFAULT_BENCH_LENSES, useOptics } from '../../store/OpticsContext';
import { useBench } from '../three/rayLabDerived';
import { ScreenPanel } from './ScreenPanel';

const MAX_LENSES = 3;
const fmt = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');
const fmtDist = (v: number) => (Number.isFinite(v) ? `${fmt(v)} cm` : '∞');

interface Preset {
  label: string;
  objectX: number;
  lenses: Omit<BenchLens, 'id'>[];
  screen: number;
}

/** Rail readings in cm. Telescopes and the microscope are laid out as in a school practicum. */
const PRESETS: Preset[] = [
  { label: '1 Lensa', objectX: 5, lenses: [{ kind: 'convex', focalCm: 10, xCm: 35 }], screen: 65 },
  {
    label: 'Teropong Bintang',
    objectX: 3,
    lenses: [
      { kind: 'convex', focalCm: 15, xCm: 25 },
      { kind: 'convex', focalCm: 5, xCm: 77 },
    ],
    screen: 88,
  },
  {
    label: 'Teropong Galileo',
    objectX: 3,
    lenses: [
      { kind: 'convex', focalCm: 15, xCm: 25 },
      { kind: 'concave', focalCm: 5, xCm: 67 },
    ],
    screen: 88,
  },
  {
    label: 'Mikroskop',
    objectX: 20,
    lenses: [
      { kind: 'convex', focalCm: 5, xCm: 27 },
      { kind: 'convex', focalCm: 8, xCm: 50 },
    ],
    screen: 80,
  },
];

export const FreeBenchPanel: React.FC = () => {
  const {
    benchObjectXCm,
    setBenchObjectXCm,
    benchLenses,
    setBenchLenses,
    benchScreenXCm,
    setBenchScreenXCm,
    objectHeightCm,
    setObjectHeightCm,
  } = useOptics();
  const { system, capture, picture, blockedLensIds } = useBench();

  const applyPreset = (p: Preset) => {
    setBenchObjectXCm(p.objectX);
    setBenchLenses(p.lenses.map((l, i) => ({ ...l, id: `L${i + 1}` })));
    setBenchScreenXCm(p.screen);
  };

  const updateLens = (id: string, patch: Partial<BenchLens>) =>
    setBenchLenses((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const addLens = () => {
    if (benchLenses.length >= MAX_LENSES) return;
    const taken = new Set(benchLenses.map((l) => l.id));
    const id = ['L1', 'L2', 'L3'].find((k) => !taken.has(k)) ?? `L${Date.now()}`;
    // First free 5 cm mark to the right of the last lens (or of the object).
    const lastX = Math.max(benchObjectXCm, ...benchLenses.map((l) => l.xCm));
    const xCm = Math.min(BENCH_RAIL_LENGTH_CM - 2, Math.ceil((lastX + 10) / 5) * 5);
    setBenchLenses((prev) => [...prev, { id, kind: 'convex', focalCm: 10, xCm }]);
  };

  const lensNo = (id: string) => benchLenses.findIndex((l) => l.id === id) + 1;
  const final = system.finalImage;
  const lastLens = system.activeLenses[system.activeLenses.length - 1];
  const M = system.magnification;

  // Stage table: each lens sees the previous image as its object.
  let prevX = benchObjectXCm;
  const stages = system.activeLenses.map((lens, i) => {
    const img = system.images[i];
    const s = lens.xCm - prevX;
    const sPrime = img.isInfinity ? Infinity : img.xCm - lens.xCm;
    prevX = img.isInfinity ? -Infinity : img.xCm;
    return { lens, s, sPrime, img };
  });

  const twoLensAfocal = final?.isInfinity && system.activeLenses.length === 2;

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-slate-500">
        Pasang sampai 3 lensa di rel, lalu <strong>seret lensa, benda, atau layar</strong> langsung di meja 3D. Bayangan
        lensa pertama menjadi benda bagi lensa berikutnya.
      </p>

      <div className="grid grid-cols-2 gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => applyPreset(p)}
            className="py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Object */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
        <div className="font-bold text-slate-800">Benda (Lilin)</div>
        <label className="block space-y-1">
          <div className="flex justify-between font-semibold">
            <span>Posisi di rel</span>
            <span className="font-mono-tech font-bold">{fmt(benchObjectXCm)} cm</span>
          </div>
          <input
            type="range"
            min={0}
            max={BENCH_RAIL_LENGTH_CM - 10}
            step={0.5}
            value={benchObjectXCm}
            onChange={(e) => setBenchObjectXCm(Number(e.target.value))}
            className="w-full accent-orange-500 cursor-pointer"
          />
        </label>
        <label className="block space-y-1">
          <div className="flex justify-between font-semibold">
            <span>Tinggi (h)</span>
            <span className="font-mono-tech font-bold">{objectHeightCm} cm</span>
          </div>
          <input
            type="range"
            min={2}
            max={10}
            value={objectHeightCm}
            onChange={(e) => setObjectHeightCm(Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </label>
      </div>

      {/* Lenses */}
      {benchLenses.map((lens) => {
        const blocked = blockedLensIds.includes(lens.id);
        return (
          <div key={lens.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">
                Lensa L{lensNo(lens.id)}
                {blocked && <span className="ml-1.5 text-[10px] font-semibold text-slate-400">(terhalang layar)</span>}
              </span>
              <button
                type="button"
                onClick={() => setBenchLenses((prev) => prev.filter((l) => l.id !== lens.id))}
                disabled={benchLenses.length <= 1}
                title="Lepas lensa"
                className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['convex', 'Cembung (+)'],
                  ['concave', 'Cekung (−)'],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => updateLens(lens.id, { kind })}
                  className={`py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    lens.kind === kind ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between font-semibold">
                <span>Jarak fokus</span>
                <span className="font-mono-tech font-bold">
                  {lens.kind === 'convex' ? '+' : '−'}
                  {fmt(lens.focalCm)} cm
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={30}
                step={0.5}
                value={lens.focalCm}
                onChange={(e) => updateLens(lens.id, { focalCm: Number(e.target.value) })}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between font-semibold">
                <span>Posisi di rel</span>
                <span className="font-mono-tech font-bold">{fmt(lens.xCm)} cm</span>
              </div>
              <input
                type="range"
                min={0}
                max={BENCH_RAIL_LENGTH_CM}
                step={0.5}
                value={lens.xCm}
                onChange={(e) => updateLens(lens.id, { xCm: Number(e.target.value) })}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>
          </div>
        );
      })}

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={addLens}
          disabled={benchLenses.length >= MAX_LENSES}
          className="flex-1 py-1.5 rounded-xl border border-dashed border-sky-400 text-sky-700 font-bold flex items-center justify-center gap-1 hover:bg-sky-50 disabled:opacity-40 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Lensa ({benchLenses.length}/{MAX_LENSES})
        </button>
        <button
          type="button"
          onClick={() => setBenchLenses(DEFAULT_BENCH_LENSES)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Results */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
        <div className="font-bold text-slate-800">Hasil per Lensa</div>
        {stages.length === 0 ? (
          <p className="text-[11px] text-slate-500">Belum ada lensa di kanan benda.</p>
        ) : (
          <table className="w-full text-[11px] font-mono-tech">
            <thead>
              <tr className="text-slate-500">
                <th className="text-left font-semibold">Lensa</th>
                <th className="text-right font-semibold">s</th>
                <th className="text-right font-semibold">s'</th>
                <th className="text-right font-semibold">Sifat</th>
              </tr>
            </thead>
            <tbody>
              {stages.map(({ lens, s, sPrime, img }) => (
                <tr key={lens.id}>
                  <td>L{lensNo(lens.id)}</td>
                  <td className="text-right">{Number.isFinite(s) ? `${fmt(s)}${s < 0 ? '*' : ''}` : '∞'}</td>
                  <td className="text-right">{fmtDist(sPrime)}</td>
                  <td className="text-right">{img.isInfinity ? 'tak hingga' : img.isReal ? 'nyata' : 'maya'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {stages.some((st) => st.s < 0) && (
          <p className="text-[10px] text-slate-500">* s negatif: benda maya (cahaya masih menuju bayangan saat mengenai lensa).</p>
        )}

        {final && (
          <div className="pt-1.5 border-t border-slate-200 space-y-1">
            {final.isInfinity ? (
              <div className="font-semibold text-slate-800">
                Bayangan akhir di tak terhingga (sinar keluar sejajar), cocok untuk mata tak berakomodasi.
                {twoLensAfocal && (
                  <div className="font-mono-tech font-bold text-sky-700 mt-0.5">
                    Perbesaran sudut ≈ f₁/f₂ = {fmt(system.activeLenses[0].focalCm)}/{fmt(system.activeLenses[1].focalCm)} ={' '}
                    {fmt(system.activeLenses[0].focalCm / system.activeLenses[1].focalCm)}×
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex justify-between font-mono-tech">
                  <span>Bayangan akhir di</span>
                  <span className="font-bold text-sky-700">
                    {fmt(final.xCm)} cm{' '}
                    <span className="text-slate-500 font-normal">
                      ({lastLens ? `${fmt(final.xCm - lastLens.xCm)} cm dari L${lensNo(lastLens.id)}` : ''})
                    </span>
                  </span>
                </div>
                <div className="flex justify-between font-mono-tech">
                  <span>Perbesaran total</span>
                  <span className="font-bold">{fmt(M)}×</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {[final.isReal ? 'Nyata' : 'Maya', M > 0 ? 'Tegak' : 'Terbalik', Math.abs(M) > 1.04 ? 'Diperbesar' : Math.abs(M) < 0.96 ? 'Diperkecil' : 'Sama Besar'].map(
                    (p) => (
                      <span
                        key={p}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p === 'Nyata' ? 'bg-emerald-100 text-emerald-800' : p === 'Maya' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {p}
                      </span>
                    )
                  )}
                </div>
                {(final.xCm < 0 || final.xCm > BENCH_RAIL_LENGTH_CM) && (
                  <p className="text-[10px] text-amber-700">Bayangan akhir berada di luar rel, jadi tidak digambar.</p>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <ScreenPanel
        capture={capture}
        picture={picture}
        shape="full"
        value={benchScreenXCm}
        min={Math.min(BENCH_RAIL_LENGTH_CM, benchObjectXCm + 3)}
        max={BENCH_RAIL_LENGTH_CM}
        onChange={setBenchScreenXCm}
        valueLabel="Posisi layar di rel"
        measuredSPrimeCm={lastLens ? benchScreenXCm - lastLens.xCm : NaN}
        opticName="lensa terakhir"
      />
    </div>
  );
};
