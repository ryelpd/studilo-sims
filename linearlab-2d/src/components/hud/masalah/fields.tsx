import React, { useEffect, useState } from 'react';
import { formatNum } from '../../../math/fraction';
import { parseNum } from '../../../math/scenarios';
import type { FieldStatus } from '../../../math/scenarios';

/** Typed-text input for an SPLDV coefficient, coloured by its check status. */
export const CoefField: React.FC<{
  value: string;
  status: FieldStatus | null;
  onChange: (v: string) => void;
  ariaLabel: string;
  width?: string;
  placeholder?: string;
}> = ({ value, status, onChange, ariaLabel, width = 'w-14', placeholder = '?' }) => {
  const tone =
    status === 'ok'
      ? 'border-green-400 bg-green-50 text-green-800 ring-green-100'
      : status === 'bad'
        ? 'border-red-400 bg-red-50 text-red-700 ring-red-100'
        : 'border-slate-200 bg-white text-slate-800 ring-sky-100';
  return (
    <input
      aria-label={ariaLabel}
      inputMode="decimal"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`${width} rounded-lg border px-1.5 py-1 text-center text-sm font-bold tabular-nums outline-none placeholder:text-slate-300 focus:ring-2 ${tone}`}
    />
  );
};

/** Story-number input (accepts "19.000", "1,5", "2/3"); commits on blur / Enter. */
export const StoryInput: React.FC<{
  value: number;
  onChange: (v: number) => void;
  ariaLabel: string;
  width?: string;
  prefix?: string;
}> = ({ value, onChange, ariaLabel, width = 'w-16', prefix }) => {
  const show = (v: number) => formatNum(v, 4);
  const [text, setText] = useState(show(value));
  useEffect(() => setText(show(value)), [value]);
  const commit = () => {
    const v = parseNum(text);
    if (v !== null) onChange(v);
    else setText(show(value));
  };
  return (
    <span className="inline-flex items-center rounded-lg border border-slate-200 bg-white focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-100">
      {prefix && <span className="pl-1.5 text-[11px] font-semibold text-slate-400">{prefix}</span>}
      <input
        aria-label={ariaLabel}
        inputMode="decimal"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
        className={`${width} rounded-lg bg-transparent px-1.5 py-1 text-right text-[13px] font-semibold tabular-nums text-slate-800 outline-none`}
      />
    </span>
  );
};
