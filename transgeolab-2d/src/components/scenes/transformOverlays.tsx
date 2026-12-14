import React from 'react';
import {
  Dilatasi,
  Pt,
  Refleksi,
  Rotasi,
  Translasi,
  Transform,
  center,
  fmtCoord,
  reflectPoint,
} from '../../math/transform';
import { patchTransform } from '../../store/geoStore';
import { usePlane } from '../canvas/PlaneCanvas';
import {
  AngleWedge,
  Arrow,
  ArcTrail,
  COLORS,
  CenterHandle,
  DashLine,
  EqualTicks,
  InfiniteLine,
  RightAngle,
  Tag,
  useGraphDrag,
} from '../canvas/geoParts';

/* ============================================================================
 * Helper overlays (garis bantu) and on-canvas controls per transformation.
 *   pre: pre-image vertices; img: final image vertices.
 * ========================================================================== */

interface OverlayProps {
  pre: Pt[];
  img: Pt[];
  helpers: boolean;
  snap: number;
  /** allow dragging parameters on the canvas */
  editable?: boolean;
}

export const TransformOverlay: React.FC<OverlayProps & { t: Transform }> = ({ t, ...rest }) => {
  switch (t.kind) {
    case 'translasi':
      return <TranslasiOverlay t={t} {...rest} />;
    case 'refleksi':
      return <RefleksiOverlay t={t} {...rest} />;
    case 'rotasi':
      return <RotasiOverlay t={t} {...rest} />;
    case 'dilatasi':
      return <DilatasiOverlay t={t} {...rest} />;
  }
};

/* ---------------------------------------------------------------- translasi */

const TranslasiOverlay: React.FC<OverlayProps & { t: Translasi }> = ({ t, pre, img, helpers, snap, editable = true }) => {
  const map = usePlane();
  const head = img[0];
  const { handlers, active } = useGraphDrag((q) => patchTransform({ a: q.x - pre[0].x, b: q.y - pre[0].y }), snap || 0.5);
  const [hx, hy] = map.toPx(head.x, head.y);
  const mid = map.toPx((pre[0].x + head.x) / 2, (pre[0].y + head.y) / 2);
  // put the T(a, b) tag beside the vector, on the side away from the shapes
  const tail = map.toPx(pre[0].x, pre[0].y);
  const vx = hx - tail[0], vy = hy - tail[1];
  const vl = Math.hypot(vx, vy) || 1;
  let nx = -vy / vl, ny = vx / vl;
  const cs = [...pre, ...img].map((p) => map.toPx(p.x, p.y));
  const cxs = cs.reduce((s, p) => s + p[0], 0) / cs.length, cys = cs.reduce((s, p) => s + p[1], 0) / cs.length;
  if ((mid[0] - cxs) * nx + (mid[1] - cys) * ny < 0) [nx, ny] = [-nx, -ny];
  const tagX = mid[0] + nx * 22, tagY = mid[1] + ny * 22;
  return (
    <g>
      {helpers && pre.slice(1).map((p, i) => <Arrow key={i} from={p} to={img[i + 1]} color={COLORS.helper} dashed width={1.6} head={8} opacity={0.75} />)}
      <Arrow from={pre[0]} to={head} color={COLORS.helper} width={3} head={13} />
      <Tag x={tagX} y={tagY} text={`T(${fmtCoord(t.a)}, ${fmtCoord(t.b)})`} color={COLORS.helper} />
      {editable && (
        <g {...handlers} style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }}>
          <circle cx={hx} cy={hy} r={20} fill="transparent" />
          <circle cx={hx} cy={hy} r={active ? 13 : 11} fill={COLORS.helper} opacity={0.2} />
          <circle cx={hx} cy={hy} r={5} fill="#fff" stroke={COLORS.helper} strokeWidth={2.4} />
        </g>
      )}
    </g>
  );
};

/* ----------------------------------------------------------------- refleksi */

function mirrorPoints(t: Refleksi): [Pt, Pt] | null {
  switch (t.mirror) {
    case 'sumbu-x':
      return [{ x: 0, y: 0 }, { x: 1, y: 0 }];
    case 'sumbu-y':
      return [{ x: 0, y: 0 }, { x: 0, y: 1 }];
    case 'y=x':
      return [{ x: 0, y: 0 }, { x: 1, y: 1 }];
    case 'y=-x':
      return [{ x: 0, y: 0 }, { x: 1, y: -1 }];
    case 'x=h':
      return [{ x: t.h, y: 0 }, { x: t.h, y: 1 }];
    case 'y=k':
      return [{ x: 0, y: t.k }, { x: 1, y: t.k }];
    case 'O':
      return null;
  }
}

const MIRROR_TEXT: Record<Refleksi['mirror'], string> = {
  'sumbu-x': 'cermin: sumbu-x',
  'sumbu-y': 'cermin: sumbu-y',
  O: 'pusat: O(0, 0)',
  'y=x': 'cermin: y = x',
  'y=-x': 'cermin: y = −x',
  'x=h': '',
  'y=k': '',
};

const RefleksiOverlay: React.FC<OverlayProps & { t: Refleksi }> = ({ t, pre, helpers, snap, editable = true }) => {
  const map = usePlane();
  const line = mirrorPoints(t);
  const label = t.mirror === 'x=h' ? `cermin: x = ${fmtCoord(t.h)}` : t.mirror === 'y=k' ? `cermin: y = ${fmtCoord(t.k)}` : MIRROR_TEXT[t.mirror];
  const movable = editable && (t.mirror === 'x=h' || t.mirror === 'y=k');
  const { handlers, active } = useGraphDrag(
    (q) => patchTransform(t.mirror === 'x=h' ? { h: q.x } : { k: q.y }),
    snap || 0.5,
  );
  // handle sits on the mirror in the middle of the free area
  const [gx, gy] = map.toGraph(map.freeW * 0.5, map.h * 0.62);
  const handle = t.mirror === 'x=h' ? map.toPx(t.h, gy) : map.toPx(gx, t.k);

  return (
    <g>
      {line ? (
        <InfiniteLine p={line[0]} q={line[1]} color={COLORS.helper} width={3} label={label} />
      ) : (
        <CenterHandle p={{ x: 0, y: 0 }} label="O(0, 0)" snap={0} />
      )}
      {helpers &&
        pre.map((p, i) => {
          const q = reflectPoint(t, p);
          const foot = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
          if (Math.hypot(q.x - p.x, q.y - p.y) < 1e-9) return null;
          return (
            <g key={i}>
              <DashLine from={p} to={q} color={COLORS.helper} />
              <EqualTicks from={p} to={foot} count={i + 1} color={COLORS.helper} />
              <EqualTicks from={foot} to={q} count={i + 1} color={COLORS.helper} />
              {line && <RightAngle at={foot} along={{ x: foot.x + (line[1].x - line[0].x), y: foot.y + (line[1].y - line[0].y) }} toward={p} color={COLORS.helper} />}
            </g>
          );
        })}
      {movable && (
        <g {...handlers} style={{ cursor: active ? 'grabbing' : t.mirror === 'x=h' ? 'ew-resize' : 'ns-resize', touchAction: 'none' }}>
          <circle cx={handle[0]} cy={handle[1]} r={22} fill="transparent" />
          <rect
            x={handle[0] - (t.mirror === 'x=h' ? 9 : 22)}
            y={handle[1] - (t.mirror === 'x=h' ? 22 : 9)}
            width={t.mirror === 'x=h' ? 18 : 44}
            height={t.mirror === 'x=h' ? 44 : 18}
            rx={9}
            fill={COLORS.helper}
            stroke="#fff"
            strokeWidth={2}
            filter="url(#soft-shadow)"
          />
          <path
            d={
              t.mirror === 'x=h'
                ? `M${handle[0] - 3} ${handle[1] - 8}V${handle[1] + 8}M${handle[0] + 3} ${handle[1] - 8}V${handle[1] + 8}`
                : `M${handle[0] - 8} ${handle[1] - 3}H${handle[0] + 8}M${handle[0] - 8} ${handle[1] + 3}H${handle[0] + 8}`
            }
            stroke="#fff"
            strokeWidth={1.6}
          />
        </g>
      )}
    </g>
  );
};

/* ------------------------------------------------------------------- rotasi */

const RotasiOverlay: React.FC<OverlayProps & { t: Rotasi }> = ({ t, pre, img, helpers, snap, editable = true }) => {
  const c = center(t);
  return (
    <g>
      {helpers && (
        <>
          {pre.map((p, i) => (
            <ArcTrail key={i} c={c} p={p} deg={t.deg} color={COLORS.helper} />
          ))}
          <DashLine from={c} to={pre[0]} color={COLORS.pre} opacity={0.6} />
          <DashLine from={c} to={img[0]} color={COLORS.img} opacity={0.6} />
          <AngleWedge c={c} p={pre[0]} deg={t.deg} color={COLORS.helper} />
        </>
      )}
      <CenterHandle
        p={c}
        label={t.center === 'O' ? 'O(0, 0)' : `P(${fmtCoord(c.x)}, ${fmtCoord(c.y)})`}
        snap={snap || 0.5}
        onChange={editable && t.center === 'P' ? (q) => patchTransform({ cx: q.x, cy: q.y }) : undefined}
      />
    </g>
  );
};

/* ----------------------------------------------------------------- dilatasi */

const DilatasiOverlay: React.FC<OverlayProps & { t: Dilatasi }> = ({ t, pre, img, helpers, snap, editable = true }) => {
  const c = center(t);
  return (
    <g>
      {helpers &&
        pre.map((p, i) => {
          const q = img[i];
          // ray from the centre through the farther of A and A'
          const far = Math.hypot(q.x - c.x, q.y - c.y) > Math.hypot(p.x - c.x, p.y - c.y) ? q : p;
          const ext = { x: c.x + (far.x - c.x) * 1.12, y: c.y + (far.y - c.y) * 1.12 };
          return (
            <g key={i}>
              <DashLine from={c} to={ext} color={COLORS.helper} opacity={0.7} />
              {t.k < 0 && <DashLine from={c} to={{ x: c.x + (p.x - c.x) * 1.12, y: c.y + (p.y - c.y) * 1.12 }} color={COLORS.helper} opacity={0.7} />}
            </g>
          );
        })}
      <CenterHandle
        p={c}
        label={`${t.center === 'O' ? 'O(0, 0)' : `P(${fmtCoord(c.x)}, ${fmtCoord(c.y)})`} · k = ${fmtCoord(t.k)}`}
        snap={snap || 0.5}
        onChange={editable && t.center === 'P' ? (q) => patchTransform({ cx: q.x, cy: q.y }) : undefined}
      />
    </g>
  );
};

