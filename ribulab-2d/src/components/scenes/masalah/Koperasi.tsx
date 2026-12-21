import React, { useState } from 'react';
import { SheetItem } from '../../canvas/art';
import { PaperSlip, Pencil, TAPES, Washi } from '../../kit/paper';
import { COINS, comboText, greedyTray, neighbourSigns, trayTotal, type CoinId } from '../../../math/masalah';
import { formatNumber } from '../../../math/bilangan';
import { addCoin, clearTray, recordWay, removeCoin, setFocus, setMasalah, useMasalah } from '../../../store/masalahStore';
import { ITEMS, ITEM, STUDENTS, focusItem } from './data';
import { HAND, MAIN, MoneyPiece, NumText, NumberTag, PaperButton, SignBadge, useTapDrag } from './common';

/* ============================================================================
 * Skenario 1 — Koperasi & Koin Sekolah.
 *  Bagian A (harga): tap or drag toy coins (Rp500 / Rp200 / Rp100) and paper
 *  coupons (10, 1) onto the Nampan Bayar to build a price; record each way.
 *  Bagian B (tabungan): three friends with their piggy banks; comparison
 *  signs between them, savings shown as coin piles.
 * ========================================================================== */

export const KoperasiScene: React.FC = () => {
  const mode = useMasalah((s) => s.kopMode);
  return mode === 'harga' ? <HargaTable /> : <TabunganTable />;
};

/* ----------------------------------------------------------- Bagian A */

const SUPPLY = { x: MAIN.x, y: 176, w: 420, h: 412 };
const TRAY = { x: MAIN.x + 444, y: 176, w: MAIN.w - 444, h: 412 };
const SOURCE_POS: Record<CoinId, [number, number]> = {
  k500: [SUPPLY.x + 78, SUPPLY.y + 150],
  k200: [SUPPLY.x + 210, SUPPLY.y + 150],
  k100: [SUPPLY.x + 342, SUPPLY.y + 150],
  p10: [SUPPLY.x + 130, SUPPLY.y + 282],
  p1: [SUPPLY.x + 290, SUPPLY.y + 282],
};

const inTray = (p: { x: number; y: number }) => p.x >= TRAY.x - 20 && p.x <= TRAY.x + TRAY.w + 20 && p.y >= TRAY.y - 20 && p.y <= TRAY.y + TRAY.h + 20;

const NO_WAYS: string[] = [];

const HargaTable: React.FC = () => {
  const itemId = useMasalah((s) => s.itemId);
  const tray = useMasalah((s) => s.tray);
  const ways = useMasalah((s) => s.ways[s.itemId] ?? NO_WAYS);
  const item = ITEM[itemId] ?? ITEMS[0];
  const total = trayTotal(tray);
  const [ghost, setGhost] = useState<{ id: CoinId; x: number; y: number } | null>(null);
  const diff = total - item.price;
  const combo = comboText(tray);
  const recorded = ways.includes(combo);

  return (
    <g>
      {/* price tags */}
      {ITEMS.map((it, i) => {
        const w = (MAIN.w - 4 * 18) / 5;
        const x = MAIN.x + i * (w + 18);
        const sel = it.id === itemId;
        return <PriceTag key={it.id} x={x} y={sel ? 30 : 40} w={w} name={it.name} price={it.price} selected={sel} seed={i + 3} onClick={() => setMasalah({ itemId: it.id })} />;
      })}

      {/* coin box */}
      <PaperSlip x={SUPPLY.x} y={SUPPLY.y} w={SUPPLY.w} h={SUPPLY.h} kind="dots" tape={TAPES.kuning} seed={31} />
      <text x={SUPPLY.x + 22} y={SUPPLY.y + 38} dominantBaseline="middle" fontSize={29} fontWeight={700} fill="#222120" style={{ fontFamily: HAND }}>
        Kotak Uang
      </text>
      {COINS.map((c) => (
        <Source key={c.id} id={c.id} onGhost={setGhost} />
      ))}
      <Pencil x={SUPPLY.x + SUPPLY.w / 2} y={SUPPLY.y + SUPPLY.h - 26} anchor="middle" size={23} color="#5b5854">
        Ketuk atau seret ke nampan
      </Pencil>

      {/* the tray */}
      <g>
        <rect x={TRAY.x} y={TRAY.y} width={TRAY.w} height={TRAY.h} rx={26} fill="#c9a774" filter="url(#card-shadow)" />
        <rect x={TRAY.x + 14} y={TRAY.y + 14} width={TRAY.w - 28} height={TRAY.h - 28} rx={18} fill="#2f6b55" />
        <rect x={TRAY.x + 14} y={TRAY.y + 14} width={TRAY.w - 28} height={TRAY.h - 28} rx={18} fill="url(#felt)" opacity={0.6} />
        <defs>
          <pattern id="felt" width={6} height={6} patternUnits="userSpaceOnUse">
            <rect width={6} height={6} fill="#2f6b55" />
            <circle cx={2} cy={2} r={0.8} fill="#3d7d65" />
            <circle cx={5} cy={4.5} r={0.7} fill="#285e4a" />
          </pattern>
        </defs>
        <text x={TRAY.x + 40} y={TRAY.y + 50} dominantBaseline="middle" fontSize={29} fontWeight={700} fill="#f4efe2" style={{ fontFamily: HAND }}>
          Nampan Bayar
        </text>
        {total === 0 && (
          <text x={TRAY.x + TRAY.w / 2} y={TRAY.y + 170} textAnchor="middle" dominantBaseline="middle" fontSize={26} fill="#d7e6dd" opacity={0.8} style={{ fontFamily: HAND }}>
            Taruh koin dan kupon di sini
          </text>
        )}
        {COINS.map((c, i) => (
          <TrayStack key={c.id} id={c.id} count={tray[c.id]} cx={TRAY.x + 70 + i * ((TRAY.w - 140) / 4)} baseY={TRAY.y + 262} />
        ))}
        {/* total & status strip */}
        <rect x={TRAY.x + 30} y={TRAY.y + 304} width={TRAY.w - 60} height={82} rx={10} fill="#ffffff" filter="url(#soft-shadow)" />
        <text x={TRAY.x + 52} y={TRAY.y + 345} dominantBaseline="middle" fontSize={22} fontWeight={700} fill="#5b5854">
          Jumlah
        </text>
        <NumText n={total} x={TRAY.x + 140} y={TRAY.y + 346} size={46} anchor="start" prefix="Rp" />
        <StatusChip x={TRAY.x + TRAY.w - 46} y={TRAY.y + 345} diff={diff} empty={total === 0} />
      </g>
      {/* buttons on the tray rim */}
      <PaperButton x={TRAY.x + TRAY.w - 380} y={TRAY.y + 22} w={200} h={52} size={21} label={recorded ? 'Sudah dicatat' : 'Catat cara ini'} primary={diff === 0 && !recorded} disabled={diff !== 0 || recorded} onClick={() => recordWay(combo)} />
      <PaperButton x={TRAY.x + TRAY.w - 166} y={TRAY.y + 22} w={140} h={52} size={21} label="Kosongkan" disabled={total === 0} onClick={clearTray} color="#78756f" />

      {ghost && <MoneyPiece id={ghost.id} cx={ghost.x} cy={ghost.y} size={110} />}
    </g>
  );
};

const PriceTag: React.FC<{ x: number; y: number; w: number; name: string; price: number; selected: boolean; seed: number; onClick: () => void }> = ({ x, y, w, name, price, selected, seed, onClick }) => {
  const h = 112;
  const hole = { x: x + 24, y: y + 24 };
  return (
    <g onClick={onClick} style={{ cursor: 'pointer', transition: 'transform 300ms' }}>
      <path d={`M ${x + 30} ${y} H ${x + w} V ${y + h} H ${x + 30} L ${x} ${y + h / 2} Z`} transform={`rotate(${seed % 2 ? -1.5 : 1.2} ${x + w / 2} ${y + h / 2})`} fill={selected ? '#fff8db' : '#ffffff'} stroke={selected ? '#7c3aed' : '#141413'} strokeOpacity={selected ? 1 : 0.1} strokeWidth={selected ? 3.5 : 1.2} filter="url(#card-shadow)" />
      <circle cx={hole.x + 6} cy={y + h / 2} r={7} fill="#c9b48a" stroke="#141413" strokeOpacity={0.25} />
      <text x={x + 40 + (w - 40) / 2} y={y + 32} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={700} fill="#45433f" style={{ fontFamily: HAND }}>
        {name}
      </text>
      <NumText n={price} x={x + 40 + (w - 40) / 2} y={y + 76} size={42} prefix="Rp" />
      {selected && <Washi cx={x + w - 34} cy={y + 4} w={70} h={22} rot={14} color={TAPES.ungu} seed={seed} />}
    </g>
  );
};

const Source: React.FC<{ id: CoinId; onGhost: (g: { id: CoinId; x: number; y: number } | null) => void }> = ({ id, onGhost }) => {
  const [cx, cy] = SOURCE_POS[id];
  const size = id === 'p10' || id === 'p1' ? 130 : 112;
  const td = useTapDrag({
    onTap: () => addCoin(id),
    onMove: (p) => onGhost({ id, ...p }),
    onDrop: (p) => {
      onGhost(null);
      if (inTray(p)) addCoin(id);
    },
  });
  const kupon = id === 'p10' || id === 'p1';
  const label = kupon ? `kupon ${id === 'p10' ? 10 : 1}` : `Rp${id.slice(1)}`;
  return (
    <g {...td.handlers} style={{ cursor: 'grab', touchAction: 'none' }}>
      <rect x={cx - 66} y={cy - 70} width={132} height={150} fill="transparent" />
      {/* a little pile: two pieces under the top one */}
      <g opacity={0.9}>
        <MoneyPiece id={id} cx={cx + 5} cy={cy + 7} size={kupon ? size * 0.82 : size} rot={kupon ? 6 : 0} />
      </g>
      <MoneyPiece id={id} cx={cx} cy={cy} size={kupon ? size * 0.82 : size} rot={kupon ? -3 : 0} />
      <text x={cx} y={cy + 72} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={800} fill="#31302d" pointerEvents="none">
        {label}
      </text>
    </g>
  );
};

const TrayStack: React.FC<{ id: CoinId; count: number; cx: number; baseY: number }> = ({ id, count, cx, baseY }) => {
  if (count <= 0) return null;
  const kupon = id === 'p10' || id === 'p1';
  const shown = Math.min(count, 9);
  const step = kupon ? 13 : 11;
  const size = kupon ? 92 : 96;
  return (
    <g onClick={() => removeCoin(id)} style={{ cursor: 'pointer' }}>
      {Array.from({ length: shown }, (_, k) => (
        <MoneyPiece key={k} id={id} cx={cx + (kupon ? ((k * 7) % 9) - 4 : 0)} cy={baseY - 50 - k * step} size={size} rot={kupon ? ((k * 13) % 11) - 5 : 0} />
      ))}
      <rect x={cx - 34} y={baseY - 6} width={68} height={34} rx={17} fill="#ffffff" opacity={0.92} />
      <text x={cx} y={baseY + 11} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={800} fill="#222120" pointerEvents="none">
        ×{count}
      </text>
    </g>
  );
};

const StatusChip: React.FC<{ x: number; y: number; diff: number; empty: boolean }> = ({ x, y, diff, empty }) => {
  const text = empty ? 'Nampan masih kosong' : diff === 0 ? 'Uangnya pas!' : diff < 0 ? `Kurang Rp${formatNumber(-diff)}` : `Lebih Rp${formatNumber(diff)}`;
  const fill = empty ? '#efeeec' : diff === 0 ? '#dcfce7' : '#fef3c7';
  const ink = empty ? '#78756f' : diff === 0 ? '#166534' : '#92400e';
  const w = text.length * 13 + 36;
  return (
    <g pointerEvents="none">
      <rect x={x - w} y={y - 24} width={w} height={48} rx={24} fill={fill} />
      <text x={x - w / 2} y={y + 1} textAnchor="middle" dominantBaseline="middle" fontSize={23} fontWeight={800} fill={ink}>
        {text}
      </text>
    </g>
  );
};

/* ----------------------------------------------------------- Bagian B */

const TabunganTable: React.FC = () => {
  const savings = useMasalah((s) => s.savings);
  const focus = useMasalah((s) => focusItem(s)?.id);
  const signs = neighbourSigns(savings);
  const colW = 330;
  const gap = (MAIN.w - colW * 3) / 2;
  return (
    <g>
      {STUDENTS.map((st, i) => {
        const x = MAIN.x + i * (colW + gap);
        const sel = focus === `s${i}`;
        const t = greedyTray(savings[i], false);
        const piles = (['k500', 'k100', 'p10', 'p1'] as CoinId[]).filter((c) => t[c] > 0);
        return (
          <g key={i} onClick={() => setFocus(`s${i}`)} style={{ cursor: 'pointer' }}>
            <ellipse cx={x + 120} cy={352} rx={92} ry={14} fill="#3b2a14" opacity={0.2} style={{ filter: 'blur(5px)' }} />
            <g transform={st.flip ? `translate(${2 * (x + 120)} 0) scale(-1 1)` : undefined}>
              <SheetItem set="stiker" id={st.sticker} cx={x + 120} cy={210} size={290} />
            </g>
            <ellipse cx={x + 258} cy={350} rx={62} ry={11} fill="#3b2a14" opacity={0.2} style={{ filter: 'blur(4px)' }} />
            <SheetItem set="stiker" id="celengan" cx={x + 258} cy={300} size={128} />
            <NumberTag x={x + 10} y={384} w={colW - 20} h={118} label={`Tabungan ${st.name}`} n={savings[i]} prefix="Rp" selected={sel} seed={i + 5} />
            {/* coin piles */}
            <g pointerEvents="none">
              {piles.map((c, k) => {
                const px = x + colW / 2 + (k - (piles.length - 1) / 2) * 80;
                return (
                  <g key={c}>
                    <MoneyPiece id={c} cx={px} cy={548} size={c === 'p10' || c === 'p1' ? 56 : 52} />
                    <circle cx={px + 27} cy={528} r={14} fill="#222120" />
                    <text x={px + 27} y={529} textAnchor="middle" dominantBaseline="middle" fontSize={16} fontWeight={800} fill="#ffffff">
                      {t[c]}
                    </text>
                  </g>
                );
              })}
            </g>
          </g>
        );
      })}
      {signs.map((op, i) => (
        <SignBadge key={i} cx={MAIN.x + (i + 1) * colW + i * gap + gap / 2} cy={443} op={op} r={28} />
      ))}
    </g>
  );
};
