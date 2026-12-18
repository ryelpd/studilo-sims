import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  Flame,
  GitBranch,
  Layers,
  Plus,
  Printer,
  Recycle,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  ABIOTIC_CUTOUTS,
  ECOSYSTEM_PRESETS,
  assetUrl,
} from '../../data/ecosystemData';
import {
  buildDefaultEnergyDiagram,
  calculateTenPercentChain,
  validateEnergyDiagram,
} from '../../engine/energyFlowEngine';
import type {
  EcosystemId,
  EnergyChartType,
  EnergyDiagramExportMeta,
  Organism,
  TrophicLevel,
} from '../../types/ecosystem';

export interface EnergyDiagramModuleProps {
  ecosystemId: EcosystemId;
  diagram: EnergyDiagramExportMeta;
  onUpdateDiagram: (diagram: EnergyDiagramExportMeta) => void;
  hudHidden: boolean;
}

const PYRAMID_LEVELS: Array<{
  level: TrophicLevel;
  label: string;
  energyText: string;
  widthPct: string;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
}> = [
  {
    level: 4,
    label: 'Konsumen III (Puncak)',
    energyText: '10 kkal (0,1%)',
    widthPct: 'w-[46%]',
    bgClass: 'bg-rose-50/95',
    borderClass: 'border-rose-300 border-l-4 border-l-rose-500',
    badgeClass: 'bg-rose-700 text-white',
  },
  {
    level: 3,
    label: 'Konsumen II',
    energyText: '100 kkal (1%)',
    widthPct: 'w-[60%]',
    bgClass: 'bg-amber-50/95',
    borderClass: 'border-amber-300 border-l-4 border-l-amber-500',
    badgeClass: 'bg-amber-700 text-white',
  },
  {
    level: 2,
    label: 'Konsumen I',
    energyText: '1.000 kkal (10%)',
    widthPct: 'w-[76%]',
    bgClass: 'bg-sky-50/95',
    borderClass: 'border-sky-300 border-l-4 border-l-sky-500',
    badgeClass: 'bg-sky-700 text-white',
  },
  {
    level: 1,
    label: 'Produsen',
    energyText: '10.000 kkal (100%)',
    widthPct: 'w-[92%]',
    bgClass: 'bg-emerald-50/95',
    borderClass: 'border-emerald-300 border-l-4 border-l-emerald-500',
    badgeClass: 'bg-emerald-700 text-white',
  },
];

const FLOW_LEVELS: Array<{
  level: TrophicLevel;
  label: string;
  energyText: string;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
}> = [
  {
    level: 1,
    label: 'Produsen',
    energyText: '10.000 kkal',
    bgClass: 'bg-emerald-50/95',
    borderClass: 'border-emerald-300',
    badgeClass: 'bg-emerald-700 text-white',
  },
  {
    level: 2,
    label: 'Konsumen I',
    energyText: '1.000 kkal',
    bgClass: 'bg-sky-50/95',
    borderClass: 'border-sky-300',
    badgeClass: 'bg-sky-700 text-white',
  },
  {
    level: 3,
    label: 'Konsumen II',
    energyText: '100 kkal',
    bgClass: 'bg-amber-50/95',
    borderClass: 'border-amber-300',
    badgeClass: 'bg-amber-700 text-white',
  },
  {
    level: 4,
    label: 'Konsumen III',
    energyText: '10 kkal',
    bgClass: 'bg-rose-50/95',
    borderClass: 'border-rose-300',
    badgeClass: 'bg-rose-700 text-white',
  },
];

export function EnergyDiagramModule({
  ecosystemId,
  diagram,
  onUpdateDiagram,
  hudHidden,
}: EnergyDiagramModuleProps) {
  const preset = ECOSYSTEM_PRESETS[ecosystemId];
  const [selectedOrganismId, setSelectedOrganismId] = useState<string | null>(
    null,
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const organismsById = useMemo(
    () => new Map(preset.organisms.map((o) => [o.id, o])),
    [preset.organisms],
  );

  // Ensure diagram ecosystem matches active ecosystem when user switches ecosystem
  useEffect(() => {
    if (diagram.ecosystem_id !== ecosystemId) {
      const fresh = buildDefaultEnergyDiagram(preset, diagram.chart_type);
      onUpdateDiagram({
        ...fresh,
        student_name: diagram.student_name,
      });
    }
    setSelectedOrganismId(null);
    setImgErrors({});
  }, [ecosystemId, diagram.ecosystem_id, diagram.chart_type, diagram.student_name, preset, onUpdateDiagram]);

  const validation = useMemo(
    () => validateEnergyDiagram(diagram, preset.organisms),
    [diagram, preset.organisms],
  );

  const tenPercentChain = useMemo(() => calculateTenPercentChain(), []);

  const getSlotOrganisms = (level: TrophicLevel): Organism[] => {
    const slot = diagram.slots.find((s) => s.trophicLevel === level);
    if (!slot) return [];
    return slot.organismIds
      .map((id) => organismsById.get(id))
      .filter((o): o is Organism => Boolean(o));
  };

  const assignOrganismToSlot = (
    organismId: string,
    targetLevel: TrophicLevel,
  ) => {
    const nextSlots = diagram.slots.map((slot) => {
      const cleaned = slot.organismIds.filter((id) => id !== organismId);
      if (slot.trophicLevel === targetLevel) {
        return { ...slot, organismIds: [...cleaned, organismId] };
      }
      return { ...slot, organismIds: cleaned };
    });

    onUpdateDiagram({
      ...diagram,
      slots: nextSlots,
      updated_at: new Date().toISOString(),
    });
    setSelectedOrganismId(null);
  };

  const removeOrganismFromSlot = (
    organismId: string,
    targetLevel: TrophicLevel,
  ) => {
    const nextSlots = diagram.slots.map((slot) => {
      if (slot.trophicLevel !== targetLevel) return slot;
      return {
        ...slot,
        organismIds: slot.organismIds.filter((id) => id !== organismId),
      };
    });
    onUpdateDiagram({
      ...diagram,
      slots: nextSlots,
      updated_at: new Date().toISOString(),
    });
  };

  const handleSetChartType = (chartType: EnergyChartType) => {
    onUpdateDiagram({
      ...diagram,
      chart_type: chartType,
      updated_at: new Date().toISOString(),
    });
  };

  const handleResetDiagram = () => {
    const fresh = buildDefaultEnergyDiagram(preset, diagram.chart_type);
    onUpdateDiagram({
      ...fresh,
      student_name: diagram.student_name,
    });
    setSelectedOrganismId(null);
  };

  const handleClearSlots = () => {
    onUpdateDiagram({
      ...diagram,
      slots: diagram.slots.map((s) => ({ ...s, organismIds: [] })),
      updated_at: new Date().toISOString(),
    });
  };

  const showToast = (msg: string) => {
    setExportStatus(msg);
    window.setTimeout(() => setExportStatus(null), 2600);
  };

  const handleExportJson = () => {
    const payload: EnergyDiagramExportMeta = {
      ...diagram,
      module_id: 'IPAS-SD5-HARMONI-EKOSISTEM-2D',
      updated_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ekolab-bagan-${ecosystemId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Bagan JSON tersimpan!');
  };

  const handleExportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1000;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Warm paper background
    ctx.fillStyle = '#fffdf9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle border frame
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

    // Header
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(diagram.title || `Bagan Transfer Energi ${preset.name}`, 64, 96);

    ctx.fillStyle = '#475569';
    ctx.font = '24px sans-serif';
    const maker = diagram.student_name.trim()
      ? `Pembuat: ${diagram.student_name.trim()}  •  `
      : '';
    ctx.fillText(
      `${maker}${preset.name}  •  Mode: ${
        diagram.chart_type === 'piramida_energi'
          ? 'Piramida Energi'
          : 'Bagan Alir Ekosistem'
      }`,
      64,
      138,
    );

    if (diagram.chart_type === 'piramida_energi') {
      const tiers = [
        { level: 4 as TrophicLevel, label: 'Konsumen III (Puncak)', kkal: `${tenPercentChain[3]} kkal`, w: 460, color: '#ffe4e6', stroke: '#fda4af' },
        { level: 3 as TrophicLevel, label: 'Konsumen II', kkal: `${tenPercentChain[2]} kkal`, w: 680, color: '#fef3c7', stroke: '#fcd34d' },
        { level: 2 as TrophicLevel, label: 'Konsumen I', kkal: `${tenPercentChain[1].toLocaleString('id-ID')} kkal`, w: 920, color: '#e0f2fe', stroke: '#7dd3fc' },
        { level: 1 as TrophicLevel, label: 'Produsen', kkal: `${tenPercentChain[0].toLocaleString('id-ID')} kkal`, w: 1160, color: '#dcfce7', stroke: '#86efac' },
      ];

      tiers.forEach((tier, idx) => {
        const y = 200 + idx * 145;
        const x = (canvas.width - tier.w) / 2;
        const h = 122;
        ctx.fillStyle = tier.color;
        ctx.strokeStyle = tier.stroke;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, y, tier.w, h, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(`${tier.label} (${tier.kkal})`, x + 28, y + 46);

        const orgNames = getSlotOrganisms(tier.level)
          .map((o) => o.name)
          .join(', ');
        ctx.fillStyle = '#334155';
        ctx.font = '22px sans-serif';
        ctx.fillText(orgNames || 'Belum diisi organisme', x + 28, y + 88);
      });
    } else {
      const cols = [
        { level: 1 as TrophicLevel, label: 'Produsen', kkal: '10.000 kkal', color: '#dcfce7', stroke: '#86efac' },
        { level: 2 as TrophicLevel, label: 'Konsumen I', kkal: '1.000 kkal', color: '#e0f2fe', stroke: '#7dd3fc' },
        { level: 3 as TrophicLevel, label: 'Konsumen II', kkal: '100 kkal', color: '#fef3c7', stroke: '#fcd34d' },
        { level: 4 as TrophicLevel, label: 'Konsumen III', kkal: '10 kkal', color: '#ffe4e6', stroke: '#fda4af' },
      ];
      cols.forEach((col, idx) => {
        const x = 76 + idx * 370;
        const y = 260;
        const w = 330;
        const h = 380;
        ctx.fillStyle = col.color;
        ctx.strokeStyle = col.stroke;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(col.label, x + 24, y + 52);
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText(col.kkal, x + 24, y + 88);

        const orgs = getSlotOrganisms(col.level);
        ctx.fillStyle = '#1e293b';
        ctx.font = '21px sans-serif';
        if (orgs.length === 0) {
          ctx.fillText('— Kosong —', x + 24, y + 150);
        } else {
          orgs.slice(0, 5).forEach((o, oi) => {
            ctx.fillText(`• ${o.name}`, x + 24, y + 150 + oi * 38);
          });
        }
      });
    }

    // Footer: Decomposer & Heat note
    const decomposers = getSlotOrganisms(0)
      .map((o) => o.name)
      .join(', ');
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(64, 820, canvas.width - 128, 108, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#78350f';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(
      `Pengurai / Dekomposer: ${decomposers || 'Jamur & Bakteri Pengurai'}`,
      92,
      866,
    );
    ctx.font = '20px sans-serif';
    ctx.fillText(
      'Aturan 10%: ~90% energi dipakai aktivitas & panas tubuh; ~10% tersimpan dan berpindah ke tingkat berikutnya.',
      92,
      904,
    );

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `ekolab-bagan-${ecosystemId}.png`;
    a.click();
    showToast('Gambar PNG berhasil diunduh!');
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const decomposerOrganisms = getSlotOrganisms(0);

  return (
    <div className="paper-desk relative h-full w-full overflow-hidden select-none">
      {/* Main Interactive Diagram Canvas (also marked print-only-diagram for clean PDF printing) */}
      <div
        className={`print-only-diagram relative h-full w-full flex flex-col justify-between transition-all duration-300 pt-16 pb-20 px-4 md:px-6 ${
          drawerOpen && !hudHidden ? 'lg:pr-[356px]' : ''
        }`}
      >
        {/* Top Diagram Title & Validation Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 z-10">
          <div className="frosted-hud rounded-2xl px-4 py-2.5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 border border-emerald-300/70">
              {diagram.chart_type === 'piramida_energi' ? (
                <Layers className="h-5 w-5" />
              ) : (
                <GitBranch className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base md:text-lg font-bold text-slate-900 leading-tight">
                {diagram.title || `Bagan Transfer Energi ${preset.name}`}
              </h2>
              <p className="text-xs text-slate-600">
                {diagram.student_name.trim()
                  ? `Karya: ${diagram.student_name.trim()} • `
                  : ''}
                {preset.name} • Klik organisme di panel kanan lalu klik kotak tingkat trofik.
              </p>
            </div>
          </div>

          {/* Real-time Non-Score Visual Validation Pill */}
          <div
            className={`no-print frosted-hud rounded-2xl px-3.5 py-2 flex items-center gap-2 text-xs font-semibold border ${
              validation.isValid
                ? 'border-emerald-300 bg-emerald-50/90 text-emerald-900'
                : 'border-amber-300 bg-amber-50/90 text-amber-900'
            }`}
          >
            {validation.isValid ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  Struktur bagan rapi! ({validation.readyLevelsCount}/5 tingkat terisi)
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                <span className="max-w-[260px] truncate">
                  {validation.messages[0]}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Center Diagram Workspace (Paper-Craft Pyramid / Flow Canvas) */}
        <div className="relative flex-1 my-3 flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-300/80 bg-[#fcfaf5]/95 shadow-inner p-3 md:p-5">
          {/* Top Sun Source Row */}
          {diagram.show_sun_source && (
            <div className="relative z-10 flex items-center justify-center gap-3 mb-2">
              <div className="inline-flex items-center gap-2.5 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-1.5 shadow-xs">
                {!imgErrors['matahari'] ? (
                  <img
                    src={assetUrl(ABIOTIC_CUTOUTS.matahari)}
                    alt="Matahari"
                    onError={() =>
                      setImgErrors((p) => ({ ...p, matahari: true }))
                    }
                    className="h-8 w-8 object-contain sticker-diecut"
                  />
                ) : (
                  <Sun className="h-6 w-6 text-amber-500" />
                )}
                <div className="text-left">
                  <div className="text-xs font-bold text-amber-950">
                    Sumber Energi: Cahaya Matahari
                  </div>
                  <div className="text-[10px] text-amber-800">
                    Ditangkap oleh Produsen untuk fotosintesis
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Main Interactive Slots: Piramida Energi OR Bagan Alir */}
          {diagram.chart_type === 'piramida_energi' ? (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-2.5 my-1">
              {PYRAMID_LEVELS.map((tier, idx) => {
                const placed = getSlotOrganisms(tier.level);
                const isEven = idx % 2 === 0;
                return (
                  <div
                    key={tier.level}
                    className={`${tier.widthPct} paper-torn-wrap relative`}
                  >
                    {!isEven && (
                      <span
                        aria-hidden="true"
                        className="paper-tape pointer-events-none !absolute -top-2 left-1/2 -translate-x-1/2 z-20 h-3.5 w-16 -rotate-1"
                      />
                    )}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (selectedOrganismId) {
                          assignOrganismToSlot(selectedOrganismId, tier.level);
                        }
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const orgId = e.dataTransfer.getData('text/plain');
                        if (orgId) assignOrganismToSlot(orgId, tier.level);
                      }}
                      onKeyDown={(e) => {
                        if (
                          (e.key === 'Enter' || e.key === ' ') &&
                          selectedOrganismId
                        ) {
                          e.preventDefault();
                          assignOrganismToSlot(selectedOrganismId, tier.level);
                        }
                      }}
                      className={`relative flex items-center justify-between gap-3 transition-all ${
                        isEven
                          ? 'paper-ruled paper-torn-bottom px-4 pt-2.5'
                          : 'paper-grid paper-torn-all'
                      } ${
                        selectedOrganismId
                          ? 'ring-2 ring-amber-400/60 hover:scale-[1.01] cursor-pointer'
                          : tier.borderClass
                      }`}
                    >
                      <div className="shrink-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${tier.badgeClass}`}
                          >
                            {tier.label}
                          </span>
                          <span className="font-mono-tech text-[11px] font-bold text-slate-700">
                            {tier.energyText}
                          </span>
                        </div>
                      </div>

                      {/* Placed Organism Chips */}
                      <div className="flex flex-wrap items-center justify-end gap-1.5 min-h-[40px]">
                        {placed.length === 0 ? (
                          <span className="text-[11px] italic text-slate-400">
                            {selectedOrganismId
                              ? 'Klik untuk taruh di sini'
                              : 'Slot kosong'}
                          </span>
                        ) : (
                          placed.map((org) => (
                            <button
                              key={org.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeOrganismFromSlot(org.id, tier.level);
                              }}
                              title={`Keluarkan ${org.name}`}
                              className="group inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-800 shadow-xs hover:border-rose-400 hover:bg-rose-50 cursor-pointer"
                            >
                              {!imgErrors[org.id] && (
                                <img
                                  src={assetUrl(org.assetPath)}
                                  alt={org.name}
                                  onError={() =>
                                    setImgErrors((p) => ({ ...p, [org.id]: true }))
                                  }
                                  className="h-6 w-6 object-contain"
                                />
                              )}
                              <span>{org.name}</span>
                              <Trash2 className="no-print h-3 w-3 text-slate-400 group-hover:text-rose-600" />
                            </button>
                          ))
                        )}
                      </div>

                      {/* Heat Loss Arrow Tag */}
                      {diagram.show_heat_loss_arrows && (
                        <div className="hidden md:flex items-center gap-1 rounded-full bg-orange-100 border border-orange-200 px-2 py-0.5 text-[10px] font-bold text-orange-800 shrink-0">
                          <Flame className="h-3 w-3" />
                          <span>-90% Panas</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="relative z-10 flex-1 grid grid-cols-2 md:flex md:items-stretch gap-2.5 md:gap-1.5 my-1">
              {FLOW_LEVELS.map((col, idx) => {
                const placed = getSlotOrganisms(col.level);
                const isEven = idx % 2 === 0;
                return (
                  <div key={col.level} className="contents">
                    {idx > 0 && (
                      <div
                        aria-hidden="true"
                        className="hidden md:flex shrink-0 flex-col items-center justify-center gap-0.5 z-20 px-0.5"
                      >
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white border-2 border-amber-400 shadow-sm text-amber-600">
                          <ArrowRight className="h-4 w-4 stroke-[2.5]" />
                        </div>
                        <span className="rounded bg-amber-100/95 border border-amber-300/80 px-1 py-0.2 text-[9px] font-bold text-amber-900">
                          10%
                        </span>
                      </div>
                    )}
                    <div className="paper-torn-wrap relative flex flex-1 min-w-0">
                    {!isEven && (
                      <span
                        aria-hidden="true"
                        className="paper-tape pointer-events-none !absolute -top-2 left-1/2 -translate-x-1/2 z-20 h-3.5 w-14 rotate-1"
                      />
                    )}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (selectedOrganismId) {
                          assignOrganismToSlot(selectedOrganismId, col.level);
                        }
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const orgId = e.dataTransfer.getData('text/plain');
                        if (orgId) assignOrganismToSlot(orgId, col.level);
                      }}
                      onKeyDown={(e) => {
                        if (
                          (e.key === 'Enter' || e.key === ' ') &&
                          selectedOrganismId
                        ) {
                          e.preventDefault();
                          assignOrganismToSlot(selectedOrganismId, col.level);
                        }
                      }}
                      className={`relative flex-1 flex flex-col justify-between transition-all ${
                        isEven
                          ? 'paper-ruled paper-torn-bottom p-3'
                          : 'paper-grid paper-torn-all'
                      } ${
                        selectedOrganismId
                          ? 'ring-2 ring-amber-400/60 cursor-pointer'
                          : 'border border-slate-300/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${col.badgeClass}`}
                          >
                            {col.label}
                          </span>
                          <span className="font-mono-tech text-[11px] font-bold text-slate-700">
                            {col.energyText}
                          </span>
                        </div>

                        {diagram.show_heat_loss_arrows && (
                          <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-orange-100 border border-orange-200 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                            <Flame className="h-3 w-3" />
                            <span>Panas &amp; Aktivitas 90%</span>
                          </div>
                        )}
                      </div>

                      <div className="my-2 flex-1 flex flex-col items-center justify-center gap-1.5">
                        {placed.length === 0 ? (
                          <span className="text-[11px] italic text-slate-400 text-center">
                            {selectedOrganismId
                              ? 'Klik untuk menempatkan'
                              : 'Belum ada makhluk hidup'}
                          </span>
                        ) : (
                          placed.map((org) => (
                            <button
                              key={org.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeOrganismFromSlot(org.id, col.level);
                              }}
                              className="group w-full flex items-center gap-2 rounded-xl bg-white border border-slate-300 px-2.5 py-1.5 text-left text-xs font-semibold text-slate-800 shadow-xs hover:border-rose-400 hover:bg-rose-50 cursor-pointer"
                            >
                              {!imgErrors[org.id] && (
                                <img
                                  src={assetUrl(org.assetPath)}
                                  alt={org.name}
                                  onError={() =>
                                    setImgErrors((p) => ({ ...p, [org.id]: true }))
                                  }
                                  className="h-8 w-8 object-contain shrink-0"
                                />
                              )}
                              <span className="flex-1 truncate">{org.name}</span>
                              <Trash2 className="no-print h-3.5 w-3.5 text-slate-400 group-hover:text-rose-600 shrink-0" />
                            </button>
                          ))
                        )}
                      </div>

                      <div className="text-center text-[10px] font-semibold text-slate-500">
                        {idx < FLOW_LEVELS.length - 1
                          ? '10% energi mengalir ke kanan →'
                          : 'Konsumen puncak ekosistem'}
                      </div>
                    </div>
                  </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Bottom Decomposer Cycle Slot */}
          {diagram.show_decomposer_cycle && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (selectedOrganismId) {
                  assignOrganismToSlot(selectedOrganismId, 0);
                }
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const orgId = e.dataTransfer.getData('text/plain');
                if (orgId) assignOrganismToSlot(orgId, 0);
              }}
              className={`relative z-10 mt-2 rounded-2xl border-2 px-4 py-2 flex flex-wrap items-center justify-between gap-2 transition-all ${
                selectedOrganismId
                  ? 'border-dashed border-amber-700 bg-amber-50 cursor-pointer ring-2 ring-amber-400/40'
                  : 'border-amber-900/20 bg-amber-50/85'
              }`}
            >
              <div className="flex items-center gap-2">
                <Recycle className="h-4 w-4 text-amber-800" />
                <span className="text-xs font-bold text-amber-950">
                  Dekomposer / Pengurai
                </span>
                <span className="text-[11px] text-amber-800 hidden sm:inline">
                  (Mengembalikan nutrisi tanah ke Produsen)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {decomposerOrganisms.length === 0 ? (
                  <span className="text-[11px] italic text-amber-700">
                    {selectedOrganismId
                      ? 'Klik untuk taruh Pengurai'
                      : 'Tambahkan Pengurai'}
                  </span>
                ) : (
                  decomposerOrganisms.map((org) => (
                    <button
                      key={org.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeOrganismFromSlot(org.id, 0);
                      }}
                      className="group inline-flex items-center gap-1.5 rounded-xl bg-white border border-amber-300 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:border-rose-400 hover:bg-rose-50 cursor-pointer"
                    >
                      {!imgErrors[org.id] && (
                        <img
                          src={assetUrl(org.assetPath)}
                          alt={org.name}
                          onError={() =>
                            setImgErrors((p) => ({ ...p, [org.id]: true }))
                          }
                          className="h-6 w-6 object-contain"
                        />
                      )}
                      <span>{org.name}</span>
                      <Trash2 className="no-print h-3 w-3 text-slate-400 group-hover:text-rose-600" />
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Collapsible Paper Drawer: Organism Palette & Properties */}
      {!hudHidden && (
        <aside
          className={`no-print inspector-adaptive fixed top-16 right-3 z-20 transition-all duration-300 ${
            drawerOpen ? 'w-[330px]' : 'w-auto'
          }`}
        >
          {!drawerOpen ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Palet Bagan</span>
            </button>
          ) : (
            <div className="paper-torn-wrap">
              <div className="paper-ring-holes paper-torn-bottom paper-ruled flex max-h-[calc(100vh-148px)] flex-col overflow-hidden border border-slate-300/70">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-700" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Penyusun Bagan Energi
                  </h3>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    title="Lipat Panel"
                    aria-label="Lipat Panel"
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="lab-scroll overflow-y-auto px-4 py-3 space-y-3 text-xs">
                {/* Chart Label Customization */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                  <div>
                    <label
                      htmlFor="diagram-title-input"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Judul Bagan
                    </label>
                    <input
                      id="diagram-title-input"
                      type="text"
                      value={diagram.title}
                      onChange={(e) =>
                        onUpdateDiagram({ ...diagram, title: e.target.value })
                      }
                      placeholder={`Bagan Transfer Energi ${preset.name}`}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-800 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="student-name-input"
                      className="block text-[11px] font-bold text-slate-700 mb-1"
                    >
                      Nama Pembuat (Opsional)
                    </label>
                    <input
                      id="student-name-input"
                      type="text"
                      value={diagram.student_name}
                      onChange={(e) =>
                        onUpdateDiagram({
                          ...diagram,
                          student_name: e.target.value,
                        })
                      }
                      placeholder="Contoh: Siti / Kelompok 2"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-800 focus:outline-none"
                    />
                  </div>

                  {/* Layer Toggles */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDiagram({
                          ...diagram,
                          show_sun_source: !diagram.show_sun_source,
                        })
                      }
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                        diagram.show_sun_source
                          ? 'bg-amber-100 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      Matahari
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDiagram({
                          ...diagram,
                          show_heat_loss_arrows: !diagram.show_heat_loss_arrows,
                        })
                      }
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                        diagram.show_heat_loss_arrows
                          ? 'bg-orange-100 border-orange-300 text-orange-900'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      Panah Panas
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDiagram({
                          ...diagram,
                          show_decomposer_cycle: !diagram.show_decomposer_cycle,
                        })
                      }
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                        diagram.show_decomposer_cycle
                          ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      Pengurai
                    </button>
                  </div>
                </div>

                {/* Organism Cutout Palette */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-slate-800">
                      Pilih Makhluk Hidup ({preset.shortName})
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleClearSlots}
                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
                      >
                        Kosongkan
                      </button>
                      <button
                        type="button"
                        onClick={handleResetDiagram}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Contoh
                      </button>
                    </div>
                  </div>

                  {selectedOrganismId && (
                    <div className="mb-2 rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1.5 text-[11px] font-semibold text-amber-950">
                      Dipilih:{' '}
                      {organismsById.get(selectedOrganismId)?.name ?? ''} — klik
                      kotak tingkat trofik di bagan!
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    {preset.organisms.map((org) => {
                      const isSelected = selectedOrganismId === org.id;
                      return (
                        <button
                          key={org.id}
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData('text/plain', org.id)
                          }
                          onClick={() =>
                            setSelectedOrganismId((prev) =>
                              prev === org.id ? null : org.id,
                            )
                          }
                          className={`touch-target flex items-center gap-2 rounded-xl border p-1.5 text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'border-slate-900 bg-amber-50 ring-2 ring-slate-900/15'
                              : 'border-slate-200 bg-white hover:border-slate-400'
                          }`}
                        >
                          {!imgErrors[org.id] ? (
                            <img
                              src={assetUrl(org.assetPath)}
                              alt={org.name}
                              onError={() =>
                                setImgErrors((p) => ({ ...p, [org.id]: true }))
                              }
                              className="h-8 w-8 object-contain shrink-0"
                            />
                          ) : (
                            <Plus className="h-5 w-5 text-slate-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-900 truncate">
                              {org.name}
                            </div>
                            <div className="text-[9px] font-medium text-slate-500 truncate">
                              {org.roleLabel}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            </div>
          )}
        </aside>
      )}

      {/* Bottom-Center Floating Dock: Mode Switch + Export PNG / PDF / JSON */}
      {!hudHidden && (
        <div className="no-print fixed bottom-3 left-1/2 -translate-x-1/2 z-30 frosted-hud rounded-2xl p-1.5 flex items-center gap-1.5 max-w-[96vw] overflow-x-auto">
          <button
            type="button"
            onClick={() => handleSetChartType('bagan_alir')}
            className={`touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              diagram.chart_type === 'bagan_alir'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <GitBranch className="h-4 w-4" />
            <span>Bagan Alir Ekosistem</span>
          </button>

          <button
            type="button"
            onClick={() => handleSetChartType('piramida_energi')}
            className={`touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              diagram.chart_type === 'piramida_energi'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Piramida Energi</span>
          </button>

          <div className="h-6 w-px bg-slate-300/70 mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={handleExportPng}
            className="touch-target flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Simpan PNG</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="touch-target flex items-center gap-1.5 rounded-xl bg-sky-700 px-3 py-2 text-xs font-bold text-white hover:bg-sky-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            title="Ekspor JSON (IPAS-SD5-HARMONI-EKOSISTEM-2D)"
            className="touch-target flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileJson className="h-4 w-4" />
            <span>JSON</span>
          </button>
        </div>
      )}

      {/* Export Toast Feedback */}
      {exportStatus && (
        <div className="no-print fixed bottom-20 left-1/2 -translate-x-1/2 z-40 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-lg">
          {exportStatus}
        </div>
      )}
    </div>
  );
}
