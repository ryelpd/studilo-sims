import React from 'react';
import { OpticsProvider, useOptics } from './store/OpticsContext';
import { SceneViewport } from './components/three/SceneViewport';
import { OpticalBenchScene } from './components/three/scenes/OpticalBenchScene';
import { RayLabScene } from './components/three/scenes/RayLabScene';
import { EyeLabScene } from './components/three/scenes/EyeLabScene';
import { InstrumentsScene } from './components/three/scenes/InstrumentsScene';
import { OpticsHud } from './components/hud/OpticsHud';
import { DataLogModal } from './components/modals/DataLogModal';

const OptikaStage: React.FC = () => {
  const { activeModule } = useOptics();

  return (
    <>
      <div className="no-print relative w-screen h-screen overflow-hidden">
        <SceneViewport>
          {activeModule === 'bench' && <OpticalBenchScene />}
          {activeModule === 'raylab' && <RayLabScene />}
          {activeModule === 'eye' && <EyeLabScene />}
          {activeModule === 'instruments' && <InstrumentsScene />}
        </SceneViewport>

        {/* paper grain over the 3D view, under the HUD */}
        <div className="paper-overlay" />
        <OpticsHud />
      </div>

      <DataLogModal />
    </>
  );
};

export function App() {
  return (
    <OpticsProvider>
      <OptikaStage />
    </OpticsProvider>
  );
}

export default App;
