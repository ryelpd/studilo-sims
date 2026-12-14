import React, { useMemo, useRef, useState } from 'react';
import { Atom } from '../../../chem/Molecule';
import { ELEMENTS, type El } from '../../../chem/elements';
import { useFrame } from '../../canvas/Stage';
import type { Compound } from '../../../data/senyawa';
import { BALL_K, buildMolecule, clamp01, easeInOut, trayLayout, type BondKind } from '../../../math/senyawa';
import { toggleExplode, toggleHighlight } from '../../../store/senyawaStore';

/* ============================================================================
 * "Bedah" view: a ball-and-stick model of the compound that splits into its
 * atoms (sorted into rows by element, so they can be counted) and rebuilds.
 * Positions are a pure function of the animation progress P ∈ [0, 1].
 * ========================================================================== */

interface Props {
  c: Compound;
  box: { x: number; y: number; w: number; h: number };
  exploded: boolean;
  hiEl: El | null;
}

const MAX_SCALE = 160;
const DURATION = 1.25;

export const Dissect: React.FC<Props> = ({ c, box, exploded, hiEl }) => {
  const mol = useMemo(() => buildMolecule(c.structure), [c]);
  const sc = useMemo(() => {
    const bw = mol.box.x1 - mol.box.x0;
    const bh = mol.box.y1 - mol.box.y0;
    return Math.min((box.w * 0.9) / bw, (box.h * 0.9) / bh, MAX_SCALE);
  }, [mol, box]);
  const rad = (el: El) => ELEMENTS[el].r * BALL_K * sc;

  const home = useMemo(() => {
    const cx = (mol.box.x0 + mol.box.x1) / 2;
    const cy = (mol.box.y0 + mol.box.y1) / 2;
    return mol.atoms.map((a) => ({ x: box.x + box.w / 2 + (a.x - cx) * sc, y: box.y + box.h / 2 + (a.y - cy) * sc }));
  }, [mol, box, sc]);
  const tray = useMemo(() => trayLayout(mol.atoms, c.order, box, rad, 120), [mol, c, box, sc]); // eslint-disable-line react-hooks/exhaustive-deps

  // animation progress
  const target = exploded ? 1 : 0;
  const [P, setP] = useState(target);
  const pRef = useRef(P);
  useFrame((dt) => {
    const cur = pRef.current;
    const next = target > cur ? Math.min(target, cur + dt / DURATION) : Math.max(target, cur - dt / DURATION);
    pRef.current = next;
    setP(next);
  }, P !== target);

  const n = mol.atoms.length;
  const mx = box.x + box.w / 2;
  const my = box.y + box.h / 2;
  const pos = home.map((h, i) => {
    const delay = (i / Math.max(1, n - 1)) * 0.3;
    const e = easeInOut(clamp01((P - delay) / 0.7));
    const t = tray.slots[i];
    const dx = h.x - mx;
    const dy = h.y - my;
    const d = Math.hypot(dx, dy) || 1;
    const bulge = Math.sin(Math.PI * e) * Math.min(60, box.h * 0.2);
    return { x: h.x + (t.x - h.x) * e + (dx / d) * bulge, y: h.y + (t.y - h.y) * e + (dy / d) * bulge };
  });
  const bondOp = 1 - clamp01(P * 3.2);
  const labelOp = clamp01((P - 0.65) / 0.35);
  const stick = Math.max(3, sc * 0.13);

  const atomOrder = useMemo(() => mol.atoms.map((_, i) => i).sort((a, b) => ELEMENTS[mol.atoms[b].el].r - ELEMENTS[mol.atoms[a].el].r), [mol]);

  return (
    <g>
      {/* bonds */}
      {bondOp > 0.01 && (
        <g opacity={bondOp} pointerEvents="none">
          {mol.bonds.map(([a, b, kind], i) => (
            <Bond key={i} a={pos[a]} b={pos[b]} kind={kind} w={stick} dim={!!hiEl && mol.atoms[a].el !== hiEl && mol.atoms[b].el !== hiEl} />
          ))}
        </g>
      )}
      {/* atoms */}
      {atomOrder.map((i) => {
        const a = mol.atoms[i];
        const dim = hiEl && a.el !== hiEl;
        return (
          <g key={i} onClick={() => toggleHighlight(a.el)} style={{ cursor: 'pointer' }}>
            <title>{`${ELEMENTS[a.el].name} (${a.el}) — klik untuk menyorot`}</title>
            <Atom el={a.el} x={pos[i].x} y={pos[i].y} r={rad(a.el)} label charge={a.charge} opacity={dim ? 0.22 : 1} />
          </g>
        );
      })}
      {/* tray labels */}
      {labelOp > 0.01 && (
        <g opacity={labelOp} pointerEvents="none">
          {tray.rows.map((r) => (
            <text key={r.el} x={r.lx - 8} y={r.ly + 9} fontSize={26} fontWeight={800} fill={r.el === 'H' ? '#334155' : ELEMENTS[r.el].dark} textAnchor="end">
              {r.count} × {r.el}
            </text>
          ))}
        </g>
      )}
      {/* explode / assemble button (also in the dock) */}
      <g onClick={toggleExplode} style={{ cursor: 'pointer' }} role="button">
        <title>{exploded ? 'Rakit kembali atom-atomnya' : 'Urai molekul menjadi atom-atomnya'}</title>
        <rect x={box.x + box.w - 176} y={box.y - 44} width={176} height={40} rx={21} fill={exploded ? '#0f172a' : '#ffffff'} stroke="#0f172a" strokeWidth={2} filter="url(#soft-shadow)" />
        <text x={box.x + box.w - 88} y={box.y - 17} fontSize={20} fontWeight={800} fill={exploded ? '#ffffff' : '#0f172a'} textAnchor="middle" pointerEvents="none">
          {exploded ? '⟲ Rakit' : '✂ Urai atom'}
        </text>
      </g>
    </g>
  );
};

const Bond: React.FC<{ a: { x: number; y: number }; b: { x: number; y: number }; kind: BondKind; w: number; dim: boolean }> = ({ a, b, kind, w, dim }) => {
  const op = dim ? 0.25 : 1;
  if (kind === 'ion') {
    return (
      <g opacity={op}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#64748b" strokeWidth={w * 0.6} strokeDasharray={`${w * 1.2} ${w * 1.1}`} strokeLinecap="round" />
      </g>
    );
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = (-dy / d) * w * 0.85;
  const ny = (dx / d) * w * 0.85;
  const offs = kind === 2 ? [-1, 1] : [0];
  return (
    <g opacity={op}>
      {offs.map((o) => (
        <g key={o}>
          <line x1={a.x + nx * o} y1={a.y + ny * o} x2={b.x + nx * o} y2={b.y + ny * o} stroke="#475569" strokeWidth={kind === 2 ? w * 0.85 : w} strokeLinecap="round" />
          <line x1={a.x + nx * o} y1={a.y + ny * o} x2={b.x + nx * o} y2={b.y + ny * o} stroke="#cbd5e1" strokeWidth={(kind === 2 ? w * 0.85 : w) * 0.4} strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
};
