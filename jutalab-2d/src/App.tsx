import React from 'react';
import { CompareOrderCanvas } from './components/canvas/CompareOrderCanvas';
import { ComposeMoneyCanvas } from './components/canvas/ComposeMoneyCanvas';
import { OperationsCanvas } from './components/canvas/OperationsCanvas';
import { PlaceValueCanvas } from './components/canvas/PlaceValueCanvas';
import { JutaHud } from './components/hud/JutaHud';
import { JutaProvider, useJuta } from './store/JutaContext';

const JutaStage: React.FC = () => {
  const { activeModule } = useJuta();

  return (
    <main className="lab-stage relative h-dvh w-screen overflow-hidden paper-grid select-none">
      {activeModule === 'place_value' && <PlaceValueCanvas />}
      {activeModule === 'compare_order' && <CompareOrderCanvas />}
      {activeModule === 'compose_money' && <ComposeMoneyCanvas />}
      {activeModule === 'operations' && <OperationsCanvas />}
      <JutaHud />
    </main>
  );
};

export function App() {
  return (
    <JutaProvider>
      <JutaStage />
    </JutaProvider>
  );
}

export default App;
