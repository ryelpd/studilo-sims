import React from 'react';
import { Viewport } from './components/three/Viewport';
import { preloadPbrTextures } from './components/three/textures';
import { LabelLayer } from './components/three/Label3D';
import { TirtaHud } from './components/hud/TirtaHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { useUi } from './store/uiStore';
import { CycleScene } from './components/three/scenes/CycleScene';
import { ImpactScene } from './components/three/scenes/ImpactScene';
import { ScarcityScene } from './components/three/scenes/ScarcityScene';
import { ConservationScene } from './components/three/scenes/ConservationScene';

preloadPbrTextures();

const Scenes: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  return (
    <>
      {m === 'siklus' && <CycleScene />}
      {m === 'dampak' && <ImpactScene />}
      {m === 'hemat' && <ScarcityScene />}
      {m === 'aksi' && <ConservationScene />}
    </>
  );
};

const App: React.FC = () => (
  <ErrorBoundary>
    <Viewport>
      <Scenes />
    </Viewport>
    <LabelLayer />
    <TirtaHud />
  </ErrorBoundary>
);

export default App;
