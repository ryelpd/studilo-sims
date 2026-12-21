import React, { useEffect, useState } from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../kit/paper';
import { usePlaceColor } from '../kit/cards';
import { PLACES, decompose, numberToIndonesianWords } from '../../math/bilangan';
import { belasanSum, isBelasan, sideBySide } from '../../math/baca';
import { bacaStore, namaValue, pickedOf, useBaca, valueOf } from '../../store/bacaStore';
import { BigNumber, CARD_G, CardRack, ExpandedText, MatCards, NameLine, ODO_W, Odometer, PaperButton, TableSpeaker, matLayout } from './baca/parts';
import { NameCardRack, PadOverlay, WritingSlip } from './baca/nama';

/* ============================================================================
 * Modul 2 — Studio Baca, Tulis & Kartu Tumpuk 1–100 (PRD §3 Modul 2).
 * 2A Lambang → Nama: the number board, the odometer (roda angka), the
 *    card-stacking mat and the rack of arrow cards (100 / 10…90 / 1…9).
 * 2B Nama → Tulis Lambang: the name, the name-card rack (kasus penting), the
 *    finger writing pad on the table and the "peek" mat with stacked cards.
 * ========================================================================== */

const W = 1600;
const H = 1000;

/** "= 46" with the digits in their place colours. */
const ColoredEquals: React.FC<{ n: number; x: number; y: number; size: number; anchor?: 'start' | 'middle' | 'end' }> = ({ n, x, y, size, anchor = 'end' }) => {
  const color = usePlaceColor();
  const digits = String(n).split('');
  const places = PLACES.slice(PLACES.length - digits.length);
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={size} fontWeight={800} fill="#45433f" style={{ fontVariantNumeric: 'tabular-nums' }}>
      {'= '}
      {digits.map((d, i) => (
        <tspan key={i} fill={color(places[i].id)}>
          {d}
        </tspan>
      ))}
    </text>
  );
};

/** "ditulis 46, bukan 406" (the side-by-side mistake crossed out in pencil). */
const WrittenAs: React.FC<{ n: number; x: number; y: number; size?: number; lines?: boolean }> = ({ n, x, y, size = 29, lines }) => {
  const wrong = sideBySide(n);
  if (n === 100) return <Pencil x={x} y={y} size={size} anchor="end" color="#45433f">seratus ditulis 100</Pencil>;
  if (!wrong) {
    const { satuan } = decompose(n);
    return (
      <Pencil x={x} y={y} size={size} anchor="end" color="#45433f">
        {n >= 10 && satuan === 0 ? 'angka 0 menjaga tempat satuan' : `ditulis ${n}`}
      </Pencil>
    );
  }
  const strike = (
    <tspan fill="#78756f" style={{ textDecoration: 'line-through' }}>
      {wrong}
    </tspan>
  );
  if (lines)
    return (
      <>
        <Pencil x={x} y={y} size={size} anchor="end" color="#45433f">
          ditulis <tspan fontWeight={700}>{n}</tspan>,
        </Pencil>
        <Pencil x={x} y={y + size * 1.35} size={size} anchor="end" color="#45433f">
          bukan {strike}
        </Pencil>
      </>
    );
  return (
    <Pencil x={x} y={y} size={size} anchor="end" color="#45433f">
      {numberToIndonesianWords(n)} ditulis <tspan fontWeight={700}>{n}</tspan>, bukan {strike}
    </Pencil>
  );
};

/* ------------------------------------------------------------------ 2A */

const LambangScene: React.FC = () => {
  const picked = useBaca((s) => s.picked);
  const stacked = useBaca((s) => s.stacked);
  const rollAt = useBaca((s) => s.rollAt);
  const n = valueOf(picked);
  const [, tick] = useState(0);
  const glow = n === 100 && Date.now() - rollAt < 3500;
  useEffect(() => {
    if (!glow) return;
    const t = setTimeout(() => tick((v) => v + 1), 3600);
    return () => clearTimeout(t);
  }, [glow, rollAt]);

  const d = decompose(n);
  const matY = 392;
  const cardsY = matY + 84;
  const cardsCx = 660;
  const { items } = matLayout(picked, stacked, cardsCx, cardsY);
  const pul = items.find((it) => it.place === 'puluhan' && !it.ghost);
  const sat = items.find((it) => it.place === 'satuan' && !it.ghost);

  return (
    <>
      {/* ---- Papan Bilangan ---------------------------------------------- */}
      <PaperSlip x={60} y={30} w={1010} h={342} kind="grid" tape={TAPES.kuning} seed={3} tilt={-0.4}>
        <HandTitle x={100} y={72} text="Papan Bilangan" size={36} color="#f1d678" />
        <TableSpeaker cx={1006} cy={90} n={n} />
        <BigNumber n={n} cx={420} y={234} size={156} pop={glow} />
        <g>
          {n >= 10 && n < 100 ? (
            <ExpandedText n={n} x={1034} y={214} size={50} prefix={`${n} = `} />
          ) : (
            <text x={1034} y={214} textAnchor="end" dominantBaseline="middle" fontSize={44} fontWeight={800} fill="#45433f">
              {n === 100 ? '100 = 10 puluhan' : n === 0 ? 'belum ada' : `${n} satuan`}
            </text>
          )}
          <Pencil x={1034} y={272} size={31} anchor="end" color="#5b5854">
            {isBelasan(n) ? 'belas artinya sepuluh' : n === 100 ? 'atau satu ratusan' : n >= 10 ? `${d.puluhan} puluhan, ${d.satuan} satuan` : ''}
          </Pencil>
        </g>
        <NameLine n={n} x={565} y={338} size={58} maxW={920} />
      </PaperSlip>

      {/* ---- Roda Angka ---------------------------------------------------- */}
      <Odometer x={W - 20 - ODO_W} y={36} n={n} glow={glow} />

      {/* ---- Meja Tumpuk Kartu --------------------------------------------- */}
      <PaperSlip x={60} y={matY} w={1520} h={250} tape={TAPES.biru} tapeAt="sides" seed={9}>
        <HandTitle x={100} y={matY + 38} text="Meja Tumpuk Kartu" size={34} color="#93c5fd" />
        {n > 0 ? (
          <>
            <MatCards picked={picked} stacked={stacked} cx={cardsCx} y={cardsY} />
            {!stacked && pul && sat && (
              <g className="pop-in" pointerEvents="none">
                <Pencil x={pul.right - CARD_G.d * 0.7} y={matY + 40} size={28} anchor="middle" color="#5b5854">
                  {`kartu ${sat.v} menutup 0 ini`}
                </Pencil>
                <path d={`M ${pul.right - CARD_G.d * 0.7} ${matY + 58} v 22`} stroke="#5b5854" strokeWidth={2.5} strokeLinecap="round" fill="none" />
                <path d={`M ${pul.right - CARD_G.d * 0.7 - 7} ${matY + 72} l 7 9 l 7 -9`} stroke="#5b5854" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </g>
            )}
            <g pointerEvents="none">
              {stacked || !(pul && sat) ? (
                <>
                  <ColoredEquals n={n} x={1540} y={matY + 92} size={58} />
                  <NameLine n={n} x={1540} y={matY + 150} size={36} maxW={480} anchor="end" />
                  <WrittenAs n={n} x={1540} y={matY + 204} />
                </>
              ) : (
                <>
                  <ExpandedText n={n} x={1540} y={matY + 92} size={58} />
                  <Pencil x={1540} y={matY + 150} size={30} anchor="end" color="#5b5854">
                    kartu dibentangkan
                  </Pencil>
                  <Pencil x={1540} y={matY + 204} size={28} anchor="end" color="#5b5854">
                    {`geser kartu ${sat.v} ke kiri untuk menumpuk`}
                  </Pencil>
                </>
              )}
            </g>
          </>
        ) : (
          <Pencil x={820} y={matY + 140} size={30} anchor="middle" color="#5b5854">
            Ambil kartu dari rak di bawah untuk menyusun bilangan.
          </Pencil>
        )}
      </PaperSlip>

      {/* ---- Rak Kartu ----------------------------------------------------- */}
      <CardRack x={60} y={664} w={1520} picked={picked} />
    </>
  );
};

/* ------------------------------------------------------------------ 2B */

const PAD = { x: 900, y: 112, w: 660, h: 516 };

const NamaScene: React.FC<{ nv: number; peek: boolean; guide: boolean }> = ({ nv, peek, guide }) => {
  const [stackNow, setStackNow] = useState(false);
  // peek: the cards land spread first, then slide into one stack
  useEffect(() => {
    setStackNow(false);
    if (!peek) return;
    const t = setTimeout(() => setStackNow(true), 750);
    return () => clearTimeout(t);
  }, [peek, nv]);
  const matY = 392;
  const sum = belasanSum(nv);
  const hasName = nv > 0;
  return (
    <>
      {/* ---- Nama Bilangan ------------------------------------------------- */}
      <PaperSlip x={60} y={36} w={790} h={330} kind="grid" tape={TAPES.kuning} seed={3} tilt={-0.4}>
        <HandTitle x={100} y={80} text="Nama Bilangan" size={36} color="#f1d678" />
        {hasName ? (
          <>
            <TableSpeaker cx={790} cy={96} n={nv} />
            <NameLine n={nv} x={455} y={196} size={76} maxW={700} />
            <Pencil x={455} y={276} size={32} anchor="middle" color="#5b5854">
              Tulis lambangnya di Papan Tulis Jari →
            </Pencil>
            {peek && (
              <g className="pop-in">
                <Pencil x={455} y={330} size={32} anchor="middle" color="#45433f">
                  {sum ?? (nv >= 20 && nv < 100 && nv % 10 ? `${numberToIndonesianWords(nv)} = ${nv - (nv % 10)} + ${nv % 10}` : '')}
                </Pencil>
              </g>
            )}
          </>
        ) : (
          <Pencil x={455} y={200} size={32} anchor="middle" color="#5b5854">
            Pilih kartu nama di bawah, ya.
          </Pencil>
        )}
      </PaperSlip>

      {/* ---- Kartu Tumpuk (intip) ------------------------------------------ */}
      <PaperSlip x={60} y={matY} w={790} h={250} tape={TAPES.hijau} tapeAt="sides" seed={9}>
        <HandTitle x={100} y={matY + 38} text="Kartu Tumpuk" size={34} color="#86efac" />
        {peek && hasName ? (
          <>
            <MatCards key={nv} picked={pickedOf(nv)} stacked={stackNow} cx={300} y={matY + 84} interactive={false} onToggle={() => setStackNow((v) => !v)} />
            <g pointerEvents="none" className="pop-in">
              <ColoredEquals n={nv} x={820} y={matY + 96} size={64} />
              <WrittenAs n={nv} x={820} y={matY + 160} size={32} lines />
            </g>
          </>
        ) : (
          <>
            <Pencil x={455} y={matY + 96} size={31} anchor="middle" color="#5b5854">
              {hasName ? 'Sudah menulis? Cek sendiri dengan kartu:' : 'Kartunya muncul setelah kamu memilih nama.'}
            </Pencil>
            {hasName && <PaperButton x={235} y={matY + 136} w={440} label="Intip Kartu Tumpuk" onClick={() => bacaStore.set({ peek: true })} />}
          </>
        )}
      </PaperSlip>

      {/* ---- Papan Tulis Jari (slip; the canvas is the overlay) ------------ */}
      <WritingSlip x={880} y={36} w={700} h={606} guide={guide} />

      {/* ---- Kartu Nama ---------------------------------------------------- */}
      <NameCardRack x={60} y={664} w={1520} h={310} current={nv} />
    </>
  );
};

export const BacaScene: React.FC = () => {
  const mode = useBaca((s) => s.mode);
  const nv = useBaca((s) => namaValue(s));
  const peek = useBaca((s) => s.peek);
  const guide = useBaca((s) => s.guide.nama);
  const clearAt = useBaca((s) => s.clearAt);
  return (
    <Stage
      world={{ w: W, h: H }}
      bg={MEJA_BG()}
      overlay={mode === 'nama' ? <PadOverlay {...PAD} guide={nv > 0 ? String(nv) : ''} showGuide={guide} clearKey={`${clearAt}-${nv}`} /> : null}
    >
      {mode === 'lambang' ? <LambangScene /> : <NamaScene nv={nv} peek={peek} guide={guide} />}
    </Stage>
  );
};
