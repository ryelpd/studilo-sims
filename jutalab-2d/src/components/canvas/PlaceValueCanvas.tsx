import React from 'react';
import { formatIdNumber, getDigitsMap, getZeroPlaceholders } from '../../engine/terbilang';
import { useJuta } from '../../store/JutaContext';
import { PLACE_COLUMNS } from '../../types/numberLab';

const ZOOM_STEPS = [100_000, 10_000, 1_000, 100, 10, 1];

export const PlaceValueCanvas: React.FC = () => {
  const {
    pvValue,
    setPvValue,
    addPlaceDisk,
    regroupFlashCol,
    showDiskMode,
    zoomStep,
    setZoomStep,
  } = useJuta();

  const digits = getDigitsMap(pvValue);
  const parts = PLACE_COLUMNS.filter(col => digits[col.key] > 0);
  const zeros = getZeroPlaceholders(pvValue);

  // Number line window around pvValue based on zoomStep
  const span = zoomStep * 10;
  const windowStart =
    zoomStep === 100_000
      ? 0
      : Math.min(1_000_000 - span, Math.max(0, Math.floor(pvValue / span) * span));
  const ticks = Array.from({ length: 11 }, (_, i) => windowStart + i * zoomStep);
  const markerPct = Math.min(100, Math.max(0, ((pvValue - windowStart) / span) * 100));

  return (
    <div className="lab-canvas">
      {/* 7-Column Place Value Counter */}
      <div className="place-sheet relative w-full max-w-5xl rounded-3xl border border-slate-200/90 bg-white/95 p-4 sm:p-5 shadow-sm">
        <span className="paper-tape" aria-hidden="true" />
        <header className="place-sum" aria-live="polite">
          <h2>{formatIdNumber(pvValue)}</h2>
          {parts.length > 0 && (
            <div>
              {parts.map((col, i) => (
                <React.Fragment key={col.key}>
                  <span>{i === 0 ? '=' : '+'}</span>
                  <b style={{ color: col.text, backgroundColor: col.bgSoft }}>
                    {parts.length === 1 ? digits[col.key] + ' × ' + formatIdNumber(col.unitValue) : formatIdNumber(digits[col.key] * col.unitValue)}
                  </b>
                </React.Fragment>
              ))}
            </div>
          )}
        </header>
        {/* Class group headers */}
        <div aria-label="Kelas bilangan" className="grid grid-cols-7 gap-1.5 sm:gap-2.5 mb-2 text-center text-[10px] font-bold uppercase tracking-wider">
          <div className="col-span-1 rounded-lg bg-purple-100 text-purple-800 py-1">Jutaan</div>
          <div className="col-span-3 rounded-lg bg-sky-100 text-sky-900 py-1">Ribuan</div>
          <div className="col-span-3 rounded-lg bg-emerald-100 text-emerald-900 py-1">Satuan</div>
        </div>

        {/* 7 Columns */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 items-stretch">
          {PLACE_COLUMNS.map((col) => {
            const d = digits[col.key];
            const isZeroHolder = zeros.includes(col.key);
            const isFlashing = regroupFlashCol === col.key;

            return (
              <div key={col.key} className="relative flex flex-col">
                <div
                  className={`flex flex-1 flex-col items-center justify-between place-column rounded-2xl border-2 p-2 transition-colors ${
                    isFlashing ? 'ring-4 ring-amber-400' : ''
                  }`}
                  style={{
                    backgroundColor: 'color-mix(in srgb, ' + col.bgSoft + ' 66%, white)',
                    borderColor: col.border,
                  }}
                >
                  <div className="text-center">
                    <div className="text-[11px] sm:text-[13px] font-bold leading-tight" style={{ color: col.text }}>
                      <span className="place-long">{col.label}</span><span className="place-short">{col.shortLabel}</span>
                    </div>
                    <div className="place-long text-[11px] font-semibold text-slate-500">
                      {formatIdNumber(col.unitValue)}
                    </div>
                  </div>

                  {/* Disks or Digit Card */}
                  <div className="place-stack my-2 flex w-full flex-col-reverse items-center justify-start">
                    {showDiskMode ? (
                      d === 0 ? (
                        <div className="my-auto text-center">
                          <span className="empty-disk" style={{borderColor: col.border}} />
                          {isZeroHolder && (
                            <div className="mt-2 rounded bg-amber-100 px-0.5 py-0.5 text-[10px] font-bold text-amber-800">
                              <span className="place-long">Tempat kosong</span><span className="place-short">Nol</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        Array.from({ length: d }, (_, k) => (
                          <div
                            key={k}
                            className="disk"
                            style={{ backgroundColor: col.color }}
                          >
                            {k === d - 1 ? formatIdNumber(col.unitValue) : ''}
                          </div>
                        ))
                      )
                    ) : (
                      <div
                        className="my-auto flex max-w-full h-16 w-14 items-center justify-center rounded-2xl border-2 bg-white text-3xl font-extrabold shadow-xs"
                        style={{ borderColor: col.color, color: col.text }}
                      >
                        {d}
                      </div>
                    )}
                  </div>


                  <div className="w-full space-y-1">
                    <div className="place-digit text-center font-hand">
                      {d}
                    </div>
                    <div className="place-controls grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => addPlaceDisk(col.key, -1)}
                        disabled={d === 0}
                        className="h-9 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                        aria-label={`Kurangi ${col.label}`}
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={() => addPlaceDisk(col.key, 1)}
                        disabled={pvValue + col.unitValue > 1_000_000}
                        className="h-9 rounded-xl text-sm font-bold text-white hover:opacity-90 disabled:opacity-35 cursor-pointer"
                        style={{ backgroundColor: col.color }}
                        aria-label={`Tambah ${col.label}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Zoomable Number Line 0..1.000.000 */}
      <div className="w-full max-w-5xl rounded-3xl border border-slate-200/90 bg-white/95 p-4 shadow-sm number-sheet">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="font-hand font-bold text-xl">Garis bilangan</h3>
            <p className="text-xs text-slate-600">Jarak tiap tanda <b>{formatIdNumber(zoomStep)}</b></p>
          </div>
          <div className="line-steps flex flex-wrap items-center gap-1">
            {ZOOM_STEPS.map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={zoomStep === st}
                aria-label={'Jarak ' + formatIdNumber(st)}
                onClick={() => setZoomStep(st)}
                className={`rounded-xl px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  zoomStep === st
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {formatIdNumber(st)}
              </button>
            ))}
          </div>
        </div>

        <div className="value-line">
          <div className="line-fill" style={{width: markerPct + '%'}} />
          <div className="line-marker" style={{left: markerPct + '%'}}>
            <span>{formatIdNumber(pvValue)}</span>
          </div>
          {ticks.map((value, i) => (
            <button key={value} type="button" style={{left: i * 10 + '%'}}
              aria-label={'Pilih ' + formatIdNumber(value)}
              aria-pressed={value === pvValue}
              onClick={() => setPvValue(value)}>
              <span>{formatIdNumber(value)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
