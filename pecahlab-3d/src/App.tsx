import React from 'react';
import { PecahHud } from './components/hud/PecahHud';
import { AddSubScene } from './components/three/scenes/AddSubScene';
import { DecimalScene } from './components/three/scenes/DecimalScene';
import { DivideScene } from './components/three/scenes/DivideScene';
import { MultiplyScene } from './components/three/scenes/MultiplyScene';
import { SceneViewport } from './components/three/SceneViewport';
import { PecahProvider, usePecah } from './store/PecahContext';

const PecahStage: React.FC = () => {
  const { activeModule } = usePecah();

  return (
    <main className="relative h-screen w-screen overflow-hidden select-none">
      <SceneViewport>
        {activeModule === 'addsub' && <AddSubScene />}
        {activeModule === 'multiply' && <MultiplyScene />}
        {activeModule === 'divide' && <DivideScene />}
        {activeModule === 'decimal' && <DecimalScene />}
      </SceneViewport>
      <PecahHud />
    </main>
  );
};

export function App() {
  return (
    <PecahProvider>
      <PecahStage />
    </PecahProvider>
  );
}

export default App;
