import { useUi } from './store/uiStore';
import { BandingScene } from './components/scenes/BandingScene';
import { UrutkanScene } from './components/scenes/UrutkanScene';
import { UkurScene } from './components/scenes/UkurScene';
import { TebakScene } from './components/scenes/TebakScene';
import { UkurHud } from './components/hud/UkurHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

export default function App() {
  const m = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {m === 'banding' && <BandingScene />}
        {m === 'urutkan' && <UrutkanScene />}
        {m === 'ukur' && <UkurScene />}
        {m === 'tebak' && <TebakScene />}
      </ErrorBoundary>
      <UkurHud />
    </main>
  );
}
