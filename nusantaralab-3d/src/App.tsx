import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { EkoScene, GenScene, JenisScene } from './components/scenes/HayatiScene';
import { AtlasScene, PilahScene, SdaScene } from './components/scenes/PetaScene';
import { BentangScene, RantaiScene } from './components/scenes/EkonomiScene';
import { LaporanScene } from './components/scenes/LaporanScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = {
  gen: GenScene, jenis: JenisScene, ekosistem: EkoScene, atlas: AtlasScene, peta: SdaScene, pilah: PilahScene,
  bentang: BentangScene, rantai: RantaiScene, laporan: LaporanScene,
};

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Scene = SCENE[sub] ?? GenScene;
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
