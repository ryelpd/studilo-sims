import React from 'react';
import { RotateCcw } from 'lucide-react';
import { useDiskExchange } from './useDiskExchange';
import { buildAddTrace, buildDivTrace, buildMulTrace, buildSubTrace } from '../../engine/operationTrace';
import { formatIdNumber as fmt } from '../../engine/terbilang';
import { useJuta } from '../../store/JutaContext';
import { PLACE_COLUMNS } from '../../types/numberLab';

const digits = (value: number) => String(value).padStart(7, '0').split('').map(Number);

export const OperationsCanvas: React.FC = () => {
  const { opType, opA, opB, revealedSteps, showDiskMode } = useJuta();
  // Changing the problem or step cancels any unfinished exchange.
  return (
    <div className="lab-canvas">
      <Worksheet key={[opType, opA, opB, revealedSteps, showDiskMode].join('-')} />
    </div>
  );
};

function Worksheet() {
  const { opType, opA, opB, revealedSteps, showDiskMode } = useJuta();
  const trace = opType === 'add' ? buildAddTrace(opA, opB)
    : opType === 'sub' ? buildSubTrace(opA, opB)
    : opType === 'mul' ? buildMulTrace(opA, opB) : buildDivTrace(opA, opB);
  const step = trace.steps[revealedSteps - 1];
  const done = revealedSteps === trace.steps.length;
  const sign = { add: '+', sub: '−', mul: '×', div: '÷' }[opType];
  const [a, b] = 'dividend' in trace ? [trace.dividend, trace.divisor] : [trace.a, trace.b];
  const answer = 'quotient' in trace ? fmt(trace.quotient) + (trace.remainder ? ' sisa ' + trace.remainder : '') : fmt(trace.result);
  const active = step.highlightCol ?? 0;
  const top = digits(a);
  const bottom = digits(b);
  const add = opType === 'add';
  const start = showDiskMode ? step.exchangeFrom : undefined;
  const motion = useDiskExchange(start, active, add);
  const { playing, from, to, departed, flying, landed } = motion;
  const adjusted = [...(step.topDigits ?? top)];
  if (playing && !add && start !== undefined) {
    // Reconstruct the current hop from the previous column's completed step.
    const before = trace.steps[revealedSteps - 2]?.topDigits ?? top;
    for (let i = from; i <= active; i++) adjusted[i] = before[i];
    if (from > start) adjusted[from] += 10;
    if (departed) adjusted[from]--;
    if (landed) adjusted[to] += 10;
  }
  const result = digits('result' in trace ? trace.result : 0);
  const notes = top.map((d, i) => {
    if ('carries' in trace && i >= active - 1 && trace.carries[i] && !(playing && i === to && !landed)) return '+1';
    return adjusted[i] !== d ? String(adjusted[i]) : '';
  });

  function diskCount(i: number) {
    if (!('carries' in trace)) return adjusted[i];
    if (i > active) return result[i];
    if (i === active) return playing && !departed ? result[i] + 10 : result[i];
    return top[i] + (notes[i] ? 1 : 0);
  }

  const source = PLACE_COLUMNS[from];
  const target = PLACE_COLUMNS[to];
  const exchange = start === undefined ? '' : add
    ? '10 ' + source.label.toLowerCase() + ' jadi 1 ' + target.label.toLowerCase()
    : '1 ' + source.label.toLowerCase() + ' jadi 10 ' + target.label.toLowerCase();

  return (
    <section className="workbook" data-operation={opType}>
      <span className="paper-tape" />
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2>{fmt(a)} {sign} {fmt(b)} = <span className="text-emerald-700">{done && !playing ? answer : '?'}</span></h2>
        <span className="text-xs font-bold text-sky-800">Langkah {revealedSteps} / {trace.steps.length}</span>
      </header>
      {(a !== opA || b !== opB) && <p className="text-sm text-amber-900">Bilangan disesuaikan agar hasil antara 0 dan 1.000.000 dan pembagi maksimal 99.</p>}
      {'grid' in trace ? (
        <div className="overflow-x-auto">
          <table className="area-model">
            <caption>Model luas</caption>
            <thead><tr><th>×</th>{trace.partsA.map(n => <th key={n}>{fmt(n)}</th>)}<th>Jumlah</th></tr></thead>
            <tbody>{trace.grid.map((row, r) => (
              <tr key={r} aria-current={r === revealedSteps - 1}>
                <th>{fmt(trace.partsB[r])}</th>
                {row.map(cell => <td key={cell.partA}>{r < revealedSteps ? fmt(cell.product) : '·'}</td>)}
                <td>{r < revealedSteps ? fmt(trace.partsB[r] * a) : '·'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : 'rows' in trace ? (
        <div className="division paper-grid">
          <div className="porogapit">
            <strong>{trace.rows.map((row, i) => i < revealedSteps ? row.quotientDigit : '·')}</strong>
            <div>{b} <span>{a}</span></div>
            {trace.rows.slice(0, revealedSteps).map((row, i) => (
              <div key={i} aria-current={i === revealedSteps - 1} style={{paddingRight: (trace.rows.length - i - 1) + 'ch'}}>
                {i > 0 && <div>{row.partialDividend}</div>}
                <span className="inline-block border-b">−{row.product}</span>
                {i === revealedSteps - 1 && <div className="text-emerald-700">{row.remainder}</div>}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="column-work">
          <div>
            <div className="flex items-baseline justify-between gap-1">
              <h3>Nilai tempat</h3>
              {start !== undefined && (
                <button type="button" disabled={playing} onClick={motion.replay}
                  className="flex items-center gap-1 text-xs font-bold text-sky-800 cursor-pointer disabled:opacity-60">
                  <RotateCcw size={13} /> Putar ulang
                </button>
              )}
            </div>
            <div className="places" data-reduced={motion.reduced}>
              {PLACE_COLUMNS.map((col, i) => (
                <div key={col.key} aria-current={active === i} data-exchange={playing ? i === from ? "source" : i === to ? "target" : undefined : undefined} title={col.label}
                  style={{background: col.bgSoft, borderColor: col.border, color: col.text}}>
                  <small>{col.shortLabel}</small>
                  <em>{notes[i]}</em>
                  <span className={adjusted[i] !== top[i] ? 'line-through opacity-60' : ''}>{top[i]}</span>
                  {showDiskMode && (
                    <div className="disk-tray" aria-hidden="true">
                      <div className="counters" data-group={playing && add && i === from && !departed}>
                        {Array.from({ length: diskCount(i) }, (_, n) => {
                          const fresh = landed && i === to && n >= diskCount(i) - (add ? 1 : 10);
                          return <i key={n} className={fresh ? 'unpack' : ''}
                            style={{ background: col.color, animationDelay: fresh ? (n % 10) * 28 + 'ms' : undefined }} />;
                        })}
                      </div>
                      {flying && i === from && (
                        <div className="disk-flight" data-direction={add ? 'left' : 'right'}>
                          <span style={{ backgroundColor: col.color }}>{add ? 10 : 1}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <span className="text-sm">{sign} {bottom[i]}</span>
                  <strong>{i > active || (i === active && !playing) ? result[i] : '·'}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col">
            <h3>Hitung bersusun</h3>
            <div className="vertical-sum paper-grid">
              <b>{sign}</b>
              {PLACE_COLUMNS.map((col, i) => (
                <div key={col.key} aria-current={active === i}>
                  <em>{notes[i]}</em>
                  <span className={adjusted[i] !== top[i] ? 'line-through opacity-60' : ''}>{a >= col.unitValue || i === 6 ? top[i] : ''}</span>
                  <span>{b >= col.unitValue || i === 6 ? bottom[i] : ''}</span>
                  <strong>{i < active || (i === active && playing) ? '·' : trace.result >= col.unitValue || i === 6 ? result[i] : ''}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <footer aria-live="polite" key={opType + revealedSteps}>
        <b>{playing ? (add ? 'Simpan ke kiri' : 'Pinjam ke kanan') : step.title}</b>
        <div>{playing ? exchange : step.detail}</div>
      </footer>
    </section>
  );
};
