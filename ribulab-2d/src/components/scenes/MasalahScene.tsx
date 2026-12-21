import React, { useEffect } from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { TAPES } from '../kit/paper';
import { autoSay } from '../../math/speech';
import { useMasalah } from '../../store/masalahStore';
import { SCENARIO, focusItem, photoHref, storyOf } from './masalah/data';
import { QuestionNote, StoryPhoto } from './masalah/common';
import { KoperasiScene } from './masalah/Koperasi';
import { PerpusScene } from './masalah/Perpus';
import { AntreanScene } from './masalah/Antrean';
import { PembuatScene } from './masalah/Pembuat';
import { SendiriScene } from './masalah/Sendiri';
import { Tools } from './masalah/Tools';

/* ============================================================================
 * Modul 4 — Meja Pemodelan Masalah Sehari-hari (PRD Indikator 4). The oak
 * table holds the story photo (Nano Banana scenario picture) taped in the
 * corner with the question on a sticky note, the scenario's manipulatives in
 * the middle, and the Alat Bantu paper slips along the bottom.
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };
const PHOTO_TAPE = { koperasi: TAPES.kuning, perpus: TAPES.hijau, antrean: TAPES.biru, pembuat: TAPES.oranye, sendiri: TAPES.ungu } as const;

export const MasalahScene: React.FC = () => {
  const scenario = useMasalah((s) => s.scenario);
  const photo = useMasalah((s) => (s.scenario === 'sendiri' ? s.custom.photo : SCENARIO[s.scenario].photo));
  const question = useMasalah((s) => storyOf(s).question);
  const step = useMasalah((s) => s.step);
  const focusValue = useMasalah((s) => focusItem(s)?.value);

  useEffect(() => {
    if (focusValue !== undefined) autoSay(focusValue);
  }, [focusValue]);

  const caption = scenario === 'sendiri' ? 'Ceritaku' : SCENARIO[scenario].label;

  return (
    <Stage world={WORLD} bg={MEJA_BG()}>
      {/* invisible world frame: the report export crops the table to it */}
      <rect data-masalah-world x={0} y={0} width={WORLD.w} height={WORLD.h} fill="none" pointerEvents="none" />
      <StoryPhoto href={photoHref(photo)} caption={caption.length > 24 ? caption.split(' & ')[0] : caption} x={34} y={44} w={404} tape={PHOTO_TAPE[scenario]} />
      <QuestionNote x={46} y={372} w={380} h={214} text={question} glow={step === 1} />
      {scenario === 'koperasi' && <KoperasiScene />}
      {scenario === 'perpus' && <PerpusScene />}
      {scenario === 'antrean' && <AntreanScene />}
      {scenario === 'pembuat' && <PembuatScene />}
      {scenario === 'sendiri' && <SendiriScene />}
      <Tools />
    </Stage>
  );
};
