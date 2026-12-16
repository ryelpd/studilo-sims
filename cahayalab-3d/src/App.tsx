import React from 'react';
import { Viewport } from './components/three/Viewport';
import { preloadPbrTextures } from './components/three/textures';
import { LabelLayer } from './components/three/Label3D';
import { CahayaHud } from './components/hud/CahayaHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { useUi } from './store/uiStore';
import { SifatScene } from './components/three/scenes/SifatScene';
import { BayanganScene } from './components/three/scenes/BayanganScene';
import { WarnaScene } from './components/three/scenes/WarnaScene';
import { ManfaatScene } from './components/three/scenes/ManfaatScene';

preloadPbrTextures();

/* CahayaLab 3D — Studio Eksperimen Cahaya & Warna (IPAS SD Kelas V, Bab 7). */
const Scenes: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  return (
    <>
      {m === 'sifat' && <SifatScene />}
      {m === 'bayangan' && <BayanganScene />}
      {m === 'warna' && <WarnaScene />}
      {m === 'manfaat' && <ManfaatScene />}
    </>
  );
};

const App: React.FC = () => (
  <ErrorBoundary>
    <Viewport>
      <Scenes />
    </Viewport>
    <LabelLayer />
    <CahayaHud />
  </ErrorBoundary>
);

export default App;
