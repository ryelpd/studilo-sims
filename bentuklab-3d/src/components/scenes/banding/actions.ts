import { SOLID, type SolidId } from '../../../math/solids';
import { sayText } from '../../../math/speech';
import { notify } from '../../../store/uiStore';
import { getBanding, setBanding, type BandingView, type RampResult } from '../../../store/bandingStore';
import {
  OUTCOME_LABEL,
  PAIRS,
  STACK_LABEL,
  TOWER_MAX,
  itemName,
  motionPlan,
  pairIndexOf,
  pairSentence,
  rampOutcome,
  stackOutcome,
  stackReason,
  towerTop,
  type ItemId,
  type RampAngle,
} from '../../../math/banding';

/* ------------------------------------------------------------- 2A actions */

export function setPair(left: ItemId, right: ItemId, speak = true) {
  setBanding({ left, right });
  if (speak) sayText(pairSentence(left, right));
}

export function stepPair(dir: 1 | -1) {
  const s = getBanding();
  const i = pairIndexOf(s.left, s.right);
  const n = PAIRS.length;
  const j = i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n;
  setPair(PAIRS[j].left, PAIRS[j].right);
}

export function setView(view: BandingView) {
  const s = getBanding();
  const v = s.view === view ? 'miring' : view;
  setBanding({ view: v });
  const L = itemName(s.left);
  const R = itemName(s.right);
  if (v === 'samping') sayText(`Kita lihat dari samping. Bangun datar tipis seperti kertas. Bangun ruang punya tebal dan berisi.`);
  else if (v === 'atas') sayText(`Kita lihat dari atas. Coba bandingkan ${L} dan ${R}. Apakah bentuknya mirip?`);
  else sayText('Kembali melihat dari depan.');
}

/* ------------------------------------------------------------- 2B actions */

/** Put a solid at the top of the board (lane given, or the first free lane). */
export function placeOnBoard(id: SolidId, lane?: number) {
  const s = getBanding();
  const slots = s.releasedAt ? [null, null, null] : [...s.slots];
  let k = lane ?? slots.findIndex((x) => x === null);
  if (k < 0) {
    // board full: replace the oldest lane (left to right)
    k = 0;
    notify('Papan penuh. Bangun pertama diganti.');
  }
  slots[k] = id;
  setBanding({ slots, releasedAt: null, results: [] });
  sayText(`${SOLID[id].name} di atas papan.`);
}

export function removeFromBoard(lane: number) {
  const s = getBanding();
  if (s.releasedAt) return;
  const slots = [...s.slots];
  slots[lane] = null;
  setBanding({ slots });
}

export function release() {
  const s = getBanding();
  if (s.releasedAt) return;
  const ids = s.slots.filter((x): x is SolidId => !!x);
  if (!ids.length) {
    notify('Letakkan bangun ruang di atas papan dulu.');
    sayText('Letakkan bangun ruang di atas papan dulu.');
    return;
  }
  const results: RampResult[] = ids.map((id) => ({ id, angle: s.angle, outcome: rampOutcome(id, s.angle) }));
  const at = Date.now();
  setBanding({ releasedAt: at, results: [] });
  sayText('Lepaskan! Lihat apa yang terjadi.');
  // reveal each card when that solid comes to rest
  results.forEach((r) => {
    const d = motionPlan(r.id, r.angle).duration;
    window.setTimeout(() => {
      const cur = getBanding();
      if (cur.releasedAt !== at) return;
      const log = cur.log.filter((x) => !(x.id === r.id && x.angle === r.angle));
      setBanding({ results: [...cur.results, r], log: [...log, r] });
      sayText(`${SOLID[r.id].name}: ${OUTCOME_LABEL[r.outcome]}.`);
    }, d * 1000 + 150);
  });
}

/** Back to the top with the same solids. */
export function ulangi() {
  const s = getBanding();
  if (s.zone === 'tumpuk') {
    setBanding({ tower: [], fallen: [], lastStack: null });
    return;
  }
  setBanding({ releasedAt: null, results: [] });
}

export function setAngle(angle: RampAngle) {
  setBanding({ angle, releasedAt: null, results: [] });
  sayText(angle === 'landai' ? 'Papan landai, tidak terlalu miring.' : 'Papan curam, miring sekali.');
}

export function clearBoard() {
  setBanding({ slots: [null, null, null], releasedAt: null, results: [] });
}

/* --------------------------------------------------------------- tumpuk */

export const TOWER_SIZE = 0.78;

export function stackPiece(id: SolidId) {
  const s = getBanding();
  const ids = s.tower.map((p) => p.id);
  const result = stackOutcome(ids, id);
  const now = Date.now();
  const stackLog = [...s.stackLog.filter((x) => x.id !== id || x.result !== result), { id, result }];
  if (result === 'penuh') {
    notify(`Menara sudah ${TOWER_MAX} bangun. Tekan Ulangi untuk membangun lagi.`);
    sayText('Menaranya sudah tinggi sekali!');
    return;
  }
  if (result === 'tumpuk' || result === 'puncak') {
    setBanding({ tower: [...s.tower, { id, at: now, yaw: ((now % 7) - 3) * 0.035 }], lastStack: { id, result, at: now }, stackLog });
  } else {
    const slot = s.fallen.length;
    setBanding({ fallen: [...s.fallen, { id, at: now, from: towerTop(ids, TOWER_SIZE), slot, result }], lastStack: { id, result, at: now }, stackLog });
  }
  sayText(`${STACK_LABEL[result]}. ${stackReason(ids, id, result)}`);
}
