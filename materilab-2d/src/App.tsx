import React from 'react';
import { useUi } from './store/uiStore';
import { PartikelScene } from './components/scenes/PartikelScene';
import { SenyawaScene } from './components/scenes/SenyawaScene';
import { CampuranScene } from './components/scenes/CampuranScene';
import { PemisahanScene } from './components/scenes/PemisahanScene';
import { MateriHud } from './components/hud/MateriHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'partikel' && <PartikelScene />}
        {activeModule === 'senyawa' && <SenyawaScene />}
        {activeModule === 'campuran' && <CampuranScene />}
        {activeModule === 'pemisahan' && <PemisahanScene />}
      </ErrorBoundary>
      <MateriHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
