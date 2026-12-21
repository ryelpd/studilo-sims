import React from 'react';
import { useUi } from './store/uiStore';
import { PapanScene } from './components/scenes/PapanScene';
import { BacaScene } from './components/scenes/BacaScene';
import { NilaiScene } from './components/scenes/NilaiScene';
import { BandingScene } from './components/scenes/BandingScene';
import { RatusHud } from './components/hud/RatusHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'papan' && <PapanScene />}
        {activeModule === 'baca' && <BacaScene />}
        {activeModule === 'nilai' && <NilaiScene />}
        {activeModule === 'banding' && <BandingScene />}
      </ErrorBoundary>
      <RatusHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
