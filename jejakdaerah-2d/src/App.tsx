import { useEffect, useState } from 'react';
import { CollectionModal } from './components/hud/CollectionModal';
import { TopLeftNav } from './components/hud/TopLeftNav';
import { TopRightCluster } from './components/hud/TopRightCluster';
import { MapExplorerModule } from './components/modules/MapExplorerModule';
import { MuseumCultureModule } from './components/modules/MuseumCultureModule';
import { StoryStudioModule } from './components/modules/StoryStudioModule';
import { TimeTunnelModule } from './components/modules/TimeTunnelModule';
import { stopAllInstrumentAudio, stopStorySpeech } from './engine/audioSynth';
import {
  loadCustomCulture,
  loadCustomRegionName,
  loadCustomSites,
  loadStoryboard,
  saveCustomCulture,
  saveCustomRegionName,
  saveCustomSites,
  saveStoryboard,
} from './engine/storage';
import type {
  CulturalItem,
  HistoricalSite,
  ModuleId,
  PresetRegionId,
  StoryboardDocument,
} from './types/heritage';

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('peta');
  const [activeRegion, setActiveRegion] = useState<PresetRegionId>('jawa');
  const [magnifierOn, setMagnifierOn] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [resetToken, setResetToken] = useState(0);

  // Persisted student data ("Mode Daerahku" & 4-Panel Storybook)
  const [customRegionName, setCustomRegionName] = useState<string>(() => loadCustomRegionName());
  const [customSites, setCustomSites] = useState<HistoricalSite[]>(() => loadCustomSites());
  const [customCulture, setCustomCulture] = useState<CulturalItem[]>(() => loadCustomCulture());
  const [storyboard, setStoryboard] = useState<StoryboardDocument>(() => loadStoryboard());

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

  const handleChangeRegionName = (name: string) => {
    setCustomRegionName(name);
    saveCustomRegionName(name);
    const updatedStory = { ...storyboard, regionName: name };
    setStoryboard(updatedStory);
    saveStoryboard(updatedStory);
  };

  const handleAddCustomSite = (site: HistoricalSite) => {
    const next = [...customSites, site];
    setCustomSites(next);
    saveCustomSites(next);
  };

  const handleDeleteSite = (id: string) => {
    const next = customSites.filter((s) => s.id !== id);
    setCustomSites(next);
    saveCustomSites(next);
  };

  const handleAddCustomCulture = (item: CulturalItem) => {
    const next = [...customCulture, item];
    setCustomCulture(next);
    saveCustomCulture(next);
  };

  const handleDeleteCulture = (id: string) => {
    const next = customCulture.filter((c) => c.id !== id);
    setCustomCulture(next);
    saveCustomCulture(next);
  };

  const handleUpdateStoryboard = (doc: StoryboardDocument) => {
    setStoryboard(doc);
    saveStoryboard(doc);
  };

  const handleSelectModule = (mod: ModuleId) => {
    stopAllInstrumentAudio();
    stopStorySpeech();
    setActiveModule(mod);
    if (mod !== 'peta' && mod !== 'museum') {
      setMagnifierOn(false);
    }
  };

  const handleReset = () => {
    stopAllInstrumentAudio();
    stopStorySpeech();
    setMagnifierOn(false);
    setHudHidden(false);
    setResetToken((t) => t + 1);
  };

  const showMagnifierButton = activeModule === 'peta' || activeModule === 'museum';

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Subtle Paper Grain Overlay across the entire 2D lab */}
      <div className="paper-overlay no-print" />

      {/* Top-Left Floating Navigation Pill */}
      {!hudHidden && (
        <TopLeftNav
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          activeRegion={activeRegion}
          onSelectRegion={setActiveRegion}
        />
      )}

      {/* Top-Right Floating Utility Cluster */}
      <TopRightCluster
        magnifierOn={magnifierOn}
        onToggleMagnifier={() => setMagnifierOn((v) => !v)}
        showMagnifierButton={showMagnifierButton}
        collectionCount={customSites.length + customCulture.length}
        onOpenCollection={() => setCollectionOpen(true)}
        muted={muted}
        onToggleMute={() => {
          stopAllInstrumentAudio();
          stopStorySpeech();
          setMuted((m) => !m);
        }}
        onReset={handleReset}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        hudHidden={hudHidden}
        onToggleHudHidden={() => setHudHidden((h) => !h)}
      />

      {/* Active Fullscreen 2D Module Canvas */}
      <main className="h-full w-full">
        {activeModule === 'peta' && (
          <MapExplorerModule
            key={`peta-${resetToken}`}
            activeRegion={activeRegion}
            onSelectRegion={setActiveRegion}
            customRegionName={customRegionName}
            customSites={customSites}
            onAddCustomSite={handleAddCustomSite}
            magnifierOn={magnifierOn}
            hudHidden={hudHidden}
            resetToken={resetToken}
          />
        )}

        {activeModule === 'museum' && (
          <MuseumCultureModule
            key={`museum-${resetToken}`}
            activeRegion={activeRegion}
            customRegionName={customRegionName}
            customCulture={customCulture}
            onAddCustomCulture={handleAddCustomCulture}
            magnifierOn={magnifierOn}
            muted={muted}
            hudHidden={hudHidden}
          />
        )}

        {activeModule === 'lorong' && (
          <TimeTunnelModule key={`lorong-${resetToken}`} hudHidden={hudHidden} />
        )}

        {activeModule === 'studio' && (
          <StoryStudioModule
            key={`studio-${resetToken}`}
            storyboard={storyboard}
            onUpdateStoryboard={handleUpdateStoryboard}
            muted={muted}
            hudHidden={hudHidden}
          />
        )}
      </main>

      {/* Koleksi Catatan Daerahku Modal */}
      <CollectionModal
        open={collectionOpen}
        onClose={() => setCollectionOpen(false)}
        customRegionName={customRegionName}
        onChangeRegionName={handleChangeRegionName}
        customSites={customSites}
        onDeleteSite={handleDeleteSite}
        customCulture={customCulture}
        onDeleteCulture={handleDeleteCulture}
      />
    </div>
  );
}
