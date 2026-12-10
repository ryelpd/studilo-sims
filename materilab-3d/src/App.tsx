import React from 'react';
import { MateriProvider, useMateri } from './store/MateriContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SceneViewport } from './components/three/SceneViewport';
import { ParticleComparatorScene } from './components/three/scenes/ParticleComparatorScene';
import { CompoundDissectScene } from './components/three/scenes/CompoundDissectScene';
import { MixingBenchScene } from './components/three/scenes/MixingBenchScene';
import { SeparationImpactScene } from './components/three/scenes/SeparationImpactScene';
import { MateriHud } from './components/hud/MateriHud';
import { DataLogModal } from './components/modals/DataLogModal';

const ActiveThreeScene: React.FC = () => {
  const { activeModule } = useMateri();

  return (
    <>
      {activeModule === 'partikel' && <ParticleComparatorScene />}
      {activeModule === 'senyawa' && <CompoundDissectScene />}
      {activeModule === 'campuran' && <MixingBenchScene />}
      {activeModule === 'pemisahan' && <SeparationImpactScene />}
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <MateriProvider>
        <div className="relative h-screen w-screen overflow-hidden select-none">
          <SceneViewport>
            <ActiveThreeScene />
          </SceneViewport>
          <MateriHud />
          <DataLogModal />
        </div>
      </MateriProvider>
    </ErrorBoundary>
  );
}

export default App;
