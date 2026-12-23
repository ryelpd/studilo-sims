import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { tinggalkan } from './store/labStore';
import { GesekScene, GravitasiScene, MagnetScene, OtotScene, PegasScene } from './components/scenes/BentukScene';
import { ArahScene, GerakScene, HentiScene, UbahScene } from './components/scenes/PengaruhScene';
import { HarianScene, KutubScene, LintasanScene, RemScene, UjiScene } from './components/scenes/GesmaScene';
import { PilahScene, TulisScene } from './components/scenes/LaporanScene';
import { LabHud } from './components/hud/LabHud';
import { Presentasi } from './components/hud/Presentasi';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE: Record<string, React.FC> = {
  otot: OtotScene, gesek: GesekScene, magnet: MagnetScene, gravitasi: GravitasiScene, pegas: PegasScene,
  gerak: GerakScene, henti: HentiScene, arah: ArahScene, ubah: UbahScene,
  lintasan: LintasanScene, rem: RemScene, uji: UjiScene, kutub: KutubScene, harian: HarianScene,
  tulis: TulisScene, pilah: PilahScene,
};

export default function App() {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const presentasi = useUi((s) => s.presentasi);
  const Scene = SCENE[sub] ?? OtotScene;
  useEffect(() => tinggalkan, [sub]);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        <Scene key={sub} />
      </ErrorBoundary>
      <div className="paper-overlay" />
      <LabHud />
      {presentasi && <Presentasi />}
    </main>
  );
}
