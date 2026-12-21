import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Table3D } from '../../three/Table3D';
import { StickerImg } from '../../kit/sticker';
import { SOLID, type SolidId } from '../../../math/solids';
import { BOARD, RAMP_DEG, STACK_LABEL, boardBottomX, boardHeight, stackReason, towerTop, type Outcome, type StackResult } from '../../../math/banding';
import { getBanding, useBanding } from '../../../store/bandingStore';
import { CameraRig, STICKER_OF, type Shot } from './rig';
import { Board } from './Board';
import { RampSolid } from './RampSolids';
import { Tray } from './tray';
import { BASE_HALF, TOWER_X, TowerArea } from './UjiTumpuk';
import { TOWER_SIZE, placeOnBoard, removeFromBoard, stackPiece } from './actions';

/* ============================================================================
 * 2B Papan Uji Sifat Fisik: the tilted board with three lanes and the tray
 * of solids in front. Lepaskan! lets them go; a paper result card appears
 * for each solid when it comes to rest. Uji Tumpuk swaps the board for a
 * tower base.
 * ========================================================================== */

/** Board angle that eases to the chosen Landai / Curam (state, re-renders only while moving). */
function useAnimatedDeg(target: number) {
  const [deg, setDeg] = useState(target);
  const cur = useRef(target);
  useFrame((_, dt) => {
    const d = target - cur.current;
    if (Math.abs(d) < 0.02) {
      if (cur.current !== target) {
        cur.current = target;
        setDeg(target);
      }
      return;
    }
    cur.current += d * (1 - Math.exp(-6 * Math.min(dt, 0.05)));
    setDeg(cur.current);
  });
  return deg;
}

const boardShot = (deg: number): Shot => ({ target: [0, 0.3 + boardHeight(deg) * 0.15, 0.8], elev: 28, azim: 22, halfW: 4.85, halfH: 3.05, shiftY: -0.01 });

/** Where the board stands on the table (it may be turned by RAMP_YAW). */
const RAMP_YAW = 0;
const RAMP_POS: [number, number, number] = [-0.1, 0, -0.55];

/** World (x, z) on the table → board frame. */
function toRamp(wx: number, wz: number) {
  const dx = wx - RAMP_POS[0];
  const dz = wz - RAMP_POS[2];
  const c = Math.cos(RAMP_YAW);
  const s = Math.sin(RAMP_YAW);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

const RampZone: React.FC = () => {
  const angle = useBanding((s) => s.angle);
  const slots = useBanding((s) => s.slots);
  const releasedAt = useBanding((s) => s.releasedAt);
  const deg = useAnimatedDeg(RAMP_DEG[angle]);
  const results = useBanding((s) => s.results);
  const xB = boardBottomX();
  const onBoard = (wx: number, wz: number) => {
    const { x, z } = toRamp(wx, wz);
    return x > BOARD.xTop - 0.3 && x < xB && Math.abs(z) < BOARD.width / 2 + 0.3;
  };
  const laneOf = (wz0: number, wx0: number) => {
    const z = toRamp(wx0, wz0).z;
    let best = 0;
    BOARD.lanes.forEach((l, i) => {
      if (Math.abs(l - z) < Math.abs(BOARD.lanes[best] - z)) best = i;
    });
    return best;
  };
  return (
    <>
      <CameraRig shot={boardShot(deg)} />
      <group position={RAMP_POS} rotation={[0, RAMP_YAW, 0]}>
      <Board deg={deg} free={slots.map((x) => !x && !releasedAt)} />
      {slots.map((id, i) =>
        id ? (
          <RampSolid
            key={`${id}-${i}-${releasedAt ?? 0}`}
            id={id}
            lane={i}
            angle={angle}
            degNow={deg}
            releasedAt={releasedAt}
            result={results.find((r) => r.id === id)?.outcome ?? null}
            onTap={(e) => {
              if (releasedAt) return;
              e.stopPropagation();
              removeFromBoard(i);
            }}
          />
        ) : null,
      )}
      </group>
      <Tray
        cx={0.05}
        onTap={(id) => placeOnBoard(id)}
        onDrop={(id, x, z) => {
          if (!onBoard(x, z)) return false;
          placeOnBoard(id, laneOf(z, x));
          return true;
        }}
        isTarget={onBoard}
        planeY={boardHeight(deg) * 0.75 + 0.35}
      />
    </>
  );
};

const TumpukZone: React.FC = () => {
  const tower = useBanding((s) => s.tower);
  const fallen = useBanding((s) => s.fallen);
  const h = towerTop(
    tower.map((p) => p.id),
    TOWER_SIZE,
  );
  const shot: Shot = { target: [0.5, 0.6 + Math.max(0, h - 1.2) * 0.42, 0.9], elev: 22, azim: -6, halfW: 4.6, halfH: Math.max(2.4, 1.25 + h * 0.62) };
  const onBase = (x: number, z: number) => Math.abs(x - TOWER_X) < BASE_HALF + 0.35 && Math.abs(z) < BASE_HALF + 0.35;
  return (
    <>
      <CameraRig shot={shot} />
      <TowerArea tower={tower} fallen={fallen} />
      <Tray
        cx={0.35}
        onTap={(id) => stackPiece(id)}
        onDrop={(id, x, z) => {
          if (!onBase(x, z)) return false;
          stackPiece(id);
          return true;
        }}
        isTarget={onBase}
      />
    </>
  );
};

/* -------------------------------------------------------------- overlay */

const OUT_COLOR: Record<Outcome | StackResult, string> = {
  menggelinding: '#ea580c',
  melingkar: '#d97706',
  meluncur: '#2563eb',
  diam: '#16a34a',
  tumpuk: '#16a34a',
  puncak: '#7c3aed',
  jatuh: '#ea580c',
  penuh: '#64748b',
};

const ResultCard: React.FC<{ id: SolidId; label: string; color: string; reason: string; tilt: number }> = ({ id, label, color, reason, tilt }) => (
  <div className="notice-bounce relative flex w-[244px] items-start gap-2 rounded-md bg-white px-2.5 pb-2 pt-2.5 shadow-[0_2px_3px_rgba(20,20,19,0.12),0_10px_18px_-10px_rgba(20,20,19,0.35)]" style={{ transform: `rotate(${tilt}deg)` }}>
    <span className="paper-tape" style={{ width: 60, height: 18 }} />
    <StickerImg id={STICKER_OF[id]} className="h-11 w-11 shrink-0" />
    <div className="min-w-0">
      <div className="text-[12px] font-bold leading-none text-slate-500">{SOLID[id].name}</div>
      <div className="font-hand text-[19px] font-bold leading-tight" style={{ color }}>
        {label}
      </div>
      <div className="text-[12px] leading-snug text-slate-700">{reason}</div>
    </div>
  </div>
);

const RampOverlay: React.FC = () => {
  const releasedAt = useBanding((s) => s.releasedAt);
  const slots = useBanding((s) => s.slots);
  const angle = useBanding((s) => s.angle);
  const any = slots.some(Boolean);
  return (
    <>
      <div className="pointer-events-none absolute left-3 top-3">
        <div className="relative rounded-md bg-white px-3 pb-1.5 pt-2.5 shadow-md" style={{ transform: 'rotate(-1.2deg)' }}>
          <span className="paper-tape" style={{ width: 56, height: 16 }} />
          <div className="font-hand text-[20px] font-bold leading-none text-slate-900">Papan {angle === 'landai' ? 'Landai' : 'Curam'}</div>
        </div>
      </div>
      {!releasedAt && (
        <div className="font-hand pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-white/85 px-3 text-[18px] text-slate-800">
          {any ? 'Tekan Lepaskan! di bawah' : 'Ketuk atau seret bangun ke atas papan'}
        </div>
      )}
    </>
  );
};

const TumpukOverlay: React.FC = () => {
  const last = useBanding((s) => s.lastStack);
  const tower = useBanding((s) => s.tower);
  const [, tick] = useState(0);
  // show the card once the piece has landed / rolled off
  useEffect(() => {
    if (!last) return;
    const t = window.setTimeout(() => tick((n) => n + 1), last.result === 'tumpuk' || last.result === 'puncak' ? 500 : 2300);
    return () => window.clearTimeout(t);
  }, [last]);
  const ready = last && Date.now() - last.at > (last.result === 'tumpuk' || last.result === 'puncak' ? 450 : 2250);
  const ids = getBanding().tower.map((p) => p.id);
  return (
    <>
      <div className="pointer-events-none absolute right-3 top-3 flex flex-col items-end gap-3">
        {ready && last && <ResultCard key={last.at} id={last.id} label={STACK_LABEL[last.result]} color={OUT_COLOR[last.result]} reason={stackReason(ids.slice(0, last.result === 'tumpuk' || last.result === 'puncak' ? -1 : undefined), last.id, last.result)} tilt={-0.8} />}
      </div>
      <div className="pointer-events-none absolute left-3 top-3">
        <div className="relative rounded-md bg-white px-3 pb-1.5 pt-2.5 shadow-md" style={{ transform: 'rotate(-1.2deg)' }}>
          <span className="paper-tape" style={{ width: 56, height: 16 }} />
          <div className="font-hand text-[20px] font-bold leading-none text-slate-900">Uji Tumpuk</div>
          <div className="text-[13px] font-semibold text-slate-600">Menara: {tower.length} bangun</div>
        </div>
      </div>
      {tower.length === 0 && !last && (
        <div className="font-hand pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-white/85 px-3 text-[18px] text-slate-800">Ketuk atau seret bangun ke alas kayu</div>
      )}
    </>
  );
};

export const PapanUji: React.FC = () => {
  const zone = useBanding((s) => s.zone);
  return (
    <Table3D overlay={zone === 'papan' ? <RampOverlay /> : <TumpukOverlay />} liveShadows shadowSize={14}>
      {zone === 'papan' ? <RampZone /> : <TumpukZone />}
    </Table3D>
  );
};

