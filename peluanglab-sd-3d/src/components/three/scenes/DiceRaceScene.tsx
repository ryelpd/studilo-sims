import React, { useMemo } from 'react';
import { DICE_EVENT_PAIRS, THEME_PACKS } from '../../../data/peluangData';
import { usePeluang } from '../../../store/PeluangContext';
import type { RaceMode } from '../../../types/probability';
import { hash01 } from '../pbr/canvas';
import type { StickerFaceSpec } from '../pbr/diceTextures';
import { LANE_Z, getChartBaseTexture, getRaceBoardTexture, type LaneSpec } from '../pbr/raceBoard';
import { useStickerImages } from '../pbr/stickers';
import { COIN_T, Coin, DIE_SIZE, PipDie, StickerDie, coinRestQuaternion, dieRestQuaternion } from '../props/DiceProps';
import { Bar, BoardBase, ChartPanel, DiceTray, FELT_TOP, Pawn } from '../props/RaceProps';
import { Tumble } from '../props/Tumble';

const BOARD_Z = -0.55;
const TRAY_Z = 2.95;

type Outcome =
  | { kind: 'coin'; side: 'gambar' | 'angka' }
  | { kind: 'die'; value: number }
  | { kind: 'sticker'; label: string }
  | { kind: 'sum'; sum: number };

/** Reads what the last single throw came up as out of the HUD's result text ("Dadu: 4", "Koin: Angka" …). */
function parseOutcome(mode: RaceMode, text: string): Outcome | null {
  if (mode === 'coin') {
    const m = /Koin: (Gambar|Angka)/.exec(text);
    return m ? { kind: 'coin', side: m[1] === 'Gambar' ? 'gambar' : 'angka' } : null;
  }
  if (mode === 'dice_events') {
    const m = /^Dadu: (\d)$/.exec(text);
    return m ? { kind: 'die', value: Number(m[1]) } : null;
  }
  if (mode === 'custom_dice') {
    const m = /^Dadu Stiker: (.+)$/.exec(text);
    return m ? { kind: 'sticker', label: m[1] } : null;
  }
  const m = /^2 Dadu = (\d+)$/.exec(text);
  return m ? { kind: 'sum', sum: Number(m[1]) } : null;
}

/** Module 3: coin / dice races on a two-lane board, or the sums chart for two dice. Click the tray to throw. */
export const DiceRaceScene: React.FC = () => {
  const {
    raceMode,
    raceEventPairId,
    raceTrackSteps,
    raceProgressA,
    raceProgressB,
    twoDiceFreqs,
    rollTrigger,
    lastRollValue,
    themePackId,
    customDiceFaces,
    runRaceOnce,
  } = usePeluang();
  const theme = THEME_PACKS[themePackId].items;
  const images = useStickerImages(theme.slice(0, 4).map((t) => t.stickerPath));
  const pair = DICE_EVENT_PAIRS.find((p) => p.id === raceEventPairId) ?? DICE_EVENT_PAIRS[0];

  const laneA = useMemo<LaneSpec>(() => {
    if (raceMode === 'coin') return { color: '#eab308', label: 'Maju jika: Gambar', letter: 'A' };
    if (raceMode === 'dice_events') return { color: pair.a.color, label: `Maju jika: ${pair.a.label}`, letter: 'A' };
    return { color: theme[0].color, label: `Maju jika: ${theme[0].label}`, letter: 'A' };
  }, [raceMode, pair, theme]);
  const laneB = useMemo<LaneSpec>(() => {
    if (raceMode === 'coin') return { color: '#2563eb', label: 'Maju jika: Angka', letter: 'B' };
    if (raceMode === 'dice_events') return { color: pair.b.color, label: `Maju jika: ${pair.b.label}`, letter: 'B' };
    return { color: theme[1].color, label: `Maju jika: bukan ${theme[0].label}`, letter: 'B' };
  }, [raceMode, pair, theme]);

  const boardTexture = raceMode === 'two_dice' ? getChartBaseTexture() : getRaceBoardTexture(raceTrackSteps, laneA, laneB);

  const stickerFaces = useMemo<StickerFaceSpec[]>(
    () =>
      customDiceFaces.map((ci, i) => ({
        color: theme[ci].color,
        pattern: theme[ci].pattern,
        image: images[ci],
        number: i + 1,
        key: theme[ci].stickerPath,
      })),
    [customDiceFaces, theme, images],
  );

  // what the throw came up as; a bulk run ("Uji 50×") has no single outcome, so the toy lands on any face
  const outcome = parseOutcome(raceMode, lastRollValue);
  const yaw = (hash01(rollTrigger, 11) - 0.5) * 0.9;
  const anyValue = rollTrigger === 0 ? 1 : 1 + Math.floor(hash01(rollTrigger, 23) * 6);
  const maxFreq = Math.max(1, ...twoDiceFreqs);

  const coinSide = outcome?.kind === 'coin' ? outcome.side : rollTrigger === 0 || hash01(rollTrigger, 29) < 0.5 ? 'gambar' : 'angka';
  const dieValue = outcome?.kind === 'die' ? outcome.value : anyValue;
  const stickerValue = (() => {
    if (outcome?.kind !== 'sticker') return anyValue;
    const colour = theme.findIndex((t) => t.label === outcome.label);
    const faces = customDiceFaces.map((c, i) => (c === colour ? i + 1 : 0)).filter(Boolean);
    return faces.length ? faces[Math.floor(hash01(rollTrigger, 31) * faces.length)] : anyValue;
  })();
  const [valueA, valueB] = (() => {
    if (outcome?.kind === 'sum') {
      const lo = Math.max(1, outcome.sum - 6);
      const hi = Math.min(6, outcome.sum - 1);
      const a = lo + Math.floor(hash01(rollTrigger, 37) * (hi - lo + 1));
      return [a, outcome.sum - a];
    }
    return [anyValue, 1 + Math.floor(hash01(rollTrigger, 41) * 6)];
  })();

  const dieHome = (x = 0): [number, number, number] => [x, FELT_TOP + DIE_SIZE / 2 + 0.005, 0];

  return (
    <group>
      <group position={[0, 0, BOARD_Z]}>
        <BoardBase texture={boardTexture} />
        {raceMode === 'two_dice' ? (
          <>
            <ChartPanel />
            {twoDiceFreqs.map((f, i) => (
              <Bar key={i} index={i} freq={f} maxFreq={maxFreq} />
            ))}
          </>
        ) : (
          <>
            <Pawn progress={raceProgressA} steps={raceTrackSteps} z={-LANE_Z} color={laneA.color} />
            <Pawn progress={raceProgressB} steps={raceTrackSteps} z={LANE_Z} color={laneB.color} />
          </>
        )}
      </group>

      <DiceTray position={[0, 0, TRAY_Z]} onRoll={runRaceOnce} hint={rollTrigger === 0}>
        {(hovered) =>
          raceMode === 'coin' ? (
            <Tumble
              trigger={rollTrigger}
              rest={coinRestQuaternion(coinSide, yaw)}
              home={[0, FELT_TOP + COIN_T / 2 + 0.035, 0]}
              start={[1.5, 1.9, 0.6]}
              scatter={[0.5, 0.25]}
              bounce={0.5}
              spin={Math.PI * 9}
              duration={1.5}
              flip
              hovered={hovered}
            >
              <Coin />
            </Tumble>
          ) : raceMode === 'two_dice' ? (
            <>
              <Tumble trigger={rollTrigger} rest={dieRestQuaternion(valueA, yaw)} home={dieHome(-0.75)} scatter={[0.22, 0.3]} hovered={hovered}>
                <PipDie />
              </Tumble>
              <Tumble trigger={rollTrigger} rest={dieRestQuaternion(valueB, -yaw)} home={dieHome(0.75)} scatter={[0.22, 0.3]} spin={19} hovered={hovered}>
                <PipDie base="#f4dd8a" pip="#3a2a12" />
              </Tumble>
            </>
          ) : (
            <Tumble
              trigger={rollTrigger}
              rest={dieRestQuaternion(raceMode === 'custom_dice' ? stickerValue : dieValue, yaw)}
              home={dieHome()}
              scatter={[0.5, 0.25]}
              hovered={hovered}
            >
              {raceMode === 'custom_dice' ? <StickerDie faces={stickerFaces} /> : <PipDie />}
            </Tumble>
          )
        }
      </DiceTray>
    </group>
  );
};
