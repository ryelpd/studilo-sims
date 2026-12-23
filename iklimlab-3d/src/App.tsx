import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { ZonaScene } from './components/scenes/ZonaScene';
import { DampakScene } from './components/scenes/DampakScene';
import { FaktorScene, ToplesScene } from './components/scenes/ToplesScene';
import { ImbangScene, LensaScene } from './components/scenes/TamanScene';
import { KotaScene } from './components/scenes/KotaScene';
import { LaporanScene } from './components/scenes/LaporanScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = {
  zona: ZonaScene, dampak: DampakScene, toples: ToplesScene, faktor: FaktorScene,
  lensa: LensaScene, imbang: ImbangScene, diorama: KotaScene, laporan: LaporanScene,
};

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? ZonaScene;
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
