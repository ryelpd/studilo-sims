import { useEffect } from 'react';
import { useUi } from './store/uiStore';
import { dsKini, data, siapkan, tinggalkan } from './store/labStore';
import { AnalisisScene, DiagramScene, TabelScene } from './components/scenes/DataScene';
import { LabHud } from './components/hud/LabHud';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const SCENE = { tabel: TabelScene, gambar: DiagramScene, batang: DiagramScene, analisis: AnalisisScene };

export default function App() {
  const m = useUi((s) => s.activeModule);
  const sub = useUi((s) => s.sub[m]);
  const isi = data.use((s) => s.nilai[dsKini()]);
  const Scene = SCENE[m];
  useEffect(() => tinggalkan, [m, sub]);
  useEffect(siapkan, [m, sub, isi]);
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <ErrorBoundary>
        <Scene key={m} />
      </ErrorBoundary>
      <div className="paper-overlay" />
      <LabHud />
    </main>
  );
}
