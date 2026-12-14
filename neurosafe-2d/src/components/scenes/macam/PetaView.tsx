import React from 'react';
import { useUi } from '../../../store/uiStore';
import { selectExample, selectSubstance, useMacam } from '../../../store/macamStore';
import { CATEGORY_ORDER, examplesOf, wrapText } from '../../../science/macam';
import { CATEGORY, EFFECT, SUBSTANCES, hasEffect, type Category, type Substance } from '../../../science/substances';
import { EffectPills, ExampleSprite, Lines, SHORT } from './common';

/* "Peta Klasifikasi": Zat Adiktif → Narkotika | Psikotropika | Zat Psiko-Aktif
 * Lainnya, each substance a clickable tile with its real-world examples. */

const TOP = 132;
const BOTTOM = 988;
const HEAD = 196;
const COLS: Record<Category, { x: number; w: number; cols: number; rows: number }> = {
  narkotika: { x: 18, w: 440, cols: 1, rows: 3 },
  psikotropika: { x: 476, w: 590, cols: 2, rows: 3 },
  lainnya: { x: 1084, w: 498, cols: 2, rows: 2 },
};

export const PetaView: React.FC = () => {
  const effect = useUi((s) => s.effect);
  const sel = useMacam((s) => s.selected);
  const selSub = sel?.kind === 'substance' ? sel.id : null;
  const selEx = sel?.kind === 'example' ? sel.id : null;

  return (
    <g>
      {/* root node + branches (vector connectors) */}
      <g pointerEvents="none">
        {CATEGORY_ORDER.map((c) => {
          const col = COLS[c];
          const x = col.x + col.w / 2;
          return <path key={c} d={`M800 92 V 112 H ${x} V ${TOP}`} fill="none" stroke={CATEGORY[c].color} strokeWidth={4} strokeLinejoin="round" strokeOpacity={0.7} />;
        })}
        <rect x={560} y={12} width={480} height={80} rx={24} fill="#0f172a" />
        <text x={800} y={44} textAnchor="middle" fontSize={26} fontWeight={800} fill="#fff">
          ZAT ADIKTIF
        </text>
        <text x={800} y={73} textAnchor="middle" fontSize={15} fontWeight={500} fill="#cbd5e1">
          zat yang menimbulkan ketergantungan fisik maupun psikis
        </text>
      </g>

      {CATEGORY_ORDER.map((c) => {
        const col = COLS[c];
        const subs = SUBSTANCES.filter((s) => s.category === c);
        const gap = 12;
        const tw = (col.w - 28 - gap * (col.cols - 1)) / col.cols;
        const areaH = BOTTOM - TOP - HEAD - 14;
        const th = (areaH - gap * (col.rows - 1)) / col.rows;
        return (
          <g key={c}>
            <rect x={col.x} y={TOP} width={col.w} height={BOTTOM - TOP} rx={26} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
            <rect x={col.x} y={TOP} width={col.w} height={8} rx={4} fill={CATEGORY[c].color} />
            <text x={col.x + 22} y={TOP + 44} fontSize={27} fontWeight={800} fill={CATEGORY[c].color} pointerEvents="none">
              {CATEGORY[c].label}
            </text>
            <text x={col.x + col.w - 20} y={TOP + 44} textAnchor="end" fontSize={15} fontWeight={700} fill="#94a3b8" pointerEvents="none">
              {c === 'narkotika' ? 'Gol. I – III' : c === 'psikotropika' ? 'Gol. I – IV' : 'produk sehari-hari'}
            </text>
            <Lines
              lines={[...wrapText(CATEGORY[c].desc, Math.floor((col.w - 40) / 8.6), c === 'psikotropika' ? 4 : 5), ...(c === 'psikotropika' ? ['* Gol. I & II kini menjadi Narkotika Gol. I (UU 35/2009)'] : [])]}
              x={col.x + 22}
              y={TOP + 76}
              size={16.5}
              lh={1.28}
            />
            {subs.map((s, i) => {
              const r = Math.floor(i / col.cols);
              const k = i % col.cols;
              const x = col.x + 14 + k * (tw + gap);
              const y = TOP + HEAD + r * (th + gap);
              return (
                <SubstanceTile
                  key={s.id}
                  s={s}
                  x={x}
                  y={y}
                  w={tw}
                  h={th}
                  selected={selSub === s.id}
                  selectedExample={selEx}
                  dim={!!effect && !hasEffect(s, effect)}
                  glow={effect && hasEffect(s, effect) ? EFFECT[effect].color : null}
                />
              );
            })}
          </g>
        );
      })}
    </g>
  );
};

const SubstanceTile: React.FC<{ s: Substance; x: number; y: number; w: number; h: number; selected: boolean; selectedExample: string | null; dim: boolean; glow: string | null }> = ({
  s,
  x,
  y,
  w,
  h,
  selected,
  selectedExample,
  dim,
  glow,
}) => {
  const ex = examplesOf(s.id);
  const color = CATEGORY[s.category].color;
  const top = y + 64;
  const bot = y + h - 38;
  const areaH = bot - top;
  // sprite grid: 1 row unless the tile is tall enough for 2
  const rows = ex.length > 2 && areaH > 190 ? 2 : 1;
  const per = Math.ceil(ex.length / rows);
  const cell = Math.min(areaH / rows, (w - 20) / per);
  const size = cell * 0.86;
  return (
    <g className="m2-hit" opacity={dim ? 0.22 : 1} style={{ transition: 'opacity .25s' }} onClick={() => selectSubstance(s.id)}>
      {glow && <rect x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx={22} fill="none" stroke={glow} strokeWidth={5} strokeOpacity={0.55} />}
      <rect
        className={selected ? undefined : 'm2-hover'}
        x={x}
        y={y}
        width={w}
        height={h}
        rx={18}
        fill={selected ? `${color}10` : '#f8fafc'}
        stroke={selected ? color : '#e2e8f0'}
        strokeWidth={selected ? 4 : 2}
      />
      <text x={x + 16} y={y + 30} fontSize={w < 260 ? 21 : 22} fontWeight={800} fill="#0f172a" pointerEvents="none">
        {SHORT[s.id] ?? s.name}
      </text>
      <text x={x + 16} y={y + 55} fontSize={15.5} fontWeight={600} fill="#64748b" pointerEvents="none">
        {s.golongan ? (s.golongan.length > w / 8.6 ? s.golongan.split('·')[0].trim() + ' …' : s.golongan) : s.origin.split('(')[0].trim()}
      </text>
      {s.medical && (
        <g pointerEvents="none">
          <rect x={x + w - 74} y={y + 11} width={62} height={27} rx={13.5} fill="#ecfdf5" stroke="#10b981" strokeOpacity={0.5} />
          <text x={x + w - 43} y={y + 25.5} textAnchor="middle" dominantBaseline="middle" fontSize={14} fontWeight={800} fill="#047857">
            + medis
          </text>
        </g>
      )}
      {ex.map((e, i) => {
        const r = Math.floor(i / per);
        const k = i % per;
        const n = r === rows - 1 ? ex.length - per * (rows - 1) : per;
        const cx = x + w / 2 + (k - (n - 1) / 2) * cell;
        const cy = top + cell / 2 + r * cell + (areaH - rows * cell) / 2;
        const on = selectedExample === e.id;
        return (
          <g
            key={e.id}
            onClick={(ev) => {
              ev.stopPropagation();
              selectExample(e.id);
            }}
          >
            <title>{e.label}</title>
            {on && <circle cx={cx} cy={cy} r={cell * 0.48} fill={color} fillOpacity={0.12} stroke={color} strokeWidth={3} />}
            <rect x={cx - cell / 2} y={cy - cell / 2} width={cell} height={cell} fill="transparent" />
            <ExampleSprite id={e.id} cx={cx} cy={cy} size={size} />
          </g>
        );
      })}
      <EffectPills s={s} x={x + 14} y={y + h - 20} size={14.5} />
    </g>
  );
};
