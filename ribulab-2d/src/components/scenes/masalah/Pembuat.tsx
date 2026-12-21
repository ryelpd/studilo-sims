import React, { useState } from 'react';
import { PaperSlip, Pencil, TAPES, Washi } from '../../kit/paper';
import { usePlaceColor } from '../../kit/cards';
import { PLACE, allArrangements, largestFrom, numberToIndonesianWords, smallestFrom, type PlaceId } from '../../../math/bilangan';
import { clearSlot, keepFound, placeDigit, setMasalah, slotNumber, useMasalah } from '../../../store/masalahStore';
import { HAND, MAIN, NumText, PaperButton, useTapDrag, wrapLines } from './common';

/* ============================================================================
 * Skenario 4 — Tantangan Pembuat Bilangan: three digit cards (e.g. 3, 0, 7)
 * tapped or dragged into the Ratusan / Puluhan / Satuan slots. The board
 * reads the number aloud-ready, the child keeps what they found, and two
 * folded notes open to show the biggest and the smallest 3-digit number
 * with the place-value reason.
 * ========================================================================== */

const SLOT_PLACES: PlaceId[] = ['ratusan', 'puluhan', 'satuan'];
const BOARD = { x: MAIN.x, y: 34, w: 540, h: 300 };
const SLOT = { w: 148, h: 180, y: BOARD.y + 92 };
const slotX = (i: number) => BOARD.x + 30 + i * (SLOT.w + 18);
const CARD = { w: 128, h: 166, y: 396 };
const cardX = (i: number) => MAIN.x + 60 + i * (CARD.w + 34);

const slotAt = (p: { x: number; y: number }) => {
  if (p.y < SLOT.y - 40 || p.y > SLOT.y + SLOT.h + 40) return -1;
  for (let i = 0; i < 3; i++) if (p.x >= slotX(i) - 9 && p.x <= slotX(i) + SLOT.w + 9) return i;
  return -1;
};

export const PembuatScene: React.FC = () => {
  const digits = useMasalah((s) => s.digits);
  const slots = useMasalah((s) => s.slots);
  const found = useMasalah((s) => s.found);
  const reveal = useMasalah((s) => s.reveal);
  const color = usePlaceColor();
  const [ghost, setGhost] = useState<{ card: number; x: number; y: number } | null>(null);
  const n = slotNumber({ digits, slots });
  const leadZero = slots[0] !== null && digits[slots[0]] === 0 && digits.length > 1;
  const all = allArrangements(digits);
  const big = largestFrom(digits);
  const small = smallestFrom(digits);

  return (
    <g>
      {/* slot board */}
      <PaperSlip x={BOARD.x} y={BOARD.y} w={BOARD.w} h={BOARD.h} kind="grid" tape={TAPES.ungu} seed={61} />
      <text x={BOARD.x + 26} y={BOARD.y + 40} dominantBaseline="middle" fontSize={28} fontWeight={700} fill="#222120" style={{ fontFamily: HAND }}>
        Papan Bilangan
      </text>
      {SLOT_PLACES.map((p, i) => {
        const card = slots[i];
        const c = color(p);
        return (
          <g key={p}>
            <text x={slotX(i) + SLOT.w / 2} y={SLOT.y - 16} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={800} fill={c}>
              {PLACE[p].label}
            </text>
            <rect x={slotX(i)} y={SLOT.y} width={SLOT.w} height={SLOT.h} rx={12} fill={c === '#222120' ? '#f7f7f6' : PLACE[p].tint} fillOpacity={0.6} stroke={c} strokeWidth={3} strokeDasharray="10 8" />
            {card !== null && (
              <g onClick={() => clearSlot(i)} style={{ cursor: 'pointer' }}>
                <DigitCard x={slotX(i) + (SLOT.w - CARD.w) / 2} y={SLOT.y + (SLOT.h - CARD.h) / 2} d={digits[card]} color={c} />
              </g>
            )}
            {card === null && (
              <text x={slotX(i) + SLOT.w / 2} y={SLOT.y + SLOT.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={22} fill="#a3a09a" style={{ fontFamily: HAND }} pointerEvents="none">
                taruh kartu
              </text>
            )}
          </g>
        );
      })}

      {/* hand of digit cards */}
      <text x={MAIN.x + 18} y={CARD.y - 26} dominantBaseline="middle" fontSize={26} fontWeight={700} fill="#31302d" style={{ fontFamily: HAND }}>
        Kartu angkamu
      </text>
      {digits.map((d, i) => (
        <HandCard key={i} idx={i} d={d} used={slots.includes(i)} onGhost={setGhost} />
      ))}

      {/* result */}
      <PaperSlip x={MAIN.x + 580} y={34} w={MAIN.w - 580} h={300} kind="lined" tape={TAPES.kuning} seed={62} tilt={-0.6} />
      <text x={MAIN.x + 640} y={74} dominantBaseline="middle" fontSize={26} fontWeight={700} fill="#45433f" style={{ fontFamily: HAND }}>
        Bilangan di papan
      </text>
      {n !== null ? (
        <>
          <NumText n={n} x={MAIN.x + 842} y={150} size={92} />
          {wrapLines(leadZero ? `Angka 0 di ratusan? Itu jadi ${n}, bilangan ${String(n).length} angka.` : numberToIndonesianWords(n), MAIN.w - 660, 27, 0.48)
            .slice(0, 2)
            .map((l, k) => (
              <Pencil key={k} x={MAIN.x + 842} y={218 + k * 32} anchor="middle" size={27} weight={700} color={leadZero ? '#b45309' : '#31302d'}>
                {l}
              </Pencil>
            ))}
          <PaperButton x={MAIN.x + 742} y={266} w={200} h={52} size={21} label={found.includes(n) ? 'Sudah disimpan' : 'Simpan temuan'} primary={!found.includes(n) && !leadZero} disabled={found.includes(n) || leadZero} onClick={() => keepFound(n)} />
        </>
      ) : (
        <Pencil x={MAIN.x + 842} y={170} anchor="middle" size={30} color="#a3a09a">
          _  _  _
        </Pencil>
      )}

      {/* found numbers */}
      <text x={MAIN.x + 580} y={CARD.y - 26} dominantBaseline="middle" fontSize={26} fontWeight={700} fill="#31302d" style={{ fontFamily: HAND }}>
        Temuanku: {found.length} dari {all.length} susunan
      </text>
      {found.slice(0, 6).map((f, i) => (
        <g key={f} transform={`rotate(${(i % 2 ? 2 : -2)} ${MAIN.x + 630 + i * 84} ${CARD.y + 22})`}>
          <rect x={MAIN.x + 590 + (i % 6) * 84} y={CARD.y} width={76} height={46} rx={4} fill="#ffffff" filter="url(#soft-shadow)" />
          <NumText n={f} x={MAIN.x + 628 + (i % 6) * 84} y={CARD.y + 24} size={26} />
        </g>
      ))}

      {/* folded notes: biggest / smallest */}
      <RevealNote x={MAIN.x + 580} y={CARD.y + 66} w={250} open={reveal.besar} title="Terbesar?" n={big} reason={`Kartu terbesar, ${Math.max(...digits)}, di ratusan.`} onToggle={() => setMasalah((s) => ({ reveal: { ...s.reveal, besar: !s.reveal.besar } }))} />
      <RevealNote
        x={MAIN.x + 850}
        y={CARD.y + 66}
        w={250}
        open={reveal.kecil}
        title="Terkecil?"
        n={small}
        reason={digits.includes(0) ? `0 tidak boleh di depan, jadi ${small !== null ? String(small)[0] : '…'} di ratusan.` : `Kartu terkecil, ${Math.min(...digits)}, di ratusan.`}
        onToggle={() => setMasalah((s) => ({ reveal: { ...s.reveal, kecil: !s.reveal.kecil } }))}
      />

      {ghost && <DigitCard x={ghost.x - CARD.w / 2} y={ghost.y - CARD.h / 2} d={digits[ghost.card]} color="#222120" lifted />}
    </g>
  );
};

const DigitCard: React.FC<{ x: number; y: number; d: number; color: string; lifted?: boolean; faded?: boolean }> = ({ x, y, d, color, lifted, faded }) => (
  <g opacity={faded ? 0.28 : 1} pointerEvents={lifted ? 'none' : undefined}>
    <rect x={x} y={y} width={CARD.w} height={CARD.h} rx={10} fill="#ffffff" stroke="#141413" strokeOpacity={0.12} strokeWidth={1.5} filter={lifted ? 'url(#card-shadow)' : 'url(#soft-shadow)'} />
    <rect x={x + 8} y={y + 8} width={CARD.w - 16} height={CARD.h - 16} rx={6} fill="none" stroke="#141413" strokeOpacity={0.08} />
    <text x={x + CARD.w / 2} y={y + CARD.h / 2 + 4} textAnchor="middle" dominantBaseline="central" fontSize={110} fontWeight={800} fill={color} pointerEvents="none">
      {d}
    </text>
  </g>
);

const HandCard: React.FC<{ idx: number; d: number; used: boolean; onGhost: (g: { card: number; x: number; y: number } | null) => void }> = ({ idx, d, used, onGhost }) => {
  const td = useTapDrag({
    onTap: () => !used && placeDigit(idx),
    onMove: (p) => !used && onGhost({ card: idx, ...p }),
    onDrop: (p) => {
      onGhost(null);
      if (used) return;
      const s = slotAt(p);
      if (s >= 0) placeDigit(idx, s);
    },
  });
  const x = cardX(idx);
  return (
    <g {...td.handlers} style={{ cursor: used ? 'default' : 'grab', touchAction: 'none' }}>
      {used ? (
        <rect x={x} y={CARD.y} width={CARD.w} height={CARD.h} rx={10} fill="none" stroke="#78756f" strokeOpacity={0.5} strokeWidth={2.5} strokeDasharray="8 7" />
      ) : (
        <>
          <ellipse cx={x + CARD.w / 2} cy={CARD.y + CARD.h} rx={CARD.w * 0.45} ry={8} fill="#3b2a14" opacity={0.15} style={{ filter: 'blur(4px)' }} />
          <g transform={`rotate(${idx === 1 ? 1.5 : idx === 0 ? -2 : 2.5} ${x + CARD.w / 2} ${CARD.y + CARD.h / 2})`}>
            <DigitCard x={x} y={CARD.y} d={d} color="#222120" />
          </g>
        </>
      )}
      {used && (
        <text x={x + CARD.w / 2} y={CARD.y + CARD.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={20} fill="#78756f" style={{ fontFamily: HAND }} pointerEvents="none">
          di papan
        </text>
      )}
    </g>
  );
};

const RevealNote: React.FC<{ x: number; y: number; w: number; open: boolean; title: string; n: number | null; reason: string; onToggle: () => void }> = ({ x, y, w, open, title, n, reason, onToggle }) => {
  const h = 138;
  return (
    <g onClick={onToggle} style={{ cursor: 'pointer' }} transform={`rotate(${title.startsWith('Terb') ? -1.2 : 1.3} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y} width={w} height={h} rx={3} fill={open ? '#fdf1a8' : '#f5e48c'} filter="url(#card-shadow)" />
      {!open && <path d={`M ${x + w - 44} ${y + h} L ${x + w} ${y + h - 44} L ${x + w} ${y + h} Z`} fill="#e4cf63" />}
      <text x={x + 18} y={y + 28} dominantBaseline="middle" fontSize={25} fontWeight={700} fill="#5a4706" style={{ fontFamily: HAND }}>
        {title}
      </text>
      {open && n !== null ? (
        <>
          <NumText n={n} x={x + w - 22} y={y + 30} size={40} anchor="end" />
          {wrapLines(reason, w - 34, 21, 0.48)
            .slice(0, 3)
            .map((l, k) => (
              <Pencil key={k} x={x + 18} y={y + 72 + k * 26} size={21} weight={700} color="#31302d">
                {l}
              </Pencil>
            ))}
        </>
      ) : (
        <Pencil x={x + 18} y={y + 80} size={22} color="#7a5a07">
          Ketuk untuk mengintip
        </Pencil>
      )}
      <Washi cx={x + w / 2} cy={y + 2} w={70} h={20} rot={-3} color={TAPES.biru} seed={Math.round(x)} />
    </g>
  );
};
