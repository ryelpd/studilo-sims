import React from 'react';
import { ExcretaProvider, useExcreta } from './store/ExcretaContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SceneViewport } from './components/three/SceneViewport';
import { AnatomyScene } from './components/three/scenes/AnatomyScene';
import { PathwaysScene } from './components/three/scenes/PathwaysScene';
import { NephronScene } from './components/three/scenes/NephronScene';
import { ClinicScene } from './components/three/scenes/ClinicScene';
import { ExcretaHud } from './components/hud/ExcretaHud';
import { DataLogModal } from './components/modals/DataLogModal';

const ActiveScene: React.FC = () => {
  const { activeModule } = useExcreta();

  return (
    <>
      {activeModule === 'anatomi' && <AnatomyScene />}
      {activeModule === 'jalur' && <PathwaysScene />}
      {activeModule === 'nefron' && <NephronScene />}
      {activeModule === 'klinik' && <ClinicScene />}
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <ExcretaProvider>
        <div className="relative h-screen w-screen overflow-hidden select-none">
          <SceneViewport>
            <ActiveScene />
          </SceneViewport>
          <ExcretaHud />
          <DataLogModal />
        </div>
      </ExcretaProvider>
    </ErrorBoundary>
  );
}

export default App;
