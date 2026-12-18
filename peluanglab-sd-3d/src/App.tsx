import React from 'react';
import { PeluangProvider, usePeluang } from './store/PeluangContext';
import { SceneViewport } from './components/three/SceneViewport';
import { GachaMachineScene } from './components/three/scenes/GachaMachineScene';
import { CarnivalWheelDuelScene } from './components/three/scenes/CarnivalWheelDuelScene';
import { DiceRaceScene } from './components/three/scenes/DiceRaceScene';
import { WahanaDesignerScene } from './components/three/scenes/WahanaDesignerScene';
import { PeluangHud } from './components/hud/PeluangHud';

const PeluangStage: React.FC = () => {
  const { activeModule } = usePeluang();

  return (
    <div className="no-print relative w-screen h-screen overflow-hidden">
      <SceneViewport>
        {activeModule === 'gacha' && <GachaMachineScene />}
        {activeModule === 'wheel' && <CarnivalWheelDuelScene />}
        {activeModule === 'race' && <DiceRaceScene />}
        {activeModule === 'designer' && <WahanaDesignerScene />}
      </SceneViewport>

      <div className="paper-overlay" />
      <PeluangHud />
    </div>
  );
};

export function App() {
  return (
    <PeluangProvider>
      <PeluangStage />
    </PeluangProvider>
  );
}

export default App;
