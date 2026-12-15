import React from 'react';
import { useUi } from './store/uiStore';
import { CiriScene } from './components/scenes/CiriScene';
import { AsamBasaScene } from './components/scenes/AsamBasaScene';
import { NetralScene } from './components/scenes/NetralScene';
import { LajuScene } from './components/scenes/LajuScene';
import { ReaksiHud } from './components/hud/ReaksiHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { KitShowcase } from './components/kit/KitShowcase';

const SHOWCASE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('kit');

const Lab: React.FC = () => {
  const activeModule = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {SHOWCASE && <KitShowcase />}
        {!SHOWCASE && activeModule === 'ciri' && <CiriScene />}
        {!SHOWCASE && activeModule === 'asambasa' && <AsamBasaScene />}
        {!SHOWCASE && activeModule === 'netral' && <NetralScene />}
        {!SHOWCASE && activeModule === 'laju' && <LajuScene />}
      </ErrorBoundary>
      <ReaksiHud />
    </main>
  );
};

export default function App() {
  return <Lab />;
}
