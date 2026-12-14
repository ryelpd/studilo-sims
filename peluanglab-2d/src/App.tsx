import React from 'react';
import { useUi } from './store/uiStore';
import { RuangScene } from './components/scenes/RuangScene';
import { TeoretisScene } from './components/scenes/TeoretisScene';
import { RelatifScene } from './components/scenes/RelatifScene';
import { StatistikaScene } from './components/scenes/StatistikaScene';
import { PeluangHud } from './components/hud/PeluangHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'ruang' && <RuangScene />}
        {activeModule === 'teoretis' && <TeoretisScene />}
        {activeModule === 'relatif' && <RelatifScene />}
        {activeModule === 'statistika' && <StatistikaScene />}
      </ErrorBoundary>
      <PeluangHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
