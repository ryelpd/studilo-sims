import React from 'react';
import { Viewport } from './components/three/Viewport';
import { preloadPbrTextures } from './components/three/textures';
import { LabelLayer } from './components/three/Label3D';
import { MagneHud } from './components/hud/MagneHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { useUi } from './store/uiStore';
import { KutubScene } from './components/three/scenes/KutubScene';
import { ElektroScene } from './components/three/scenes/ElektroScene';
import { InduksiScene } from './components/three/scenes/InduksiScene';
import { TrafoScene } from './components/three/scenes/TrafoScene';
import { KitShowcase } from './components/three/kit/KitShowcase';

const SHOWCASE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('kit');

preloadPbrTextures();

const Scenes: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  if (SHOWCASE) return <KitShowcase />;
  return (
    <>
      {m === 'kutub' && <KutubScene />}
      {m === 'elektro' && <ElektroScene />}
      {m === 'induksi' && <InduksiScene />}
      {m === 'trafo' && <TrafoScene />}
    </>
  );
};

const App: React.FC = () => (
  <ErrorBoundary>
    <Viewport>
      <Scenes />
    </Viewport>
    <LabelLayer />
    <MagneHud />
  </ErrorBoundary>
);

export default App;
