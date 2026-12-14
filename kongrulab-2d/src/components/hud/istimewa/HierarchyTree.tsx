import React from 'react';
import { Network, X } from 'lucide-react';
import { QUAD_LABEL, QuadKind } from '../../../math/geom';
import { DefKey, TREE_EDGES, TreeKey, isSpecialOf } from '../../../math/istimewa';
import { selectKey, setIstimewa } from '../../../store/istimewaStore';
import { miniPoints } from './MiniShape';

/* ============================================================================
 * Modul 4 — "Pohon Hierarki Segi Empat": interactive family tree. The active
 * family is filled blue, every family the shape on the canvas currently
 * belongs to is tinted (inclusive hierarchy), and each edge carries the rule
 * that turns the parent into the child.
 * ========================================================================== */

const NW = 150;
const NH = 52;

const NODES: Array<{ key: TreeKey; x: number; y: number }> = [
  { key: 'segi-empat', x: 500, y: 40 },
  { key: 'trapesium', x: 170, y: 170 },
  { key: 'jajar-genjang', x: 520, y: 170 },
  { key: 'layang-layang', x: 850, y: 170 },
  { key: 'trapesium-sama-kaki', x: 90, y: 312 },
  { key: 'trapesium-siku-siku', x: 260, y: 312 },
  { key: 'persegi-panjang', x: 430, y: 312 },
  { key: 'belah-ketupat', x: 690, y: 312 },
  { key: 'persegi', x: 560, y: 436 },
];

/** Where along each edge its rule pill sits (0 = parent, 1 = child). */
const LABEL_T: Partial<Record<string, number>> = {
  'trapesium>trapesium-sama-kaki': 0.3,
  'trapesium>trapesium-siku-siku': 0.7,
  'segi-empat>layang-layang': 0.62,
};

const pos = (k: TreeKey) => NODES.find((n) => n.key === k)!;

/** Short node title (trapezium sub-types on two lines). */
const NODE_LABEL: Record<QuadKind, string> = {
  ...QUAD_LABEL,
  'segi-empat': 'Segi Empat',
  trapesium: 'Trapesium',
};

export const HierarchyTree: React.FC<{ active: DefKey; detected: QuadKind; freeW: number; h: number }> = ({ active, detected, freeW, h }) => {
  const member = (k: TreeKey) => k === detected || isSpecialOf(detected, k);
  const width = Math.min(freeW - 48, 980);
  const memberList = NODES.filter((n) => member(n.key) && n.key !== 'segi-empat').map((n) => NODE_LABEL[n.key]);
  return (
    <div
      data-hud
      className="frosted-hud pointer-events-auto absolute left-6 top-[128px] flex flex-col overflow-hidden rounded-3xl"
      style={{ width, maxHeight: h - 128 - 160 }}
    >
      <header className="flex items-start gap-3 border-b border-slate-200/70 px-5 py-3">
        <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
          <Network className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900">Pohon Hierarki Segi Empat</h2>
          <p className="text-xs leading-snug text-slate-600">
            Setiap panah menambah satu syarat; bangun di bawah mewarisi semua ciri bangun di atasnya. Klik bangun untuk memilihnya.
          </p>
        </div>
        <button
          type="button"
          title="Tutup pohon hierarki"
          onClick={() => setIstimewa({ overlay: null })}
          className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="lab-scroll min-h-0 flex-1 overflow-auto px-3 pb-3 pt-2">
        <svg viewBox="0 0 1000 466" className="block h-auto w-full" style={{ fontFamily: 'var(--font-sans)' }}>
          {/* edges */}
          {TREE_EDGES.map((e) => {
            const a = pos(e.from), b = pos(e.to);
            const on = member(e.from) && member(e.to);
            const x1 = a.x, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y - NH / 2;
            const t = LABEL_T[`${e.from}>${e.to}`] ?? 0.5;
            const lx = x1 + (x2 - x1) * t, ly = y1 + (y2 - y1) * t;
            const tw = e.rule.length * 6.1 + 16;
            const ux = (x2 - x1) / Math.hypot(x2 - x1, y2 - y1), uy = (y2 - y1) / Math.hypot(x2 - x1, y2 - y1);
            const hx = x2 - ux * 2, hy = y2 - uy * 2;
            return (
              <g key={`${e.from}>${e.to}`}>
                <line x1={x1} y1={y1} x2={hx} y2={hy} stroke={on ? '#2563eb' : '#cbd5e1'} strokeWidth={on ? 2.6 : 1.8} />
                <path
                  d={`M${hx} ${hy}L${hx - ux * 9 - uy * 5} ${hy - uy * 9 + ux * 5}L${hx - ux * 9 + uy * 5} ${hy - uy * 9 - ux * 5}Z`}
                  fill={on ? '#2563eb' : '#cbd5e1'}
                />
                <rect x={lx - tw / 2} y={ly - 10} width={tw} height={20} rx={10} fill="#fff" stroke={on ? '#2563eb' : '#e2e8f0'} />
                <text x={lx} y={ly + 4} fontSize={11} fontWeight={600} textAnchor="middle" fill={on ? '#1d4ed8' : '#475569'}>
                  {e.rule}
                </text>
              </g>
            );
          })}
          {/* nodes */}
          {NODES.map((n) => {
            const isActive = n.key === active;
            const isMember = member(n.key);
            const isDetected = n.key === detected && detected !== active;
            const clickable = n.key !== 'segi-empat';
            const fill = isActive ? '#2563eb' : isMember ? '#e0f2fe' : '#ffffff';
            const stroke = isDetected ? '#f59e0b' : isActive || isMember ? '#2563eb' : '#cbd5e1';
            const ink = isActive ? '#ffffff' : '#0f172a';
            const label = NODE_LABEL[n.key];
            const twoLines = label.startsWith('Trapesium ');
            return (
              <g
                key={n.key}
                onClick={clickable ? () => selectKey(n.key as DefKey) : undefined}
                style={{ cursor: clickable ? 'pointer' : 'default' }}
                role={clickable ? 'button' : undefined}
                aria-label={label}
              >
                <title>{clickable ? `Pilih ${label}` : label}</title>
                {isDetected && <rect x={n.x - NW / 2 - 5} y={n.y - NH / 2 - 5} width={NW + 10} height={NH + 10} rx={18} fill="#fef3c7" />}
                <rect
                  x={n.x - NW / 2}
                  y={n.y - NH / 2}
                  width={NW}
                  height={NH}
                  rx={14}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isDetected ? 2.6 : isActive || isMember ? 2 : 1.4}
                />
                <polygon
                  points={miniPoints(n.key, 40, 30, n.x - NW / 2 + 8, n.y - 15)}
                  fill={isActive ? 'rgba(255,255,255,0.25)' : 'rgba(37,99,235,0.10)'}
                  stroke={isActive ? '#fff' : '#2563eb'}
                  strokeWidth={1.8}
                  strokeLinejoin="round"
                />
                {twoLines ? (
                  <text x={n.x - NW / 2 + 54} y={n.y - 2} fontSize={12.5} fontWeight={700} fill={ink}>
                    Trapesium
                    <tspan x={n.x - NW / 2 + 54} dy={15}>
                      {label.replace('Trapesium ', '')}
                    </tspan>
                  </text>
                ) : (
                  <text x={n.x - NW / 2 + 54} y={n.y + 4.5} fontSize={12.5} fontWeight={700} fill={ink}>
                    {label}
                  </text>
                )}
                {isDetected && (
                  <g>
                    <rect x={n.x + NW / 2 - 58} y={n.y - NH / 2 - 12} width={62} height={18} rx={9} fill="#f59e0b" />
                    <text x={n.x + NW / 2 - 27} y={n.y - NH / 2 + 1} fontSize={10} fontWeight={700} fill="#fff" textAnchor="middle">
                      sekarang
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 px-2 text-[11px] text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-blue-600" /> bangun aktif
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border-2 border-blue-600 bg-sky-100" /> bangun di kanvas juga termasuk
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border-2 border-amber-500 bg-amber-100" /> jenis terdeteksi sekarang
          </span>
          <span className="ml-auto font-semibold text-slate-700">
            Bangun di kanvas termasuk: {memberList.join(', ')}
          </span>
        </div>
      </div>
    </div>
  );
};
