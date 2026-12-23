import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { CuciScene } from './components/scenes/CuciScene';
import { GigiScene } from './components/scenes/GigiScene';
import { PiringScene } from './components/scenes/PiringScene';
import { GerakScene } from './components/scenes/GerakScene';
import { TidurScene } from './components/scenes/TidurScene';
import { SampahScene } from './components/scenes/SampahScene';
import { DisiplinScene } from './components/scenes/DisiplinScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { cuci: CuciScene, gigi: GigiScene, piring: PiringScene, gerak: GerakScene, tidur: TidurScene, sampah: SampahScene, disiplin: DisiplinScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? CuciScene;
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
