import { useCallback, useEffect, useState } from 'react';
import { LegendModal } from './components/hud/LegendModal';
import { TopNavBar } from './components/hud/TopNavBar';
import { TopUtilityBar } from './components/hud/TopUtilityBar';
import { EcosystemModule } from './components/modules/EcosystemModule';
import { EnergyDiagramModule } from './components/modules/EnergyDiagramModule';
import { EnergyFlowModule } from './components/modules/EnergyFlowModule';
import { FoodWebModule } from './components/modules/FoodWebModule';
import {
  DEFAULT_ABIOTIC_CONDITIONS,
  ECOSYSTEM_PRESETS,
} from './data/ecosystemData';
import {
  loadAbioticConditions,
  loadEnergyDiagram,
  loadFoodWebDraft,
  loadSelectedEcosystem,
  resetEnergyDiagram,
  resetFoodWebDraft,
  saveAbioticConditions,
  saveEnergyDiagram,
  saveFoodWebDraft,
  saveSelectedEcosystem,
} from './engine/storage';
import type {
  AbioticConditions,
  EcosystemId,
  EnergyDiagramExportMeta,
  FoodWebLink,
  ModuleId,
} from './types/ecosystem';

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('ekosistem');
  const [activeEcosystem, setActiveEcosystem] = useState<EcosystemId>(() =>
    loadSelectedEcosystem(),
  );
  const [abioticConditions, setAbioticConditions] = useState<AbioticConditions>(
    () => loadAbioticConditions(),
  );
  const [foodWebLinks, setFoodWebLinks] = useState<FoodWebLink[]>(() =>
    loadFoodWebDraft(loadSelectedEcosystem()),
  );
  const [energyDiagram, setEnergyDiagram] = useState<EnergyDiagramExportMeta>(
    () => loadEnergyDiagram(loadSelectedEcosystem()),
  );

  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [legendOpen, setLegendOpen] = useState<boolean>(false);
  const [resetToken, setResetToken] = useState<number>(0);

  const preset = ECOSYSTEM_PRESETS[activeEcosystem];

  useEffect(() => {
    const onFsChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const handleSelectModule = (mod: ModuleId) => {
    setActiveModule(mod);
  };

  const handleSelectEcosystem = (eco: EcosystemId) => {
    setActiveEcosystem(eco);
    saveSelectedEcosystem(eco);
    setFoodWebLinks(loadFoodWebDraft(eco));
  };

  const handleChangeAbioticConditions = (next: AbioticConditions) => {
    setAbioticConditions(next);
    saveAbioticConditions(next);
  };

  const handleChangeFoodWebLinks = (links: FoodWebLink[]) => {
    setFoodWebLinks(links);
    saveFoodWebDraft(activeEcosystem, links);
  };

  const handleResetFoodWebLinks = () => {
    const fresh = resetFoodWebDraft(activeEcosystem);
    setFoodWebLinks(fresh);
  };

  const handleUpdateDiagram = useCallback((next: EnergyDiagramExportMeta) => {
    setEnergyDiagram(next);
    saveEnergyDiagram(next);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleResetAll = () => {
    const defaultAbiotic = { ...DEFAULT_ABIOTIC_CONDITIONS };
    setAbioticConditions(defaultAbiotic);
    saveAbioticConditions(defaultAbiotic);

    const freshLinks = resetFoodWebDraft(activeEcosystem);
    setFoodWebLinks(freshLinks);

    const freshDiagram = resetEnergyDiagram(activeEcosystem);
    setEnergyDiagram(freshDiagram);

    setFocusMode(false);
    setResetToken((t) => t + 1);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Subtle Paper Grain Overlay across the entire 2D lab */}
      <div className="paper-overlay no-print" />

      {/* Top-Left Floating Navigation Pill */}
      {!focusMode && (
        <TopNavBar
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          activeEcosystem={activeEcosystem}
          onSelectEcosystem={handleSelectEcosystem}
        />
      )}

      {/* Top-Right Floating Utility Cluster */}
      <TopUtilityBar
        onOpenLegend={() => setLegendOpen(true)}
        onReset={handleResetAll}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode((f) => !f)}
      />

      {/* Active Fullscreen 2D Module Canvas */}
      <main className="h-full w-full">
        {activeModule === 'ekosistem' && (
          <EcosystemModule
            key={`ekosistem-${activeEcosystem}-${resetToken}`}
            preset={preset}
            abioticConditions={abioticConditions}
            onChangeAbioticConditions={handleChangeAbioticConditions}
            focusMode={focusMode}
          />
        )}

        {activeModule === 'jaring' && (
          <FoodWebModule
            key={`jaring-${activeEcosystem}-${resetToken}`}
            preset={preset}
            links={foodWebLinks}
            onChangeLinks={handleChangeFoodWebLinks}
            onResetLinks={handleResetFoodWebLinks}
            focusMode={focusMode}
          />
        )}

        {activeModule === 'energi' && (
          <EnergyFlowModule
            key={`energi-${activeEcosystem}-${resetToken}`}
            ecosystemId={activeEcosystem}
            hudHidden={focusMode}
          />
        )}

        {activeModule === 'bagan' && (
          <EnergyDiagramModule
            key={`bagan-${activeEcosystem}-${resetToken}`}
            ecosystemId={activeEcosystem}
            diagram={energyDiagram}
            onUpdateDiagram={handleUpdateDiagram}
            hudHidden={focusMode}
          />
        )}
      </main>

      {/* Legenda Ekosistem Modal */}
      <LegendModal
        isOpen={legendOpen}
        onClose={() => setLegendOpen(false)}
        activeEcosystem={activeEcosystem}
      />
    </div>
  );
}
