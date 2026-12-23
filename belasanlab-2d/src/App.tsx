import { useUi } from './store/uiStore';
import { HitungScene } from './components/scenes/HitungScene';
import { BandingScene } from './components/scenes/BandingScene';
import { OperasiScene } from './components/scenes/OperasiScene';
import { CeritaScene } from './components/scenes/CeritaScene';
import { BelasanHud } from './components/hud/BelasanHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

export default function App() {
  const m = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {m === 'hitung' && <HitungScene />}
        {m === 'banding' && <BandingScene />}
        {m === 'operasi' && <OperasiScene />}
        {m === 'cerita' && <CeritaScene />}
      </ErrorBoundary>
      <BelasanHud />
    </main>
  );
}
