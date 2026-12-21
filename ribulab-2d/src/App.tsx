import React from 'react';
import { useUi } from './store/uiStore';
import { BacaScene } from './components/scenes/BacaScene';
import { NilaiScene } from './components/scenes/NilaiScene';
import { BandingScene } from './components/scenes/BandingScene';
import { MasalahScene } from './components/scenes/MasalahScene';
import { RibuHud } from './components/hud/RibuHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'baca' && <BacaScene />}
        {activeModule === 'nilai' && <NilaiScene />}
        {activeModule === 'banding' && <BandingScene />}
        {activeModule === 'masalah' && <MasalahScene />}
      </ErrorBoundary>
      <RibuHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
