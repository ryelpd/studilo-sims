import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { GambarScene } from './components/scenes/GambarScene';
import { BilanganScene } from './components/scenes/BilanganScene';
import { MisteriScene } from './components/scenes/MisteriScene';
import { KreasiScene } from './components/scenes/KreasiScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { gambar: GambarScene, bilangan: BilanganScene, misteri: MisteriScene, kreasi: KreasiScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const modul = useUi((s) => s.activeModule);
  const Scene = SCENE[sub] ?? GambarScene;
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
