import React from 'react';
import { useUi } from './store/uiStore';
import { AnatomiScene } from './components/scenes/AnatomiScene';
import { SpiroScene } from './components/scenes/SpiroScene';
import { DifusiScene } from './components/scenes/DifusiScene';
import { KlinikScene } from './components/scenes/KlinikScene';
import { RespiroHud } from './components/hud/RespiroHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'anatomi' && <AnatomiScene />}
        {activeModule === 'spirometer' && <SpiroScene />}
        {activeModule === 'difusi' && <DifusiScene />}
        {activeModule === 'klinik' && <KlinikScene />}
      </ErrorBoundary>
      <RespiroHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
