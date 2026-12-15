import React, { useEffect, useMemo, useRef } from 'react';
import { SheetItem, ArtLayer, artMap, getManifest } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { Vessel, vesselGeom } from '../../kit/Vessel';
import { useUi } from '../../../store/uiStore';
import { getCiri, getRun, setCiri, setRun, useCiri, useRun } from '../../../store/ciriStore';
import { appleBrowning, blendHex, boilBubbleRate, caoTemp, mgBubbleRate, mgLeft, mixTemp, permanganateLeft, precipitateFormed, suspended, syrupFraction } from '../../../science/ciri';
import { BenchHeader, ColorTag, DragSprite, Pourer, Shadow, Sprite, StepsCard, Tag, Thermo, itemDims, usePour, type Step } from './kit';
import { LitSplint, POP_AT, POP_END, PopGlowDefs, PopInside, PopTest, litSplintBox } from './popTest';
import { playPop } from './sfx';
import { BENCH } from '../../kit/LabBench';
import { MicroLens, SC_APEL, SC_BOIL, SC_CAMPUR, SC_ENDAPAN, SC_GAS, SC_KMNO4, SC_PASIR, SC_SIRUP, SC_SUHU } from './micro';

/* ============================================================================
 * The eight benches of Sub-Lab 1A (four chemical stations and their physical
 * counterexamples). Each bench lives in a local 800 × 1000 box translated by
 * `ox`, standing on the shared LabBackdrop: reagent bottles on the wall shelf,
 * glassware on the worktop (BOTTOM), tools in the front row (FRONT), a wall
 * sign + a small "Langkah kerja" whiteboard on the wall; reagents are dragged onto the glassware, the procedure state lives in
 * the runtime store (advanced by the scene's frame loop), the dock can trigger
 * the next step (`stepReq`) for touch boards.
 * ========================================================================== */

export interface BenchProps {
  ox: number;
}

const VX = 420; // vessel centre x
const BOTTOM = 820; // glassware stands here on the shared worktop (LabBackdrop)
const FRONT = 845; // front row: solids / tools near the bench edge
const SHELF = BENCH.shelf; // reagent bottles stand on the wall shelf
const SHELF_X = [95, 255];
const BOTTLE = 180;
const LENS = { cx: 660, cy: 196, r: 100 };
const SPLINT_H = 200;
const SPLINT_BOX = litSplintBox(SPLINT_H);
const SPLINT_HOME = 690;
const BEAKER_W = 300;
/** wall sign (station header) and the small "Langkah kerja" whiteboard */
const HDR = { x: 20, y: BENCH.sign, w: 500 };
const STEPS = { x: 10, y: 382, w: 300, h: 196 };

function beakerAt(w = BEAKER_W, bottom = BOTTOM, cx = VX) {
  const h = (w * 1200) / 900;
  return { x: cx - w * 0.482, y: bottom - h * 0.834, w };
}

/** Run `fn` when the dock asks this bench kind for its next step. */
function useStepRequest(kind: 'kimia' | 'fisika', fn: () => void) {
  const n = useCiri((s) => (s.stepReq.kind === kind ? s.stepReq.n : -1));
  const first = useRef(n);
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (n !== first.current && n >= 0) ref.current();
  }, [n]);
}

const select = (obj: string) => setCiri((s) => ({ selected: s.selected === obj ? null : obj }));

/* =============================================================== 1 · GAS === */

export const GasKimia: React.FC<BenchProps> = ({ ox }) => {
  const r = useRun((s) => s);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const pour = usePour();
  const b = beakerAt();
  const g = vesselGeom('gelas-kimia', b.x, b.y, b.w)!;
  const target = { x: g.cav.x, y: g.cav.y - 60, w: g.cav.w, h: g.cav.h + 60 };
  const left = r.mg ? mgLeft(r.mgT) : 1;
  const level = r.hcl ? 0.5 : pour.id === 'hcl' ? 0.5 * Math.max(0, (pour.p - 0.25) / 0.55) : 0;
  const rim: [number, number] = [g.cav.x + 10, g.cav.y - 4];
  const doHcl = () => !r.hcl && pour.start('hcl', 2.4, { done: () => setRun({ hcl: true }) });
  const doMg = () => r.hcl && !r.mg && pour.start('mg', 1.2, { done: () => setRun({ mg: true, mgT: 0 }) });
  const popping = r.popT >= 0 && r.popT < POP_END;
  const popFrom = useRef<{ x: number; y: number } | null>(null);
  const doPop = (at?: { x: number; y: number }) => {
    if (!r.mg || left <= 0.05 || popping) return;
    const c = at ?? { x: SPLINT_HOME, y: FRONT - SPLINT_BOX.h / 2 };
    popFrom.current = { x: c.x, y: c.y + SPLINT_BOX.h / 2 - SPLINT_H / 2 };
    setRun({ popT: 0 });
  };
  const ignited = r.popT >= POP_AT && popping;
  useEffect(() => {
    if (ignited) playPop();
  }, [ignited]);
  const dpop = r.popT - POP_AT;
  const shake = dpop >= 0 && dpop < 0.4 ? `translate(${Math.sin(r.popT * 95) * 6 * (1 - dpop / 0.4)} ${Math.cos(r.popT * 81) * 3.5 * (1 - dpop / 0.4)})` : undefined;
  useStepRequest('kimia', () => (!r.hcl ? doHcl() : !r.mg ? doMg() : doPop()));
  const surf = g.surface(Math.max(level, 0.001));
  const mgSize = 130 * Math.sqrt(left);
  const dropY = g.cav.y + g.cav.h - mgSize * 0.45;
  const bubbling = r.mg && left > 0.03;
  const steps: Step[] = [
    { text: 'Seret botol HCl → tuang', done: r.hcl },
    { text: 'Masukkan pita Mg', done: r.mg },
    { text: 'Dekatkan lidi menyala', done: r.popT >= 0 },
  ];
  return (
    <g transform={shake}>
      <PopGlowDefs />
      <BenchHeader {...HDR} kind="kimia" title="Mg + HCl → gas H₂" sub="Muncul gelembung gas baru" />
      <StepsCard {...STEPS} steps={steps} note={r.popT >= POP_AT ? 'Bunyi "pop!": gas H₂ terbakar → H₂O' : bubbling ? 'Pita Mg makin kecil…' : r.mg ? 'Pita Mg habis bereaksi' : undefined} />
      <Shadow cx={VX} y={BOTTOM} w={BEAKER_W} />
      <Vessel kind="gelas-kimia" x={b.x} y={b.y} w={b.w} level={level} color="#cfe8fb" opacity={0.5} bubbles={bubbling ? mgBubbleRate(r.mgT) : 0} bubbleColor="#64748b" onClick={() => select('gelas')}>
        {r.mg && left > 0.02 && (
          <g transform={`rotate(${Math.sin(r.mgT * 3) * 6} ${VX} ${dropY})`}>
            <SheetItem set="m1-bahan" id="pita_mg" cx={VX + 10} cy={dropY} size={mgSize} opacity={0.4 + 0.6 * left} />
          </g>
        )}
        <PopInside t={r.popT} cav={g.cav} surface={surf} />
        {bubbling && Array.from({ length: 10 }, (_, i) => <circle key={i} cx={VX + 10 + Math.sin(i * 2.1 + r.mgT * 4) * mgSize * 0.45} cy={dropY - mgSize * 0.2 + Math.cos(i * 1.3) * mgSize * 0.25} r={2.6} fill="#fff" stroke="#94a3b8" strokeWidth={0.8} />)}
      </Vessel>
      {pour.id === 'mg' && <SheetItem set="m1-bahan" id="pita_mg" cx={VX + 10} cy={g.cav.y - 140 + (dropY - g.cav.y + 140) * pour.p * pour.p} size={92} pointerEvents="none" transform={`rotate(${pour.p * 90} ${VX + 10} ${g.cav.y - 140 + (dropY - g.cav.y + 140) * pour.p * pour.p})`} />}
      {bubbling && !popping && <Tag x={VX + 120} y={g.cav.y - 40} text="gelembung gas H₂ (zat baru)" lx={VX + 10} ly={surf + 60} tone="violet" anchor="middle" />}
      {r.mg && !bubbling && <Tag x={VX + 120} y={g.cav.y - 40} text="pita Mg habis → MgCl₂ larut" tone="green" anchor="middle" />}
      {colorLabels && level > 0 && <ColorTag x={VX} y={BOTTOM + 42} anchor="middle" name="bening / tak berwarna" swatch="#e0f2fe" />}
      {/* reagents */}
      <DragSprite obj="hcl" set="m1-bahan" id="botol_bening" cx={SHELF_X[0]} bottom={SHELF} size={BOTTLE} shelf ox={ox} target={target} onDrop={doHcl} disabled={r.hcl} hidden={pour.id === 'hcl'} label={{ f: 'HCl', sub: '1 M', at: [0.5, 0.665, 0.62] }} caption="asam klorida" hint={!r.hcl} />
      {!r.mg && <DragSprite obj="mg" set="m1-bahan" id="pita_mg" cx={690} bottom={FRONT - 4} size={120} ox={ox} target={target} onDrop={doMg} disabled={!r.hcl} hidden={pour.id === 'mg'} caption="pita magnesium" hint={r.hcl} />}
      {r.mg && (
        <DragSprite
          obj="lidi"
          set=""
          id=""
          cx={SPLINT_HOME}
          bottom={FRONT}
          size={150}
          box={SPLINT_BOX}
          render={(x, yb) => <LitSplint cx={x} bottom={yb} h={SPLINT_H} />}
          ox={ox}
          target={{ x: g.cav.x, y: g.cav.y - 140, w: g.cav.w, h: 170 }}
          onDrop={doPop}
          disabled={!bubbling}
          hidden={popping}
          caption={r.popT >= POP_END ? 'lidi dinyalakan lagi' : 'lidi menyala'}
          hint={bubbling && r.popT < 0}
        />
      )}
      {pour.id === 'hcl' && <Pourer set="m1-bahan" id="botol_bening" size={BOTTLE} R={rim} p={pour.p} stream={{ color: '#bae6fd', toY: surf }} label={{ f: 'HCl', sub: '1 M', at: [0.5, 0.665, 0.62] }} />}
      <PopTest t={r.popT} mouth={{ x: VX + 4, y: g.cav.y - 12 }} from={popFrom.current ?? { x: SPLINT_HOME, y: FRONT - SPLINT_H / 2 }} h={SPLINT_H} bubble={{ x: 650, y: 452 }} />
      {micro && <MicroLens {...LENS} scene={SC_GAS} kind="kimia" mode={!r.mg ? 'idle' : bubbling ? 'run' : 'done'} caption="Lensa: Mg + 2HCl → MgCl₂ + H₂" />}
    </g>
  );
};

export const GasFisika: React.FC<BenchProps> = ({ ox }) => {
  void ox;
  const burner = useRun((s) => s.burner);
  const waterT = useRun((s) => Math.round(s.waterT * 10) / 10);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const tSteam = useRef(0);
  const [, force] = React.useState(0);
  useFrame((dt) => {
    tSteam.current += dt;
    force((n) => (n + 1) % 1000);
  }, waterT >= 90);
  const toggle = () => setRun((s) => ({ burner: !s.burner }));
  useStepRequest('fisika', toggle);
  // tripod + burner geometry (measured on the art)
  const tripSize = 240;
  const td = itemDims('m1-bahan2', 'kaki_tiga', tripSize);
  const tripTop = FRONT - td.h;
  const bw = 190;
  const b = beakerAt(bw, tripTop + td.h * 0.13, VX);
  const g = vesselGeom('gelas-kimia', b.x, b.y, b.w)!;
  const bunSize = 140;
  const bd = itemDims('alat', 'bunsen', bunSize);
  const bunTop = FRONT - bd.h;
  const bunCx = VX + (0.5 - 0.357) * bd.w;
  const boiling = waterT >= 99.9;
  const steps: Step[] = [
    { text: 'Klik pembakar Bunsen', done: burner || waterT > 25 },
    { text: 'Tunggu suhu 100 °C', done: boiling },
    { text: 'Amati gelembung & uap', done: boiling },
  ];
  const level = 0.55;
  const surf = g.surface(level);
  return (
    <g>
      <BenchHeader {...HDR} kind="fisika" title="Air mendidih" sub="Gelembung uap air — molekulnya tetap H₂O" />
      <StepsCard {...STEPS} steps={steps} />
      <Shadow cx={VX} y={FRONT} w={250} />
      <g onClick={(e) => (e.stopPropagation(), toggle())} style={{ cursor: 'pointer' }}>
        <SheetItem set="alat" id="bunsen" cx={bunCx} cy={bunTop + bd.h / 2} size={bunSize} />
        {!burner && waterT <= 25 && <ellipse cx={VX} cy={bunTop + bd.h / 2} rx={bd.w * 0.62} ry={bd.h * 0.6} fill="none" stroke="#0ea5e9" strokeWidth={3} strokeDasharray="8 8"><animate attributeName="opacity" values="0.25;0.9;0.25" dur="1.6s" repeatCount="indefinite" /></ellipse>}
      </g>
      {burner && (
        <g pointerEvents="none">
          <SheetItem set="m1-bahan" id="api" cx={VX} cy={bunTop - 40 + Math.sin(Date.now() / 90) * 1.5} size={100} />
        </g>
      )}
      {/* the tripod stands in front of the burner: let clicks through to it, then add a hit area over the burner */}
      <SheetItem set="m1-bahan2" id="kaki_tiga" cx={VX} cy={tripTop + td.h / 2} size={tripSize} pointerEvents="none" />
      <rect x={VX - bd.w * 0.62} y={bunTop - (burner ? 90 : 10)} width={bd.w * 1.24} height={FRONT - bunTop + (burner ? 90 : 10)} fill="transparent" style={{ cursor: 'pointer' }} onClick={(e) => (e.stopPropagation(), toggle())}>
        <title>{burner ? 'Klik untuk mematikan pembakar Bunsen' : 'Klik untuk menyalakan pembakar Bunsen'}</title>
      </rect>
      <Vessel
        kind="gelas-kimia"
        x={b.x}
        y={b.y}
        w={b.w}
        level={level}
        color="#dbeafe"
        opacity={0.42}
        bubbles={boilBubbleRate(waterT)} bubbleColor="#64748b"
        onClick={() => select('air_didih')}
        behind={<Thermo x={VX - 40} top={g.cav.y - 70} height={250} T={waterT} obj="termometer" tagSide="right" />}
      />
      {waterT >= 90 && (
        <g pointerEvents="none">
          {[0, 1, 2].map((i) => {
            const ph = ((tSteam.current * 0.35 + i / 3) % 1);
            return <SheetItem key={i} set="m1-bahan2" id="uap" cx={VX + 20 + i * 30} cy={g.cav.y - 60 - ph * 120} size={150 + ph * 60} opacity={Math.min(1, (waterT - 90) / 10) * Math.sin(ph * Math.PI) * 0.85} />;
          })}
        </g>
      )}
      {boiling && <Tag x={VX + 230} y={g.cav.y + 120} text="gelembung uap H₂O" lx={VX + 30} ly={surf + 60} tone="navy" anchor="middle" />}
      {burner && <Tag x={VX + 160} y={bunTop + 40} text="nyala Bunsen" lx={VX + 20} ly={bunTop - 30} tone="amber" anchor="start" />}
      {colorLabels && <ColorTag x={VX} y={FRONT + 38} anchor="middle" name="bening (air)" swatch="#dbeafe" />}
      {micro && <MicroLens {...LENS} scene={SC_BOIL} kind="fisika" mode={waterT < 60 ? 'idle' : boiling ? 'run' : 'idle'} caption="Lensa: H₂O(l) → H₂O(g)" />}
    </g>
  );
};

/* =========================================================== 2 · ENDAPAN === */

export const EndapanKimia: React.FC<BenchProps> = ({ ox }) => {
  const r = useRun((s) => s);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const pour = usePour();
  const tw = 250;
  const th = (tw * 1600) / 900;
  const tx = VX - tw / 2;
  const ty = BOTTOM - th * (1468 / 1600);
  const g = vesselGeom('tabung', tx, ty, tw)!;
  const target = { x: g.cav.x - 40, y: g.cav.y - 60, w: g.cav.w + 80, h: g.cav.h + 60 };
  const doPb = () => !r.pb && pour.start('pb', 2.2, { done: () => setRun({ pb: true }) });
  const doKi = () => r.pb && !r.ki && pour.start('ki', 2.2, { mid: () => setRun({ ki: true, ppT: 0 }) });
  useStepRequest('kimia', () => (!r.pb ? doPb() : doKi()));
  const formed = r.ki ? precipitateFormed(r.ppT) : 0;
  const settle = r.ki ? 1 - suspended(Math.max(0, r.ppT - 2.5), 5) : 0;
  const level = r.ki ? 0.62 : r.pb ? 0.36 : pour.id === 'pb' ? 0.36 * Math.max(0, (pour.p - 0.25) / 0.55) : 0;
  const col = blendHex('#e0f2fe', '#facc15', formed * (1 - settle * 0.85));
  const surf = g.surface(Math.max(0.001, level));
  const rim: [number, number] = [g.cav.x + 6, g.cav.y - 2];
  const steps: Step[] = [
    { text: 'Tuang Pb(NO₃)₂ (bening)', done: r.pb },
    { text: 'Tuang KI (bening)', done: r.ki },
    { text: 'Amati endapan kuning', done: settle > 0.6 },
  ];
  const cloudN = Math.round(70 * formed * (1 - settle));
  return (
    <g>
      <BenchHeader {...HDR} kind="kimia" title="Pb(NO₃)₂ + KI → PbI₂↓" sub="Dua larutan bening → endapan kuning" />
      <StepsCard {...STEPS} steps={steps} />
      <Shadow cx={VX} y={BOTTOM} w={110} />
      <Vessel kind="tabung" x={tx} y={ty} w={tw} level={level} color={col} opacity={0.38 + 0.5 * formed * (1 - settle * 0.8)} precipitate={r.ki ? { amount: 0.15 + formed * settle * 0.85, color: '#eab308' } : undefined} onClick={() => select('tabung')}>
        {Array.from({ length: cloudN }, (_, i) => {
          const k = (i * 0.6180339) % 1;
          const yy = surf + 10 + ((k + r.ppT * 0.05 * (1 + (i % 3))) % 1) * (g.cav.y + g.cav.h - surf - 20);
          return <circle key={i} cx={g.cav.x + 8 + ((i * 0.37) % 1) * (g.cav.w - 16)} cy={yy} r={1.8 + (i % 3)} fill="#facc15" stroke="#ca8a04" strokeWidth={0.6} />;
        })}
      </Vessel>
      {formed > 0.3 && <Tag x={VX + 80} y={g.cav.y + 40} text="endapan PbI₂ kuning" lx={VX + 6} ly={g.cav.y + g.cav.h - 14} tone="amber" anchor="start" />}
      {colorLabels && level > 0 && <ColorTag x={VX} y={BOTTOM + 42} anchor="middle" name={r.ki ? 'kuning terang (endapan)' : 'bening / tak berwarna'} swatch={r.ki ? '#facc15' : '#e0f2fe'} />}
      <DragSprite obj="pb" set="m1-bahan" id="botol_bening" cx={SHELF_X[0]} bottom={SHELF} size={BOTTLE} shelf ox={ox} target={target} onDrop={doPb} disabled={r.pb} hidden={pour.id === 'pb'} label={{ f: 'Pb(NO3)2', sub: '0,1 M', at: [0.5, 0.665, 0.62] }} caption="timbal(II) nitrat" hint={!r.pb} />
      <DragSprite obj="ki" set="m1-bahan" id="botol_tetes" cx={SHELF_X[1]} bottom={SHELF} size={170} shelf ox={ox} target={target} onDrop={doKi} disabled={!r.pb || r.ki} hidden={pour.id === 'ki'} label={{ f: 'KI', sub: '0,1 M', at: [0.5, 0.71, 0.62] }} caption="kalium iodida" hint={r.pb && !r.ki} />
      {pour.id === 'pb' && <Pourer set="m1-bahan" id="botol_bening" size={BOTTLE} R={rim} p={pour.p} stream={{ color: '#bae6fd', toY: surf }} label={{ f: 'Pb(NO3)2', sub: '0,1 M', at: [0.5, 0.665, 0.62] }} />}
      {pour.id === 'ki' && <Pourer set="m1-bahan" id="botol_tetes" size={170} R={[g.cav.x + g.cav.w - 6, g.cav.y - 2]} side="right" p={pour.p} stream={{ color: '#bae6fd', toY: surf }} label={{ f: 'KI', sub: '0,1 M', at: [0.5, 0.71, 0.62] }} />}
      {micro && <MicroLens {...LENS} scene={SC_ENDAPAN} kind="kimia" mode={!r.ki ? 'idle' : settle < 0.5 ? 'run' : 'done'} u={16} caption="Lensa: Pb²⁺ + 2I⁻ → PbI₂(s)" />}
    </g>
  );
};

export const EndapanFisika: React.FC<BenchProps> = ({ ox }) => {
  const r = useRun((s) => s);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const pour = usePour();
  const b = beakerAt();
  const g = vesselGeom('gelas-kimia', b.x, b.y, b.w)!;
  const target = { x: g.cav.x, y: g.cav.y - 60, w: g.cav.w, h: g.cav.h + 60 };
  const doSand = () => !r.sand && pour.start('pasir', 2.4, { mid: () => setRun({ sand: true, sandT: 0 }) });
  const doStir = () => r.sand && pour.id === null && pour.start('aduk', 2.6, { done: () => setRun({ stirT: 0 }) });
  useStepRequest('fisika', () => (!r.sand ? doSand() : doStir()));
  const level = 0.55;
  const surf = g.surface(level);
  const stirring = pour.id === 'aduk';
  const susp = stirring ? Math.min(1, pour.p * 1.6) : r.stirT >= 0 ? suspended(r.stirT, 3.2) : r.sand ? suspended(r.sandT, 1.2) * 0.4 : 0;
  const settled = r.sand ? 1 - susp : 0;
  const col = blendHex('#dbeafe', '#c8a774', susp * 0.8);
  const steps: Step[] = [
    { text: 'Masukkan pasir ke air', done: r.sand },
    { text: 'Aduk dengan pengaduk', done: r.stirT >= 0 },
    { text: 'Amati pasir mengendap', done: r.stirT > 6 },
  ];
  const grains = Math.round(80 * susp);
  return (
    <g>
      <BenchHeader {...HDR} kind="fisika" title="Pasir diaduk dalam air" sub="Mengendap lagi — tanpa zat baru" />
      <StepsCard {...STEPS} steps={steps} />
      <Shadow cx={VX} y={BOTTOM} w={BEAKER_W} />
      <Vessel kind="gelas-kimia" x={b.x} y={b.y} w={b.w} level={level} color={col} opacity={0.4 + susp * 0.35} precipitate={r.sand ? { amount: 0.2 + settled * 0.7, color: '#c8a774' } : undefined} onClick={() => select('gelas_pasir')}>
        {Array.from({ length: grains }, (_, i) => {
          const k = (i * 0.754877) % 1;
          return <circle key={i} cx={g.cav.x + 10 + ((i * 0.569) % 1) * (g.cav.w - 20) + Math.sin(i + (r.stirT + pour.p) * 6) * 6} cy={surf + 8 + k * (g.cav.y + g.cav.h - surf - 16)} r={1.5 + (i % 3) * 0.9} fill="#b08953" />;
        })}
        {stirring && (
          <g transform={`translate(${Math.sin(pour.p * Math.PI * 7) * g.cav.w * 0.3} 0)`}>
            <SheetItem set="alat" id="pengaduk" cx={VX} cy={g.cav.y + g.cav.h * 0.45} size={g.cav.h * 1.2} transform={`rotate(-35 ${VX} ${g.cav.y + g.cav.h * 0.45})`} />
          </g>
        )}
      </Vessel>
      {stirring && (
        <g transform={`translate(${Math.sin(pour.p * Math.PI * 7) * g.cav.w * 0.3} 0)`} pointerEvents="none">
          <clipPath id="stir-top">
            <rect x={-400} y={0} width={1600} height={g.cav.y + 4} />
          </clipPath>
          <g clipPath="url(#stir-top)">
            <SheetItem set="alat" id="pengaduk" cx={VX} cy={g.cav.y + g.cav.h * 0.45} size={g.cav.h * 1.2} transform={`rotate(-35 ${VX} ${g.cav.y + g.cav.h * 0.45})`} />
          </g>
        </g>
      )}
      {r.sand && r.stirT > 4 && <Tag x={VX + 120} y={g.cav.y - 40} text="pasir tetap pasir (SiO₂)" lx={VX + 20} ly={g.cav.y + g.cav.h - 14} tone="navy" anchor="middle" />}
      {colorLabels && <ColorTag x={VX} y={BOTTOM + 42} anchor="middle" name={susp > 0.3 ? 'cokelat keruh (pasir melayang)' : 'bening'} swatch={col} />}
      {!r.sand || pour.id === 'pasir' ? (
        <DragSprite obj="pasir" set="m1-bahan" id="pasir" cx={120} bottom={FRONT} size={200} ox={ox} target={target} onDrop={doSand} hidden={pour.id === 'pasir'} caption="pasir" hint />
      ) : (
        <Sprite set="alat" id="kaca_arloji" cx={120} bottom={FRONT} size={150} />
      )}
      {pour.id === 'pasir' && <Pourer set="m1-bahan" id="pasir" size={200} R={[g.cav.x + 16, g.cav.y - 10]} mouth={[itemDims('m1-bahan', 'pasir', 200).w * 0.46, -10]} angle={70} p={pour.p} stream={{ color: '#d6b98c', toY: surf + 40, kind: 'grains' }} />}
      {!stirring && <DragSprite obj="pengaduk" set="alat" id="pengaduk" cx={690} bottom={FRONT} size={180} ox={ox} target={target} onDrop={doStir} disabled={!r.sand} caption="batang pengaduk" hint={r.sand && r.stirT < 0} />}
      {micro && <MicroLens {...LENS} scene={SC_PASIR} kind="fisika" mode={!r.sand ? 'idle' : r.stirT >= 0 && r.stirT < 6 ? 'run' : r.stirT >= 6 ? 'done' : 'idle'} caption="Lensa: pasir + air" />}
    </g>
  );
};

/* ============================================================= 3 · WARNA === */

export const WarnaKimia: React.FC<BenchProps> = ({ ox }) => {
  const variant = useCiri((s) => s.warnaVariant);
  return variant === 'apel' ? <ApelKimia ox={ox} /> : <KmnoKimia ox={ox} />;
};

const KmnoKimia: React.FC<BenchProps> = ({ ox }) => {
  const r = useRun((s) => s);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const pour = usePour();
  const b = beakerAt();
  const g = vesselGeom('gelas-kimia', b.x, b.y, b.w)!;
  const target = { x: g.cav.x, y: g.cav.y - 60, w: g.cav.w, h: g.cav.h + 60 };
  const doK = () => !r.kmno4 && pour.start('kmno4', 2.2, { done: () => setRun({ kmno4: true }) });
  const doO = () => r.kmno4 && !r.oks && pour.start('oks', 2.2, { mid: () => setRun({ oks: true, oksT: 0 }) });
  useStepRequest('kimia', () => (!r.kmno4 ? doK() : doO()));
  const leftK = r.oks ? permanganateLeft(r.oksT) : 1;
  const level = r.oks ? 0.62 : r.kmno4 ? 0.4 : pour.id === 'kmno4' ? 0.4 * Math.max(0, (pour.p - 0.25) / 0.55) : 0;
  const col = blendHex('#f1f5f9', '#7e22ce', leftK);
  const surf = g.surface(Math.max(0.001, level));
  const steps: Step[] = [
    { text: 'Tuang KMnO₄ (ungu)', done: r.kmno4 },
    { text: 'Tuang asam oksalat', done: r.oks },
    { text: 'Amati ungu → bening', done: leftK < 0.05 },
  ];
  const nm = leftK > 0.7 ? 'ungu tua (KMnO₄)' : leftK > 0.25 ? 'ungu muda (memudar)' : leftK > 0.05 ? 'merah muda pucat' : 'bening (Mn²⁺)';
  return (
    <g>
      <BenchHeader {...HDR} kind="kimia" title="KMnO₄ + asam oksalat" sub="Warna ungu hilang permanen → zat baru" />
      <StepsCard {...STEPS} steps={steps} note={r.oks && leftK > 0.9 ? 'Tunggu sebentar…' : undefined} />
      <Shadow cx={VX} y={BOTTOM} w={BEAKER_W} />
      <Vessel kind="gelas-kimia" x={b.x} y={b.y} w={b.w} level={level} color={col} opacity={0.3 + 0.6 * leftK} bubbles={r.oks && leftK > 0.03 && leftK < 0.97 ? 5 : 0} bubbleColor="#64748b" onClick={() => select('gelas')} />
      {r.oks && leftK < 0.5 && <Tag x={VX + 120} y={g.cav.y - 40} text="ungu hilang, CO₂ lepas" lx={VX + 30} ly={surf + 50} tone="violet" anchor="middle" />}
      {colorLabels && level > 0 && <ColorTag x={VX} y={BOTTOM + 42} anchor="middle" name={nm} swatch={col} />}
      <DragSprite obj="kmno4" set="alat" id="botol" cx={SHELF_X[0]} bottom={SHELF} size={175} shelf ox={ox} target={target} onDrop={doK} disabled={r.kmno4} hidden={pour.id === 'kmno4'} label={{ f: 'KMnO4', sub: '0,01 M', at: [0.5, 0.66, 0.62] }} caption="kalium permanganat" hint={!r.kmno4} />
      <DragSprite obj="oksalat" set="m1-bahan" id="botol_bening" cx={SHELF_X[1]} bottom={SHELF} size={BOTTLE} shelf ox={ox} target={target} onDrop={doO} disabled={!r.kmno4 || r.oks} hidden={pour.id === 'oks'} label={{ f: 'H2C2O4', sub: '+ H₂SO₄ encer', at: [0.5, 0.665, 0.62] }} caption="asam oksalat" hint={r.kmno4 && !r.oks} />
      {pour.id === 'kmno4' && <Pourer set="alat" id="botol" size={175} R={[g.cav.x + 10, g.cav.y - 4]} p={pour.p} stream={{ color: '#7e22ce', toY: surf, opacity: 0.85 }} label={{ f: 'KMnO4', sub: '0,01 M', at: [0.5, 0.66, 0.62] }} />}
      {pour.id === 'oks' && <Pourer set="m1-bahan" id="botol_bening" size={BOTTLE} R={[g.cav.x + g.cav.w - 10, g.cav.y - 4]} side="right" p={pour.p} stream={{ color: '#e0f2fe', toY: surf }} label={{ f: 'H2C2O4', sub: '+ H₂SO₄ encer', at: [0.5, 0.665, 0.62] }} />}
      {micro && <MicroLens {...LENS} scene={SC_KMNO4} kind="kimia" mode={!r.oks ? 'idle' : leftK > 0.05 ? 'run' : 'done'} u={15} caption="Lensa: MnO₄⁻ → Mn²⁺ + H₂O" />}
    </g>
  );
};

const ApelKimia: React.FC<BenchProps> = ({ ox }) => {
  const r = useRun((s) => s);
  const apelMin = Math.floor(r.apelMin);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const pour = usePour();
  const m = getManifest('m1-apel');
  const halfW = 262;
  const seg = m?.layers.find((l) => l.id === 'segar');
  const W = seg ? (halfW * m!.width) / seg.bbox[2] : 600;
  const am = useMemo(() => (m && seg ? artMap(m, VX - ((seg.bbox[0] + seg.bbox[2] / 2) / m.width) * W, BOTTOM - 20 - ((seg.bbox[1] + seg.bbox[3]) / m.width) * W, W) : null), [m, seg, W]);
  const target = { x: VX - 130, y: BOTTOM - 280, w: 260, h: 260 };
  const doCut = () => !r.apelCut && pour.start('pisau', 1.4, { done: () => setRun({ apelCut: true, apelMin: 0 }) });
  useStepRequest('kimia', doCut);
  const brown = r.apelCut ? appleBrowning(r.apelMin) : 0;
  const steps: Step[] = [
    { text: 'Iris apel dengan pisau', done: r.apelCut },
    { text: 'Biarkan di udara', done: r.apelMin > 10 },
    { text: 'Amati warna cokelat', done: r.apelMin >= 60 },
  ];
  return (
    <g>
      <BenchHeader {...HDR} kind="kimia" title="Irisan apel di udara" sub="Daging apel bereaksi dengan O₂ → cokelat" />
      <StepsCard {...STEPS} steps={steps} note={r.apelCut ? `Waktu dipercepat: ${apelMin} menit` : undefined} />
      <Shadow cx={VX} y={BOTTOM - 16} w={270} />
      {!r.apelCut ? (
        <g onClick={() => select('apel')} style={{ cursor: 'pointer' }}>
          <Sprite set="m1-bahan" id="apel_utuh" cx={VX} bottom={BOTTOM - 10} size={250} shadow={false} />
          {pour.id === 'pisau' && (
            <g transform={`translate(${VX + 40 - pour.p * 60} ${BOTTOM - 260 + pour.p * 170}) rotate(-20)`}>
              <SheetItem set="m1-bahan" id="pisau" cx={0} cy={0} size={200} />
            </g>
          )}
        </g>
      ) : (
        am && (
          <g onClick={() => select('apel')} style={{ cursor: 'pointer' }}>
            <ArtLayer a={am} id="segar" />
            <ArtLayer a={am} id="coklat" opacity={brown} />
          </g>
        )
      )}
      {r.apelCut && (
        <g pointerEvents="none">
          <rect x={VX - 110} y={BOTTOM + 8} width={220} height={40} rx={20} fill="#0f172a" />
          <text x={VX} y={BOTTOM + 35} textAnchor="middle" fontSize={19} fontWeight={800} fill="#fff">
            ⏱ {apelMin} menit di udara
          </text>
        </g>
      )}
      {brown > 0.4 && <Tag x={VX + 170} y={BOTTOM - 300} text="cokelat — zat warna baru" lx={VX + 50} ly={BOTTOM - 140} tone="amber" anchor="middle" />}
      {colorLabels && r.apelCut && <ColorTag x={VX} y={BOTTOM + 92} anchor="middle" name={brown > 0.6 ? 'cokelat (teroksidasi)' : brown > 0.25 ? 'krem kecokelatan' : 'krem pucat (segar)'} swatch={blendHex('#fdf6e3', '#a16207', brown)} />}
      {!r.apelCut && <DragSprite obj="pisau" set="m1-bahan" id="pisau" cx={690} bottom={FRONT} size={170} ox={ox} target={target} onDrop={doCut} hidden={pour.id === 'pisau'} caption="pisau" hint />}
      {micro && <MicroLens {...LENS} scene={SC_APEL} kind="kimia" mode={!r.apelCut ? 'idle' : brown < 0.9 ? 'run' : 'done'} u={15} caption="Lensa: katekol + O₂ → kuinon" />}
    </g>
  );
};

export const WarnaFisika: React.FC<BenchProps> = ({ ox }) => {
  const r = useRun((s) => s);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const pour = usePour();
  const b = beakerAt();
  const g = vesselGeom('gelas-kimia', b.x, b.y, b.w)!;
  const target = { x: g.cav.x, y: g.cav.y - 60, w: g.cav.w, h: g.cav.h + 60 };
  const total = r.syrupMl + r.waterMl;
  const full = total >= 360;
  const doSyrup = () => r.syrupMl === 0 && pour.start('sirup', 2.2, { mid: () => setRun((s) => ({ syrupMl: s.syrupMl + 20 })) });
  const doWater = () => r.syrupMl > 0 && !full && pour.start('air', 2.0, { mid: () => setRun((s) => ({ waterMl: s.waterMl + 80 })) });
  useStepRequest('fisika', () => (r.syrupMl === 0 ? doSyrup() : doWater()));
  const frac = syrupFraction(r.syrupMl, r.waterMl);
  const k = Math.min(1, frac * 5.5);
  const col = blendHex('#e0f2fe', '#dc2626', k);
  const level = Math.min(0.92, total / 400);
  const surf = g.surface(level);
  const steps: Step[] = [
    { text: 'Tuang sirup merah ke air', done: r.syrupMl > 0 },
    { text: 'Tambah air (botol semprot)', done: r.waterMl > 100 },
    { text: 'Amati: merah makin muda', done: r.waterMl > 180 },
  ];
  const nm = k > 0.75 ? 'merah tua' : k > 0.45 ? 'merah' : k > 0.2 ? 'merah muda' : k > 0 ? 'merah muda pucat' : 'bening (air)';
  return (
    <g>
      <BenchHeader {...HDR} kind="fisika" title="Sirup merah + air" sub="Warna hanya memudar (pengenceran)" />
      <StepsCard {...STEPS} steps={steps} note={r.syrupMl > 0 ? `Kadar sirup ${(frac * 100).toFixed(1).replace('.', ',')} %` : undefined} />
      <Shadow cx={VX} y={BOTTOM} w={BEAKER_W} />
      <Vessel kind="gelas-kimia" x={b.x} y={b.y} w={b.w} level={level} color={col} opacity={0.35 + 0.5 * k} onClick={() => select('gelas_sirup')} />
      {r.waterMl > 100 && <Tag x={VX + 120} y={g.cav.y - 40} text="tetap sirup + air" lx={VX + 30} ly={surf + 40} tone="navy" anchor="middle" />}
      {colorLabels && <ColorTag x={VX} y={BOTTOM + 42} anchor="middle" name={nm} swatch={col} />}
      <DragSprite obj="sirup" set="m1-bahan" id="sirup" cx={SHELF_X[0]} bottom={SHELF} size={185} shelf ox={ox} target={target} onDrop={doSyrup} disabled={r.syrupMl > 0} hidden={pour.id === 'sirup'} label={{ f: 'SIRUP', at: [0.5, 0.63, 0.66], color: '#b91c1c' }} caption="sirup merah" hint={r.syrupMl === 0} />
      <DragSprite obj="air" set="m1-bahan" id="botol_semprot" cx={SHELF_X[1]} bottom={SHELF} size={175} shelf ox={ox} target={target} onDrop={doWater} disabled={r.syrupMl === 0 || full} hidden={pour.id === 'air'} caption={full ? 'gelas penuh' : 'air (tambah 80 mL)'} hint={r.syrupMl > 0 && !full} />
      {pour.id === 'sirup' && <Pourer set="m1-bahan" id="sirup" size={185} R={[g.cav.x + 10, g.cav.y - 4]} p={pour.p} stream={{ color: '#dc2626', toY: surf, opacity: 0.9 }} label={{ f: 'SIRUP', at: [0.5, 0.63, 0.66], color: '#b91c1c' }} />}
      {pour.id === 'air' && <Pourer set="m1-bahan" id="botol_semprot" size={175} R={[g.cav.x + g.cav.w - 12, g.cav.y - 6]} side="right" angle={75} mouth={[-itemDims('m1-bahan', 'botol_semprot', 175).w * 0.45, -itemDims('m1-bahan', 'botol_semprot', 175).h * 0.38]} p={pour.p} stream={{ color: '#bae6fd', toY: surf }} />}
      {micro && <MicroLens {...LENS} scene={SC_SIRUP} kind="fisika" mode={r.syrupMl === 0 ? 'idle' : r.waterMl > 100 ? 'done' : 'idle'} u={16} caption="Lensa: zat warna + air" />}
    </g>
  );
};

/* ============================================================== 4 · SUHU === */

export const SuhuKimia: React.FC<BenchProps> = ({ ox }) => {
  const r = useRun((s) => s);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const pour = usePour();
  const b = beakerAt();
  const g = vesselGeom('gelas-kimia', b.x, b.y, b.w)!;
  const target = { x: g.cav.x, y: g.cav.y - 60, w: g.cav.w, h: g.cav.h + 60 };
  const doCao = () => !r.cao && pour.start('cao', 2.4, { mid: () => setRun({ cao: true, caoT: 0 }) });
  useStepRequest('kimia', doCao);
  const T = r.cao ? caoTemp(25, 10, 50, r.caoT) : 25;
  const level = 0.42;
  const surf = g.surface(level);
  const milky = r.cao ? Math.min(0.75, r.caoT * 0.25) : 0;
  const steps: Step[] = [
    { text: 'Catat suhu awal air: 25 °C', done: true },
    { text: 'Masukkan kapur tohor (CaO)', done: r.cao },
    { text: 'Amati suhu naik drastis', done: T > 70 },
  ];
  return (
    <g>
      <BenchHeader {...HDR} kind="kimia" title="CaO + H₂O → Ca(OH)₂ + kalor" sub="Suhu wadah naik drastis (eksoterm)" />
      <StepsCard {...STEPS} steps={steps} note="10 g CaO + 50 mL air" />
      <Shadow cx={VX} y={BOTTOM} w={BEAKER_W} />
      {T > 45 && (
        <g pointerEvents="none" opacity={Math.min(1, (T - 45) / 25)}>
          {[-1, 0, 1].map((i) => (
            <path key={i} d={`M ${VX + 40 + i * 60} ${g.cav.y - 20} q 12 -18 0 -36 q -12 -18 0 -36`} fill="none" stroke="#f97316" strokeWidth={4} strokeLinecap="round" opacity={0.55} />
          ))}
        </g>
      )}
      <Vessel
        kind="gelas-kimia"
        x={b.x}
        y={b.y}
        w={b.w}
        level={level}
        color="#e0f2fe"
        opacity={0.4}
        cloudy={milky}
        precipitate={r.cao ? { amount: 0.55 - Math.min(0.3, r.caoT * 0.02), color: '#f1f5f9' } : undefined}
        bubbles={T > 80 ? 10 : 0} bubbleColor="#64748b"
        onClick={() => select('gelas')}
        behind={<Thermo x={VX - 60} top={g.cav.y - 110} height={300} T={T} obj="termometer" tagSide="right" />}
      />
      {T > 72 && <SheetItem set="m1-bahan2" id="uap" cx={VX + 40} cy={g.cav.y - 70} size={150} opacity={Math.min(0.8, (T - 72) / 10)} pointerEvents="none" />}
      {T > 55 && <Tag x={VX + 150} y={g.cav.y + 60} text="panas! kalor dilepas" lx={VX + 40} ly={surf + 40} tone="red" anchor="middle" />}
      {colorLabels && <ColorTag x={VX} y={BOTTOM + 42} anchor="middle" name={milky > 0.3 ? 'putih keruh (air kapur)' : 'bening'} swatch={milky > 0.3 ? '#f8fafc' : '#e0f2fe'} />}
      {!r.cao || pour.id === 'cao' ? (
        <DragSprite obj="cao" set="m1-bahan" id="kapur" cx={120} bottom={FRONT} size={200} ox={ox} target={target} onDrop={doCao} hidden={pour.id === 'cao'} caption="kapur tohor (CaO)" hint />
      ) : (
        <Sprite set="alat" id="kaca_arloji" cx={120} bottom={FRONT} size={150} />
      )}
      {pour.id === 'cao' && <Pourer set="m1-bahan" id="kapur" size={200} R={[g.cav.x + 16, g.cav.y - 10]} mouth={[itemDims('m1-bahan', 'kapur', 200).w * 0.46, -10]} angle={70} p={pour.p} stream={{ color: '#f8fafc', toY: surf + 60, kind: 'grains' }} />}
      {micro && <MicroLens {...LENS} scene={SC_SUHU} kind="kimia" mode={!r.cao ? 'idle' : T < 75 ? 'run' : 'done'} u={23} caption="Lensa: CaO + H₂O → Ca(OH)₂" />}
    </g>
  );
};

export const SuhuFisika: React.FC<BenchProps> = ({ ox }) => {
  const r = useRun((s) => s);
  const micro = useUi((s) => s.micro);
  const pour = usePour();
  const b = beakerAt();
  const g = vesselGeom('gelas-kimia', b.x, b.y, b.w)!;
  const target = { x: g.cav.x, y: g.cav.y - 60, w: g.cav.w, h: g.cav.h + 60 };
  const doMix = () => !r.mixed && pour.start('panas', 2.4, { mid: () => setRun({ mixed: true, mixT: 0 }) });
  useStepRequest('fisika', doMix);
  const Tmix = mixTemp(50, 80, 50, 20);
  const T = r.mixed ? Tmix + (20 - Tmix) * Math.exp(-r.mixT * 1.2) : 20;
  const level = r.mixed ? 0.66 : 0.33;
  const surf = g.surface(level);
  const hw = 170;
  const hb = beakerAt(hw, FRONT, 125);
  const hg = vesselGeom('gelas-kimia', hb.x, hb.y, hb.w)!;
  const steps: Step[] = [
    { text: 'Air dingin 50 mL: 20 °C', done: true },
    { text: 'Tuang air panas 80 °C', done: r.mixed },
    { text: 'Suhu campuran ≈ 50 °C', done: r.mixed && r.mixT > 3 },
  ];
  const hotBeaker = (cx: number, bottom: number) => {
    const bb = beakerAt(hw, bottom, cx);
    return <Vessel kind="gelas-kimia" x={bb.x} y={bb.y} w={bb.w} level={0.6} color="#fed7aa" opacity={0.45} />;
  };
  return (
    <g>
      <BenchHeader {...HDR} kind="fisika" title="Air panas + air dingin" sub="Suhu berubah, tetapi tidak ada zat baru" />
      <StepsCard {...STEPS} steps={steps} />
      <Shadow cx={VX} y={BOTTOM} w={BEAKER_W} />
      <Vessel kind="gelas-kimia" x={b.x} y={b.y} w={b.w} level={level} color={r.mixed ? '#e0f2fe' : '#bfdbfe'} opacity={0.42} onClick={() => select('air_dingin')} behind={<Thermo x={VX - 60} top={g.cav.y - 110} height={300} T={T} obj="termometer" tagSide="right" />} />
      {!r.mixed && (
        <DragSprite obj="air_panas" set="" id="" cx={110} bottom={FRONT} size={hw} box={{ w: hw, h: hw * 1.12 }} ox={ox} target={target} onDrop={doMix} hidden={pour.id === 'panas'} render={hotBeaker} hint />
      )}
      {!r.mixed && pour.id !== 'panas' && <SheetItem set="m1-bahan2" id="uap" cx={125} cy={hg.cav.y - 50} size={100} opacity={0.6} pointerEvents="none" />}
      {!r.mixed && pour.id !== 'panas' && <Tag x={125} y={FRONT + 28} text="air panas 80 °C · 50 mL" tone="red" size={15} />}
      {pour.id === 'panas' && <Pourer set="" id="" size={0} R={[g.cav.x + 10, g.cav.y - 6]} p={pour.p} stream={{ color: '#fdba74', toY: surf }} />}
      {pour.id === 'panas' && <HotPour p={pour.p} R={[g.cav.x + 10, g.cav.y - 6]} w={hw} />}
      {r.mixed && r.mixT > 3 && <Tag x={VX + 120} y={g.cav.y - 40} text="hanya air bercampur, tetap H₂O" lx={VX + 30} ly={surf + 40} tone="navy" anchor="middle" />}
      {micro && <MicroLens {...LENS} scene={SC_CAMPUR} kind="fisika" mode={!r.mixed ? 'idle' : r.mixT < 3 ? 'run' : 'done'} caption="Lensa: H₂O panas + H₂O dingin" />}
    </g>
  );
};

/** beaker tilting at the rim (pour of the hot water) */
const HotPour: React.FC<{ p: number; R: [number, number]; w: number }> = ({ p, R, w }) => {
  const h = (w * 1200) / 900;
  const tilt = p < 0.22 ? p / 0.22 : p > 0.8 ? 1 - (p - 0.8) / 0.2 : 1;
  const a = ((15 + 80 * tilt) * Math.PI) / 180;
  // spout ≈ top-left corner of the glass relative to the art centre
  const v: [number, number] = [w * 0.44, -h * 0.33];
  const mx = v[0] * Math.cos(a) - v[1] * Math.sin(a);
  const my = v[0] * Math.sin(a) + v[1] * Math.cos(a);
  const cx = R[0] - mx;
  const cy = R[1] - my;
  const bb = { x: cx - w / 2, y: cy - h / 2 };
  return (
    <g transform={`rotate(${(a * 180) / Math.PI} ${cx} ${cy})`} pointerEvents="none">
      <Vessel kind="gelas-kimia" x={bb.x} y={bb.y} w={w} level={0.6 * (1 - Math.max(0, (p - 0.25) / 0.55))} color="#fed7aa" opacity={0.45} />
    </g>
  );
};

/* --------------------------------------------------------------- tick --- */

/** Advance every station timer (called from the scene's frame loop). */
export function tickRun(dt: number) {
  const s = getRun();
  const p: Partial<typeof s> = {};
  if (s.mg && s.mgT < 120) p.mgT = s.mgT + dt;
  if (s.popT >= 0 && s.popT < POP_END) p.popT = Math.min(POP_END, s.popT + dt);
  if (s.burner) p.waterT = Math.min(100, s.waterT + 6 * dt);
  else if (s.waterT > 25) p.waterT = Math.max(25, s.waterT - 1.2 * dt);
  if (s.ki && s.ppT < 60) p.ppT = s.ppT + dt;
  if (s.sand && s.sandT < 60) p.sandT = s.sandT + dt;
  if (s.stirT >= 0 && s.stirT < 60) p.stirT = s.stirT + dt;
  if (s.oks && s.oksT < 60) p.oksT = s.oksT + dt;
  if (s.apelCut && s.apelMin < 90) p.apelMin = Math.min(90, s.apelMin + dt * 3);
  if (s.cao && s.caoT < 120) p.caoT = s.caoT + dt;
  if (s.mixed && s.mixT < 30) p.mixT = s.mixT + dt;
  if (Object.keys(p).length) setRun(p);
}

export { getCiri };
