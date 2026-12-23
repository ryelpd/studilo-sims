import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { AdilScene } from './components/scenes/AdilScene';
import { UtuhScene } from './components/scenes/UtuhScene';
import { KumpulanScene } from './components/scenes/KumpulanScene';
import { BandingScene } from './components/scenes/BandingScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { adil: AdilScene, utuh: UtuhScene, kumpulan: KumpulanScene, banding: BandingScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? AdilScene;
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
