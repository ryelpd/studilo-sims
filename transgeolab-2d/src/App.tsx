import React from 'react';
import { useGeo } from './store/geoStore';
import { useAnimationDriver } from './store/useAnimation';
import { TransformScene } from './components/scenes/TransformScene';
import { KomposisiScene } from './components/scenes/KomposisiScene';
import { GeoHud } from './components/hud/GeoHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const Stage: React.FC = () => {
  const activeModule = useGeo((s) => s.activeModule);
  useAnimationDriver();
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {activeModule === 'transformasi' && <TransformScene mode="transformasi" />}
        {activeModule === 'sifat' && <TransformScene mode="sifat" />}
        {activeModule === 'komposisi' && <KomposisiScene />}
      </ErrorBoundary>
      <GeoHud />
    </main>
  );
};

export default function App() {
  return <Stage />;
}
