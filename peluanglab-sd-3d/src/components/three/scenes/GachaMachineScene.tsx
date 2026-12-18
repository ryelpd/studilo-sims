import React, { useMemo } from 'react';
import { THEME_PACKS } from '../../../data/peluangData';
import { usePeluang } from '../../../store/PeluangContext';
import type { LegendItem } from '../pbr/printed';
import { GachaMachine } from '../props/GachaMachine';

/** Module 1 (and the designer's "Mesin Gacha"): one machine whose capsules mirror the HUD counts. */
export const GachaMachineScene: React.FC = () => {
  const { gachaCounts, themePackId, lastGachaIndex, gachaPullTrigger, pullGachaOnce } = usePeluang();
  const theme = THEME_PACKS[themePackId].items;

  const capsules = useMemo(
    () => gachaCounts.flatMap((count, slot) => Array.from({ length: count }, () => theme[slot].color)),
    [gachaCounts, theme],
  );
  const legend = useMemo<LegendItem[]>(
    () => theme.slice(0, 4).map((t) => ({ label: t.label, color: t.color, pattern: t.pattern })),
    [theme],
  );

  return (
    <GachaMachine
      capsules={capsules}
      legend={legend}
      dispensed={lastGachaIndex !== null ? theme[lastGachaIndex].color : null}
      trigger={gachaPullTrigger}
      onPull={pullGachaOnce}
      hint={gachaPullTrigger === 0}
    />
  );
};
