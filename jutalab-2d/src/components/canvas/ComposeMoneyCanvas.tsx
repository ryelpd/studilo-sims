import React from 'react';
import { assetUrl, KOPERASI_ITEMS } from '../../data/jutaData';
import { sumRupiah } from '../../engine/operationTrace';
import { decomposeExpanded, formatIdNumber, formatRupiah } from '../../engine/terbilang';
import { useJuta } from '../../store/JutaContext';
import { PLACE_COLUMNS, RUPIAH_DENOMS } from '../../types/numberLab';

export const ComposeMoneyCanvas: React.FC = () => {
  const {
    composeSubLab,
    arrowValue,
    arrowStacked,
    setArrowStacked,
    moneyMode,
    targetMoney,
    billCounts,
    adjustBillCount,
    breakBill,
    cartQuantities,
    adjustCartQty,
    paidCounts,
    adjustPaidCount,
  } = useJuta();

  if (composeSubLab === 'arrow_cards') {
    const cards = decomposeExpanded(arrowValue);
    return (
      <div className="lab-canvas">
        <div className="w-full max-w-3xl rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                Kartu panah
              </div>
              <div className="text-lg font-extrabold text-slate-900">
                {arrowStacked ? 'Bilangan utuh' : 'Bentuk panjang'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setArrowStacked(!arrowStacked)}
              className="rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              {arrowStacked ? 'Uraikan' : 'Gabungkan'}
            </button>
          </div>

          {arrowStacked ? (
            <div className="flex flex-col items-center justify-center py-8 rounded-2xl border border-slate-200 paper-grid">
              <div className="flex justify-end w-full px-4">
                {String(arrowValue).split('').map((digit, i, all) => {
                  const col = PLACE_COLUMNS[7 - all.length + i];
                  return (
                    <span key={col.key} className="arrow-digit" style={{ backgroundColor: col.color }}>
                      {digit}
                    </span>
                  );
                })}
              </div>
              <div className="mt-3 text-center px-3 text-xs font-bold text-slate-600">
                {formatIdNumber(arrowValue)} = {cards.map(c => formatIdNumber(c.expanded)).join(' + ') || '0'}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-end gap-2.5 py-4 px-4 rounded-2xl border border-slate-200 paper-grid">
              {!cards.length && <div className="arrow-part bg-red-500">0</div>}
              {cards.map((c) => {
                const digitsLen = String(c.expanded).length;
                return (
                  <div
                    key={c.key}
                    className="arrow-part"
                    style={{
                      backgroundColor: c.color,
                      width: `calc(var(--digit-size) * ${digitsLen})`,
                    }}
                  >
                    {String(c.expanded).split('').map((digit, i) => <span key={i}>{digit}</span>)}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Sub-Lab 3B: Mesin Tukar & Kasir Rupiah
  const currentTotal = sumRupiah(billCounts);
  const cartTotal = KOPERASI_ITEMS.reduce(
    (s, it) => s + (cartQuantities[it.id] ?? 0) * it.price,
    0,
  );
  const paidTotal = sumRupiah(paidCounts);
  const changeTotal = Math.max(0, paidTotal - cartTotal);

  if (moneyMode === 'koperasi') {
    return (
      <div className="lab-canvas">
        <div className="w-full max-w-5xl rounded-3xl border border-slate-200 bg-white/95 p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {KOPERASI_ITEMS.map((item) => {
              const qty = cartQuantities[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border-2 p-2.5 flex flex-col items-center text-center ${
                    qty > 0 ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <img src={assetUrl(item.sticker)} alt={item.name} className="h-12 w-12 object-contain" />
                  <div className="mt-1 text-xs font-bold text-slate-900">{item.name}</div>
                  <div className="text-[11px] font-bold text-sky-700">{formatRupiah(item.price)}</div>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => adjustCartQty(item.id, -1)}
                      className="h-8 w-8 rounded-lg border border-slate-300 bg-white font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-4 text-xs font-extrabold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => adjustCartQty(item.id, 1)}
                      className="h-8 w-8 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Payment bills */}
          <div className="rounded-2xl border border-slate-200 p-3 paper-grid">
            <div className="text-xs font-bold text-slate-800 mb-2">
              Serahkan Uang Pembayaran (Total Belanja: {formatRupiah(cartTotal)}):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {RUPIAH_DENOMS.slice(0, 7).map((d) => (
                <div
                  key={d.value}
                  className="flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-bold bg-white"
                  style={{ borderColor: d.color }}
                >
                  <span style={{ color: d.color }}>{d.label}</span>
                  <button
                    type="button"
                    onClick={() => adjustPaidCount(d.value, -1)}
                    className="px-1.5 rounded bg-slate-100 cursor-pointer"
                  >
                    −
                  </button>
                  <span>{paidCounts[d.value] ?? 0}</span>
                  <button
                    type="button"
                    onClick={() => adjustPaidCount(d.value, 1)}
                    className="px-1.5 rounded bg-slate-900 text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
              <span>Uang Dibayar: {formatRupiah(paidTotal)}</span>
              <span className={paidTotal >= cartTotal ? 'text-emerald-700' : 'text-rose-600'}>
                {paidTotal >= cartTotal
                  ? `Kembalian: ${formatRupiah(changeTotal)}`
                  : `Kurang: ${formatRupiah(cartTotal - paidTotal)}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dekomposisi Banyak Cara
  return (
    <div className="lab-canvas">
      <div className="w-full max-w-5xl rounded-3xl border border-slate-200 bg-white/95 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              Dekomposisi Fleksibel Uang Rupiah (Uang Edukasi)
            </div>
            <div className="text-sm font-extrabold text-slate-900">
              Target: {formatRupiah(targetMoney)} • Susunan Saat Ini:{' '}
              <span className={currentTotal === targetMoney ? 'text-emerald-700' : 'text-amber-700'}>
                {formatRupiah(currentTotal)}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => breakBill(100_000, 50_000)}
              disabled={(billCounts[100_000] ?? 0) < 1}
              className="rounded-xl bg-sky-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              Pecah 100rb → 2×50rb
            </button>
            <button
              type="button"
              onClick={() => breakBill(100_000, 20_000)}
              disabled={(billCounts[100_000] ?? 0) < 1}
              className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              Pecah 100rb → 5×20rb
            </button>
            <button
              type="button"
              onClick={() => breakBill(10_000, 5_000)}
              disabled={(billCounts[10_000] ?? 0) < 1}
              className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              Pecah 10rb → 2×5rb
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {RUPIAH_DENOMS.map((d) => {
            const qty = billCounts[d.value] ?? 0;
            return (
              <div
                key={d.value}
                className="rounded-2xl border-2 p-2.5 flex flex-col justify-between"
                style={{ backgroundColor: d.accent, borderColor: d.color }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold" style={{ color: d.color }}>
                    {d.label}
                  </span>
                  <span className="rounded bg-white/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                    Uang Edukasi
                  </span>
                </div>
                <div className="my-2 text-center text-lg font-black text-slate-900">{qty}×</div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => adjustBillCount(d.value, -1)}
                    disabled={qty === 0}
                    className="h-8 rounded-lg bg-white border border-slate-300 font-bold disabled:opacity-35 cursor-pointer"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustBillCount(d.value, 1)}
                    className="h-8 rounded-lg text-white font-bold cursor-pointer"
                    style={{ backgroundColor: d.color }}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
