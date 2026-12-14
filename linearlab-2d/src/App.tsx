import React from 'react';
import { useLinear } from './store/linearStore';
import { KonstruktorScene } from './components/scenes/KonstruktorScene';
import { MetodeScene } from './components/scenes/MetodeScene';
import { MasalahScene } from './components/scenes/MasalahScene';
import { LinearHud } from './components/hud/LinearHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Stage: React.FC = () => {
  const activeModule = useLinear((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'konstruktor' && <KonstruktorScene />}
        {activeModule === 'metode' && <MetodeScene />}
        {activeModule === 'masalah' && <MasalahScene />}
      </ErrorBoundary>
      <LinearHud />
    </main>
  );
};

export default function App() {
  return <Stage />;
}
