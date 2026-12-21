import React from 'react';
import { useUi } from './store/uiStore';
import { CiriScene } from './components/scenes/CiriScene';
import { BandingScene } from './components/scenes/BandingScene';
import { SusunScene } from './components/scenes/SusunScene';
import { KelompokScene } from './components/scenes/KelompokScene';
import { BentukHud } from './components/hud/BentukHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'ciri' && <CiriScene />}
        {activeModule === 'banding' && <BandingScene />}
        {activeModule === 'susun' && <SusunScene />}
        {activeModule === 'kelompok' && <KelompokScene />}
      </ErrorBoundary>
      <BentukHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
