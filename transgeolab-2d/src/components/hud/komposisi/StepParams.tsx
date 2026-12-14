import React from 'react';
import { MIRROR_LABEL, MirrorKind, ROTATION_SNAPS, Transform, coordTex, fmtCoord } from '../../../math/transform';
import { COLORS } from '../../canvas/geoParts';
import { KatexMath } from '../KatexMath';
import { Chip, CoefSlider, NumberInput } from '../ui';

/* Parameter editor for one step of the chain (same controls as Modul 1, but for any transform). */

const MIRRORS: MirrorKind[] = ['sumbu-x', 'sumbu-y', 'O', 'y=x', 'y=-x', 'x=h', 'y=k'];

type Patch = (p: Partial<Transform>) => void;

const CenterPicker: React.FC<{ t: Extract<Transform, { kind: 'rotasi' | 'dilatasi' }>; onPatch: Patch }> = ({ t, onPatch }) => (
  <div className="space-y-1.5">
    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
      Pusat:
      <Chip active={t.center === 'O'} color={COLORS.helper} onClick={() => onPatch({ center: 'O' })}>
        O(0, 0)
      </Chip>
      <Chip active={t.center === 'P'} color={COLORS.helper} onClick={() => onPatch({ center: 'P' })}>
        P(a, b)
      </Chip>
    </div>
    {t.center === 'P' && (
      <div className="flex items-center gap-2 text-sm">
        <span className="font-bold italic text-violet-700">a</span>
        <NumberInput value={t.cx} onChange={(cx) => onPatch({ cx })} width="w-14" />
        <span className="font-bold italic text-violet-700">b</span>
        <NumberInput value={t.cy} onChange={(cy) => onPatch({ cy })} width="w-14" />
      </div>
    )}
  </div>
);

export const StepParams: React.FC<{ t: Transform; onPatch: Patch }> = ({ t, onPatch }) => {
  switch (t.kind) {
    case 'translasi':
      return (
        <div className="space-y-1.5">
          <div className="text-center">
            <KatexMath tex={`T = \\begin{pmatrix} ${coordTex(t.a)} \\\\ ${coordTex(t.b)} \\end{pmatrix}`} />
          </div>
          <CoefSlider label="a" value={t.a} min={-10} max={10} step={0.5} color={COLORS.helper} onChange={(a) => onPatch({ a })} />
          <CoefSlider label="b" value={t.b} min={-10} max={10} step={0.5} color={COLORS.helper} onChange={(b) => onPatch({ b })} />
        </div>
      );
    case 'refleksi':
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {MIRRORS.map((m) => (
              <Chip key={m} active={t.mirror === m} color={COLORS.helper} onClick={() => onPatch({ mirror: m })} className="px-2! py-1!">
                {MIRROR_LABEL[m].replace('Garis ', '').replace('Titik asal ', '')}
              </Chip>
            ))}
          </div>
          {t.mirror === 'x=h' && <CoefSlider label="h" value={t.h} min={-10} max={10} step={0.5} color={COLORS.helper} onChange={(h) => onPatch({ h })} />}
          {t.mirror === 'y=k' && <CoefSlider label="k" value={t.k} min={-10} max={10} step={0.5} color={COLORS.helper} onChange={(k) => onPatch({ k })} />}
        </div>
      );
    case 'rotasi':
      return (
        <div className="space-y-2">
          <CenterPicker t={t} onPatch={onPatch} />
          <div className="grid grid-cols-3 gap-1">
            {ROTATION_SNAPS.map((d) => (
              <Chip key={d} active={t.deg === d} color={COLORS.helper} onClick={() => onPatch({ deg: d })} className="py-1!">
                {d > 0 ? `+${d}°` : `${d}°`}
              </Chip>
            ))}
          </div>
          <CoefSlider label="θ" value={t.deg} min={-360} max={360} step={15} color={COLORS.helper} onChange={(deg) => onPatch({ deg })} />
        </div>
      );
    case 'dilatasi':
      return (
        <div className="space-y-2">
          <CenterPicker t={t} onPatch={onPatch} />
          <CoefSlider label="k" value={t.k} min={-3} max={3} step={0.25} color={COLORS.helper} onChange={(k) => onPatch({ k })} />
          <div className="flex flex-wrap gap-1">
            {[-2, -1, -0.5, 0.5, 2, 3].map((k) => (
              <Chip key={k} active={t.k === k} color={COLORS.helper} onClick={() => onPatch({ k })} className="px-2.5! py-1!">
                {k === 0.5 ? '½' : k === -0.5 ? '−½' : fmtCoord(k)}
              </Chip>
            ))}
          </div>
        </div>
      );
  }
};
