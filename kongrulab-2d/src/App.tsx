import React from 'react';
import { useGeo } from './store/geoStore';
import { KonstruksiScene } from './components/scenes/KonstruksiScene';
import { SyaratScene } from './components/scenes/SyaratScene';
import { SegiEmpatScene } from './components/scenes/SegiEmpatScene';
import { IstimewaScene } from './components/scenes/IstimewaScene';
import { KongruHud } from './components/hud/KongruHud';
import { ToolCard } from './components/canvas/DrawingTools';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Stage: React.FC = () => {
  const activeModule = useGeo((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'konstruksi' && <KonstruksiScene />}
        {activeModule === 'syarat' && <SyaratScene />}
        {activeModule === 'segiempat' && <SegiEmpatScene />}
        {activeModule === 'istimewa' && <IstimewaScene />}
      </ErrorBoundary>
      <KongruHud />
      <ToolCard />
    </main>
  );
};

export default function App() {
  return <Stage />;
}
