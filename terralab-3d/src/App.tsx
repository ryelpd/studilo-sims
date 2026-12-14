import React from 'react';
import { Viewport } from './components/three/Viewport';
import { preloadSoilTextures } from './components/three/textures';
import { LabelLayer } from './components/three/Label3D';
import { TerraHud } from './components/hud/TerraHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { useUi } from './store/uiStore';
import { PembentukanScene, TimePlayer } from './components/three/scenes/PembentukanScene';
import { HorizonScene } from './components/three/scenes/HorizonScene';
import { UjiScene } from './components/three/scenes/UjiScene';
import { KonservasiScene } from './components/three/scenes/KonservasiScene';

preloadSoilTextures();

const Scenes: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  return (
    <>
      <TimePlayer />
      {m === 'pembentukan' && <PembentukanScene />}
      {m === 'horizon' && <HorizonScene />}
      {m === 'uji' && <UjiScene />}
      {m === 'konservasi' && <KonservasiScene />}
    </>
  );
};

const App: React.FC = () => (
  <ErrorBoundary>
    <Viewport>
      <Scenes />
    </Viewport>
    <LabelLayer />
    <TerraHud />
  </ErrorBoundary>
);

export default App;
