import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { SusunScene } from './components/scenes/SusunScene';
import { TampakScene } from './components/scenes/TampakScene';
import { PetaScene } from './components/scenes/PetaScene';
import { KotaScene } from './components/scenes/KotaScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { susun: SusunScene, tampak: TampakScene, peta: PetaScene, kota: KotaScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const modul = useUi((s) => s.activeModule);
  const Scene = SCENE[sub] ?? SusunScene;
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
