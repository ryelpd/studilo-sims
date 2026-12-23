import { useUi } from './store/uiStore';
import { BendaScene } from './components/scenes/BendaScene';
import { SurveiScene } from './components/scenes/SurveiScene';
import { DataHud } from './components/hud/DataHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

export default function App() {
  const m = useUi((s) => s.activeModule);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        {m === 'daftar' && <BendaScene key={m} mode="pilah" />}
        {m === 'tabel' && <BendaScene key={m} mode="hitung" />}
        {m === 'diagram' && <BendaScene key={m} mode="susun" />}
        {m === 'survei' && <SurveiScene />}
      </ErrorBoundary>
      <DataHud />
    </main>
  );
}
