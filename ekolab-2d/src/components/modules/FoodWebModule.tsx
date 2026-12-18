import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Link2,
  Minus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { assetUrl } from '../../data/ecosystemData';
import {
  findFoodChains,
  getPossiblePreyAndPredators,
  simulateFoodWebDisruption,
  validateFoodWebLink,
} from '../../engine/foodWebEngine';
import type {
  DisruptionImpactDirection,
  EcosystemConditionState,
  EcosystemPreset,
  FoodChainPath,
  FoodWebLink,
  Organism,
  PopulationChange,
  TrophicLevel,
} from '../../types/ecosystem';

export interface FoodWebModuleProps {
  preset: EcosystemPreset;
  links: FoodWebLink[];
  onChangeLinks: (links: FoodWebLink[]) => void;
  onResetLinks: () => void;
  focusMode: boolean;
}

type FoodWebSubTab = 'jaring' | 'whatif';

const TROPHIC_BADGE_STYLES: Record<number, string> = {
  1: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  2: 'bg-sky-100 text-sky-900 border-sky-300',
  3: 'bg-amber-100 text-amber-900 border-amber-300',
  4: 'bg-rose-100 text-rose-900 border-rose-300',
  0: 'bg-stone-200 text-stone-900 border-stone-400',
};

const TIER_Y_PCT: Record<TrophicLevel, number> = {
  4: 19,
  3: 35.5,
  2: 52,
  1: 68.5,
  0: 84,
};

const TIER_GUIDE_LABELS: Array<{ level: TrophicLevel; label: string; yPct: number }> = [
  { level: 4, label: 'Konsumen Puncak', yPct: 19 },
  { level: 3, label: 'Konsumen II', yPct: 35.5 },
  { level: 2, label: 'Konsumen I', yPct: 52 },
  { level: 1, label: 'Produsen', yPct: 68.5 },
  { level: 0, label: 'Pengurai', yPct: 84 },
];

function computeCurvedPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const offset = Math.min(34, dist * 0.14);
  const cx = (x1 + x2) / 2 + nx * offset;
  const cy = (y1 + y2) / 2 + ny * offset;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

function getImpactBadge(direction: DisruptionImpactDirection) {
  switch (direction) {
    case 'naik':
      return {
        label: '↑ Naik',
        cls: 'bg-amber-500 text-white border-amber-600',
        Icon: ArrowUpRight,
      };
    case 'turun':
      return {
        label: '↓ Turun',
        cls: 'bg-sky-600 text-white border-sky-700',
        Icon: ArrowDownRight,
      };
    case 'terancam':
      return {
        label: '⚠ Terancam',
        cls: 'bg-rose-600 text-white border-rose-700',
        Icon: AlertTriangle,
      };
    default:
      return {
        label: '● Stabil',
        cls: 'bg-emerald-600 text-white border-emerald-700',
        Icon: Minus,
      };
  }
}

export function FoodWebModule({
  preset,
  links,
  onChangeLinks,
  onResetLinks,
  focusMode,
}: FoodWebModuleProps) {
  const [subTab, setSubTab] = useState<FoodWebSubTab>('jaring');
  const [drawerOpen, setDrawerOpen] = useState(true);

  // 2A: Click-to-connect & chain highlighting state
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [inspectedId, setInspectedId] = useState<string>(preset.organisms[0]?.id ?? '');
  const [feedback, setFeedback] = useState<{ valid: boolean; text: string } | null>(null);
  const [chains, setChains] = useState<FoodChainPath[]>([]);
  const [activeChainIdx, setActiveChainIdx] = useState<number | null>(null);

  // 2B: What-If Disruption state
  const [targetId, setTargetId] = useState<string>(
    preset.organisms.find((o) => o.trophicLevel === 2)?.id ?? preset.organisms[0]?.id ?? '',
  );
  const [change, setChange] = useState<PopulationChange>('turun');

  useEffect(() => {
    setSourceId(null);
    setFeedback(null);
    setChains([]);
    setActiveChainIdx(null);
    setInspectedId(preset.organisms[0]?.id ?? '');
    setTargetId(
      preset.organisms.find((o) => o.trophicLevel === 2)?.id ?? preset.organisms[0]?.id ?? '',
    );
    setChange('turun');
  }, [preset]);

  const orgById = useMemo(
    () => new Map(preset.organisms.map((o) => [o.id, o])),
    [preset.organisms],
  );

  // Clean, collision-free tiered fullscreen positions (in percentage 0..100)
  const nodePositions = useMemo(() => {
    const map = new Map<string, { xPct: number; yPct: number }>();
    const xMin = 12;
    const xMax = !focusMode && drawerOpen ? 69 : 86;

    const byTier = new Map<TrophicLevel, Organism[]>();
    for (const org of preset.organisms) {
      const list = byTier.get(org.trophicLevel) ?? [];
      list.push(org);
      byTier.set(org.trophicLevel, list);
    }

    for (const [tier, orgs] of byTier.entries()) {
      // Preserve gentle left-to-right ordering from defaultX
      const sorted = [...orgs].sort((a, b) => a.defaultX - b.defaultX);
      const yPct = TIER_Y_PCT[tier] ?? 52;
      const n = sorted.length;
      sorted.forEach((org, idx) => {
        const xPct =
          n === 1
            ? (xMin + xMax) / 2
            : xMin + ((idx + 0.5) / n) * (xMax - xMin);
        map.set(org.id, { xPct, yPct });
      });
    }
    return map;
  }, [preset.organisms, focusMode, drawerOpen]);

  const activeLinksForWhatIf = links.length > 0 ? links : preset.defaultFoodWebLinks;

  const disruptionResult = useMemo(
    () =>
      simulateFoodWebDisruption(
        preset.id,
        preset.organisms,
        activeLinksForWhatIf,
        targetId,
        change,
      ),
    [preset.id, preset.organisms, activeLinksForWhatIf, targetId, change],
  );

  const whatIfDioramaState: EcosystemConditionState = useMemo(() => {
    if (change === 'normal') return 'normal';
    const targetOrg = orgById.get(targetId);
    if (!targetOrg) return 'normal';
    if (targetOrg.trophicLevel === 0) return 'tanpa-pengurai';
    if (targetOrg.isApexPredator || targetOrg.trophicLevel >= 3) return 'tanpa-predator';
    return 'normal';
  }, [change, orgById, targetId]);

  const activeChain: FoodChainPath | null =
    activeChainIdx !== null && chains[activeChainIdx] ? chains[activeChainIdx] : null;

  const activeChainLinkSet = useMemo(() => {
    const set = new Set<string>();
    if (!activeChain) return set;
    for (let i = 0; i < activeChain.organismIds.length - 1; i++) {
      set.add(`${activeChain.organismIds[i]}__${activeChain.organismIds[i + 1]}`);
    }
    return set;
  }, [activeChain]);

  const hints = useMemo(
    () =>
      inspectedId
        ? getPossiblePreyAndPredators(inspectedId, preset.defaultFoodWebLinks)
        : { preyIds: [], predatorIds: [] },
    [inspectedId, preset.defaultFoodWebLinks],
  );

  const handleNodeClick = (org: Organism) => {
    setInspectedId(org.id);

    if (subTab === 'whatif') {
      setTargetId(org.id);
      return;
    }

    if (!sourceId) {
      setSourceId(org.id);
      setFeedback({
        valid: true,
        text: `Sumber energi dipilih: ${org.name}. Sekarang klik pemakannya (penerima energi)!`,
      });
      return;
    }

    if (sourceId === org.id) {
      setSourceId(null);
      setFeedback(null);
      return;
    }

    const fromOrg = orgById.get(sourceId);
    if (!fromOrg) {
      setSourceId(null);
      return;
    }

    const result = validateFoodWebLink(fromOrg, org, links);
    setFeedback({ valid: result.valid, text: result.reason });
    if (result.valid) {
      const nextLink: FoodWebLink = {
        id: `${fromOrg.id}__${org.id}`,
        from: fromOrg.id,
        to: org.id,
        energyPctTransferred: 10,
      };
      onChangeLinks([...links, nextLink]);
      setSourceId(null);
    } else {
      setSourceId(null);
    }
  };

  const handleCheckChains = () => {
    const found = findFoodChains(preset.organisms, links);
    setChains(found);
    if (found.length > 0) {
      setActiveChainIdx(0);
      const names = found[0].organismIds
        .map((id) => orgById.get(id)?.name ?? id)
        .join(' → ');
      setFeedback({
        valid: true,
        text: `Ditemukan ${found.length} rantai makanan! Contoh: ${names}`,
      });
    } else {
      setActiveChainIdx(null);
      setFeedback({
        valid: false,
        text: 'Belum ada rantai makanan lengkap. Mulai hubungkan dari Produsen (tumbuhan) ke Konsumen!',
      });
    }
  };

  const displayedLinks = subTab === 'whatif' ? activeLinksForWhatIf : links;
  const inspectedOrg = orgById.get(inspectedId);
  const targetOrg = orgById.get(targetId);

  return (
    <div className="paper-desk relative h-full w-full overflow-hidden bg-[#F4F1EA]">
      {/* Fullscreen Edge-to-Edge Paper Field-Journal Backdrop */}
      <div className="absolute inset-0 w-full h-full">
        {/* Soft watermarked diorama layer */}
        <img
          src={assetUrl(preset.assets.dioramas.normal)}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.13] select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#F4F1EA]/45"
        />

        {/* Subtle Trophic Tier Guide Lines along the left margin */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          {TIER_GUIDE_LABELS.map((tier) => (
            <div
              key={tier.level}
              style={{ top: `${tier.yPct}%` }}
              className="absolute left-0 right-0 -translate-y-1/2 flex items-center"
            >
              <span className="ml-3 rounded-md bg-[#F4F1EA]/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-500/80 border border-stone-300/60">
                {tier.label}
              </span>
              <div className="ml-2 flex-1 border-t border-dashed border-stone-400/35" />
            </div>
          ))}
        </div>

        {/* Top-left floating action bar & feedback */}
        {!focusMode && (
          <div className="no-print pointer-events-none absolute top-16 left-3 right-3 z-20 flex flex-wrap items-center gap-2">
            {subTab === 'jaring' ? (
              <div className="pointer-events-auto frosted-hud flex flex-wrap items-center gap-1.5 rounded-xl px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetLinks();
                    setChains([]);
                    setActiveChainIdx(null);
                    setFeedback({
                      valid: true,
                      text: `Jaring makanan lengkap ${preset.shortName} dimuat (${preset.defaultFoodWebLinks.length} hubungan).`,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Muat Jaring Lengkap
                </button>

                <button
                  type="button"
                  onClick={handleCheckChains}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-amber-300" />
                  Cek Rantai Makanan
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onChangeLinks([]);
                    setChains([]);
                    setActiveChainIdx(null);
                    setSourceId(null);
                    setFeedback({
                      valid: true,
                      text: 'Kanvas dikosongkan. Klik dua makhluk hidup untuk membuat panah energi!',
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Kosongkan
                </button>
              </div>
            ) : (
              <div className="pointer-events-auto frosted-hud flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-slate-800">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  Klik salah satu kartu spesimen untuk menguji dampak gangguannya!
                </span>
              </div>
            )}

            {feedback && subTab === 'jaring' && (
              <div
                className={`pointer-events-auto rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-md ${
                  feedback.valid
                    ? 'border-emerald-300 bg-emerald-50/95 text-emerald-950'
                    : 'border-rose-300 bg-rose-50/95 text-rose-950'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </div>
        )}

        {/* Fullscreen SVG Curved Energy Arrows aligned to exact card centers */}
        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full pointer-events-auto"
        >
          <defs>
            <marker
              id="arrow-default"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
            </marker>
            <marker
              id="arrow-chain"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
            </marker>
            <marker
              id="arrow-disrupt"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#e11d48" />
            </marker>
          </defs>

          {displayedLinks.map((link) => {
            const fromPos = nodePositions.get(link.from);
            const toPos = nodePositions.get(link.to);
            if (!fromPos || !toPos) return null;

            const d = computeCurvedPath(
              fromPos.xPct * 10,
              fromPos.yPct * 10,
              toPos.xPct * 10,
              toPos.yPct * 10,
            );
            const isChainHighlighted = activeChainLinkSet.has(link.id);
            const isDisruptedEdge =
              subTab === 'whatif' &&
              change !== 'normal' &&
              (link.from === targetId || link.to === targetId);

            const stroke = isDisruptedEdge
              ? '#e11d48'
              : isChainHighlighted
                ? '#d97706'
                : '#475569';
            const markerEnd = isDisruptedEdge
              ? 'url(#arrow-disrupt)'
              : isChainHighlighted
                ? 'url(#arrow-chain)'
                : 'url(#arrow-default)';

            return (
              <g key={link.id}>
                {subTab === 'jaring' && (
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={18}
                    className="cursor-pointer"
                    onClick={() => {
                      onChangeLinks(links.filter((l) => l.id !== link.id));
                      setFeedback({
                        valid: true,
                        text: `Panah ${orgById.get(link.from)?.name ?? link.from} → ${orgById.get(link.to)?.name ?? link.to} dihapus.`,
                      });
                    }}
                  >
                    <title>Klik panah untuk menghapus hubungan ini</title>
                  </path>
                )}
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isChainHighlighted || isDisruptedEdge ? 3.2 : 2.1}
                  strokeDasharray={isDisruptedEdge ? '6 5' : undefined}
                  strokeOpacity={activeChain && !isChainHighlighted ? 0.25 : 0.85}
                  markerEnd={markerEnd}
                  className="pointer-events-none transition-all duration-200"
                />
              </g>
            );
          })}
        </svg>

        {/* Tactile Paper Specimen Cards */}
        {preset.organisms.map((org, idx) => {
          const pos = nodePositions.get(org.id);
          if (!pos) return null;

          const isSource = subTab === 'jaring' && sourceId === org.id;
          const isSelectedTarget = subTab === 'whatif' && targetId === org.id;
          const isInActiveChain = activeChain?.organismIds.includes(org.id) ?? false;
          const isHintPrey = subTab === 'jaring' && hints.preyIds.includes(org.id);
          const isHintPred = subTab === 'jaring' && hints.predatorIds.includes(org.id);

          const impact = disruptionResult.impacts[org.id];
          const badge = impact ? getImpactBadge(impact.direction) : null;
          const tiltClass = idx % 2 === 0 ? '-rotate-1' : 'rotate-1';

          const isEven = idx % 2 === 0;

          return (
            <div
              key={org.id}
              style={{
                left: `${pos.xPct}%`,
                top: `${pos.yPct}%`,
              }}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-200 hover:rotate-0 hover:-translate-y-[54%] ${
                isSource || isSelectedTarget || isInActiveChain
                  ? 'z-20 rotate-0 scale-105'
                  : `z-10 ${tiltClass}`
              }`}
            >
              {/* Translucent Masking-Tape Strip on torn-all cards */}
              {!isEven && (
                <span
                  aria-hidden="true"
                  className="paper-tape pointer-events-none !absolute -top-2 left-1/2 -translate-x-1/2 h-2.5 w-9 -rotate-2 z-20"
                />
              )}

              {/* What-If Cascade Badge */}
              {subTab === 'whatif' && change !== 'normal' && badge && (
                <span
                  className={`absolute -top-3.5 right-0 z-20 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[9px] font-bold shadow-xs ${badge.cls}`}
                >
                  {badge.label}
                </span>
              )}

              <button
                type="button"
                onClick={() => handleNodeClick(org)}
                className="relative flex flex-col items-center cursor-pointer"
              >
                {/* Torn-paper background layer isolated from foreground text */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 paper-torn-wrap"
                >
                  <span
                    className={`block h-full w-full transition-colors ${
                      isEven
                        ? 'paper-ring-holes paper-ruled paper-torn-bottom'
                        : 'paper-grid paper-torn-all'
                    } ${
                      isSource || isSelectedTarget
                        ? 'ring-2 ring-amber-500 bg-amber-50/90'
                        : isInActiveChain
                          ? 'ring-2 ring-amber-600'
                          : isHintPrey
                            ? 'bg-sky-50/95'
                            : isHintPred
                              ? 'bg-rose-50/95'
                              : ''
                    }`}
                  />
                </span>

                {/* Foreground content outside filter/clip-path */}
                <span
                  className={`relative z-10 flex flex-col items-center ${
                    isEven ? 'pt-6 pb-4 px-2.5' : 'py-3 px-3.5'
                  }`}
                >
                  <img
                    src={assetUrl(org.assetPath)}
                    alt={org.name}
                    draggable={false}
                    className={`h-10 w-10 sm:h-11 sm:w-11 object-contain transition-opacity ${
                      subTab === 'whatif' && targetId === org.id && change === 'hilang'
                        ? 'opacity-25 grayscale'
                        : 'opacity-100'
                    }`}
                  />
                  <span className="mt-0.5 whitespace-nowrap text-[10px] sm:text-[11px] font-bold text-slate-900 leading-tight">
                    {org.name}
                  </span>
                  <span
                    className={`mt-0.5 rounded-full border px-1.5 py-0 text-[9px] font-semibold whitespace-nowrap ${
                      TROPHIC_BADGE_STYLES[org.trophicLevel] ?? TROPHIC_BADGE_STYLES[0]
                    }`}
                  >
                    {org.trophicLevel === 0
                      ? 'Pengurai'
                      : org.trophicLevel === 1
                        ? 'Produsen'
                        : `Kons. ${org.trophicLevel - 1}`}
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Sub-Mode Switcher */}
      {!focusMode && (
        <div className="no-print fixed bottom-3 left-1/2 -translate-x-1/2 z-25 flex items-center gap-1 frosted-hud rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSubTab('jaring')}
            className={`touch-target flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
              subTab === 'jaring'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Link2 className="h-4 w-4 shrink-0" />
            <span>2A. Rantai &amp; Jaring Makanan</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('whatif')}
            className={`touch-target flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
              subTab === 'whatif'
                ? 'bg-rose-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>2B. Simulasi What-If Gangguan</span>
          </button>
        </div>
      )}

      {/* Collapsible Right Paper Drawer */}
      {!focusMode && (
        <aside className="no-print fixed top-18 right-3 z-25 flex flex-col items-end max-h-[calc(100vh-92px)]">
          {!drawerOpen ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Panel Jaring Makanan</span>
            </button>
          ) : (
            <div className="paper-torn-wrap w-[348px] max-w-[calc(100vw-24px)]">
              <div className="paper-ring-holes paper-torn-bottom bg-[#FAF8F3] flex flex-col max-h-[calc(100vh-96px)] rounded-t-md">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    {preset.shortName}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 truncate">
                    {subTab === 'jaring'
                      ? 'Perakit Jaring Makanan'
                      : 'Simulasi What-If Gangguan'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Tutup Panel Jaring Makanan"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="lab-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3 text-xs">
                {subTab === 'jaring' ? (
                  <>
                    <div className="paper-torn-wrap">
                      <div className="paper-torn-bottom paper-ring-holes paper-ruled px-3.5 pb-4 space-y-1">
                        <div className="font-bold text-amber-950 flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                          Cara Menyambung Panah Energi
                        </div>
                        <p className="text-[11px] text-slate-700 leading-relaxed">
                          1. Klik <strong>sumber makanan</strong>, lalu klik{' '}
                          <strong>pemakannya</strong> (misalnya: Padi → Belalang).
                          <br />
                          2. Klik garis panah jika ingin menghapusnya.
                        </p>
                      </div>
                    </div>

                    {inspectedOrg && (
                      <div className="paper-torn-wrap">
                        <div className="paper-torn-bottom paper-grid px-3.5 pt-3 pb-4 space-y-2">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={assetUrl(inspectedOrg.assetPath)}
                              alt={inspectedOrg.name}
                              className="h-12 w-12 object-contain rounded-lg bg-white/80 p-1 border border-stone-200"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-slate-900">
                                {inspectedOrg.name}
                              </div>
                              <div className="text-[11px] font-semibold text-emerald-700">
                                {inspectedOrg.roleLabel}
                              </div>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-700 leading-snug">
                            {inspectedOrg.dietDescription}
                          </p>
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            {hints.preyIds.length > 0 && (
                              <span className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-sky-900">
                                Sumber energi:{' '}
                                {hints.preyIds.map((id) => orgById.get(id)?.name).join(', ')}
                              </span>
                            )}
                            {hints.predatorIds.length > 0 && (
                              <span className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-rose-900">
                                Dimakan oleh:{' '}
                                {hints.predatorIds.map((id) => orgById.get(id)?.name).join(', ')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          Rantai Makanan Terdeteksi ({chains.length})
                        </span>
                        <span className="font-mono-tech text-[11px] font-bold text-slate-600">
                          {links.length} panah
                        </span>
                      </div>
                      {chains.length === 0 ? (
                        <p className="text-[11px] text-slate-500">
                          Klik tombol <strong>Cek Rantai Makanan</strong> di atas kanvas untuk
                          menyorot jalur energi dari produsen.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto lab-scroll pr-1">
                          {chains.slice(0, 8).map((chain, idx) => {
                            const active = activeChainIdx === idx;
                            return (
                              <button
                                key={chain.id}
                                type="button"
                                onClick={() => setActiveChainIdx(active ? null : idx)}
                                className={`w-full text-left rounded-lg border px-2.5 py-2 text-[11px] transition-colors cursor-pointer ${
                                  active
                                    ? 'border-amber-500 bg-amber-50 font-bold text-amber-950'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {chain.organismIds
                                  .map((id) => orgById.get(id)?.name ?? id)
                                  .join(' → ')}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          1. Pilih Makhluk Hidup yang Terganggu
                        </label>
                        <select
                          value={targetId}
                          onChange={(e) => setTargetId(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-rose-600"
                        >
                          {preset.organisms.map((org) => (
                            <option key={org.id} value={org.id}>
                              {org.name} ({org.roleLabel})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                          2. Pilih Kondisi Populasi {targetOrg?.name}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: 'normal', label: 'Normal (Seimbang)' },
                              { id: 'turun', label: 'Menurun Drastis' },
                              { id: 'hilang', label: 'Punah / Hilang' },
                              { id: 'naik', label: 'Meningkat Pesat' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setChange(opt.id);
                              }}
                              className={`touch-target rounded-xl border px-2.5 py-2 text-[11px] font-bold transition-all cursor-pointer ${
                                change === opt.id
                                  ? opt.id === 'normal'
                                    ? 'border-emerald-600 bg-emerald-700 text-white'
                                    : 'border-rose-700 bg-rose-700 text-white'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">Keseimbangan Ekosistem</span>
                        <span className="font-mono-tech text-sm font-bold text-slate-900">
                          {disruptionResult.ecosystemStability}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full transition-all duration-300 ${
                            disruptionResult.ecosystemStability >= 75
                              ? 'bg-emerald-600'
                              : disruptionResult.ecosystemStability >= 45
                                ? 'bg-amber-500'
                                : 'bg-rose-600'
                          }`}
                          style={{ width: `${disruptionResult.ecosystemStability}%` }}
                        />
                      </div>

                      <div className="relative h-28 w-full overflow-hidden rounded-xl border border-slate-200">
                        <img
                          src={assetUrl(preset.assets.dioramas[whatIfDioramaState])}
                          alt={`Kondisi diorama ${whatIfDioramaState}`}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1.5 left-2 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                          Diorama: {whatIfDioramaState}
                        </span>
                      </div>

                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                        <p className="text-[11px] leading-relaxed text-slate-800">
                          {disruptionResult.summary}
                        </p>
                      </div>

                      {change !== 'normal' && (
                        <button
                          type="button"
                          onClick={() => setChange('normal')}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Kembalikan ke Kondisi Seimbang
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
