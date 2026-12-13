import React from 'react';
import { RuangProvider, useRuang } from './store/RuangContext';
import { Viewport3D } from './components/three/Viewport3D';
import { AnatomyScene } from './components/three/scenes/AnatomyScene';
import { NetScene } from './components/three/scenes/NetScene';
import { VolumeScene } from './components/three/scenes/VolumeScene';
import { ScaleScene } from './components/three/scenes/ScaleScene';
import { RealWorldScene } from './components/three/scenes/RealWorldScene';
import { RuangHud } from './components/hud/RuangHud';

const RuangStage: React.FC = () => {
  const { activeModule, scaleSub } = useRuang();

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <Viewport3D>
        {activeModule === 'anatomi' && <AnatomyScene />}
        {activeModule === 'jaring' && <NetScene />}
        {activeModule === 'volume' && <VolumeScene />}
        {activeModule === 'skala' && scaleSub === '4a' && <ScaleScene />}
        {activeModule === 'skala' && scaleSub === '4b' && <RealWorldScene />}
      </Viewport3D>
      <RuangHud />
    </main>
  );
};

export function App() {
  return (
    <RuangProvider>
      <RuangStage />
    </RuangProvider>
  );
}

export default App;
