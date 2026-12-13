import React from 'react';
import { SirkelProvider, useSirkel } from './store/SirkelContext';
import { Scene3DViewport } from './components/three/Scene3DViewport';
import { AnatomyScene3D } from './components/three/scenes/AnatomyScene3D';
import { PiProofScene3D } from './components/three/scenes/PiProofScene3D';
import { ProportionScene3D } from './components/three/scenes/ProportionScene3D';
import { RealWorldScene3D } from './components/three/scenes/RealWorldScene3D';
import { Canvas2DViewport } from './components/canvas2d/Canvas2DViewport';
import { Anatomy2D } from './components/canvas2d/Anatomy2D';
import { PiProof2D } from './components/canvas2d/PiProof2D';
import { Proportion2D } from './components/canvas2d/Proportion2D';
import { RealWorld2D } from './components/canvas2d/RealWorld2D';
import { SirkelHud } from './components/hud/SirkelHud';

const SirkelLabStage: React.FC = () => {
  const { viewMode, activeModule } = useSirkel();

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      {viewMode === '3d' ? (
        <Scene3DViewport>
          {activeModule === 'unsur' && <AnatomyScene3D />}
          {activeModule === 'keliling_luas' && <PiProofScene3D />}
          {activeModule === 'proporsi' && <ProportionScene3D />}
          {activeModule === 'masalah_nyata' && <RealWorldScene3D />}
        </Scene3DViewport>
      ) : (
        <Canvas2DViewport>
          {activeModule === 'unsur' && <Anatomy2D />}
          {activeModule === 'keliling_luas' && <PiProof2D />}
          {activeModule === 'proporsi' && <Proportion2D />}
          {activeModule === 'masalah_nyata' && <RealWorld2D />}
        </Canvas2DViewport>
      )}
      <SirkelHud />
    </main>
  );
};

export function App() {
  return (
    <SirkelProvider>
      <SirkelLabStage />
    </SirkelProvider>
  );
}

export default App;
