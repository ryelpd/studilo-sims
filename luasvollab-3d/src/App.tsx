import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { UbinScene } from './components/scenes/UbinScene';
import { PetakScene } from './components/scenes/PetakScene';
import { TuangScene } from './components/scenes/TuangScene';
import { UkurScene } from './components/scenes/UkurScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE = { ubin: UbinScene, petak: PetakScene, tuang: TuangScene, ukur: UkurScene };

export default function App() {
  const m = useUi((s) => s.activeModule);
  const sub = useUi((s) => s.sub[m]);
  const Scene = SCENE[m];
  useEffect(() => tinggalkan, [m, sub]);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        <Scene key={m} />
      </ErrorBoundary>
      <div className="paper-overlay" />
      <LabHud />
    </main>
  );
}
