import React from 'react';
import { useUi } from './store/uiStore';
import { MekanismeScene } from './components/scenes/MekanismeScene';
import { MacamScene } from './components/scenes/MacamScene';
import { DampakScene } from './components/scenes/DampakScene';
import { PencegahanScene } from './components/scenes/PencegahanScene';
import { NeuroHud } from './components/hud/NeuroHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'mekanisme' && <MekanismeScene />}
        {activeModule === 'macam' && <MacamScene />}
        {activeModule === 'dampak' && <DampakScene />}
        {activeModule === 'pencegahan' && <PencegahanScene />}
      </ErrorBoundary>
      <NeuroHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
