import React from 'react';
import { PLACE } from '../../../math/bilangan';
import { digitsWithPlace, parseStory } from '../../../math/masalah';
import { useUi } from '../../../store/uiStore';

/** A number in the HUD with each digit in its place colour. */
export const ColorNum: React.FC<{ n: number; className?: string }> = ({ n, className = '' }) => {
  const on = useUi((s) => s.colorCode);
  return (
    <span className={`font-extrabold tabular-nums ${className}`}>
      {digitsWithPlace(n).map((d, i) => (
        <React.Fragment key={i}>
          {n >= 1000 && i === 1 && <span style={{ color: on ? PLACE.ribuan.color : undefined }}>.</span>}
          <span style={{ color: on ? PLACE[d.place].color : undefined }}>{d.d}</span>
        </React.Fragment>
      ))}
    </span>
  );
};

/** Story text: numbers highlighted (place colours on a soft marker), labels in bold. */
export const StoryText: React.FC<{ src: string; className?: string }> = ({ src, className = '' }) => (
  <p className={`text-[15px] leading-[1.7] text-slate-800 ${className}`}>
    {parseStory(src).map((t, i) =>
      t.t === 'text' ? (
        <React.Fragment key={i}>{t.s}</React.Fragment>
      ) : t.t === 'em' ? (
        <b key={i} className="font-bold text-slate-900">
          {t.s}
        </b>
      ) : (
        <span key={i} className="rounded-md bg-amber-100/80 px-1 py-0.5 text-[16px]">
          <ColorNum n={t.n} />
        </span>
      ),
    )}
  </p>
);
