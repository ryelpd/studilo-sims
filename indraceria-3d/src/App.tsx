import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { IndraScene } from './components/scenes/IndraScene';
import { BendaScene } from './components/scenes/BendaScene';
import { PeristiwaScene } from './components/scenes/PeristiwaScene';
import { KartuScene } from './components/scenes/KartuScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { indra: IndraScene, benda: BendaScene, hujan: PeristiwaScene, dapur: PeristiwaScene, taman: PeristiwaScene, kartu: KartuScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const modul = useUi((s) => s.activeModule);
  const Scene = SCENE[sub] ?? IndraScene;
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
