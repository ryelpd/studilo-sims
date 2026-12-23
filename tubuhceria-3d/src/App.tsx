import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { KenaliScene } from './components/scenes/KenaliScene';
import { GunaScene } from './components/scenes/GunaScene';
import { GerakScene } from './components/scenes/GerakScene';
import { PosterScene } from './components/scenes/PosterScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { kenali: KenaliScene, guna: GunaScene, gerak: GerakScene, tubuh: PosterScene, wajah: PosterScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const modul = useUi((s) => s.activeModule);
  const Scene = SCENE[sub] ?? KenaliScene;
  useEffect(() => tinggalkan, [sub]);
  return (
    <main className="relative h-screen w-screen select-none overflow-hidden">
      <ErrorBoundary>
        <Scene key={modul} />
      </ErrorBoundary>
      <div className="paper-overlay" />
      <LabHud />
    </main>
  );
}
