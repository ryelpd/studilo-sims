import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GripVertical, Star } from 'lucide-react';
import { fromNumber } from '../../../math/fraction';
import { analyzeSystem } from '../../../math/spldv';
import { SubRow, TilePart, TileTok, eqToks, easiestIsolation, isolationOptions, pointLabel, substitutionWalk } from '../../../math/methodSteps';
import { setLinear, useLinear } from '../../../store/linearStore';
import { getMethod, setMethod, useMethod } from '../../../store/methodStore';
import { workRect } from './layout';
import { Banner, FitBox, RowLabel, TONES, Tile } from './Tiles';
import { metodeNextStep } from './metodeLogic';

/* ============================================================================
 * 2B — Drag-and-Substitute Blocks (HTML overlay on a blank dot-paper canvas).
 *   1. tap the variable to isolate (★ = easiest)
 *   2. drag the purple block onto the matching variable of the other equation
 *   3. "Langkah Berikutnya" reveals the simplification one row at a time
 * ========================================================================== */

const ROW_COLOR: Record<string, string> = {
  iso: '#7c3aed',
  sub: '#7c3aed',
  r1: '#475569',
  r2: '#475569',
  r3: '#16a34a',
  r4: '#16a34a',
  hp: '#15803d',
};
const EQ_COLOR = ['#2563eb', '#ea580c'];

interface Zone {
  el: HTMLElement;
  ok: boolean;
  msg: string;
}

export const SubstitutionBoard: React.FC = () => {
  const system = useMethod((s) => s.system);
  const choice = useMethod((s) => s.subChoice);
  const dropped = useMethod((s) => s.subDropped);
  const shown = useMethod((s) => s.subShown);
  const hint = useMethod((s) => s.subHint);
  const autoNonce = useMethod((s) => s.subAutoNonce);
  const plane = useLinear((s) => s.plane);
  const showHud = useLinear((s) => s.showHud);
  const rect = workRect(plane, showHud);

  const type = useMemo(() => analyzeSystem(system).type, [system]);
  const walk = useMemo(() => (choice ? substitutionWalk(system, choice.from, choice.v) : null), [system, choice]);
  const easiest = useMemo(() => easiestIsolation(system), [system]);
  const options = useMemo(() => isolationOptions(system), [system]);
  const easiestUnit = !!easiest && Math.abs((easiest.from === 1 ? system.eq1 : system.eq2)[easiest.v === 'x' ? 'a' : 'b']) === 1;

  const zones = useRef(new Map<string, Zone>());
  const [hover, setHover] = useState<string | null>(null);
  const [shake, setShake] = useState<{ key: string; n: number } | null>(null);
  const dropPoint = useRef<{ x: number; y: number } | null>(null);
  const blockRef = useRef<HTMLDivElement>(null);

  // "Langkah Berikutnya" before the drop: the block flies to its target by itself
  const lastNonce = useRef(autoNonce);
  useEffect(() => {
    if (autoNonce === lastNonce.current) return;
    lastNonce.current = autoNonce;
    const st = getMethod();
    if (st.subDropped || !walk?.hasTarget) return;
    const r = blockRef.current?.getBoundingClientRect();
    dropPoint.current = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
    setMethod({ subDropped: true, subShown: 0, subHint: null });
  }, [autoNonce, walk]);

  const zoneAt = (x: number, y: number): [string, Zone] | null => {
    for (const [k, z] of zones.current) {
      const r = z.el.getBoundingClientRect();
      if (x >= r.left - 14 && x <= r.right + 14 && y >= r.top - 14 && y <= r.bottom + 14) return [k, z];
    }
    return null;
  };

  const onDrop = (x: number, y: number): boolean => {
    setHover(null);
    if (!walk) return false;
    const hit = zoneAt(x, y);
    if (hit && hit[1].ok) {
      dropPoint.current = { x, y };
      setMethod({ subDropped: true, subShown: 0, subHint: null });
      return true;
    }
    if (hit) setShake((s) => ({ key: hit[0], n: (s?.n ?? 0) + 1 }));
    setMethod({ subHint: hit ? hit[1].msg : `Jatuhkan blok tepat di atas ubin ${walk.v} pada Persamaan ${walk.targetNo}.` });
    return false;
  };

  const zoneRef = (key: string, ok: boolean, msg: string) => (el: HTMLDivElement | null) => {
    if (el) zones.current.set(key, { el, ok, msg });
    else zones.current.delete(key);
  };

  if (type === 'degenerate') {
    return (
      <FitBox rect={rect}>
        <Banner tone="warn" text="Salah satu persamaan memiliki a = b = 0, jadi bukan persamaan linear. Ubah SPLDV di Inspektor." />
      </FitBox>
    );
  }

  /* ---------------------------------------------- step 1: choose isolation */
  if (!walk) {
    return (
      <FitBox rect={rect}>
        <div className="flex flex-col items-start gap-[0.7em] pt-[0.4em]">
          <Banner step="Langkah 1" text="Ketuk ubin x atau y yang ingin diisolasi (dijadikan sendirian di ruas kiri)." />
          {([1, 2] as const).map((n) => {
            const e = n === 1 ? system.eq1 : system.eq2;
            const toks = eqToks(fromNumber(e.a), fromNumber(e.b), fromNumber(e.c), `c${n}`, n === 1 ? 'eq1' : 'eq2');
            return (
              <div key={n} className="metode-rise flex items-center gap-[0.35em]">
                <RowLabel text={`Persamaan ${n}`} color={EQ_COLOR[n - 1]} />
                {toks.map((t) => {
                  if (t.kind !== 'var') return <Tile key={t.key} tok={t} />;
                  const v = t.parts[0] as 'x' | 'y';
                  const opt = options.find((o) => o.from === n && o.v === v);
                  const best = easiest?.from === n && easiest.v === v;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      disabled={!opt?.possible}
                      onClick={() => setMethod({ subChoice: { from: n, v }, subDropped: false, subShown: 0, subHint: null })}
                      className="pointer-events-auto relative rounded-[0.42em] transition hover:-translate-y-[0.08em] focus:outline-none"
                      title={opt?.tex ? `Isolasi ${v} dari Persamaan ${n}` : undefined}
                    >
                      <Tile tok={t} ring={best ? '#16a34a' : undefined} className="cursor-pointer" />
                      {best && (
                        <span className="metode-bob absolute -top-[0.95em] left-1/2 flex -translate-x-1/2 items-center gap-[0.15em] whitespace-nowrap rounded-full bg-green-600 px-[0.4em] py-[0.05em] text-[0.42em] font-bold not-italic text-white shadow">
                          <Star className="h-[1em] w-[1em] fill-current" /> paling mudah
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
          <p className="max-w-[30em] text-[0.5em] font-medium leading-snug text-slate-500">
            {easiestUnit
              ? 'Ubin bertanda ★ koefisiennya 1 (atau −1), jadi bentuk isolasinya tanpa pecahan.'
              : 'Ubin bertanda ★ menghasilkan bentuk isolasi paling sederhana (tanpa pecahan bila bisa).'}{' '}
            Pilihan lain tetap boleh dan hasil akhirnya sama.
          </p>
        </div>
      </FitBox>
    );
  }

  /* ------------------------------------------- step 2 / 3: drag + simplify */
  const dragStage = walk.hasTarget && !dropped;
  const fromEq = walk.from === 1 ? system.eq1 : system.eq2;
  const fromToks = eqToks(fromNumber(fromEq.a), fromNumber(fromEq.b), fromNumber(fromEq.c), `f${walk.from}`, walk.from === 1 ? 'eq1' : 'eq2');
  const targetRow: SubRow = dragStage || !walk.hasTarget ? walk.targetBefore : walk.targetAfter;
  const rows = dragStage ? [] : walk.rows.slice(0, shown);
  const finished = !dragStage && shown >= walk.rows.length;
  const tone = finished ? (walk.type === 'unique' ? 'good' : walk.type === 'infinite' ? 'good' : 'warn') : hint ? 'warn' : 'info';
  const bannerText = finished
    ? walk.type === 'unique' && walk.solution
      ? `Selesai! Himpunan penyelesaian {${pointLabel(walk.solution)}}.`
      : walk.type === 'infinite'
        ? 'Diperoleh 0 = 0 (selalu benar): tak berhingga banyaknya penyelesaian.'
        : 'Diperoleh pernyataan mustahil: tidak ada penyelesaian.'
    : dragStage
      ? hint ?? `Seret blok ungu lalu jatuhkan tepat di atas ubin ${walk.v} pada Persamaan ${walk.targetNo}.`
      : !walk.hasTarget && shown === 0
        ? `Persamaan ${walk.targetNo} tidak memuat ${walk.v}, jadi langsung selesaikan ${walk.o}. Tekan Langkah Berikutnya.`
        : 'Tekan Langkah Berikutnya untuk menyederhanakan satu baris demi satu baris.';

  return (
    <FitBox rect={rect}>
      <div className="flex flex-col items-start gap-[0.55em] pt-[0.4em]">
        <Banner step={finished ? 'Hasil' : dragStage ? 'Langkah 2' : 'Langkah 3'} text={bannerText} tone={tone} />

        {/* original equation the block came from */}
        <div className="flex items-center gap-[0.35em]">
          <RowLabel text={`Persamaan ${walk.from}`} color={EQ_COLOR[walk.from - 1]} />
          {fromToks.map((t) => (
            <Tile
              key={t.key}
              tok={t}
              dim={t.kind !== 'var' || t.parts[0] !== walk.v}
              ref={dragStage && t.kind === 'var' ? zoneRef(`from-${t.key}`, false, `Itu Persamaan ${walk.from}, asal blok ini. Jatuhkan ke ${walk.v} pada Persamaan ${walk.targetNo}.`) : undefined}
              className={shake?.key === `from-${t.key}` ? 'metode-shake' : ''}
              ring={t.kind === 'var' && t.parts[0] === walk.v ? '#7c3aed' : undefined}
            />
          ))}
        </div>

        {/* isolated form with the draggable block */}
        <div className="flex items-center gap-[0.35em]">
          <RowLabel text="Isolasi" color={ROW_COLOR.iso} />
          {walk.isoRow.toks.map((t) =>
            t.key === 'iso-block' && dragStage ? (
              <DragBlock key={`${walk.from}${walk.v}`} parts={t.parts} blockRef={blockRef} zoneAt={zoneAt} onHover={setHover} onDrop={onDrop} />
            ) : (
              <Tile key={t.key} tok={t} dim={t.key === 'iso-block' && !dragStage} />
            ),
          )}
        </div>

        {/* target equation: drop zone, then the substituted form */}
        <div className="flex items-center gap-[0.35em]" key={dragStage ? 'before' : 'after'}>
          <RowLabel text={dragStage || !walk.hasTarget ? `Persamaan ${walk.targetNo}` : 'Substitusi'} color={dragStage || !walk.hasTarget ? EQ_COLOR[walk.targetNo - 1] : ROW_COLOR.sub} />
          {targetRow.toks.map((t) => {
            if (dragStage && t.kind === 'var') {
              const ok = t.target === `var-${walk.v}`;
              const key = `t-${t.key}`;
              return (
                <Tile
                  key={t.key}
                  tok={t}
                  ref={zoneRef(key, ok, ok ? '' : `Blok ini bernilai ${walk.v}, jadi hanya boleh menggantikan ${walk.v} — bukan ${t.parts[0]}.`)}
                  className={`${ok ? 'metode-target' : ''} ${shake?.key === key ? 'metode-shake' : ''}`}
                  ring={hover === key ? (ok ? '#16a34a' : '#dc2626') : undefined}
                  style={hover === key ? { transform: 'scale(1.12)', transition: 'transform 150ms' } : { transition: 'transform 150ms' }}
                />
              );
            }
            if (t.key === 'sub-block') return <FlyIn key={t.key} tok={t} from={dropPoint.current} />;
            return <Tile key={t.key} tok={t} />;
          })}
        </div>

        {rows.map((r) => (
          <div key={r.id} className="metode-rise flex items-center gap-[0.35em]">
            <RowLabel text={r.label} color={ROW_COLOR[r.id] ?? (r.id === 'end' ? (walk.type === 'infinite' ? '#16a34a' : '#dc2626') : '#475569')} />
            {r.toks.map((t) => (
              <Tile key={t.key} tok={t} className={r.id === 'hp' ? 'metode-glow text-[1.1em]' : ''} />
            ))}
          </div>
        ))}

        {!dragStage && !finished && (
          <button
            type="button"
            onClick={metodeNextStep}
            className="pointer-events-auto ml-[12.4em] mt-[0.1em] rounded-full bg-slate-900 px-[0.9em] py-[0.35em] text-[0.55em] font-bold text-white shadow hover:bg-slate-800"
          >
            Langkah Berikutnya ▸
          </button>
        )}
      </div>
    </FitBox>
  );
};

/* -------------------------------------------------------------- the block */

const DragBlock: React.FC<{
  parts: TilePart[];
  blockRef: React.RefObject<HTMLDivElement | null>;
  zoneAt: (x: number, y: number) => [string, Zone] | null;
  onHover: (key: string | null) => void;
  onDrop: (x: number, y: number) => boolean;
}> = ({ parts, blockRef, zoneAt, onHover, onDrop }) => {
  const st = useRef<{ id: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const t = TONES.sub;

  const end = (e: React.PointerEvent, drop: boolean) => {
    const s = st.current;
    if (!s || s.id !== e.pointerId) return;
    st.current = null;
    setDragging(false);
    setLinear({ dragging: false });
    const el = blockRef.current;
    const ok = drop && onDrop(e.clientX, e.clientY);
    if (!el || ok) return;
    el.style.transform = '';
    el.animate([{ transform: `translate(${s.dx}px, ${s.dy}px) scale(1.06)` }, { transform: 'none' }], {
      duration: 560,
      easing: 'cubic-bezier(.34,1.56,.64,1)',
    });
    onHover(null);
  };

  return (
    <div
      ref={blockRef}
      role="button"
      aria-label="Blok ekspresi, seret ke variabel pasangannya"
      className={`pointer-events-auto relative z-10 flex h-[1.9em] items-center gap-[0.25em] whitespace-nowrap rounded-[0.42em] pl-[0.2em] pr-[0.5em] font-bold tabular-nums ${
        dragging ? 'cursor-grabbing' : 'metode-bob cursor-grab'
      }`}
      style={{
        background: t.bg,
        color: t.fg,
        touchAction: 'none',
        boxShadow: dragging
          ? `inset 0 -0.14em 0 ${t.edge}, 0 0.5em 1.2em rgba(76,29,149,0.28), 0 0 0 0.14em #7c3aed`
          : `inset 0 -0.14em 0 ${t.edge}, 0 0.06em 0.18em rgba(15,23,42,0.10), 0 0 0 0.12em #a78bfa`,
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        st.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
        setDragging(true);
        setLinear({ dragging: true });
        if (getMethod().subHint) setMethod({ subHint: null });
      }}
      onPointerMove={(e) => {
        const s = st.current;
        if (!s || s.id !== e.pointerId) return;
        s.dx = e.clientX - s.x;
        s.dy = e.clientY - s.y;
        blockRef.current!.style.transform = `translate(${s.dx}px, ${s.dy}px) scale(1.06)`;
        const hit = zoneAt(e.clientX, e.clientY);
        onHover(hit ? hit[0] : null);
      }}
      onPointerUp={(e) => end(e, true)}
      onPointerCancel={(e) => end(e, false)}
    >
      <GripVertical className="h-[0.9em] w-[0.9em] opacity-60" />
      <span className="text-[0.85em] opacity-60">(</span>
      <PartsInline parts={parts} />
      <span className="text-[0.85em] opacity-60">)</span>
    </div>
  );
};

const PartsInline: React.FC<{ parts: TilePart[] }> = ({ parts }) => (
  <span className="flex items-center">
    {parts.map((p, i) =>
      typeof p === 'string' ? (
        <span key={i} className={`whitespace-pre ${p === 'x' || p === 'y' ? 'italic' : ''}`}>
          {p}
        </span>
      ) : (
        <span key={i} className="mx-[0.08em] inline-flex flex-col items-center text-[0.6em] leading-[1.05]">
          <span className="px-[0.15em]">{p.n}</span>
          <span className="h-[0.12em] min-h-[2px] w-full rounded bg-current" />
          <span className="px-[0.15em]">{p.d}</span>
        </span>
      ),
    )}
  </span>
);

/** The substituted block, flying from where it was dropped into its slot. */
const FlyIn: React.FC<{ tok: TileTok; from: { x: number; y: number } | null }> = ({ tok, from }) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !from) return;
    const r = el.getBoundingClientRect();
    const dx = from.x - (r.left + r.width / 2);
    const dy = from.y - (r.top + r.height / 2);
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1.1)`, boxShadow: '0 0 0 0.3em rgba(124,58,237,0.5)' },
        { transform: 'translate(0, 0) scale(1.08)', boxShadow: '0 0 0 0.3em rgba(22,163,74,0.45)', offset: 0.75 },
        { transform: 'none', boxShadow: '0 0 0 0 rgba(22,163,74,0)' },
      ],
      { duration: 700, easing: 'cubic-bezier(.2,.8,.25,1)' },
    );
  }, []);
  return <Tile ref={ref} tok={tok} />;
};
