import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Flame,
  GitBranch,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { getAsset } from '../../data/assetManifest';
import { DISRUPTION_SCENARIOS, HIERARCHY_PATHS } from '../../data/biologyData';
import { useLab } from '../../store/LabContext';
import type { HierarchyTierItem } from '../../types/lab';
import { evaluateHierarchyOrder } from '../../utils/scoring';
import { InteractiveCanvas } from '../canvas/InteractiveCanvas';

const INITIAL_SCRAMBLED_LEVELS: Record<'animal' | 'plant', number[]> = {
  animal: [3, 1, 5, 2, 4],
  plant: [4, 2, 5, 1, 3],
};

export const HierarchyModule: React.FC = () => {
  const {
    specimen,
    setSpecimen,
    hierarchySubMode,
    setHierarchySubMode,
    hudHidden,
    setActiveModule,
    progress,
    markHierarchySolved,
    markDominoSolved,
  } = useLab();

  const pathId: 'animal' | 'plant' = specimen === 'animal' ? 'animal' : 'plant';
  const currentPath = HIERARCHY_PATHS[pathId];

  const [slotLevels, setSlotLevels] = useState<(number | null)[]>(() =>
    progress.hierarchyPlantSolved ? [1, 2, 3, 4, 5] : [null, null, null, null, null]
  );

  useEffect(() => {
    const solved =
      pathId === 'animal' ? progress.hierarchyAnimalSolved : progress.hierarchyPlantSolved;
    if (solved) {
      setSlotLevels([1, 2, 3, 4, 5]);
    } else {
      setSlotLevels([null, null, null, null, null]);
    }
  }, [pathId, progress.hierarchyAnimalSolved, progress.hierarchyPlantSolved]);

  const placedSet = new Set(slotLevels.filter((x): x is number => x !== null));
  const trayTiers = useMemo(() => {
    const order = INITIAL_SCRAMBLED_LEVELS[pathId];
    return order
      .map((lvl) => currentPath.tiers.find((t) => t.level === lvl)!)
      .filter((t) => !placedSet.has(t.level));
  }, [pathId, currentPath, placedSet]);

  const chainSolved = evaluateHierarchyOrder(
    slotLevels.map((x) => String(x ?? '')),
    ['1', '2', '3', '4', '5']
  );

  const handlePlaceTier = (tier: HierarchyTierItem) => {
    const nextEmptyIdx = slotLevels.findIndex((v) => v === null);
    if (nextEmptyIdx === -1) return;
    const next = [...slotLevels];
    next[nextEmptyIdx] = tier.level;
    setSlotLevels(next);
    if (evaluateHierarchyOrder(next.map((x) => String(x ?? '')), ['1', '2', '3', '4', '5'])) {
      markHierarchySolved(pathId);
    }
  };

  const handleClearSlot = (idx: number) => {
    if (chainSolved) return;
    const next = [...slotLevels];
    next[idx] = null;
    setSlotLevels(next);
  };

  // Domino Disruption Simulator state
  const [scenarioIdx, setScenarioIdx] = useState<number>(pathId === 'plant' ? 0 : 1);
  const scenario = DISRUPTION_SCENARIOS[scenarioIdx] ?? DISRUPTION_SCENARIOS[0];
  const [disruptedStep, setDisruptedStep] = useState<number>(0);
  const [isCascading, setIsCascading] = useState(false);

  const [blank1, setBlank1] = useState('');
  const [blank2, setBlank2] = useState('');

  useEffect(() => {
    setDisruptedStep(0);
    setIsCascading(false);
    setBlank1('');
    setBlank2('');
  }, [scenarioIdx]);

  useEffect(() => {
    if (!isCascading) return;
    if (disruptedStep >= 5) {
      setIsCascading(false);
      return;
    }
    const t = setTimeout(() => {
      setDisruptedStep((s) => Math.min(5, s + 1));
    }, 680);
    return () => clearTimeout(t);
  }, [isCascading, disruptedStep]);

  const conclusionCorrect =
    blank1 === scenario.conclusionTemplate.correct1 &&
    blank2 === scenario.conclusionTemplate.correct2;

  useEffect(() => {
    if (conclusionCorrect) {
      markDominoSolved(scenario.id);
    }
  }, [conclusionCorrect, scenario.id, markDominoSolved]);

  return (
    <>
      <InteractiveCanvas>
        {/* MODE 1: CONTINUOUS HIERARCHY CHAIN */}
        {hierarchySubMode === 'chain' && (
          <div
            data-no-pan="true"
            className="w-[94vw] max-w-[1380px] flex flex-col items-center gap-4 pt-16 pb-20 max-h-[84vh] overflow-y-auto lab-scroll px-1"
          >
            <div className="frosted-hud rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 w-full">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  {currentPath.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Susun 5 tingkat organisasi kehidupan dari unit terkecil (Sel) hingga terbesar
                  (Organisme).
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!chainSolved && (
                  <button
                    type="button"
                    onClick={() => setSlotLevels([null, null, null, null, null])}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
                {chainSolved && (
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Rantai Terurut Tepat!
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 w-full">
              {([0, 1, 2, 3, 4] as const).map((slotIdx) => {
                const expectedLevel = slotIdx + 1;
                const expectedTier = currentPath.tiers[slotIdx];
                const placedLevel = slotLevels[slotIdx];
                const placedTier = currentPath.tiers.find((t) => t.level === placedLevel);
                const isCorrect = placedLevel === expectedLevel;

                return (
                  <div key={slotIdx} className="flex items-center gap-1.5">
                    <div
                      onClick={() => handleClearSlot(slotIdx)}
                      className={`flex-1 rounded-2xl border p-3.5 min-h-[240px] flex flex-col justify-between transition-all ${
                        placedTier
                          ? isCorrect
                            ? 'bg-emerald-50/85 border-emerald-400 shadow-xs cursor-pointer'
                            : 'bg-rose-50/85 border-rose-400 cursor-pointer'
                          : 'frosted-card-subtle border-dashed border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          {expectedLevel}. {expectedTier.tier}
                        </span>
                        <span className="font-mono-tech text-[10px] font-bold text-slate-400">
                          {expectedTier.magnification}
                        </span>
                      </div>

                      {placedTier ? (
                        <>
                          <div className="my-2 flex flex-col items-center text-center gap-2">
                            <img
                              src={
                                getAsset(placedTier.assetKey).thumbUrl ??
                                getAsset(placedTier.assetKey).url
                              }
                              alt={placedTier.name}
                              className="w-24 h-24 object-contain"
                            />
                            <div className="text-xs sm:text-sm font-bold text-slate-900">
                              {placedTier.name}
                            </div>
                            <p className="text-[11px] text-slate-600 leading-snug">
                              {placedTier.functionDesc}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-900/6">
                            <span
                              className={`text-[11px] font-bold ${
                                isCorrect ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {isCorrect ? '✓ Tepat' : '✗ Klik lepas'}
                            </span>
                            {isCorrect && placedTier.targetModule !== 'hierarchy' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveModule(placedTier.targetModule);
                                }}
                                className="text-[11px] font-bold text-blue-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                              >
                                <span>Buka</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="flex-1 flex items-center justify-center text-center text-xs text-slate-400 px-2">
                          Ketuk kartu di bawah untuk mengisi {expectedTier.tier}
                        </div>
                      )}
                    </div>
                    {slotIdx < 4 && (
                      <ArrowRight className="hidden sm:block w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>

            {trayTiers.length > 0 && (
              <div className="frosted-hud rounded-2xl p-4 w-full space-y-2.5">
                <div className="text-xs font-bold text-slate-800">
                  Pilih Kartu Tingkat Organisasi (dari Terkecil ke Terbesar):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {trayTiers.map((tier) => (
                    <button
                      key={tier.level}
                      type="button"
                      onClick={() => handlePlaceTier(tier)}
                      className="rounded-xl bg-white border border-slate-200 hover:border-emerald-500 p-3 flex flex-col items-center text-center gap-2 transition-all cursor-pointer shadow-2xs"
                    >
                      <img
                        src={getAsset(tier.assetKey).thumbUrl ?? getAsset(tier.assetKey).url}
                        alt={tier.name}
                        className="w-20 h-20 object-contain"
                      />
                      <span className="text-xs font-bold text-slate-900 leading-tight">
                        {tier.name}
                      </span>
                      <span className="font-mono-tech text-[10px] text-slate-500">
                        Skala {tier.magnification}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODE 2: WHAT-IF DISRUPTION LAB (DOMINO SIMULATOR) */}
        {hierarchySubMode === 'domino' && (
          <div
            data-no-pan="true"
            className="w-[92vw] max-w-[1160px] flex flex-col items-center gap-3.5 pt-16 pb-20 max-h-[84vh] overflow-y-auto lab-scroll px-1"
          >
            <div className="frosted-hud rounded-2xl p-3.5 w-full flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {DISRUPTION_SCENARIOS.map((sc, idx) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setScenarioIdx(idx);
                      setSpecimen(sc.organism);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      scenarioIdx === idx
                        ? sc.organism === 'plant'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {sc.title}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {disruptedStep > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDisruptedStep(0);
                      setIsCascading(false);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Pulihkan Sehat
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDisruptedStep(1);
                    setIsCascading(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{scenario.triggerLabel}</span>
                </button>
              </div>
            </div>

            <div className="w-full space-y-2">
              {scenario.stages.map((stage, idx) => {
                const affected = disruptedStep >= stage.level;
                return (
                  <React.Fragment key={stage.level}>
                    <motion.div
                      animate={
                        affected
                          ? { scale: [1, 1.015, 1], x: [0, -3, 3, 0] }
                          : { scale: 1, x: 0 }
                      }
                      transition={{ duration: 0.35 }}
                      className={`rounded-2xl border p-3.5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        affected
                          ? 'bg-rose-50/95 border-rose-300 shadow-xs'
                          : 'frosted-card-subtle border-emerald-200/80'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                            affected ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {stage.level}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              {stage.tier}
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-slate-900">
                              {stage.componentName}
                            </span>
                          </div>
                          <p
                            className={`text-xs mt-0.5 ${
                              affected ? 'text-rose-800 font-semibold' : 'text-slate-600'
                            }`}
                          >
                            {affected ? stage.disruptedText : stage.healthyText}
                          </p>
                        </div>
                      </div>

                      {affected && (
                        <div className="px-3 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-semibold shrink-0">
                          Dampak: {stage.causeEffect}
                        </div>
                      )}
                    </motion.div>
                    {idx < scenario.stages.length - 1 && (
                      <div className="flex justify-center">
                        <ArrowDown
                          className={`w-4 h-4 ${
                            disruptedStep > stage.level
                              ? 'text-rose-500 animate-bounce'
                              : 'text-slate-300'
                          }`}
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="frosted-hud rounded-2xl p-4 w-full space-y-2 border-l-4 border-l-amber-500">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Lengkapi Kalimat Kesimpulan Hubungan
                </span>
                {conclusionCorrect && (
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Kesimpulan Tepat!
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-slate-800 leading-loose">
                {scenario.conclusionTemplate.beforeBlank1}
                <select
                  aria-label="Pilihan kesimpulan 1"
                  value={blank1}
                  onChange={(e) => setBlank1(e.target.value)}
                  className="mx-1 px-2 py-0.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-emerald-800 cursor-pointer"
                >
                  <option value="">[pilih istilah]</option>
                  {scenario.conclusionTemplate.options1.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                {scenario.conclusionTemplate.betweenBlanks}
                <select
                  aria-label="Pilihan kesimpulan 2"
                  value={blank2}
                  onChange={(e) => setBlank2(e.target.value)}
                  className="mx-1 px-2 py-0.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-emerald-800 cursor-pointer"
                >
                  <option value="">[pilih proses/zat]</option>
                  {scenario.conclusionTemplate.options2.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                {scenario.conclusionTemplate.afterBlank2}
              </p>
            </div>
          </div>
        )}
      </InteractiveCanvas>

      {/* FLOATING SUB-MODE PILL */}
      {!hudHidden && (
        <div className="no-print fixed inset-0 pointer-events-none z-20">
          <div
            data-no-pan="true"
            className="pointer-events-auto fixed top-[104px] sm:top-[64px] left-1/2 -translate-x-1/2 frosted-hud rounded-full p-1 flex items-center gap-1"
          >
            <button
              type="button"
              onClick={() => setHierarchySubMode('chain')}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                hierarchySubMode === 'chain'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Rantai Hierarki (5 Tingkat)</span>
            </button>
            <button
              type="button"
              onClick={() => setHierarchySubMode('domino')}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                hierarchySubMode === 'domino'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Uji Gangguan (Efek Domino)</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
