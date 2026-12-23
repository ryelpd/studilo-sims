import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { IdentitasScene } from './components/scenes/IdentitasScene';
import { KartuScene } from './components/scenes/KartuScene';
import { RumahScene } from './components/scenes/RumahScene';
import { CeritaScene } from './components/scenes/CeritaScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { identitas: IdentitasScene, kartu: KartuScene, rumah: RumahScene, cerita: CeritaScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? IdentitasScene;
  useEffect(() => tinggalkan, [sub]);
  return (
    <main className="relative h-screen w-screen select-none overflow-hidden">
      <ErrorBoundary>
        <Scene key={sub} />
      </ErrorBoundary>
      <div className="paper-overlay" />
      <LabHud />
    </main>
  );
}
