import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { ArahScene } from './components/scenes/ArahScene';
import { KelasScene, RakScene } from './components/scenes/RelatifScene';
import { PolaScene } from './components/scenes/PolaScene';
import { GerakScene } from './components/scenes/GerakScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { arah: ArahScene, rak: RakScene, meja: KelasScene, pola: PolaScene, gerak: GerakScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? ArahScene;
  useEffect(() => tinggalkan, [sub]);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        <Scene key={sub} />
      </ErrorBoundary>
      <div className="paper-overlay" />
      <LabHud />
    </main>
  );
}
