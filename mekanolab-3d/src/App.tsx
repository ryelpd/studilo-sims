import React from 'react';
import { MekanoProvider, useMekano } from './store/MekanoContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SceneViewport } from './components/three/SceneViewport';
import { WorkPowerScene } from './components/three/scenes/WorkPowerScene';
import { EnergyTransformScene } from './components/three/scenes/EnergyTransformScene';
import { SimpleMachinesScene } from './components/three/scenes/SimpleMachinesScene';
import { MechanicalAdvantageScene } from './components/three/scenes/MechanicalAdvantageScene';
import { MekanoHud } from './components/hud/MekanoHud';
import { DataLogModal } from './components/modals/DataLogModal';

const ActiveScene: React.FC = () => {
  const { activeModule } = useMekano();

  return (
    <>
      {activeModule === 'usaha' && <WorkPowerScene />}
      {activeModule === 'energi' && <EnergyTransformScene />}
      {activeModule === 'pesawat' && <SimpleMachinesScene />}
      {activeModule === 'lab_km' && <MechanicalAdvantageScene />}
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <MekanoProvider>
        <div className="relative h-screen w-screen overflow-hidden select-none">
          <SceneViewport>
            <ActiveScene />
          </SceneViewport>
          <MekanoHud />
          <DataLogModal />
        </div>
      </MekanoProvider>
    </ErrorBoundary>
  );
}

export default App;
