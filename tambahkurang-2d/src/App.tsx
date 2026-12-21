import React from 'react';
import { useUi } from './store/uiStore';
import { TambahScene } from './components/scenes/TambahScene';
import { LompatScene } from './components/scenes/LompatScene';
import { KurangScene } from './components/scenes/KurangScene';
import { CeritaScene } from './components/scenes/CeritaScene';
import { TambahHud } from './components/hud/TambahHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'tambah' && <TambahScene />}
        {activeModule === 'lompat' && <LompatScene />}
        {activeModule === 'kurang' && <KurangScene />}
        {activeModule === 'cerita' && <CeritaScene />}
      </ErrorBoundary>
      <TambahHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
