import { useState } from 'react';
import {
  ArrowDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  Printer,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  ASSET_PATHS,
  assetUrl,
  LIFE_ASPECTS,
  MY_REGION_PRESETS,
} from '../../data/nusalabData';
import { buildAnalysisExportPayload } from '../../engine/terrainEngine';
import type {
  AspectId,
  MyRegionTerrainId,
  StudentAnalysisCard,
} from '../../types/geography';
import { LeafletNusaMap } from '../map/LeafletNusaMap';

export interface SocietyAnalysisModuleProps {
  analysisCard: StudentAnalysisCard;
  onChangeCard: (next: StudentAnalysisCard) => void;
  focusMode: boolean;
}

type SocietySubTab = 'aspek' | 'daerahku';

export function SocietyAnalysisModule({
  analysisCard,
  onChangeCard,
  focusMode,
}: SocietyAnalysisModuleProps) {
  const [subTab, setSubTab] = useState<SocietySubTab>('aspek');
  const [selectedAspectId, setSelectedAspectId] = useState<AspectId>('ekonomi');
  const [drawerOpen, setDrawerOpen] = useState(true);

  const activeAspect =
    LIFE_ASPECTS.find((a) => a.id === selectedAspectId) ?? LIFE_ASPECTS[0];
  const preset = MY_REGION_PRESETS[analysisCard.myRegionTerrain];

  const handleTerrainPresetChange = (terrain: MyRegionTerrainId) => {
    const p = MY_REGION_PRESETS[terrain];
    onChangeCard({
      ...analysisCard,
      myRegionTerrain: terrain,
      livelihoodFocus: p.livelihoodOptions[0],
      cultureFoodFocus: p.cultureFoodOptions[0],
      transportFocus: p.transportOptions[0],
    });
  };

  const handleExportJson = () => {
    const payload = buildAnalysisExportPayload(analysisCard);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kartu-analisis-nusalab-${analysisCard.myRegionTerrain}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#047857';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

    ctx.fillStyle = '#064e3b';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('Kartu Analisis Kehidupan Masyarakat Daerahku', 64, 96);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(
      `Penjelajah: ${analysisCard.studentName.trim() || 'Siswa Kelas V SD'}  •  Wilayah: ${preset.label}`,
      64,
      142
    );

    const rows = [
      ['1. Pengaruh terhadap Pekerjaan Warga', analysisCard.livelihoodFocus],
      ['2. Pengaruh terhadap Makanan & Budaya', analysisCard.cultureFoodFocus],
      ['3. Pengaruh terhadap Transportasi', analysisCard.transportFocus],
    ];

    let y = 215;
    for (const [title, body] of rows) {
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(64, y, canvas.width - 128, 125);
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 2;
      ctx.strokeRect(64, y, canvas.width - 128, 125);

      ctx.fillStyle = '#065f46';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText(title, 88, y + 40);

      ctx.fillStyle = '#1e293b';
      ctx.font = '20px sans-serif';
      ctx.fillText(body.slice(0, 78), 88, y + 82);
      y += 155;
    }

    const link = document.createElement('a');
    link.download = `kartu-analisis-${analysisCard.myRegionTerrain}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="relative w-full h-full overflow-hidden paper-desk">
      {subTab === 'aspek' ? (
        <>
          <LeafletNusaMap
            lifeAspects={LIFE_ASPECTS}
            activeAspect={activeAspect}
            onSelectAspect={setSelectedAspectId}
            animateShips={selectedAspectId === 'ekonomi' || selectedAspectId === 'transportasi'}
          />

          {/* Right Collapsible Paper Drawer */}
          {!focusMode && (
            <div className="no-print fixed top-18 right-3 z-25 flex items-start gap-1.5">
              {!drawerOpen ? (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="frosted-hud flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>4 Aspek</span>
                </button>
              ) : (
                <div className="paper-torn-wrap w-72 sm:w-84">
                  <div className="paper-ring-holes paper-ruled paper-torn-bottom px-4 pb-5 max-h-[calc(100vh-140px)] overflow-y-auto">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-300/70">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                          Modul 4A • Analisis Dampak
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 leading-tight">
                          4 Aspek Kehidupan
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(false)}
                        className="rounded-lg p-1 text-slate-500 hover:bg-stone-200/70 cursor-pointer"
                        aria-label="Kecilkan panel"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>

                    {/* 4 Aspect Tabs */}
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                      {LIFE_ASPECTS.map((asp) => (
                        <button
                          key={asp.id}
                          type="button"
                          onClick={() => setSelectedAspectId(asp.id)}
                          className={`rounded-xl border px-2 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                            selectedAspectId === asp.id
                              ? 'border-emerald-600 bg-emerald-800 text-white'
                              : 'border-stone-300 bg-white/85 text-slate-800 hover:bg-stone-100'
                          }`}
                        >
                          {asp.shortLabel}
                        </button>
                      ))}
                    </div>

                    {/* Selected Aspect Cause-Effect Chain */}
                    <div className="mt-3 rounded-xl border border-stone-300 bg-white/90 p-2.5">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={assetUrl(activeAspect.cutoutPath)}
                          alt={activeAspect.shortLabel}
                          className="h-12 w-12 object-contain shrink-0"
                        />
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                            Alur Sebab → Akibat
                          </div>
                          <div className="text-xs font-bold text-slate-900">
                            {activeAspect.title}
                          </div>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-700 leading-relaxed">
                        {activeAspect.summary}
                      </p>
                      <div className="mt-2 space-y-1">
                        {activeAspect.causeChain.map((step, idx) => {
                          const tag = idx === 0 ? 'Sebab' : idx === 1 ? 'Proses' : 'Dampak';
                          return (
                            <div key={step}>
                              <div className="rounded-lg bg-amber-50/90 border border-amber-200 px-2 py-1.5 text-[11px] text-slate-800">
                                <span className="inline-block rounded bg-amber-200/80 px-1.5 py-0 text-[9px] font-bold uppercase text-amber-950 mr-1.5">
                                  {tag}
                                </span>
                                {step}
                              </div>
                              {idx < activeAspect.causeChain.length - 1 && (
                                <div className="flex justify-center py-0.5 text-amber-600">
                                  <ArrowDown className="h-3 w-3" />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Quick Advantage & Challenge summary */}
                      <div className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-stone-200 pt-2 text-[10px]">
                        <div className="flex items-start gap-1 rounded-lg bg-emerald-50/90 border border-emerald-200 px-2 py-1 text-emerald-950">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>Keuntungan:</strong> {activeAspect.advantage}
                          </span>
                        </div>
                        <div className="flex items-start gap-1 rounded-lg bg-rose-50/80 border border-rose-200 px-2 py-1 text-rose-950">
                          <ShieldAlert className="h-3 w-3 text-rose-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>Tantangan:</strong> {activeAspect.challenge}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* 4B. Komparator Keuntungan vs Tantangan & Kartu Daerahku */
        <div className="w-full h-full pt-18 pb-20 px-4 sm:px-8 flex items-center justify-center overflow-y-auto">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Comparator Keuntungan vs Tantangan */}
            <div className="lg:col-span-5 paper-torn-wrap">
              <div className="paper-ring-holes paper-grid paper-torn-bottom px-4 pb-5">
                <h3 className="text-lg font-bold text-slate-900">
                  Keuntungan vs Tantangan Geografis
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Setiap kondisi letak Indonesia membawa peluang sekaligus tanggung jawab bersama.
                </p>
                <div className="mt-2.5 space-y-2">
                  {LIFE_ASPECTS.map((asp) => (
                    <div
                      key={asp.id}
                      className="rounded-xl border border-stone-300 bg-white/90 p-2.5 text-[11px]"
                    >
                      <div className="font-bold text-slate-900">{asp.shortLabel}</div>
                      <div className="mt-1 flex items-start gap-1 text-emerald-900">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Keuntungan:</strong> {asp.advantage}
                        </span>
                      </div>
                      <div className="mt-1 flex items-start gap-1 text-amber-950">
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Tantangan:</strong> {asp.challenge}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Kartu Analisis Kehidupan Masyarakat Daerahku (Exportable) */}
            <div className="lg:col-span-7 paper-torn-wrap print-only-card">
              <span
                aria-hidden="true"
                className="paper-tape pointer-events-none !absolute -top-2.5 left-1/2 -translate-x-1/2 h-3.5 w-20 -rotate-1 z-20"
              />
              <div className="paper-ring-holes paper-ruled paper-torn-bottom px-5 pb-6">
                <div className="flex items-center justify-between gap-3 pb-2 border-b border-stone-300/70">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Modul 4B • Refleksi Daerahku
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">
                      Kartu Analisis Kehidupan Masyarakat Daerahku
                    </h3>
                  </div>
                  <img
                    src={assetUrl(ASSET_PATHS.elemen.pin)}
                    alt="Pin Daerahku"
                    className="h-10 w-10 object-contain shrink-0"
                  />
                </div>

                {/* Terrain Selector Chips */}
                <div className="mt-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    1. Kondisi Geografis Tempat Tinggalku
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(MY_REGION_PRESETS) as MyRegionTerrainId[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleTerrainPresetChange(key)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                          analysisCard.myRegionTerrain === key
                            ? 'border-emerald-700 bg-emerald-800 text-white'
                            : 'border-stone-300 bg-white text-slate-800 hover:bg-stone-100'
                        }`}
                      >
                        {MY_REGION_PRESETS[key].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preset Selectors for 3 Real-World Influences */}
                <div className="mt-3 space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      2. Pengaruh pada Pekerjaan Warga
                    </label>
                    <select
                      value={analysisCard.livelihoodFocus}
                      onChange={(e) =>
                        onChangeCard({ ...analysisCard, livelihoodFocus: e.target.value })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      {preset.livelihoodOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      3. Pengaruh pada Makanan &amp; Budaya Lokal
                    </label>
                    <select
                      value={analysisCard.cultureFoodFocus}
                      onChange={(e) =>
                        onChangeCard({ ...analysisCard, cultureFoodFocus: e.target.value })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      {preset.cultureFoodOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      4. Pengaruh pada Transportasi Sekitar
                    </label>
                    <select
                      value={analysisCard.transportFocus}
                      onChange={(e) =>
                        onChangeCard({ ...analysisCard, transportFocus: e.target.value })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      {preset.transportOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Export Actions */}
                <div className="no-print mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportPng}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Simpan PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-800 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Cetak PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-stone-100 cursor-pointer"
                  >
                    <FileJson className="h-3.5 w-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sub-Tab Switcher */}
      {!focusMode && (
        <div className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-25 frosted-hud flex items-center gap-1 rounded-2xl p-1">
          <button
            type="button"
            onClick={() => setSubTab('aspek')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'aspek'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-stone-200/70'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>4A. 4 Aspek Kehidupan</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('daerahku')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'daerahku'
                ? 'bg-emerald-800 text-white'
                : 'text-slate-700 hover:bg-stone-200/70'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>4B. Keuntungan, Tantangan &amp; Kartu Daerahku</span>
          </button>
        </div>
      )}
    </div>
  );
}
