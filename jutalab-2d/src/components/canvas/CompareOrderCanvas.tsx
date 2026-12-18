import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { assetUrl, COMPARE_TRAP_PRESETS } from '../../data/jutaData';
import { formatIdNumber, getDigitsMap } from '../../engine/terbilang';
import { useJuta } from '../../store/JutaContext';
import { PLACE_COLUMNS } from '../../types/numberLab';

export const CompareOrderCanvas: React.FC = () => {
  const {
    compareSubLab,
    cmpA,
    setCmpA,
    cmpB,
    setCmpB,
    scanColIndex,
    sorterCards,
    moveSorterCard,
    updateSorterCardValue,
    dataContextId,
    showSorterNumberLine,
  } = useJuta();

  if (compareSubLab === 'scanner') {
    const mapA = getDigitsMap(cmpA);
    const mapB = getDigitsMap(cmpB);
    const sign = cmpA < cmpB ? '<' : cmpA > cmpB ? '>' : '=';

    let firstDiffIdx = -1;
    for (let i = 0; i < PLACE_COLUMNS.length; i++) {
      const k = PLACE_COLUMNS[i].key;
      if (mapA[k] !== mapB[k]) {
        firstDiffIdx = i;
        break;
      }
    }

    const finished = scanColIndex === (firstDiffIdx < 0 ? 6 : firstDiffIdx);
    return (
      <div className="lab-canvas">
        <div className="w-full max-w-4xl rounded-3xl border border-slate-200 bg-white/95 p-5 shadow-sm space-y-4">
          {/* Trap presets */}
          <div className="flex flex-wrap gap-1.5">
            {COMPARE_TRAP_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setCmpA(p.a);
                  setCmpB(p.b);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  cmpA === p.a && cmpB === p.b
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Aligned 7-column comparison scanner */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            {PLACE_COLUMNS.map((col, idx) => {
              const da = mapA[col.key];
              const db = mapB[col.key];
              const scanned = scanColIndex !== null && idx <= scanColIndex;
              const isStoppedHere = scanColIndex !== null && idx === scanColIndex && da !== db;
              const isSame = da === db;

              return (
                <div
                  key={col.key}
                  className={`rounded-2xl border-2 px-0.5 sm:px-2 py-2 transition-all ${
                    isStoppedHere
                      ? 'border-rose-500 bg-rose-50 ring-4 ring-rose-300/60 scale-105'
                      : scanned && isSame
                        ? 'border-emerald-400 bg-emerald-50/70'
                        : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="text-[10px] font-bold" style={{ color: col.text }}>
                    {col.shortLabel}
                  </div>
                  <div className="mt-1.5 rounded-xl bg-white py-2 text-2xl font-extrabold text-blue-700 border border-blue-200">
                    {da}
                  </div>
                  <div className="my-1 text-xs font-extrabold text-slate-600">
                    {scanned ? (da === db ? '=' : da > db ? '>' : '<') : '•'}
                  </div>
                  <div className="rounded-xl bg-white py-2 text-2xl font-extrabold text-orange-700 border border-orange-200">
                    {db}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Result Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 paper-grid">
            <div className="text-lg sm:text-3xl font-extrabold text-slate-900">
              <span className="text-blue-700">{formatIdNumber(cmpA)}</span>{' '}
              <span className="mx-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                {finished ? sign : '?'}
              </span>{' '}
              <span className="text-orange-700">{formatIdNumber(cmpB)}</span>
            </div>
            <div className="text-xs font-bold text-slate-700 max-w-md">
              {scanColIndex === null ? 'Pindai dari kiri sampai menemukan dua angka yang berbeda.'
                : !finished ? 'Angkanya sama. Lanjut ke kanan…'
                : firstDiffIdx === -1
                ? 'Semua digit di ketujuh kolom bernilai sama persis!'
                : `Pembanding ditentukan di kolom ${PLACE_COLUMNS[firstDiffIdx].label} (${mapA[PLACE_COLUMNS[firstDiffIdx].key]} ${sign} ${mapB[PLACE_COLUMNS[firstDiffIdx].key]}).`}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Sub-Lab 2B: Rak Urutkan Data Nusantara
  const maxVal = Math.max(1_000_000, ...sorterCards.map((c) => c.value));

  return (
    <div className="lab-canvas">
      <div className="w-full max-w-5xl rounded-3xl border border-slate-200 bg-white/95 p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {sorterCards.map((card, idx) => (
            <div
              key={card.id}
              className="flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-3 shadow-xs"
            >
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>Urutan #{idx + 1}</span>
                <span>{card.unit}</span>
              </div>
              <div className="my-2 flex flex-col items-center text-center">
                <img
                  src={assetUrl(card.sticker)}
                  alt={card.label}
                  className="h-16 w-16 object-contain"
                />
                <div className="mt-1.5 text-xs font-bold text-slate-800">{card.label}</div>
                {dataContextId === 'bebas' ? (
                  <input
                    type="number"
                    min={0}
                    max={1_000_000}
                    value={card.value}
                    onChange={(e) => updateSorterCardValue(card.id, Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs font-extrabold text-sky-800"
                  />
                ) : (
                  <div className="mt-1 text-sm font-extrabold text-sky-800">
                    {card.unit === 'Rp' ? `Rp ${formatIdNumber(card.value)}` : formatIdNumber(card.value)}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => moveSorterCard(card.id, -1)}
                  disabled={idx === 0}
                  className="flex-1 h-9 rounded-xl border border-slate-300 bg-white flex items-center justify-center hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  aria-label="Geser ke kiri"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSorterCard(card.id, 1)}
                  disabled={idx === sorterCards.length - 1}
                  className="flex-1 h-9 rounded-xl border border-slate-300 bg-white flex items-center justify-center hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  aria-label="Geser ke kanan"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {showSorterNumberLine && (
          <div className="rounded-2xl border border-slate-200 p-4 paper-grid">
            <div className="text-xs font-bold text-slate-700 mb-3">
              Posisi Presisi di Garis Bilangan (0 — 1.000.000):
            </div>
            <div className="relative h-14 flex items-center">
              <div className="h-2 w-full rounded-full bg-slate-200" />
              {sorterCards.map((c) => {
                const pct = Math.min(98, Math.max(2, (c.value / maxVal) * 100));
                return (
                  <div
                    key={c.id}
                    className="absolute -translate-x-1/2 flex flex-col items-center"
                    style={{ left: `${pct}%` }}
                  >
                    <div className="rounded-lg bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold text-white whitespace-nowrap">
                      {c.label.split(' ')[0]}
                    </div>
                    <div className="h-3 w-3 rounded-full bg-rose-600 border-2 border-white shadow-xs mt-0.5" />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
