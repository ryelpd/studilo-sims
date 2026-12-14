import React from 'react';
import { ArrowRight, Crosshair, Columns3, RotateCcw, Search } from 'lucide-react';
import { CasePreset } from '../../../math/spldv';
import { getLinear, setLinear, useLinear } from '../../../store/linearStore';
import {
  METODE_PRESETS,
  resetElimination,
  resetGraph,
  resetMethodSteps,
  resetSubstitution,
  setMethod,
  setMethodSystem,
  useMethod,
} from '../../../store/methodStore';
import { DockButton } from '../ui';
import { centerOnIntersection, metodeNextStep, useNextDone } from '../../scenes/metode/metodeLogic';
import { SystemSection, NotesSection } from './SystemSection';
import { GraphInspector } from './GraphInspector';
import { SubstitutionInspector } from './SubstitutionInspector';
import { EliminationInspector } from './EliminationInspector';
import { CompareInspector } from './CompareInspector';

/* ============================================================================
 * Modul 2 — inspector card content, bottom dock and the HUD hooks used by
 * LinearHud (preset menu + reset).
 * ========================================================================== */

export const MetodePanel: React.FC = () => {
  const tab = useLinear((s) => s.methodTab);
  return (
    <div className="space-y-3">
      <SystemSection />
      {tab === 'grafik' && <GraphInspector />}
      {tab === 'substitusi' && <SubstitutionInspector />}
      {tab === 'eliminasi' && <EliminationInspector />}
      {tab === 'banding' && <CompareInspector />}
      <NotesSection />
    </div>
  );
};

function resetCurrentTab() {
  const tab = getLinear().methodTab;
  if (tab === 'grafik') resetGraph();
  else if (tab === 'substitusi') resetSubstitution();
  else if (tab === 'eliminasi') resetElimination();
  else resetMethodSteps();
}

export const MetodeDock: React.FC = () => {
  const tab = useLinear((s) => s.methodTab);
  const showLens = useMethod((s) => s.showLens);
  const showCompare = useMethod((s) => s.showCompare);
  const done = useNextDone(tab);
  return (
    <>
      {tab !== 'banding' && (
        <DockButton primary disabled={done} onClick={metodeNextStep} title="Tampilkan langkah berikutnya">
          <ArrowRight className="h-4 w-4" /> Langkah Berikutnya
        </DockButton>
      )}
      {(tab === 'grafik' || tab === 'banding') && (
        <DockButton onClick={centerOnIntersection} title="Geser & perbesar papan ke titik potong">
          <Crosshair className="h-4 w-4" /> Pusatkan ke Titik Potong
        </DockButton>
      )}
      {tab === 'grafik' && (
        <DockButton active={showLens} onClick={() => setMethod({ showLens: !showLens })} title="Tampilkan / sembunyikan kaca pembesar">
          <Search className="h-4 w-4" /> Kaca Pembesar
        </DockButton>
      )}
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton
        active={tab === 'banding' && showCompare}
        onClick={() => {
          if (tab === 'banding') setMethod({ showCompare: !showCompare });
          else {
            setLinear({ methodTab: 'banding' });
            setMethod({ showCompare: true });
          }
        }}
        title="Ringkasan ketiga metode berdampingan"
      >
        <Columns3 className="h-4 w-4" /> Bandingkan 3 Metode
      </DockButton>
      <DockButton onClick={resetCurrentTab} title={tab === 'banding' ? 'Hapus langkah semua tab' : 'Ulangi langkah tab ini'}>
        <RotateCcw className="h-4 w-4" /> {tab === 'banding' ? 'Reset Semua Langkah' : 'Reset Langkah'}
      </DockButton>
    </>
  );
};

const PRESET_FOR_CASE: Record<CasePreset, (typeof METODE_PRESETS)[number]['id']> = {
  unique: 'kecil',
  none: 'sejajar',
  infinite: 'berimpit',
};

/** "Preset Kasus" menu of the top-right cluster. */
export function applyMetodePreset(p: CasePreset) {
  const preset = METODE_PRESETS.find((q) => q.id === PRESET_FOR_CASE[p]);
  if (preset) setMethodSystem(preset.system, preset.id);
}

/** Reset button of the top-right cluster: clears the steps of every tab. */
export function resetMetode() {
  resetMethodSteps();
  setMethod({ showCompare: true });
}
