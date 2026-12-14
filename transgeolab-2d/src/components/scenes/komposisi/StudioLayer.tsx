import React, { useMemo } from 'react';
import { applyPartial } from '../../../math/transform';
import { chainImages, primed } from '../../../math/composition';
import { useGeo } from '../../../store/geoStore';
import { ease } from '../../../store/useAnimation';
import { setPreVertex, useKomp } from '../../../store/komposisiStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { COLORS, Polygon, Tag, VertexHandles, useSnapStep } from '../../canvas/geoParts';
import { TransformOverlay } from '../transformOverlays';
import { CHAIN_COLORS } from './common';

/* ============================================================================
 * Studio Komposisi: A → A' → A'' (→ A''') with helper overlays per step and a
 * step-by-step animation driven by one progress value spanning all steps.
 * ========================================================================== */

export const StudioLayer: React.FC = () => {
  const map = usePlane();
  const pre = useKomp((s) => s.pre);
  const steps = useKomp((s) => s.steps);
  const selected = useKomp((s) => s.selected);
  const progress = useKomp((s) => s.progress);
  const showSwap = useKomp((s) => s.showSwap);
  const helpers = useGeo((s) => s.showHelpers);
  const coords = useGeo((s) => s.showCoords);
  const snapOn = useGeo((s) => s.snap);
  const snap = useSnapStep(snapOn);

  const ts = useMemo(() => steps.map((s) => s.t), [steps]);
  const imgs = useMemo(() => chainImages(pre, ts), [pre, ts]);
  const swapped = useMemo(() => (showSwap ? chainImages(pre, [...ts].reverse())[ts.length] : null), [showSwap, pre, ts]);
  const n = ts.length;
  const animating = progress < 1;
  const sPos = progress * n;
  const active = Math.min(n - 1, Math.floor(sPos));
  const u = animating ? ease(sPos - active) : 1;
  const moving = useMemo(() => imgs[active].map((p) => applyPartial(ts[active], p, u)), [imgs, ts, active, u]);

  // step badge: "Langkah 2 / 3" above the moving shape while animating
  const badge = useMemo(() => {
    if (!animating) return null;
    const ys = moving.map((p) => map.toPx(p.x, p.y));
    const x = ys.reduce((s, p) => s + p[0], 0) / ys.length;
    const y = Math.min(...ys.map((p) => p[1]));
    return { x, y: Math.max(140, y - 36) };
  }, [animating, moving, map]);

  return (
    <g>
      {/* reversed-order result for comparison */}
      {swapped && (
        <g>
          <Polygon pts={swapped} color="#64748b" fillOpacity={0.06} dashed primes={n} labels={false} strokeWidth={2} opacity={0.9} />
          <SwapTag pts={swapped} />
        </g>
      )}

      {/* helper overlays: every step when at rest (others dimmed), only the running step while animating */}
      {ts.map((t, k) => {
        if (animating && k !== active) return null;
        const dim = !animating && k !== selected;
        return (
          <g key={steps[k].id} opacity={dim ? 0.28 : 1}>
            <TransformOverlay t={t} pre={imgs[k]} img={imgs[k + 1]} helpers={helpers} snap={snap} editable={false} />
          </g>
        );
      })}

      {/* images */}
      {imgs.map((pts, k) => {
        if (k === 0) return null;
        const color = CHAIN_COLORS[k];
        const showCoords = coords && (k === n || k === selected + 1);
        if (!animating || k <= active) {
          return <Polygon key={k} pts={pts} color={color} primes={k} coords={showCoords} fillOpacity={0.18} />;
        }
        // future images: faint ghost of where they will land
        return <Polygon key={k} pts={pts} color={color} primes={k} fillOpacity={0.03} dashed labels={false} strokeWidth={1.5} opacity={0.5} />;
      })}

      {/* pre-image */}
      <Polygon pts={pre} color={COLORS.pre} coords={coords} />

      {/* the shape travelling through the running step */}
      {animating && <Polygon pts={moving} color={CHAIN_COLORS[active + 1]} primes={active + 1} labels={progress > 0.01} coords={false} fillOpacity={0.24} strokeWidth={3} />}
      {badge && <Tag x={badge.x} y={badge.y} text={`Langkah ${active + 1}: ${primed(active)} → ${primed(active + 1)}`} color={CHAIN_COLORS[active + 1]} />}

      <VertexHandles pts={pre} color={COLORS.pre} snap={snap} onChange={setPreVertex} />
    </g>
  );
};

const SwapTag: React.FC<{ pts: { x: number; y: number }[] }> = ({ pts }) => {
  const map = usePlane();
  const px = pts.map((p) => map.toPx(p.x, p.y));
  const x = px.reduce((s, p) => s + p[0], 0) / px.length;
  const y = Math.max(...px.map((p) => p[1]));
  return <Tag x={x} y={Math.min(map.h - 110, y + 30)} text="hasil jika urutan dibalik" color="#64748b" filled={false} size={11} />;
};
