import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { LangitScene } from './components/scenes/LangitScene';
import { BandingScene } from './components/scenes/BandingScene';
import { KegiatanScene } from './components/scenes/KegiatanScene';
import { HarikuScene } from './components/scenes/HarikuScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { langit: LangitScene, banding: BandingScene, kegiatan: KegiatanScene, hariku: HarikuScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? LangitScene;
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
