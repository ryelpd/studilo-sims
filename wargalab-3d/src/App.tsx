import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { PeranScene } from './components/scenes/PeranScene';
import { AturanScene } from './components/scenes/AturanScene';
import { InteraksiScene } from './components/scenes/InteraksiScene';
import { KartuScene } from './components/scenes/KartuScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { peran: PeranScene, aturan: AturanScene, interaksi: InteraksiScene, kartu: KartuScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const modul = useUi((s) => s.activeModule);
  const Scene = SCENE[sub] ?? PeranScene;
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
