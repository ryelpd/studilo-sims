import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { TimbangScene, UkurScene, UrutScene } from './components/scenes/BeratScene';
import { PutarScene, TulisScene } from './components/scenes/JamScene';
import { BandingLamaScene, UrutLamaScene } from './components/scenes/LamaScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { timbang: TimbangScene, urutberat: UrutScene, ukur: UkurScene, putar: PutarScene, tulis: TulisScene, banding: BandingLamaScene, urutlama: UrutLamaScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? TimbangScene;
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
