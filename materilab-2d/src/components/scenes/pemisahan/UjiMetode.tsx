import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { getManifest } from '../../canvas/art';
import { useUi } from '../../../store/uiStore';
import { CASES, caseById, methodInfo } from '../../../data/pemisahan';
import { evaluate, initDistill, RUN_SECONDS, stepDistill, type DistillState } from '../../../math/pemisahan';
import { donePatch, getPisah, selectCase, setPisah, usePisah, usePisahPick } from '../../../store/pemisahanStore';
import { DestilasiRig, EvaporasiRig, FiltrasiRig, KromatografiRig, MagnetikRig, type Box } from './Apparatus';
import { PisahLens, lensNote } from './PisahLens';
import { Card, Tag, VERDICT_STYLE, WrapText } from './common';

/* ============================================================================
 * Stasiun Uji 5 Metode Pemisahan: sample shelf (top), apparatus (left),
 * Lensa Partikel + evaluation card (right). World 1600 × 1000.
 * ========================================================================== */

const SHELF = { x: 24, y: 8, w: 980, h: 206 };
const BENCH: Box = { x: 24, y: 232, w: 980, h: 760 };
const RIG: Box = { x: 60, y: 300, w: 910, h: 680 };

/** sample shelf (layered pisah-sampel art, each sample placed in its own slot) */
const Shelf: React.FC = () => {
  const caseId = usePisah((s) => s.caseId);
  const m = useMemo(() => getManifest('pisah-sampel'), []);
  const slot = SHELF.w / CASES.length;
  return (
    <g>
      <rect x={SHELF.x} y={SHELF.y} width={SHELF.w} height={SHELF.h} rx={24} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
      <text x={SHELF.x + 22} y={SHELF.y + 34} fontSize={20} fontWeight={800} fill="#0f172a">
        Rak Sampel Campuran
      </text>
      <text x={SHELF.x + 250} y={SHELF.y + 34} fontSize={18} fontWeight={600} fill="#64748b">
        klik sampel untuk memilih kasus
      </text>
      {CASES.map((c, i) => {
        const cx = SHELF.x + slot * (i + 0.5);
        const active = c.mixture_id === caseId;
        const l = m?.layers.find((q) => q.id === c.art);
        const hMax = 112;
        const wMax = slot - 40;
        let img: React.ReactNode = null;
        if (m && l) {
          const k = Math.min(hMax / l.bbox[3], wMax / l.bbox[2]);
          const w = l.bbox[2] * k;
          const h = l.bbox[3] * k;
          img = <image href={`${import.meta.env.BASE_URL}assets/layers/${m.set}/${l.file}`} x={cx - w / 2} y={SHELF.y + 158 - h} width={w} height={h} preserveAspectRatio="none" />;
        }
        return (
          <g key={c.mixture_id} style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={() => selectCase(c.mixture_id)}>
            <rect
              x={cx - slot / 2 + 8}
              y={SHELF.y + 44}
              width={slot - 16}
              height={SHELF.h - 52}
              rx={18}
              fill={active ? '#ecfeff' : 'transparent'}
              stroke={active ? '#0d9488' : 'transparent'}
              strokeWidth={3}
            />
            {img}
            <text x={cx} y={SHELF.y + 188} fontSize={16} fontWeight={active ? 800 : 700} fill={active ? '#0f766e' : '#334155'} textAnchor="middle">
              {c.label}
            </text>
          </g>
        );
      })}
    </g>
  );
};

const ResultPanel: React.FC<{ x: number; y: number; w: number; h: number; showNote: boolean; ds: DistillState }> = ({ x, y, w, h, showNote, ds }) => {
  const { caseId, method, status, simT, burner } = usePisahPick('caseId', 'method', 'status', 'simT', 'burner');
  const c = caseById(caseId);
  const m = methodInfo(method);
  const e = evaluate(caseId, method);
  const done = status === 'done';
  const pct = method === 'destilasi' ? null : Math.round(Math.min(1, simT / RUN_SECONDS[method]) * 100);
  const vs = VERDICT_STYLE[e.verdict];
  const pad = 26;
  return (
    <Card x={x} y={y} w={w} h={h}>
      <text x={x + pad} y={y + 40} fontSize={18} fontWeight={800} fill="#64748b" letterSpacing={1}>
        HASIL UJI
      </text>
      <text x={x + w - pad} y={y + 40} fontSize={18} fontWeight={700} fill={m.color} textAnchor="end">
        {m.short} · {c.short}
      </text>
      {!done && (
        <>
          <text x={x + pad} y={y + 86} fontSize={24} fontWeight={800} fill="#0f172a">
            {status === 'idle' ? 'Tekan “Jalankan” untuk menguji' : m.heat && !burner ? 'Pembakar padam — nyalakan lagi' : `Sedang berjalan…${pct !== null ? ` ${pct}%` : ''}`}
          </text>
          <WrapText x={x + pad} y={y + 128} width={w - pad * 2} text={`Prinsip: ${m.principle}`} size={19} maxLines={showNote ? 4 : 6} />
          {showNote && status !== 'idle' && <WrapText x={x + pad} y={y + 250} width={w - pad * 2} text={lensNote(method, c, ds)} size={19} color="#0f766e" weight={600} maxLines={3} />}
        </>
      )}
      {done && (
        <>
          <rect x={x + pad} y={y + 60} width={e.verdict.length * 15 + 70} height={50} rx={25} fill={vs.bg} stroke={vs.color} strokeWidth={2.5} />
          <text x={x + pad + 22} y={y + 94} fontSize={26} fontWeight={900} fill={vs.color}>
            {vs.icon} {e.verdict}
          </text>
          <text x={x + pad} y={y + 146} fontSize={19} fontWeight={800} fill="#0f172a">
            Diperoleh:
          </text>
          <WrapText x={x + pad + 98} y={y + 146} width={w - pad * 2 - 98} text={e.recovered} size={19} weight={600} color="#0f172a" maxLines={2} />
          <WrapText x={x + pad} y={y + 206} width={w - pad * 2} text={e.reason} size={19} maxLines={showNote ? 4 : 7} />
          <WrapText
            x={x + pad}
            y={y + h - 50}
            width={w - pad * 2}
            size={18}
            weight={700}
            color={e.recommended ? '#15803d' : '#0369a1'}
            maxLines={2}
            text={
              e.recommended
                ? '✓ Metode yang tepat untuk kasus ini.'
                : `${e.verdict === 'Efektif' ? 'Berhasil, tetapi lebih sederhana' : 'Lebih tepat'}: ${c.recommended.map((r) => methodInfo(r).label).join(' atau ')}.`
            }
          />
        </>
      )}
    </Card>
  );
};

export const UjiMetode: React.FC = () => {
  const { caseId, method, status, simT, burner, runId } = usePisahPick('caseId', 'method', 'status', 'simT', 'burner', 'runId');
  const microView = useUi((s) => s.microView);
  const c = caseById(caseId);
  const info = methodInfo(method);
  const dsRef = useRef<DistillState>(initDistill(c));
  const [ds, setDs] = useState<DistillState>(dsRef.current);

  // a new run / case / method resets the distillation model
  useEffect(() => {
    dsRef.current = initDistill(caseById(getPisah().caseId));
    setDs(dsRef.current);
  }, [runId, caseId, method]);

  useFrame((dt) => {
    const s = getPisah();
    if (s.status !== 'running') return;
    const heat = methodInfo(s.method).heat;
    const cs = caseById(s.caseId);
    if (s.method === 'destilasi') {
      const next = stepDistill(dsRef.current, cs, dt, s.burner);
      dsRef.current = next;
      setDs(next);
      setPisah({ simT: next.t, temp: next.T, ...(next.done ? donePatch() : {}) });
      return;
    }
    if (heat && !s.burner) return;
    const t = s.simT + dt;
    const dur = RUN_SECONDS[s.method];
    setPisah(t >= dur ? { simT: dur, ...donePatch() } : { simT: t });
  }, status === 'running');

  const p = method === 'destilasi' ? 0 : Math.min(1, simT / RUN_SECONDS[method]);
  const done = status === 'done';
  const props = { c, p, t: simT, box: RIG, burner, done };

  // right column
  const RX = 1030;
  const RW = 550;
  const lensR = 205;
  const lensY = 290;

  return (
    <g>
      <Shelf />
      <Card x={BENCH.x} y={BENCH.y} w={BENCH.w} h={BENCH.h} />
      <g key={`${method}-${runId}`}>
        {method === 'filtrasi' && <FiltrasiRig {...props} />}
        {method === 'evaporasi' && <EvaporasiRig {...props} />}
        {method === 'destilasi' && <DestilasiRig {...props} ds={ds} />}
        {method === 'kromatografi' && <KromatografiRig {...props} />}
        {method === 'magnetik' && <MagnetikRig {...props} />}
      </g>
      <rect x={BENCH.x + 22} y={BENCH.y + 20} width={10} height={36} rx={5} fill={info.color} />
      <text x={BENCH.x + 44} y={BENCH.y + 48} fontSize={26} fontWeight={800} fill="#0f172a">
        {info.label}
      </text>
      <text x={BENCH.x + BENCH.w - 24} y={BENCH.y + 48} fontSize={19} fontWeight={700} fill="#64748b" textAnchor="end">
        Sampel: {c.label}
      </text>
      <text x={BENCH.x + 44} y={BENCH.y + 78} fontSize={18} fontWeight={600} fill="#64748b">
        Dasar pemisahan: {info.basis}
      </text>
      {microView ? (
        <>
          <PisahLens x={RX + RW / 2} y={lensY} r={lensR} method={method} c={c} p={method === 'destilasi' ? (ds.done ? 1 : 0.5) : p} burner={burner} ds={ds} />
          <text x={RX + RW / 2} y={lensY + lensR + 40} fontSize={17} fontWeight={600} fill="#64748b" textAnchor="middle">
            (ilustrasi partikel tidak sesuai skala)
          </text>
          <ResultPanel x={RX} y={570} w={RW} h={422} showNote ds={ds} />
        </>
      ) : (
        <>
          <ResultPanel x={RX} y={8} w={RW} h={520} showNote={false} ds={ds} />
          <Card x={RX} y={548} w={RW} h={444}>
            <text x={RX + 26} y={588} fontSize={18} fontWeight={800} fill="#64748b" letterSpacing={1}>
              KOMPONEN CAMPURAN
            </text>
            {c.components.map((k, i) => (
              <g key={i}>
                <text x={RX + 26} y={636 + i * 64} fontSize={22} fontWeight={800} fill="#0f172a">
                  {k.formula}
                </text>
                <text x={RX + 26} y={662 + i * 64} fontSize={18} fontWeight={500} fill="#475569">
                  {k.name} · titik didih {k.boiling_point_c === null ? '—' : `${k.boiling_point_c.toLocaleString('id-ID')} °C`}
                </text>
              </g>
            ))}
            <Tag x={RX + RW / 2} y={960} text="Nyalakan Lensa Partikel untuk melihat partikelnya" color="#0d9488" filled={false} />
          </Card>
        </>
      )}
    </g>
  );
};
