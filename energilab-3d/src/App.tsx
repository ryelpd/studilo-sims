import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { PetaScene, RakScene } from './components/scenes/SumberScene';
import { MesinScene, RantaiScene } from './components/scenes/UbahScene';
import { BateraiScene } from './components/scenes/BateraiScene';
import { AnginScene, KaretScene, SpiralScene } from './components/scenes/CobaScene';
import { FotoScene, KartuScene } from './components/scenes/FotoScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = { peta: PetaScene, rak: RakScene, mesin: MesinScene, rantai: RantaiScene, spiral: SpiralScene, karet: KaretScene, baterai: BateraiScene, angin: AnginScene, lab: FotoScene, kartu: KartuScene };

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? PetaScene;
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
