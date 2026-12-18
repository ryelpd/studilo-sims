import React, { useMemo, useState } from 'react';
import { THEME_PACKS } from '../../../data/peluangData';
import { usePeluang } from '../../../store/PeluangContext';
import { hash01 } from '../pbr/canvas';
import type { StickerFaceSpec } from '../pbr/diceTextures';
import { useStickerImages } from '../pbr/stickers';
import { DIE_SIZE, StickerDie, dieRestQuaternion } from '../props/DiceProps';
import { DieNet } from '../props/DieNet';
import { DiceTray, FELT_TOP } from '../props/RaceProps';
import { Tumble } from '../props/Tumble';
import { CarnivalWheelDuelScene } from './CarnivalWheelDuelScene';
import { GachaMachineScene } from './GachaMachineScene';

// Stacked rather than side by side, and nudged left, so the HUD panel on the right never covers either
const NET_POSITION: [number, number, number] = [-1.3, 0, -1.55];
const TRAY_POSITION: [number, number, number] = [-1.3, 0, 2.2];

/**
 * Module 4: the designer's tool, one of the three rides. The wheel and the capsule
 * machine are the module 1–2 props; the dice tool pairs a die net (tap a card to
 * change its sticker) with a felt tray (tap it to throw the die).
 */
export const WahanaDesignerScene: React.FC = () => {
  const {
    designerTool,
    customDiceFaces,
    setCustomDiceFace,
    themePackId,
    designerDiceTrigger,
    designerDiceLastFace,
    rollDesignerDice,
  } = usePeluang();
  const [edited, setEdited] = useState(false);

  const theme = THEME_PACKS[themePackId].items;
  const images = useStickerImages(theme.slice(0, 4).map((t) => t.stickerPath));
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

  if (designerTool === 'gacha') {
    return <GachaMachineScene />;
  }
  if (designerTool === 'wheel') {
    return <CarnivalWheelDuelScene forceSpinner />;
  }

  const cycleFace = (faceIdx: number) => {
    setEdited(true);
    setCustomDiceFace(faceIdx, (customDiceFaces[faceIdx] + 1) % theme.slice(0, 4).length);
  };
  const yaw = (hash01(designerDiceTrigger, 13) - 0.5) * 0.9;
  const dieHome: [number, number, number] = [0, FELT_TOP + DIE_SIZE / 2 + 0.005, 0];

  return (
    <group>
      <DieNet faces={stickerFaces} onCycle={cycleFace} position={NET_POSITION} hint={!edited} />
      <DiceTray position={TRAY_POSITION} onRoll={() => rollDesignerDice(1)} hint={designerDiceTrigger === 0}>
        {(hovered) => (
          <Tumble
            trigger={designerDiceTrigger}
            rest={dieRestQuaternion(designerDiceLastFace, yaw)}
            home={dieHome}
            scatter={[0.45, 0.25]}
            hovered={hovered}
          >
            <StickerDie faces={stickerFaces} />
          </Tumble>
        )}
      </DiceTray>
    </group>
  );
};
