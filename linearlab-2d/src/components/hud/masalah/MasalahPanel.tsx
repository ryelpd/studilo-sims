import React from 'react';
import { Car, Crosshair, Puzzle, ShoppingBasket, Shuffle, StepForward, Ticket } from 'lucide-react';
import { SCENARIO_IDS, SCENARIO_TITLE, ScenarioId } from '../../../math/scenarios';
import {
  canAdvance,
  nextStep,
  randomizeScenario,
  requestFrame,
  resetMasalahStore,
  selectScenario,
  useMasalah,
  useModel,
} from '../../../store/modelStore';
import { DockButton } from '../ui';
import { StepEquations, StepSolve, StepVariables, Stepper } from './ModelSteps';
import { StoryHeader } from './StoryEditor';

/* ============================================================================
 * Modul 3 — Studio Pemodelan & Masalah Sehari-hari (inspector + dock).
 * ========================================================================== */

export const MasalahPanel: React.FC = () => {
  const d = useMasalah();
  return (
    <div className="space-y-3">
      <StoryHeader d={d} />
      <Stepper d={d} />
      {d.step === 1 && <StepVariables d={d} />}
      {d.step === 2 && <StepEquations d={d} />}
      {d.step === 3 && <StepSolve d={d} />}
    </div>
  );
};

const ICON: Record<ScenarioId, React.ReactNode> = {
  koperasi: <ShoppingBasket className="h-4 w-4" />,
  parkir: <Car className="h-4 w-4" />,
  tiket: <Ticket className="h-4 w-4" />,
  teka: <Puzzle className="h-4 w-4" />,
};

export const MasalahDock: React.FC = () => {
  const scenario = useModel((s) => s.scenario);
  const d = useMasalah();
  const label = d.step === 3 ? 'Langkah Berikutnya' : d.step === 2 ? 'Ke Penyelesaian' : 'Ke Rakit Persamaan';
  return (
    <>
      {SCENARIO_IDS.map((id) => (
        <DockButton key={id} active={scenario === id} onClick={() => selectScenario(id)} title={`Skenario: ${SCENARIO_TITLE[id]}`}>
          {ICON[id]} {SCENARIO_TITLE[id]}
        </DockButton>
      ))}
      <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" />
      <DockButton primary disabled={!canAdvance(d)} onClick={nextStep} title="Lanjutkan alur pemodelan">
        <StepForward className="h-4 w-4" /> {label}
      </DockButton>
      <DockButton onClick={requestFrame} disabled={!d.rowGood[0] && !d.rowGood[1]} title="Geser & perbesar papan ke titik potong">
        <Crosshair className="h-4 w-4" /> Pusatkan ke Titik Potong
      </DockButton>
      <DockButton onClick={randomizeScenario} title="Buat angka cerita baru yang jawabannya rapi">
        <Shuffle className="h-4 w-4" /> Acak
      </DockButton>
    </>
  );
};

/** Called by the HUD's Reset button. */
export function resetMasalah() {
  resetMasalahStore();
}
