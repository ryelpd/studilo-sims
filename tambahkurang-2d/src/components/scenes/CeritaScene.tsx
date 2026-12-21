import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { Picture } from './cerita/Picture';
import { SentenceStrip, StepPanel, StepTabs, StorySlip } from './cerita/Slips';
import { PadOverlay } from './cerita/CeritaPad';
import { WORLD } from './cerita/layout';

/* ============================================================================
 * Modul 4 · Panggung Cerita Sehari-hari (+ & − s.d. 10). Three everyday
 * scenes (Dahan Burung, Meja Bekal, Taman Bermain), short stories read by
 * the narrator and a 3-step guided flow (non-quiz): 1 Dengarkan Cerita,
 * 2 Pilih + atau − & peragakan (tap / drag the stickers), 3 Tulis hasil &
 * simpan Kartu Cerita (PNG). The sentence follows what the child acts out.
 * ========================================================================== */

const CSS = `
@keyframes ct-puff { 0% { opacity: .95; transform: scale(.3); } 100% { opacity: 0; transform: scale(1.5); } }
.ct-puff { animation: ct-puff .75s ease-out forwards; transform-box: fill-box; transform-origin: center; }
@keyframes ct-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-16px); } }
.ct-bob { animation: ct-bob .27s ease-in-out 3; }
@keyframes ct-pulse { 0%, 100% { opacity: .25; } 50% { opacity: 1; } }
.ct-pulse { animation: ct-pulse 1.2s ease-in-out infinite; }
.ct-btn { transition: transform .12s ease; transform-box: fill-box; transform-origin: center; }
.ct-btn:active { transform: scale(.97); }
`;

export const CeritaScene: React.FC = () => (
  <Stage world={WORLD} bg={MEJA_BG()} overlay={<PadOverlay />}>
    <style>{CSS}</style>
    <StepTabs />
    <Picture />
    <StorySlip />
    <SentenceStrip />
    <StepPanel />
  </Stage>
);
