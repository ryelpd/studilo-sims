import React from 'react';
import { VibraProvider, useVibra } from './store/VibraContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SceneViewport } from './components/three/SceneViewport';
import { VibrationScene } from './components/three/scenes/VibrationScene';
import { WaveScene } from './components/three/scenes/WaveScene';
import { AcousticsScene } from './components/three/scenes/AcousticsScene';
import { EchoSonarScene } from './components/three/scenes/EchoSonarScene';
import { VibraHud } from './components/hud/VibraHud';
import { DataLogModal } from './components/modals/DataLogModal';
import { WaveBenefitsModal } from './components/modals/WaveBenefitsModal';

const ActiveThreeScene: React.FC = () => {
  const { activeModule } = useVibra();

  return (
    <>
      {activeModule === 'getaran' && <VibrationScene />}
      {activeModule === 'gelombang' && <WaveScene />}
      {activeModule === 'akustik' && <AcousticsScene />}
      {activeModule === 'pemantulan' && <EchoSonarScene />}
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <VibraProvider>
        <div className="relative h-screen w-screen overflow-hidden select-none">
          <SceneViewport>
            <ActiveThreeScene />
          </SceneViewport>
          <VibraHud />
          <DataLogModal />
          <WaveBenefitsModal />
        </div>
      </VibraProvider>
    </ErrorBoundary>
  );
}

export default App;
