import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '../canvas/Stage';
import type { DeviceCfg, Outcome } from '../../math/devices';
import { COLORS, marbles } from '../../math/devices';
import { Coin, Die, Marble, MarbleBag, SpinnerWheel, angleInSector, sectorAt } from './DeviceArt';

/* ============================================================================
 * The device "on the table" showing one outcome, with a full toss / roll /
 * spin / draw animation every time `nonce` changes. Drawn in world units
 * inside the box (x, y, w, h). Shared by Modul 1–3.
 * ========================================================================== */

export const ANIM_DURATION: Record<DeviceCfg['kind'], number> = { koin: 1.15, dadu: 1.0, spinner: 1.9, kelereng: 1.4 };

export interface ExperimentViewProps {
  cfg: DeviceCfg;
  /** the outcome to show (null = show the device at rest, e.g. all heads / face 1) */
  outcome: Outcome | null;
  /** bump to replay the animation toward `outcome` */
  nonce: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** spinner sectors highlighted (event A) */
  highlightSectors?: number[];
  /** caption under the device ("Hasil: …"); false hides it */
  caption?: boolean;
  onSettled?: () => void;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export const ExperimentView: React.FC<ExperimentViewProps> = ({ cfg, outcome, nonce, x, y, w, h, highlightSectors, caption = true, onSettled }) => {
  const [t, setT] = useState(1);
  const running = t < 1;
  const dur = ANIM_DURATION[cfg.kind];
  const firstNonce = useRef(nonce);
  const settled = useRef(onSettled);
  settled.current = onSettled;
  // spinner heading carried across spins so the arrow keeps turning forward
  const heading = useRef(0);
  const from = useRef(0);
  const to = useRef(0);

  useEffect(() => {
    if (nonce === firstNonce.current) return;
    if (cfg.kind === 'spinner' && outcome) {
      const n = cfg.spinner.sectors.length;
      const target = angleInSector(Number(outcome.parts[0].v), n, (nonce * 0.618) % 1);
      from.current = heading.current;
      const base = heading.current - (((heading.current % 360) + 360) % 360);
      to.current = base + 3 * 360 + target;
    }
    setT(0);
  }, [nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((dt) => {
    setT((v) => {
      const nv = Math.min(1, v + dt / dur);
      if (nv >= 1 && v < 1) queueMicrotask(() => settled.current?.());
      return nv;
    });
  }, running);

  if (cfg.kind === 'spinner') {
    const n = cfg.spinner.sectors.length;
    if (!running && outcome) {
      const want = Number(outcome.parts[0].v);
      if (to.current && sectorAt(to.current, n) === want) heading.current = to.current;
      else if (sectorAt(heading.current, n) !== want) heading.current = angleInSector(want, n, 0.5);
    }
    const angle = running ? from.current + (to.current - from.current) * easeOut(t) : heading.current;
    const r = Math.min(w, h - (caption ? 70 : 0)) * 0.46;
    return (
      <g>
        <SpinnerWheel
          sectors={cfg.spinner.sectors}
          cx={x + w / 2}
          cy={y + r + 8}
          r={r}
          angle={angle}
          highlight={highlightSectors}
          glow={!running && outcome ? Number(outcome.parts[0].v) : undefined}
        />
        {caption && <Caption x={x + w / 2} y={y + 2 * r + 46} text={!running && outcome ? `Hasil: ${outcome.label}` : running ? 'Roda berputar…' : 'Siap diputar'} />}
      </g>
    );
  }

  if (cfg.kind === 'koin') {
    const n = cfg.koin.count;
    const r = Math.min((h - (caption ? 80 : 20)) * 0.36, w / (n * 2.5));
    const gap = (w - n * 2 * r) / (n + 1);
    const cy = y + (h - (caption ? 60 : 0)) / 2;
    return (
      <g>
        {Array.from({ length: n }, (_, i) => {
          const face = (outcome?.parts[i]?.v as 'A' | 'G') ?? 'A';
          const lift = running ? Math.sin(Math.PI * t) * h * 0.22 : 0;
          const flip = running ? (t * (4 + i * 0.7)) % 1 : 0;
          return (
            <g key={i}>
              <ellipse cx={x + gap + r + i * (2 * r + gap)} cy={cy + r * 1.08} rx={r * (0.9 - (lift / h) * 1.2)} ry={r * 0.16} fill="#0f172a" opacity={0.1} />
              <Coin face={face} cx={x + gap + r + i * (2 * r + gap)} cy={cy - lift} r={r} flip={flip} />
              {!running && outcome && (
                <text x={x + gap + r + i * (2 * r + gap)} y={cy + r + 34} textAnchor="middle" fontSize={22} fontWeight={800} fill="#334155">
                  {face === 'A' ? 'Angka (A)' : 'Gambar (G)'}
                </text>
              )}
            </g>
          );
        })}
        {caption && <Caption x={x + w / 2} y={y + h - 16} text={!running && outcome ? `Hasil: ${outcome.label}` : running ? 'Koin dilempar…' : 'Siap dilempar'} />}
      </g>
    );
  }

  if (cfg.kind === 'dadu') {
    const n = cfg.dadu.count;
    const size = Math.min((h - (caption ? 80 : 20)) * 0.62, w / (n * 1.9));
    const gap = (w - n * size) / (n + 1);
    const cy = y + (h - (caption ? 60 : 0)) / 2;
    const frame = Math.floor(t * 14);
    return (
      <g>
        {Array.from({ length: n }, (_, i) => {
          const final = Number(outcome?.parts[i]?.v ?? 1);
          const shown = running ? ((frame * 7 + i * 3 + nonce) % cfg.dadu.sides) + 1 : final;
          const bounce = running ? Math.abs(Math.sin(Math.PI * 2.5 * t)) * (1 - t) * h * 0.25 : 0;
          const rot = running ? (1 - easeOut(t)) * (i % 2 ? -540 : 540) : ((nonce * 37 + i * 53) % 21) - 10;
          const cx = x + gap + size / 2 + i * (size + gap);
          return (
            <g key={i}>
              <ellipse cx={cx} cy={cy + size * 0.58} rx={size * 0.46} ry={size * 0.09} fill="#0f172a" opacity={0.1} />
              <Die value={shown} sides={cfg.dadu.sides} cx={cx} cy={cy - bounce} size={size} rot={rot} />
            </g>
          );
        })}
        {caption && <Caption x={x + w / 2} y={y + h - 16} text={!running && outcome ? `Hasil: ${outcome.label}` : running ? 'Dadu bergulir…' : 'Siap dilempar'} />}
      </g>
    );
  }

  // kelereng: bag on the left, the drawn marble(s) fly to a tray on the right
  const list = marbles(cfg);
  const bagW = Math.min(w * 0.5, (h - 70) * 0.82);
  const bagCx = x + bagW / 2 + 10;
  const bagCy = y + (h - 60) / 2;
  const trayX = x + bagW + 40;
  const trayW = w - bagW - 50;
  const mr = Math.min(46, trayW / 5);
  const drawn = outcome?.parts ?? [];
  const k = drawn.length;
  const shake = running && t < 0.35 ? Math.sin(t * 60) * (1 - t / 0.35) : 0;
  const noReplace = !cfg.kelereng.replace;
  const hidden = noReplace && (!running || t > 0.5) ? drawn.map((p) => Number(p.v)) : [];
  return (
    <g>
      <MarbleBag cfg={cfg} cx={bagCx} cy={bagCy} w={bagW} hidden={hidden} shake={shake} />
      <rect x={trayX} y={bagCy - mr * 1.6} width={trayW} height={mr * 3.2} rx={mr * 0.8} fill="#ffffff" stroke="#cbd5e1" strokeWidth={2} strokeDasharray="8 6" />
      <text x={trayX + trayW / 2} y={bagCy - mr * 1.6 - 14} textAnchor="middle" fontSize={20} fontWeight={700} fill="#64748b">
        {k > 1 ? 'Urutan terambil' : 'Kelereng terambil'}
      </text>
      {drawn.map((p, i) => {
        const tx = trayX + ((i + 1) * trayW) / (k + 1);
        const ty = bagCy;
        const start = 0.35 + i * 0.25;
        const u = running ? Math.max(0, Math.min(1, (t - start) / 0.4)) : outcome ? 1 : 0;
        if (u <= 0) return null;
        const sx = bagCx;
        const sy = bagCy - bagW * 0.35;
        const e = easeOut(u);
        const px = sx + (tx - sx) * e;
        const py = sy + (ty - sy) * e - Math.sin(Math.PI * u) * 120;
        return (
          <g key={i}>
            <Marble color={p.color!} cx={px} cy={py} r={mr} label={p.label} />
            {u >= 1 && k > 1 && (
              <text x={tx} y={ty + mr + 26} textAnchor="middle" fontSize={18} fontWeight={700} fill="#475569">
                ke-{i + 1}
              </text>
            )}
          </g>
        );
      })}
      {caption && (
        <Caption
          x={x + w / 2}
          y={y + h - 16}
          text={
            !running && outcome
              ? `Hasil: ${outcome.parts.map((p) => `${p.label} (${COLORS[p.color!].label.toLowerCase()})`).join(', ')}${k > 1 ? (noReplace ? ' · tanpa pengembalian' : ' · dikembalikan') : ''}`
              : running
                ? 'Mengambil kelereng…'
                : `${list.length} kelereng di dalam kantong`
          }
        />
      )}
    </g>
  );
};

const Caption: React.FC<{ x: number; y: number; text: string }> = ({ x, y, text }) => {
  const wpx = Math.max(160, text.length * 12.5 + 40);
  return (
    <g>
      <rect x={x - wpx / 2} y={y - 24} width={wpx} height={44} rx={22} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#soft-shadow)" />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={700} fill="#0f172a">
        {text}
      </text>
    </g>
  );
};
