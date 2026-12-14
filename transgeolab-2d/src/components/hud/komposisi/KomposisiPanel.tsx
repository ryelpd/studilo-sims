import React, { useEffect, useRef } from 'react';
import { Bot, CircleDot, Crosshair, House, Layers, Pause, Play, Shapes } from 'lucide-react';
import { primed } from '../../../math/composition';
import { ScenarioId, requestFrame, resetKomposisiState, setKomp, setScenario, togglePlay, useKomp } from '../../../store/komposisiStore';
import { COLORS } from '../../canvas/geoParts';
import { DockButton } from '../ui';
import { StudioPanel } from './StudioPanel';
import { RobotPanel } from './RobotPanel';
import { BatikPanel } from './BatikPanel';
import { DenahPanel } from './DenahPanel';
import { BiliarPanel } from './BiliarPanel';

/* ============================================================================
 * Modul 3 — Studio Komposisi & Masalah Nyata (inspector + dock).
 * ========================================================================== */

export const KomposisiPanel: React.FC = () => {
  const scenario = useKomp((s) => s.scenario);
  const ref = useRef<HTMLDivElement>(null);
  // a new scenario starts at the top of the inspector
  useEffect(() => {
    const scroller = ref.current?.closest('.lab-scroll');
    if (scroller) scroller.scrollTop = 0;
  }, [scenario]);
  return (
    <div ref={ref}>
      {scenario === 'studio' && <StudioPanel />}
      {scenario === 'robot' && <RobotPanel />}
      {scenario === 'batik' && <BatikPanel />}
      {scenario === 'denah' && <DenahPanel />}
      {scenario === 'biliar' && <BiliarPanel />}
    </div>
  );
};

const SCENARIOS: Array<{ id: ScenarioId; label: string; icon: React.ReactNode; title: string }> = [
  { id: 'studio', label: 'Studio', icon: <Layers className="h-4 w-4" />, title: 'Studio Komposisi: rantai 2–3 transformasi' },
  { id: 'robot', label: 'Robot', icon: <Bot className="h-4 w-4" />, title: 'Navigasi robot (translasi & rotasi)' },
  { id: 'batik', label: 'Batik', icon: <Shapes className="h-4 w-4" />, title: 'Motif batik / pengubinan (refleksi, rotasi, translasi)' },
  { id: 'denah', label: 'Denah & Foto', icon: <House className="h-4 w-4" />, title: 'Penskalaan foto & denah (dilatasi)' },
  { id: 'biliar', label: 'Biliar', icon: <CircleDot className="h-4 w-4" />, title: 'Lintasan biliar (refleksi)' },
];

const PLAY_LABEL: Record<ScenarioId, string> = {
  studio: 'Putar Komposisi',
  robot: 'Jalankan Robot',
  batik: 'Bangun Pola',
  denah: 'Animasikan Dilatasi',
  biliar: 'Pukul Bola',
};

const ProgressControls: React.FC = () => {
  const scenario = useKomp((s) => s.scenario);
  const progress = useKomp((s) => s.progress);
  const playing = useKomp((s) => s.playing);
  const n = useKomp((s) => s.steps.length);
  const robotEmpty = useKomp((s) => s.scenario === 'robot' && s.robotMoves.length === 0);
  const step = Math.min(n, Math.floor(progress * n) + 1);
  return (
    <>
      <DockButton primary onClick={togglePlay} disabled={robotEmpty} title={PLAY_LABEL[scenario]}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Jeda' : PLAY_LABEL[scenario]}
      </DockButton>
      <label className="flex items-center gap-2 px-2 text-xs font-semibold text-slate-600">
        Progres
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(progress * 1000)}
          onChange={(e) => setKomp({ progress: Number(e.target.value) / 1000, playing: false })}
          className="w-28 cursor-pointer"
          style={{ accentColor: COLORS.img }}
          aria-label="Progres animasi"
        />
        <span className="w-9 text-right tabular-nums">{Math.round(progress * 100)}%</span>
      </label>
      {scenario === 'studio' && (
        <span className="whitespace-nowrap rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-600 tabular-nums">
          {progress >= 1 ? `${primed(0)} → ${primed(n)}` : `Langkah ${step}/${n}`}
        </span>
      )}
    </>
  );
};

export const KomposisiDock: React.FC = () => {
  const scenario = useKomp((s) => s.scenario);
  return (
    <>
      <div className="flex items-center gap-0.5">
        {SCENARIOS.map((s) => (
          <DockButton key={s.id} active={scenario === s.id} onClick={() => setScenario(s.id)} title={s.title}>
            {s.icon} {s.label}
          </DockButton>
        ))}
      </div>
      <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" />
      <ProgressControls />
      <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" />
      <DockButton onClick={requestFrame} title="Bingkai ulang adegan">
        <Crosshair className="h-4 w-4" /> Pusatkan
      </DockButton>
    </>
  );
};

export function resetKomposisi() {
  resetKomposisiState();
}
