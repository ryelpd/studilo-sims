import { Pt, angleAt, dist, fmtDeg, fmtLen, interiorAngles, rigidFit, rigidPose, sideLengths, type RigidFit, type RigidPhase } from '../../../math/geom';
import {
  NAMES_1,
  NAMES_2,
  QuadScenario,
  applyPose,
  consistent,
  corrTarget,
  corrText,
  diagStatement,
  diagonalCheck,
  imageSideName,
  landing,
  scenarioById,
  sideImage,
  sideName,
  validCorrespondences,
  vertexPairOk,
} from '../../../math/segiEmpat';
import {
  MatchEntry,
  MatchKind,
  ScenarioProgress,
  SegiEmpatState,
  Selection,
  flash,
  getSE,
  patchProgress,
  saveProof,
  setSE,
} from '../../../store/segiEmpatStore';

/* ============================================================================
 * Modul 3B logic shared by the canvas and the inspector: element matcher
 * (tap pairs → proof table), diagonal proof summary, rigid-check state.
 * ========================================================================== */

export interface ProofRow {
  tex: string;
  reason: string;
  final?: boolean;
}

const validCache = new Map<string, number[][]>();
export function validOf(sc: QuadScenario) {
  let v = validCache.get(sc.id);
  if (!v) {
    v = validCorrespondences(sc.abcd, sc.pqrs);
    validCache.set(sc.id, v);
  }
  return v;
}

export interface MatchDerived {
  chosen: Array<number | null>;
  corr: number[] | null;
  /** ABCD side index → matched */
  sides: boolean[];
  angles: boolean[];
  nVert: number;
  nSide: number;
  nAngle: number;
  complete: boolean;
}

export function deriveMatch(log: MatchEntry[], sc: QuadScenario): MatchDerived {
  const chosen: Array<number | null> = [null, null, null, null];
  const sides = [false, false, false, false];
  const angles = [false, false, false, false];
  for (const e of log) {
    if (e.kind === 'titik') chosen[e.a] = e.b;
    else if (e.kind === 'sisi') sides[e.a] = true;
    else angles[e.a] = true;
  }
  const nVert = chosen.filter((c) => c !== null).length;
  const cands = nVert === 4 ? consistent(validOf(sc), chosen) : [];
  const corr = cands[0] ?? null;
  const nSide = sides.filter(Boolean).length;
  const nAngle = angles.filter(Boolean).length;
  return { chosen, corr, sides, angles, nVert, nSide, nAngle, complete: nVert === 4 && nSide === 4 && nAngle === 4 };
}

const deg = (pts: Pt[], i: number) => interiorAngles(pts)[i];
const vName = (fig: 0 | 1, i: number) => (fig === 0 ? NAMES_1 : NAMES_2)[i];
const elName = (fig: 0 | 1, kind: MatchKind, i: number) =>
  kind === 'titik' ? vName(fig, i) : kind === 'sudut' ? `∠${vName(fig, i)}` : sideName(fig === 0 ? NAMES_1 : NAMES_2, i);

/** "A ↔ P, B ↔ Q" on two lines (fits the narrow inspector column). */
function corrTex(verts: MatchEntry[]) {
  const items = verts.map((e) => `${NAMES_1[e.a]} \\leftrightarrow ${NAMES_2[e.b]}`);
  const lines = [items.slice(0, 2), items.slice(2)].filter((l) => l.length).map((l) => l.join(',\\ '));
  return `\\begin{array}{l}${lines.join('\\\\')}\\end{array}`;
}

/** Rows of the symbolic proof table built by the matcher. */
export function matcherRows(sc: QuadScenario, log: MatchEntry[]): ProofRow[] {
  const m = deriveMatch(log, sc);
  const rows: ProofRow[] = [];
  const verts = log.filter((e) => e.kind === 'titik');
  if (verts.length) {
    rows.push({
      tex: corrTex(verts),
      reason:
        verts.length === 4
          ? 'korespondensi titik sudut (urutan keliling & besar sudut cocok)'
          : `korespondensi titik sudut (${verts.length}/4)`,
    });
  }
  const la = sideLengths(sc.abcd);
  const aa = interiorAngles(sc.abcd);
  for (const e of log) {
    if (e.kind === 'sisi' && m.corr)
      rows.push({ tex: `${sideName(NAMES_1, e.a)} = ${imageSideName(m.corr, NAMES_2, e.a)}`, reason: `sisi bersesuaian, sama-sama ${fmtLen(la[e.a])}` });
    if (e.kind === 'sudut')
      rows.push({ tex: `\\angle ${NAMES_1[e.a]} = \\angle ${NAMES_2[e.b]}`, reason: `sudut bersesuaian, sama-sama ${fmtDeg(aa[e.a])}` });
  }
  if (m.complete && m.corr)
    rows.push({
      tex: `ABCD \\cong ${corrTarget(m.corr)}`,
      reason: 'keempat sisi bersesuaian sama panjang dan keempat sudut bersesuaian sama besar (syarat ganda)',
      final: true,
    });
  return rows;
}

/** Proof rows of the diagonal split (only the pairs with a justified criterion). */
export function diagonalRows(sc: QuadScenario, diag: ScenarioProgress['diag']): { rows: ProofRow[]; done: boolean; p0: boolean; p1: boolean } {
  const rows: ProofRow[] = [];
  const c0 = diag[0] ? diagonalCheck(sc.abcd, 0, diag[0], false) : null;
  const p0 = !!c0?.ok;
  const c1 = diag[1] ? diagonalCheck(sc.abcd, 1, diag[1], p0) : null;
  const p1 = !!c1?.ok;
  if (c0?.ok) rows.push({ tex: diagStatement(0), reason: `${diag[0]}: ${c0.lines.map((l) => l.tex.replace(/\\angle /g, '∠')).join(', ')}` });
  if (c1?.ok) rows.push({ tex: diagStatement(1), reason: `${diag[1]}: ${c1.lines.map((l) => l.tex.replace(/\\angle /g, '∠')).join(', ')}` });
  const done = p0 && p1;
  if (done)
    rows.push({
      tex: 'ABCD \\cong PQRS',
      reason: 'gabungan dua pasang segitiga kongruen yang berimpit pada diagonal AC = PR',
      final: true,
    });
  return { rows, done, p0, p1 };
}

/* ------------------------------------------------------------ the matcher */

function wrong(text: string, shake: Selection) {
  flash('bad', text, shake);
  setSE({ sel: null });
}

/** Handle a tap on a vertex / side / angle of ABCD (fig 0) or PQRS (fig 1). */
export function tapElement(fig: 0 | 1, kind: MatchKind, idx: number) {
  const s = getSE();
  const sc = scenarioById(s.scenario);
  const prog = s.progress[sc.id];
  const m = deriveMatch(prog.log, sc);
  const tapped: Selection = { fig, kind, idx };

  if (kind === 'titik' && m.nVert === 4) return;
  if (kind !== 'titik' && m.nVert < 4) {
    flash('info', 'Pasangkan keempat titik sudut dulu (A ↔ …).');
    return;
  }
  // already matched?
  const done =
    kind === 'titik'
      ? fig === 0
        ? m.chosen[idx] !== null
        : m.chosen.includes(idx)
      : kind === 'sisi'
        ? fig === 0
          ? m.sides[idx]
          : !!m.corr && m.sides.some((v, i) => v && sideImage(m.corr!, i) === idx)
        : fig === 0
          ? m.angles[idx]
          : !!m.corr && m.angles.some((v, i) => v && m.corr![i] === idx);
  if (done) {
    flash('info', `${elName(fig, kind, idx)} sudah dipasangkan.`);
    setSE({ sel: null });
    return;
  }

  const sel = s.sel;
  if (!sel || sel.kind !== kind || sel.fig === fig) {
    const same = sel && sel.fig === fig && sel.kind === kind && sel.idx === idx;
    setSE({ sel: same ? null : tapped, flash: null });
    return;
  }

  const a = fig === 0 ? idx : sel.idx;
  const b = fig === 1 ? idx : sel.idx;
  const valid = validOf(sc);
  const A = sc.abcd, B = sc.pqrs;
  let entry: MatchEntry | null = null;

  if (kind === 'titik') {
    if (vertexPairOk(valid, m.chosen, a, b)) entry = { kind, a, b };
    else {
      const da = deg(A, a), db = deg(B, b);
      if (Math.abs(da - db) > 0.5) wrong(`∠${NAMES_1[a]} = ${fmtDeg(da)} tetapi ∠${NAMES_2[b]} = ${fmtDeg(db)}: tidak mungkin bersesuaian.`, tapped);
      else
        wrong(
          `∠${NAMES_1[a]} dan ∠${NAMES_2[b]} sama besar, tetapi urutan titik di sekelilingnya tidak cocok dengan pasangan sebelumnya.`,
          tapped,
        );
      return;
    }
  } else if (kind === 'sisi') {
    const want = sideImage(m.corr!, a);
    const la = dist(A[a], A[(a + 1) % 4]), lb = dist(B[b], B[(b + 1) % 4]);
    if (b === want) entry = { kind, a, b };
    else {
      if (Math.abs(la - lb) > 0.05)
        wrong(`${sideName(NAMES_1, a)} = ${fmtLen(la)} tetapi ${sideName(NAMES_2, b)} = ${fmtLen(lb)}: tidak sama panjang.`, tapped);
      else
        wrong(
          `${sideName(NAMES_1, a)} dan ${sideName(NAMES_2, b)} sama panjang, tetapi menurut ${corrText(m.corr!)} pasangan ${sideName(NAMES_1, a)} adalah ${imageSideName(m.corr!, NAMES_2, a)}.`,
          tapped,
        );
      return;
    }
  } else {
    const want = m.corr![a];
    const da = deg(A, a), db = deg(B, b);
    if (b === want) entry = { kind, a, b };
    else {
      if (Math.abs(da - db) > 0.5) wrong(`∠${NAMES_1[a]} = ${fmtDeg(da)} tetapi ∠${NAMES_2[b]} = ${fmtDeg(db)}: tidak sama besar.`, tapped);
      else wrong(`∠${NAMES_1[a]} dan ∠${NAMES_2[b]} sama besar, tetapi bukan pasangan bersesuaian (${NAMES_1[a]} ↔ ${NAMES_2[want]}).`, tapped);
      return;
    }
  }

  const log = [...prog.log, entry];
  patchProgress(sc.id, { log });
  setSE({ sel: null });
  const after = deriveMatch(log, sc);
  if (after.complete && after.corr) {
    const rows = matcherRows(sc, log);
    saveProof({
      key: `${sc.id}:cocok`,
      scenario: sc.id,
      method: 'cocok',
      title: `${sc.label} · Pencocokan`,
      statement: `ABCD ≅ ${corrTarget(after.corr)}`,
      rows: rows.map((r) => ({ tex: r.tex, reason: r.reason })),
      at: new Date().toISOString(),
    });
    flash('good', `Lengkap! ABCD ≅ ${corrTarget(after.corr)} — tabel pembuktian disimpan.`);
  } else if (kind === 'titik') {
    flash(
      'good',
      after.nVert === 4
        ? `Korespondensi lengkap: ${corrText(after.corr!)}. Sekarang ketuk pasangan sisi dan sudut.`
        : `${NAMES_1[a]} ↔ ${NAMES_2[b]} ✓ (∠${NAMES_1[a]} = ∠${NAMES_2[b]} = ${fmtDeg(deg(A, a))})`,
    );
  } else if (kind === 'sisi') flash('good', `${sideName(NAMES_1, a)} = ${imageSideName(after.corr!, NAMES_2, a)} ✓`);
  else flash('good', `∠${NAMES_1[a]} = ∠${NAMES_2[b]} ✓`);
}

/* ------------------------------------------------------------ rigid check */

export const PHASE_LABEL: Record<RigidPhase, string> = {
  geser: 'Translasi (geser)',
  putar: 'Rotasi (putar)',
  balik: 'Refleksi (balik)',
  selesai: 'Berimpit sempurna',
};

export interface RigidState {
  start: Pt[];
  fit: RigidFit;
  pts: Pt[];
  phase: RigidPhase | null;
  /** final landing of P, Q, R, S on ABCD (when coincident) */
  land: number[] | null;
  coincide: boolean;
}

export function rigidState(s: Pick<SegiEmpatState, 'scenario' | 'pose' | 'animT' | 'snapped'>): RigidState {
  const sc = scenarioById(s.scenario);
  const start = applyPose(sc.pqrs, s.pose);
  const fit = rigidFit(start, sc.abcd);
  const anim = s.animT > 0 ? rigidPose(start, fit, s.animT) : null;
  const pts = anim ? anim.pts : start;
  const land = landing(pts, sc.abcd, 0.02);
  return { start, fit, pts, phase: anim ? anim.phase : null, land, coincide: !!land && (s.animT >= 1 || s.snapped) };
}

/** Angle ∠(from, at, to) helper re-exported for canvas labels. */
export const angleOf = (pts: Pt[], at: number, from: number, to: number) => angleAt(pts[from], pts[at], pts[to]);
