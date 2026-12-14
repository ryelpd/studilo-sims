import React from 'react';
import { COLORS, sampleSpace, stageNames, stages, type DeviceCfg, type Outcome, type Part } from '../../math/devices';
import type { SampleView } from '../../store/uiStore';

/* ============================================================================
 * The sample space S of the active device in three synchronised views:
 * Himpunan (S = {…}), Tabel silang (stage 1 × remaining stages) and Diagram
 * Pohon. Sample points can be marked (event A / B colours), flashed (the
 * last outcome) and clicked. Drawn in world units in the box (x, y, w, h);
 * a big tree may grow taller than h (the stage pans/zooms).
 * ========================================================================== */

export interface MarkStyle {
  fill: string;
  stroke: string;
  text?: string;
  /** optional second colour drawn as a diagonal half (A ∩ B) */
  fill2?: string;
}

export interface SampleSpaceViewProps {
  cfg: DeviceCfg;
  view: SampleView;
  x: number;
  y: number;
  w: number;
  h: number;
  mark?: (o: Outcome) => MarkStyle | null | undefined;
  flashId?: string | null;
  onPick?: (o: Outcome) => void;
  /** hover tooltip text of a sample point */
  title?: (o: Outcome) => string | undefined;
}

const BASE: MarkStyle = { fill: '#ffffff', stroke: '#cbd5e1', text: '#0f172a' };

/** Text colour of a part (spinner / marble colour), else slate. */
const partColor = (p: Part) => (p.color ? COLORS[p.color].hex : '#334155');

function chipW(label: string, fs: number) {
  return Math.max(fs * 1.9, label.length * fs * 0.58 + fs * 1.1);
}

const Chip: React.FC<{
  o: Outcome;
  x: number;
  y: number;
  w: number;
  h: number;
  fs: number;
  style: MarkStyle;
  flash: boolean;
  onPick?: (o: Outcome) => void;
  rx?: number;
  text?: string;
  title?: (o: Outcome) => string | undefined;
}> = ({ o, x, y, w, h, fs, style, flash, onPick, rx, text, title }) => {
  const clipId = `half-${o.id.replace(/[^a-z0-9]/gi, '_')}-${Math.round(x)}-${Math.round(y)}`;
  return (
    <g
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onPick ? () => onPick(o) : undefined}
      style={{ cursor: onPick ? 'pointer' : 'default' }}
    >
      {title?.(o) && <title>{title(o)}</title>}
      {flash && <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx={(rx ?? h / 2) + 6} fill="none" stroke="#f59e0b" strokeWidth={5} className="animate-pulse" />}
      <rect x={x} y={y} width={w} height={h} rx={rx ?? h / 2} fill={style.fill} stroke={style.stroke} strokeWidth={2.5} />
      {style.fill2 && (
        <>
          <clipPath id={clipId}>
            <path d={`M ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`} />
          </clipPath>
          <rect x={x} y={y} width={w} height={h} rx={rx ?? h / 2} fill={style.fill2} clipPath={`url(#${clipId})`} />
        </>
      )}
      <text x={x + w / 2} y={y + h / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fontWeight={700} fill={style.text ?? '#0f172a'}>
        {text ?? o.label}
      </text>
    </g>
  );
};

/* -------------------------------------------------------------- himpunan --- */

const SetView: React.FC<SampleSpaceViewProps & { S: Outcome[] }> = ({ S, x, y, w, h, mark, flashId, onPick, title }) => {
  let fs = S.length > 60 ? 18 : S.length > 24 ? 22 : 26;
  const layout = (f: number) => {
    const ch = f * 1.8;
    const gap = f * 0.45;
    const left = x + f * 2.6;
    const right = x + w - f * 1.6;
    let cx = left;
    let cy = y;
    const pos: Array<[number, number, number]> = [];
    for (const o of S) {
      const cw = chipW(o.label, f);
      if (cx + cw > right && cx > left) {
        cx = left;
        cy += ch + gap;
      }
      pos.push([cx, cy, cw]);
      cx += cw + gap;
    }
    return { pos, ch, height: cy + ch - y, left };
  };
  let L = layout(fs);
  while (L.height > h && fs > 12) {
    fs -= 1;
    L = layout(fs);
  }
  const braceFs = Math.min(L.height * 1.05, 200);
  return (
    <g>
      <text x={x} y={y + L.ch / 2} dominantBaseline="middle" fontSize={fs * 1.3} fontWeight={800} fill="#0f172a" fontStyle="italic">
        S
      </text>
      <text x={x + fs * 1.05} y={y + L.ch / 2} dominantBaseline="middle" fontSize={fs * 1.3} fontWeight={700} fill="#0f172a">
        =
      </text>
      <text x={L.left - fs * 0.95} y={y + L.height / 2} dominantBaseline="middle" fontSize={braceFs} fontWeight={300} fill="#64748b" transform={`scale(1 1)`}>
        {'{'}
      </text>
      {S.map((o, i) => {
        const [cx, cy, cw] = L.pos[i];
        return <Chip key={o.id} o={o} x={cx} y={cy} w={cw} h={L.ch} fs={fs} style={mark?.(o) ?? BASE} flash={flashId === o.id} onPick={onPick} title={title} />;
      })}
      {(() => {
        const last = L.pos[L.pos.length - 1];
        return last ? (
          <text x={last[0] + last[2] + fs * 0.35} y={y + L.height / 2} dominantBaseline="middle" fontSize={braceFs} fontWeight={300} fill="#64748b">
            {'}'}
          </text>
        ) : null;
      })()}
    </g>
  );
};

/* ----------------------------------------------------------------- tabel --- */

function cartesian(lists: Part[][]): Part[][] {
  return lists.reduce<Part[][]>((acc, l) => acc.flatMap((p) => l.map((q) => [...p, q])), [[]]);
}

const TableView: React.FC<SampleSpaceViewProps & { S: Outcome[] }> = ({ cfg, S, x, y, w, h, mark, flashId, onPick, title }) => {
  const st = stages(cfg);
  const names = stageNames(cfg);
  const byId = new Map(S.map((o) => [o.id, o]));
  const rows: Part[][] = st.length === 1 ? [[]] : st[0].map((p) => [p]);
  const cols: Part[][] = st.length === 1 ? st[0].map((p) => [p]) : cartesian(st.slice(1));
  const headW = st.length === 1 ? Math.min(160, w * 0.16) : Math.min(140, w * 0.12);
  const headH = 56;
  const cw = (w - headW) / cols.length;
  const chH = Math.min(70, Math.max(30, (h - headH) / Math.max(1, rows.length)));
  const sample = S[0]?.label ?? '';
  const fs = Math.max(11, Math.min(24, chH * 0.42, (cw - 8) / (sample.length * 0.6 + 0.4)));
  const hfs = Math.min(24, Math.max(13, cw * 0.32));
  return (
    <g>
      {/* corner */}
      <rect x={x} y={y} width={headW} height={headH} fill="#eef2ff" stroke="#c7d2fe" strokeWidth={2} />
      {st.length > 1 ? (
        <>
          <line x1={x} y1={y} x2={x + headW} y2={y + headH} stroke="#c7d2fe" strokeWidth={2} />
          <text x={x + 8} y={y + headH - 10} fontSize={15} fontWeight={700} fill="#4338ca">
            {names[0]}
          </text>
          <text x={x + headW - 8} y={y + 20} textAnchor="end" fontSize={15} fontWeight={700} fill="#4338ca">
            {names.slice(1).join(' & ')}
          </text>
        </>
      ) : (
        <text x={x + headW / 2} y={y + headH / 2} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={700} fill="#4338ca">
          {names[0]}
        </text>
      )}
      {/* column headers */}
      {cols.map((c, j) => (
        <g key={j}>
          <rect x={x + headW + j * cw} y={y} width={cw} height={headH} fill="#eef2ff" stroke="#c7d2fe" strokeWidth={2} />
          <text x={x + headW + j * cw + cw / 2} y={y + headH / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={hfs} fontWeight={800} fill={c.length === 1 ? partColor(c[0]) : '#334155'}>
            {c.map((p) => p.label).join(',')}
          </text>
        </g>
      ))}
      {rows.map((r, i) => {
        const ry = y + headH + i * chH;
        return (
          <g key={i}>
            {st.length > 1 && (
              <>
                <rect x={x} y={ry} width={headW} height={chH} fill="#eef2ff" stroke="#c7d2fe" strokeWidth={2} />
                <text x={x + headW / 2} y={ry + chH / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(24, chH * 0.5)} fontWeight={800} fill={partColor(r[0])}>
                  {r[0].label}
                </text>
              </>
            )}
            {st.length === 1 && (
              <>
                <rect x={x} y={ry} width={headW} height={chH} fill="#f8fafc" stroke="#e2e8f0" strokeWidth={2} />
                <text x={x + headW / 2} y={ry + chH / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={16} fontWeight={700} fill="#64748b">
                  Titik sampel
                </text>
              </>
            )}
            {cols.map((c, j) => {
              const parts = [...r, ...c];
              const id = parts.map((p) => String(p.v)).join('|');
              const o = byId.get(id);
              const cx = x + headW + j * cw;
              if (!o)
                return (
                  <g key={j}>
                    <rect x={cx} y={ry} width={cw} height={chH} fill="#f1f5f9" stroke="#e2e8f0" strokeWidth={2} />
                    <line x1={cx + cw * 0.3} y1={ry + chH / 2} x2={cx + cw * 0.7} y2={ry + chH / 2} stroke="#cbd5e1" strokeWidth={3} />
                  </g>
                );
              const style = mark?.(o) ?? BASE;
              return (
                <g key={j}>
                  <rect x={cx} y={ry} width={cw} height={chH} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} />
                  <Chip o={o} x={cx + 4} y={ry + 4} w={cw - 8} h={chH - 8} fs={fs} style={style} flash={flashId === o.id} onPick={onPick} title={title} rx={10} />
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
};

/* ----------------------------------------------------------------- pohon --- */

interface TNode {
  part: Part | null;
  children: TNode[];
  leaf?: Outcome;
  y: number;
}

function buildTree(S: Outcome[]): TNode {
  const root: TNode = { part: null, children: [], y: 0 };
  for (const o of S) {
    let node = root;
    o.parts.forEach((p, k) => {
      let ch = node.children.find((c) => c.part!.v === p.v);
      if (!ch) {
        ch = { part: p, children: [], y: 0 };
        node.children.push(ch);
      }
      if (k === o.parts.length - 1) ch.leaf = o;
      node = ch;
    });
  }
  return root;
}

/** Number of side-by-side panels a tree is split into (by first-stage branch). */
function treePanels(nLeaves: number, firstBranches: number) {
  if (firstBranches < 2 || nLeaves <= 24) return 1;
  return Math.min(firstBranches, nLeaves <= 64 ? 2 : 3);
}

const TreeView: React.FC<SampleSpaceViewProps & { S: Outcome[] }> = ({ cfg, S, x, y, w, h, mark, flashId, onPick, title }) => {
  const names = stageNames(cfg);
  const levels = names.length;
  const root = buildTree(S);
  const panels = treePanels(S.length, root.children.length);
  const per = Math.ceil(root.children.length / panels);
  const groups = Array.from({ length: panels }, (_, i) => root.children.slice(i * per, (i + 1) * per));
  const maxLeaves = Math.max(...groups.map((g) => g.reduce((n, c) => n + countLeaves(c), 0)));
  const gap = Math.max(18, Math.min(64, (h - 40) / Math.max(1, maxLeaves)));
  const pw = w / panels;
  const outW = Math.min(200, pw * 0.3);
  const colW = (pw - outW - 60) / levels;
  const nodeFs = Math.max(12, Math.min(24, gap * 0.62));
  const els: React.ReactNode[] = [];

  groups.forEach((kids, gi) => {
    const px = x + gi * pw;
    let li = 0;
    const place = (n: TNode): number => {
      if (n.children.length === 0) {
        n.y = y + 40 + li * gap + gap / 2;
        li++;
        return n.y;
      }
      const ys = n.children.map(place);
      n.y = (ys[0] + ys[ys.length - 1]) / 2;
      return n.y;
    };
    const sub: TNode = { part: null, children: kids, y: 0 };
    place(sub);
    const walk = (n: TNode, depth: number) => {
      const nx = px + 26 + depth * colW;
      n.children.forEach((c) => {
        const cx = px + 26 + (depth + 1) * colW;
        els.push(<line key={`l-${gi}-${depth}-${n.y}-${c.y}`} x1={nx + (depth === 0 ? 22 : nodeFs * 0.9)} y1={n.y} x2={cx - nodeFs * 0.9} y2={c.y} stroke="#94a3b8" strokeWidth={2} />);
        walk(c, depth + 1);
      });
      if (depth === 0) {
        els.push(
          <g key={`root-${gi}`}>
            <circle cx={nx} cy={n.y} r={22} fill="#0f172a" />
            <text x={nx} y={n.y + 1} textAnchor="middle" dominantBaseline="middle" fontSize={13} fontWeight={700} fill="#ffffff">
              Mulai
            </text>
          </g>,
        );
        return;
      }
      const p = n.part!;
      els.push(
        <g key={`n-${gi}-${depth}-${n.y}`}>
          <circle cx={nx} cy={n.y} r={nodeFs * 0.9} fill="#ffffff" stroke={p.color ? COLORS[p.color].hex : '#6366f1'} strokeWidth={3} />
          <text x={nx} y={n.y + 1} textAnchor="middle" dominantBaseline="middle" fontSize={nodeFs * (p.label.length > 2 ? 0.62 : 0.8)} fontWeight={800} fill={partColor(p)}>
            {p.label}
          </text>
        </g>,
      );
      if (n.leaf) {
        const o = n.leaf;
        const lx = px + pw - outW - 10;
        const lh = Math.min(44, gap - 5);
        els.push(
          <g key={`leaf-${o.id}`}>
            <line x1={nx + nodeFs * 0.9} y1={n.y} x2={lx - 6} y2={n.y} stroke="#e2e8f0" strokeWidth={2} strokeDasharray="4 5" />
            <Chip o={o} x={lx} y={n.y - lh / 2} w={outW} h={lh} fs={Math.min(22, lh * 0.6)} style={mark?.(o) ?? BASE} flash={flashId === o.id} onPick={onPick} title={title} rx={10} />
          </g>,
        );
      }
    };
    walk(sub, 0);
    const narrow = colW < 130;
    names.forEach((nm, i) =>
      els.push(
        <text key={`h-${gi}-${nm}`} x={px + 26 + (i + 1) * colW} y={y + 14} textAnchor="middle" fontSize={narrow ? 15 : 17} fontWeight={800} fill="#4338ca">
          {narrow ? nm.replace('Ambil ke-', 'Ke-').replace('Dadu ', 'D').replace('Koin ', 'K') : nm}
        </text>,
      ),
    );
    els.push(
      <text key={`ht-${gi}`} x={px + pw - outW / 2 - 10} y={y + 14} textAnchor="middle" fontSize={17} fontWeight={800} fill="#4338ca">
        {narrow ? 'Hasil' : 'Titik sampel'}
      </text>,
    );
    if (gi > 0) els.push(<line key={`sep-${gi}`} x1={px - 4} y1={y + 30} x2={px - 4} y2={y + h - 10} stroke="#e2e8f0" strokeWidth={2} strokeDasharray="6 8" />);
  });
  return <g>{els}</g>;
};

function countLeaves(n: TNode): number {
  return n.children.length === 0 ? 1 : n.children.reduce((s, c) => s + countLeaves(c), 0);
}

export const SampleSpaceView: React.FC<SampleSpaceViewProps> = (props) => {
  const S = sampleSpace(props.cfg);
  if (S.length === 0)
    return (
      <text x={props.x + props.w / 2} y={props.y + 60} textAnchor="middle" fontSize={24} fontWeight={700} fill="#94a3b8">
        Ruang sampel kosong — tambahkan isi percobaan.
      </text>
    );
  if (props.view === 'himpunan') return <SetView {...props} S={S} />;
  if (props.view === 'pohon') return <TreeView {...props} S={S} />;
  return <TableView {...props} S={S} />;
};

