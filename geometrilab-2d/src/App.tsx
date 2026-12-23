import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { GaleriScene } from './components/scenes/GaleriScene';
import { CiriScene } from './components/scenes/CiriScene';
import { SusunScene } from './components/scenes/SusunScene';
import { UraiScene } from './components/scenes/UraiScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE = { galeri: GaleriScene, ciri: CiriScene, susun: SusunScene, urai: UraiScene };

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
