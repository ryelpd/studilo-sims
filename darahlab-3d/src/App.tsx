import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { AnatomiScene } from './components/scenes/AnatomiScene';
import { JalurScene } from './components/scenes/JalurScene';
import { KlinikScene } from './components/scenes/KlinikScene';
import { SehatScene } from './components/scenes/SehatScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { anatomi: AnatomiScene, jalur: JalurScene, klinik: KlinikScene, sehat: SehatScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const modul = useUi((s) => s.activeModule);
  const Scene = SCENE[sub] ?? AnatomiScene;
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
