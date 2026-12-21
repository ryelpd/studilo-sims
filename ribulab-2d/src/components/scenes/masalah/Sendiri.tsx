import React from 'react';
import { PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { usePlaceColor } from '../../kit/cards';
import { formatNumber } from '../../../math/bilangan';
import { digitsWithPlace, neighbourSigns, parseStory, storyPlain } from '../../../math/masalah';
import { setFocus, useMasalah } from '../../../store/masalahStore';
import { focusItem, markNumbers } from './data';
import { HAND, MAIN, NumberTag, SignBadge } from './common';

/* ============================================================================
 * "Buat Masalah Sendiri": the child's own story written on lined paper (its
 * numbers highlighted in place colours) and up to four number tags with live
 * comparison signs. Everything is edited in the inspector (Langkah 1).
 * ========================================================================== */

export const SendiriScene: React.FC = () => {
  const custom = useMasalah((s) => s.custom);
  const focus = useMasalah((s) => focusItem(s)?.id);
  const items = custom.items;
  const n = Math.max(1, items.length);
  const gap = 56;
  const tagW = Math.min(250, (MAIN.w - gap * (n - 1)) / n);
  const total = tagW * n + gap * (n - 1);
  const x0 = MAIN.x + (MAIN.w - total) / 2;
  const signs = neighbourSigns(items.map((i) => i.value));
  const src = markNumbers(custom.story);
  const lines = Math.min(5, Math.max(1, Math.ceil(storyPlain(src).length / Math.floor((MAIN.w - 110) / (29 * 0.47)))));
  const cardH = 118 + lines * 40;
  const tagY = 34 + cardH + 56;
  return (
    <g>
      <PaperSlip x={MAIN.x} y={34} w={MAIN.w} h={cardH} kind="plain" tape={TAPES.ungu} seed={71} tilt={-0.4} />
      <text x={MAIN.x + 70} y={74} dominantBaseline="middle" fontSize={32} fontWeight={700} fill="#222120" style={{ fontFamily: HAND }}>
        Masalah Bilanganku
      </text>
      <RichStory x={MAIN.x + 70} y={128} w={MAIN.w - 110} src={src} size={29} lineH={40} maxLines={5} />

      {items.map((it, i) => (
        <NumberTag key={i} x={x0 + i * (tagW + gap)} y={tagY} w={tagW} h={124} label={it.label || `Bilangan ${i + 1}`} n={it.value} selected={focus === `c${i}`} seed={i + 21} onClick={() => setFocus(`c${i}`)} />
      ))}
      {signs.map((op, i) => (
        <SignBadge key={i} cx={x0 + (i + 1) * tagW + i * gap + gap / 2} cy={tagY + 62} op={op} r={25} />
      ))}
      <Pencil x={MAIN.x + MAIN.w / 2} y={tagY + 176} anchor="middle" size={25} color="#5b5854">
        Ubah cerita dan bilangannya di Langkah 1 (paling banyak 4 bilangan).
      </Pencil>
    </g>
  );
};

/** Story text with numbers in place colours and [[labels]] in bold, wrapped onto the paper lines. */
export const RichStory: React.FC<{ x: number; y: number; w: number; src: string; size: number; lineH: number; maxLines: number }> = ({ x, y, w, src, size, lineH, maxLines }) => {
  const color = usePlaceColor();
  // words made of styled pieces ("Rp" + 750 stays one word; spaces split words)
  type Piece = { s: string; kind: 'text' | 'em' | 'num'; n?: number };
  const words: Piece[][] = [];
  let cur: Piece[] = [];
  for (const t of parseStory(src)) {
    if (t.t === 'num') {
      cur.push({ s: formatNumber(t.n), kind: 'num', n: t.n });
      continue;
    }
    for (const part of t.s.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (cur.length) words.push(cur);
        cur = [];
      } else cur.push({ s: part, kind: t.t === 'em' ? 'em' : 'text' });
    }
  }
  if (cur.length) words.push(cur);
  const lines: Piece[][][] = [[]];
  let len = 0;
  const maxChars = Math.floor(w / (size * 0.47));
  for (const wd of words) {
    const wl = wd.reduce((a, p) => a + p.s.length, 0);
    if (len + wl + (len ? 1 : 0) > maxChars && len > 0) {
      lines.push([]);
      len = 0;
    }
    lines[lines.length - 1].push(wd);
    len += wl + 1;
  }
  return (
    <g pointerEvents="none">
      {lines.slice(0, maxLines).map((ln, li) => (
        <text key={li} x={x} y={y + li * lineH} dominantBaseline="middle" fontSize={size} fill="#2a2926" style={{ fontFamily: HAND }}>
          {ln.map((wd, k) => (
            <tspan key={k}>
              {k > 0 ? ' ' : ''}
              {wd.map((p, j) =>
                p.kind === 'num' && p.n !== undefined ? (
                  digitsWithPlace(p.n).map((d, q) => (
                    <tspan key={`${j}-${q}`} fill={color(d.place)} fontFamily="var(--font-sans)" fontWeight={800}>
                      {p.n! >= 1000 && q === 1 ? '.' : ''}
                      {d.d}
                    </tspan>
                  ))
                ) : (
                  <tspan key={j} fontWeight={p.kind === 'em' ? 700 : 400}>
                    {p.s}
                  </tspan>
                ),
              )}
            </tspan>
          ))}
        </text>
      ))}
    </g>
  );
};
