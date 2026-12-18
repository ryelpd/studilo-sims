import { useEffect, useState } from 'react';
import { AstroGeoModal } from './components/hud/AstroGeoModal';
import { TopNavBar } from './components/hud/TopNavBar';
import { TopUtilityBar } from './components/hud/TopUtilityBar';
import { EquatorClimateModule } from './components/modules/EquatorClimateModule';
import { MapCrossroadModule } from './components/modules/MapCrossroadModule';
import { SocietyAnalysisModule } from './components/modules/SocietyAnalysisModule';
import { TerrainLivelihoodModule } from './components/modules/TerrainLivelihoodModule';
import { DEFAULT_ANALYSIS_CARD } from './data/nusalabData';
import {
  loadActiveModule,
  loadAnalysisCard,
  loadMonsoonMonth,
  saveActiveModule,
  saveAnalysisCard,
  saveMonsoonMonth,
} from './engine/storage';
import type { ModuleId, RegionId, StudentAnalysisCard } from './types/geography';

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>(() => loadActiveModule());
  const [activeRegion, setActiveRegion] = useState<RegionId | null>(null);
  const [jumpSeq, setJumpSeq] = useState(0);
  const [monthIndex, setMonthIndex] = useState<number>(() => loadMonsoonMonth());
  const [analysisCard, setAnalysisCard] = useState<StudentAnalysisCard>(() => loadAnalysisCard());
  const [legendOpen, setLegendOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    saveActiveModule(activeModule);
  }, [activeModule]);

  useEffect(() => {
    saveMonsoonMonth(monthIndex);
  }, [monthIndex]);

  useEffect(() => {
    saveAnalysisCard(analysisCard);
  }, [analysisCard]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleQuickJump = (regionId: RegionId) => {
    setActiveRegion(regionId);
    setJumpSeq((s) => s + 1);
    if (activeModule !== 'peta') {
      setActiveModule('peta');
    }
  };

  const handleReset = () => {
    setActiveRegion(null);
    setJumpSeq((s) => s + 1);
    setMonthIndex(0);
    setAnalysisCard({ ...DEFAULT_ANALYSIS_CARD });
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden paper-desk select-none">
      <div className="paper-overlay" aria-hidden="true" />

      {!focusMode && (
        <TopNavBar
          activeModule={activeModule}
          onSelectModule={setActiveModule}
          activeRegion={activeRegion}
          onQuickJumpRegion={handleQuickJump}
        />
      )}

      <TopUtilityBar
        onOpenLegend={() => setLegendOpen(true)}
        onReset={handleReset}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
      />

      <main className="w-full h-full">
        {activeModule === 'peta' && (
          <MapCrossroadModule
            activeRegion={activeRegion}
            jumpSeq={jumpSeq}
            focusMode={focusMode}
          />
        )}
        {activeModule === 'zamrud' && (
          <EquatorClimateModule
            monthIndex={monthIndex}
            onChangeMonth={setMonthIndex}
            focusMode={focusMode}
          />
        )}
        {activeModule === 'bentang' && (
          <TerrainLivelihoodModule focusMode={focusMode} />
        )}
        {activeModule === 'masyarakat' && (
          <SocietyAnalysisModule
            analysisCard={analysisCard}
            onChangeCard={setAnalysisCard}
            focusMode={focusMode}
          />
        )}
      </main>

      <AstroGeoModal isOpen={legendOpen} onClose={() => setLegendOpen(false)} />
    </div>
  );
}
