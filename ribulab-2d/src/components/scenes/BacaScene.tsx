import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../kit/paper';
import { ArrowCard } from '../kit/cards';
import { PLACE, expandedForm, formatNumber, numberToIndonesianWords } from '../../math/bilangan';
import { bacaStore, namaValue, pickedOf, useBaca, valueOf, type Picked } from '../../store/bacaStore';
import { notify } from '../../store/uiStore';
import { BigNumber, CARD_G, CardRack, GhostCard, NameLine, Odometer, TableSpeaker, matLayout } from './baca/parts';

/* ============================================================================
 * Modul 1 — Studio Baca, Tulis & Kartu Susun Bilangan (PRD §3 Modul 1).
 * On the oak table: the number board (Papan Bilangan) taped with washi tape,
 * the odometer, the card-stacking mat and the rack of place-value arrow cards.
 * ========================================================================== */

const MatCards: React.FC<{ picked: Picked; stacked: boolean; cx: number; y: number }> = ({ picked, stacked, cx, y }) => {
  const { items, plus } = matLayout(picked, stacked, cx, y);
  // render every place in a fixed order so React keeps the element and CSS can animate it
  return (
    <g>
      {!stacked &&
        plus.map((px, i) => (
          <text key={`p${i}`} x={px} y={y + CARD_G.h / 2 + 4} textAnchor="middle" dominantBaseline="middle" fontSize={54} fontWeight={800} fill="#45433f" className="pop-in">
            +
          </text>
        ))}
      {items.map((it) => (
        <g key={it.place} style={{ transform: `translate(${it.right}px, ${it.y}px)`, transition: 'transform 560ms cubic-bezier(.2,.9,.25,1.05)' }}>
          {it.ghost ? (stacked ? null : <GhostCard place={it.place} right={0} y={0} g={CARD_G} />) : <ArrowCard value={it.v} right={0} y={0} g={CARD_G} lifted />}
        </g>
      ))}
    </g>
  );
};

export const BacaScene: React.FC = () => {
  const mode = useBaca((s) => s.mode);
  const picked = useBaca((s) => s.picked);
  const stacked = useBaca((s) => s.stacked);
  const peek = useBaca((s) => s.peek);
  const tulis = useBaca((s) => s.tulis);
  const rollAt = useBaca((s) => s.rollAt);
  const nama = useBaca((s) => namaValue(s));
  const n = valueOf(picked);
  const glow = Date.now() - rollAt < 4000 && n === 1000;

  const matPicked = mode === 'lambang' ? picked : peek ? pickedOf(nama) : null;
  const matN = matPicked ? valueOf(matPicked) : 0;
  const shownTulis = tulis ?? 0;

  return (
    <Stage world={{ w: 1600, h: 1000 }} bg={MEJA_BG()}>
      {/* ---- Papan Bilangan ---------------------------------------------- */}
      <PaperSlip x={60} y={40} w={990} h={350} kind="grid" tape={TAPES.kuning} seed={3} tilt={-0.4}>
        <HandTitle x={100} y={84} text={mode === 'lambang' ? 'Papan Bilangan' : 'Nama Bilangan'} size={34} color="#f1d678" />
        {mode === 'lambang' ? (
          <>
            <BigNumber n={n} cx={555} y={240} size={160} glowDot={glow} />
            <NameLine n={n} cx={555} y={350} size={46} />
            <TableSpeaker cx={990} cy={92} n={n} />
          </>
        ) : (
          <>
            <NameLine n={nama} cx={555} y={160} size={46} />
            <TableSpeaker cx={990} cy={92} n={nama} />
            <Pencil x={555} y={224} size={24} anchor="middle" color="#78756f">
              Tulis lambang bilangannya dengan Roda Angka →
            </Pencil>
            <BigNumber n={shownTulis} cx={555} y={315} size={88} />
          </>
        )}
      </PaperSlip>

      {/* ---- Roda Angka ---------------------------------------------------- */}
      {mode === 'lambang' ? (
        <Odometer x={1086} y={40} n={n} glowDot={glow} />
      ) : (
        <Odometer x={1086} y={40} n={shownTulis} title="Tulis Lambangnya" onSet={(v) => (v > 1000 ? notify('Batas laboratorium kita sampai 1.000!') : bacaStore.set({ tulis: Math.max(0, Math.min(1000, v)) }))} />
      )}

      {/* ---- Meja Susun Kartu ---------------------------------------------- */}
      <PaperSlip x={60} y={420} w={1500} h={196} tape={TAPES.biru} tapeAt="sides" seed={9}>
        <HandTitle x={100} y={458} text="Meja Susun Kartu" size={31} color="#93c5fd" />
        {matPicked && matN > 0 ? (
          <>
            <MatCards picked={matPicked} stacked={mode === 'nama' ? true : stacked} cx={700} y={478} />
            <g>
              <text x={1460} y={514} textAnchor="end" fontSize={36} fontWeight={800} fill="#45433f" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {stacked || mode === 'nama' ? `= ${formatNumber(matN)}` : expandedForm(matN, true)}
              </text>
              <Pencil x={1460} y={562} size={23} anchor="end" color="#78756f">
                {stacked || mode === 'nama' ? numberToIndonesianWords(matN) : 'kartu dibentangkan'}
              </Pencil>
            </g>
          </>
        ) : (
          <Pencil x={810} y={530} size={26} anchor="middle" color="#78756f">
            {mode === 'lambang' ? 'Ambil kartu dari rak di bawah untuk menyusun bilangan.' : 'Tekan "Intip Kartu Tumpuk" untuk mengecek tulisanmu sendiri.'}
          </Pencil>
        )}
        {mode === 'nama' && peek && tulis !== null && (
          <g className="pop-in">
            <rect x={1080} y={438} width={400} height={44} rx={8} fill={tulis === nama ? '#dcfce7' : '#fef3c7'} />
            <text x={1280} y={461} textAnchor="middle" dominantBaseline="middle" fontSize={21} fontWeight={800} fill={tulis === nama ? '#15803d' : '#92400e'}>
              {tulis === nama ? 'Tulisanmu sama dengan kartu!' : `Bandingkan: kamu menulis ${formatNumber(tulis)}`}
            </text>
          </g>
        )}
      </PaperSlip>

      {/* ---- Rak Kartu ----------------------------------------------------- */}
      {mode === 'lambang' ? (
        <CardRack x={60} y={642} w={1500} picked={picked} />
      ) : (
        <PaperSlip x={60} y={642} w={1500} h={300} kind="lined" tape={TAPES.oranye} tapeAt="corners" seed={5}>
          <HandTitle x={120} y={690} text="Potongan Kata" size={31} color="#fdba74" />
          <Pencil x={120} y={742} size={25} color="#45433f">
            Pilih bagian kata di inspektor, misalnya
          </Pencil>
          {[
            { t: 'tujuh ratus', c: PLACE.ratusan },
            { t: 'empat puluh', c: PLACE.puluhan },
            { t: 'dua', c: PLACE.satuan },
          ].map((w, i) => (
            <g key={w.t} transform={`translate(${130 + i * 300} 780) rotate(${i % 2 ? 1.5 : -1.5})`}>
              <rect x={0} y={0} width={260} height={70} rx={6} fill="#ffffff" stroke={w.c.color} strokeWidth={2.5} filter="url(#soft-shadow)" />
              <text x={130} y={37} textAnchor="middle" dominantBaseline="middle" fontSize={30} fontWeight={700} fill={w.c.color} style={{ fontFamily: 'var(--font-hand)' }}>
                {w.t}
              </text>
            </g>
          ))}
          <text x={1060} y={818} fontSize={44} fontWeight={800} fill="#45433f">
            → 742
          </text>
          <Pencil x={120} y={902} size={23} color="#78756f">
            Angka 0 dipakai bila suatu tempat kosong: «enam ratus delapan» ditulis 608, bukan 6008.
          </Pencil>
        </PaperSlip>
      )}
    </Stage>
  );
};
