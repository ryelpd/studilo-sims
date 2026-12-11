import React from 'react';
import { useBaro } from './store/baroStore';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SceneViewport } from './components/three/SceneViewport';
import { SolidPressureScene } from './components/three/scenes/SolidPressureScene';
import { HydroScene } from './components/three/scenes/HydroScene';
import { ArchimedesScene } from './components/three/scenes/ArchimedesScene';
import { AirPressureScene } from './components/three/scenes/AirPressureScene';
import { BioFluidScene } from './components/three/scenes/BioFluidScene';
import { BaroHud } from './components/hud/BaroHud';
import { DataLogModal } from './components/modals/DataLogModal';

const ActiveScene: React.FC = () => {
  const m = useBaro((s) => s.activeModule);
  return (
    <>
      {m === 'padat' && <SolidPressureScene />}
      {m === 'hidro' && <HydroScene />}
      {m === 'archimedes' && <ArchimedesScene />}
      {m === 'udara' && <AirPressureScene />}
      {m === 'bio' && <BioFluidScene />}
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <div className="relative h-screen w-screen overflow-hidden select-none">
        <SceneViewport>
          <ActiveScene />
        </SceneViewport>
        <BaroHud />
        <DataLogModal />
      </div>
    </ErrorBoundary>
  );
}

export default App;
