import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { BandingScene } from './components/scenes/BandingScene';
import { RawatScene } from './components/scenes/RawatScene';
import { PetaScene } from './components/scenes/PetaScene';
import { DenahScene } from './components/scenes/DenahScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { banding: BandingScene, ruang: RawatScene, halaman: RawatScene, peta: PetaScene, denah: DenahScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? BandingScene;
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
