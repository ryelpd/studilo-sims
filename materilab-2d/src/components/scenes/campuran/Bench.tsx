import React, { useRef, useState } from 'react';
import { ArtLayer } from '../../canvas/art';
import { useWorldDrag } from '../../canvas/Stage';
import { MATS, MEDIA } from '../../../data/campuran';
import { type MatId, type Medium, type Profile, type TyndallResult } from '../../../math/campuran';
import { addMat, fmtSdm, fmtTime, setActive, setLaserH, toggleLaser } from '../../../store/campuranStore';
import { BEAKER, DROP, M_BAHAN, M_KIT, M_PELARUT, SHELF, SHELF_ORDER, colHeight, layerBox, placeLayer, placePoint, shelfX } from './layout';
import { yOfFrac } from './Beaker';

/* Bench pieces around the beaker: material shelf (drag & drop), medium jug, laser pointer, timer and the pour animation. */

/* ------------------------------------------------------------- shelf */

const ShelfItem: React.FC<{ id: MatId; i: number; inBeaker: number; active: boolean }> = ({ id, i, inBeaker, active }) => {
  const cx = shelfX(i);
  const a = placeLayer(M_BAHAN, MATS[id].art, cx, SHELF.base, SHELF.k);
  const [, , bw, bh] = layerBox(M_BAHAN, MATS[id].art);
  const w = bw * SHELF.k;
  const h = bh * SHELF.k;
  const start = useRef<{ x: number; y: number } | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const drag = useWorldDrag(
    (p) => {
      if (!start.current) {
        start.current = p;
        moved.current = false;
      }
      if (Math.hypot(p.x - start.current.x, p.y - start.current.y) > 8) moved.current = true;
      if (moved.current) setGhost(p);
    },
    () => {
      const g = ghost;
      if (moved.current && g && g.x > DROP.x0 && g.x < DROP.x1 && g.y > DROP.y0 && g.y < DROP.y1) addMat(id, 1);
      else if (!moved.current) setActive(id);
      start.current = null;
      moved.current = false;
      setGhost(null);
    },
  );
  const overBeaker = ghost && ghost.x > DROP.x0 && ghost.x < DROP.x1 && ghost.y > DROP.y0 && ghost.y < DROP.y1;
  const left = cx - 92;
  return (
    <g>
      <g {...drag.handlers} style={{ cursor: drag.active ? 'grabbing' : 'grab' }}>
        <rect x={left} y={SHELF.y0 + 36} width={184} height={SHELF.y1 - SHELF.y0 - 44} rx={18} fill={active ? '#ecfeff' : '#ffffff'} fillOpacity={active ? 1 : 0.001} stroke={active ? MATS[id].color : 'none'} strokeWidth={3} />
        <ArtLayer a={a} id={MATS[id].art} opacity={ghost ? 0.35 : 1} />
        <text x={cx} y={SHELF.base + 34} fontSize={20} fontWeight={800} fill="#0f172a" textAnchor="middle">
          {MATS[id].nama}
        </text>
      </g>
      {inBeaker > 0 && (
        <g pointerEvents="none">
          <rect x={cx + w / 2 - 18} y={SHELF.base - h - 8} width={58} height={28} rx={14} fill={MATS[id].color} />
          <text x={cx + w / 2 + 11} y={SHELF.base - h + 12} fontSize={17} fontWeight={800} fill="#fff" textAnchor="middle">
            {fmtSdm(inBeaker)} sdm
          </text>
        </g>
      )}
      {ghost && (
        <g pointerEvents="none" opacity={0.9}>
          <g transform={`translate(${ghost.x - cx} ${ghost.y - (SHELF.base - h / 2)})`}>
            <ArtLayer a={a} id={MATS[id].art} />
          </g>
          {overBeaker && (
            <text x={ghost.x} y={ghost.y - h / 2 - 14} fontSize={20} fontWeight={800} fill="#0f766e" textAnchor="middle">
              Lepas: tuang 1 sdm
            </text>
          )}
        </g>
      )}
    </g>
  );
};

export const Shelf: React.FC<{ sdm: Record<MatId, number>; active: MatId; toast: string | null }> = React.memo(({ sdm, active, toast }) => (
  <g>
    <rect x={20} y={SHELF.y0} width={1560} height={SHELF.y1 - SHELF.y0} rx={26} fill="#ffffff" fillOpacity={0.8} stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
    <text x={44} y={SHELF.y0 + 30} fontSize={19} fontWeight={800} fill={toast ? '#0f766e' : '#475569'}>
      {toast ?? 'Rak Bahan — seret bahan ke gelas kimia (1 sendok makan sekali tuang), ketuk untuk memilih'}
    </text>
    {SHELF_ORDER.map((id, i) => (
      <ShelfItem key={id} id={id} i={i} inBeaker={sdm[id]} active={active === id} />
    ))}
  </g>
));

/* ------------------------------------------------------------- medium jug */

export const MediumJug: React.FC<{ medium: Medium }> = React.memo(({ medium }) => {
  const a = placeLayer(M_PELARUT, MEDIA[medium].art, 150, 232, 0.4);
  return (
    <g pointerEvents="none">
      <ArtLayer a={a} id={MEDIA[medium].art} />
      <text x={150} y={262} fontSize={20} fontWeight={800} fill="#0f172a" textAnchor="middle">
        Medium: {MEDIA[medium].nama}
      </text>
      <text x={150} y={286} fontSize={18} fontWeight={600} fill="#475569" textAnchor="middle">
        200 mL dalam gelas 400 mL
      </text>
    </g>
  );
});

/* ------------------------------------------------------------- laser */

const LASER_K = 0.85;
// laser layer bbox in the kit: [395,323,279,57] → tip at the right end, mid height
const TIP = [672, 351] as const;

export const LaserPointer: React.FC<{ on: boolean; pf: Profile; h: number; result: TyndallResult | null; t: number }> = ({ on, pf, h, result, t }) => {
  const by = on ? yOfFrac(pf, h) : BEAKER.bottom + 6;
  const tipX = BEAKER.glassLeft - 16;
  const a = placePoint(M_KIT, TIP[0], TIP[1], tipX, by, LASER_K);
  const moved = useRef(false);
  const startY = useRef<number | null>(null);
  const drag = useWorldDrag(
    (p) => {
      if (startY.current === null) {
        startY.current = p.y;
        moved.current = false;
      }
      if (Math.abs(p.y - startY.current) > 6) moved.current = true;
      if (!moved.current) return;
      const colH = colHeight(pf.columnMl);
      setLaserH((BEAKER.bottom - p.y) / colH);
      if (!on) toggleLaser();
    },
    () => {
      if (!moved.current) toggleLaser();
      startY.current = null;
      moved.current = false;
    },
  );
  const len = 279 * LASER_K;
  const exitX = BEAKER.glassRight + 4;
  const tr = result?.transmit ?? 1;
  return (
    <g>
      {on && result && (
        <g pointerEvents="none">
          {/* air path from the tip to the glass (drawn as a guide) */}
          <line x1={tipX} x2={BEAKER.left} y1={by} y2={by} stroke="#ef4444" strokeWidth={2.5} opacity={0.9} />
          <circle cx={BEAKER.left + 2} cy={by} r={5 + Math.sin(t * 20) * 0.6} fill="#ff4d4d" opacity={0.9} />
          {tr > 0.02 && (
            <>
              <line x1={exitX} x2={exitX + 150} y1={by} y2={by} stroke="#ef4444" strokeWidth={2.5} strokeDasharray="10 7" opacity={Math.max(0.15, tr)} />
              <circle cx={exitX + 156} cy={by} r={4 + tr * 6} fill="#ef4444" opacity={Math.max(0.2, tr)} />
            </>
          )}
        </g>
      )}
      <g {...drag.handlers} style={{ cursor: 'ns-resize' }}>
        <rect x={tipX - len - 10} y={by - 34} width={len + 20} height={68} fill="#fff" fillOpacity={0.001} />
        <ArtLayer a={a} id="laser" opacity={on ? 1 : 0.85} />
        {on && <circle cx={tipX - 2} cy={by} r={6} fill="#ef4444" />}
      </g>
      <text x={tipX - len / 2} y={by + 42} fontSize={18} fontWeight={700} fill={on ? '#b91c1c' : '#475569'} textAnchor="middle" pointerEvents="none">
        {on ? 'Senter laser · seret ↕' : 'Senter laser (ketuk)'}
      </text>
    </g>
  );
};

/* ------------------------------------------------------------- timer */

export const TimerArt: React.FC<{ simT: number; speed: number; running: boolean }> = ({ simT, speed, running }) => {
  const a = placeLayer(M_KIT, 'timer', 1500, 150, 0.46);
  return (
    <g pointerEvents="none">
      <ArtLayer a={a} id="timer" />
      <text x={1430} y={52} fontSize={18} fontWeight={700} fill="#475569" textAnchor="end">
        {running ? 'Waktu sejak diaduk' : 'Sedang diaduk'}
      </text>
      <text x={1430} y={92} fontSize={36} fontWeight={800} fill="#0f172a" textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {fmtTime(simT)}
      </text>
      <rect x={1352} y={106} width={78} height={30} rx={15} fill={speed > 1 ? '#0f766e' : '#e2e8f0'} />
      <text x={1391} y={127} fontSize={18} fontWeight={800} fill={speed > 1 ? '#fff' : '#334155'} textAnchor="middle">
        ×{speed}
      </text>
    </g>
  );
};

/* ------------------------------------------------------------- pour */

const POUR_S = 1.1;

/** Material tilting over the beaker with a stream of grains / liquid, for ~1 s after each pour. */
export const Pour: React.FC<{ pour: { id: MatId; at: number } | null; now: number; surfaceY: number }> = ({ pour, now, surfaceY }) => {
  if (!pour) return null;
  const u = (now - pour.at) / 1000 / POUR_S;
  if (u < 0 || u > 1) return null;
  const id = pour.id;
  const info = MATS[id];
  const liquid = id === 'sirup' || id === 'minyak' || id === 'susu';
  const tilt = Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (u > 0.8 ? (1 - u) / 0.2 : 1);
  const mx = BEAKER.cx + 40;
  const my = BEAKER.glassTop - 70;
  const streamOn = tilt > 0.6;
  const col = `rgb(${info.cloud.join(',')})`;
  const stroke = id === 'garam' || id === 'gula' || id === 'tepung' || id === 'susu' ? '#94a3b8' : 'none';
  if (liquid) {
    // bottle / carton: rotate about its mouth (top centre of its bbox)
    const [bx, by, bw] = layerBox(M_BAHAN, info.art);
    const a = placePoint(M_BAHAN, bx + bw / 2, by + 6, mx, my, 0.4);
    return (
      <g pointerEvents="none">
        {streamOn && <path d={`M${mx} ${my + 4} C${mx - 6} ${my + 60} ${mx - 10} ${surfaceY - 60} ${mx - 12} ${surfaceY}`} stroke={col} strokeWidth={9} fill="none" strokeLinecap="round" opacity={0.9} />}
        <g transform={`rotate(${-118 * tilt} ${mx} ${my})`}>
          <ArtLayer a={a} id={info.art} />
        </g>
      </g>
    );
  }
  // solids: measuring spoon (sendok) tips its heap into the beaker
  const [sx, sy, sw, sh] = layerBox(M_PELARUT, 'sendok');
  const bowl = [sx + sw * 0.17, sy + sh * 0.78];
  const a = placePoint(M_PELARUT, bowl[0], bowl[1], mx, my, 0.36);
  return (
    <g pointerEvents="none">
      {streamOn &&
        Array.from({ length: 14 }, (_, k) => {
          const f = (k / 14 + u * 3) % 1;
          return <circle key={k} cx={mx - 8 + Math.sin(k * 2.1) * 6} cy={my + 12 + f * (surfaceY - my - 12)} r={id === 'pasir' || id === 'kopi' ? 3.6 : 3} fill={col} stroke={stroke} strokeWidth={0.8} />;
        })}
      <g transform={`rotate(${-50 * tilt} ${mx} ${my})`}>
        <ArtLayer a={a} id="sendok" />
        <ellipse cx={mx + 2} cy={my - 6} rx={22} ry={9 * (1 - tilt * 0.7)} fill={col} stroke={stroke} strokeWidth={1} opacity={1 - tilt * 0.6} />
      </g>
    </g>
  );
};
