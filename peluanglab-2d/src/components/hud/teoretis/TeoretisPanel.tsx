import React from 'react';
import { ArrowLeftRight, Camera, Eraser, FastForward, FileSpreadsheet, Play, RotateCcw, Trash2 } from 'lucide-react';
import { DeviceSettings, EventBuilder, EventSummary, NavRow } from '../DeviceControls';
import { Chip, DockButton, NumberInput, Section } from '../ui';
import { KatexMath } from '../KatexMath';
import { getDevice, setEventA, setEventB, useDevice } from '../../../store/deviceStore';
import { useUi } from '../../../store/uiStore';
import { downloadStagePng } from '../../../store/exportData';
import {
  clearHistory,
  exportHistoryCsv,
  repeatRun,
  runTrials,
  setN,
  setTeoretis,
  skipAnimation,
  useTeoretis,
  type TeoretisSub,
} from '../../../store/teoretisStore';
import { buildEvent, eventOutcomes, sampleSpace } from '../../../math/devices';
import { fmtNum, probTex, simplify, type ProbFormat } from '../../../math/fraction';
import { N_MAX, N_MIN, N_QUICK, N_STEP, expectedFrequency } from '../../../math/teoretis';

const BLUE = '#2563eb';
const ORANGE = '#f97316';
const PRED = '#7c3aed';

const TABS: Array<{ id: TeoretisSub; label: string }> = [
  { id: '2a', label: '2A · Komparator Peluang' },
  { id: '2b', label: '2B · Frekuensi Harapan' },
];

export const TeoretisNav: React.FC = () => {
  const sub = useTeoretis((s) => s.sub);
  return <NavRow tabs={TABS} value={sub} onChange={(v) => setTeoretis({ sub: v })} />;
};

export const TeoretisPanel: React.FC = () => {
  const sub = useTeoretis((s) => s.sub);
  return sub === '2a' ? <Panel2A /> : <Panel2B />;
};

/* -------------------------------------------------------------------- 2A --- */

const Panel2A: React.FC = () => {
  const eventA = useDevice((s) => s.eventA);
  const eventB = useDevice((s) => s.eventB);
  return (
    <>
      <Section title="Kejadian A (biru)" accent={BLUE}>
        <EventBuilder name="A" color={BLUE} spec={eventA} onChange={setEventA} />
        <div className="mt-2">
          <EventSummary name="A" color={BLUE} spec={eventA} />
        </div>
      </Section>
      <Section title="Kejadian B (oranye)" accent={ORANGE}>
        <EventBuilder name="B" color={ORANGE} spec={eventB} onChange={setEventB} />
        <div className="mt-2">
          <EventSummary name="B" color={ORANGE} spec={eventB} />
        </div>
      </Section>
      <Section title="Cara membandingkan" accent="#7c3aed">
        <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
          <li>
            Peluang teoretis: <KatexMath tex="P(A) = \dfrac{n(A)}{n(S)}" />.
          </li>
          <li>Karena A dan B memakai ruang sampel yang sama, cukup bandingkan banyak titik sampelnya, n(A) dan n(B).</li>
          <li>Peluang yang lebih besar berarti kejadian itu lebih sering diharapkan muncul.</li>
          <li>Ubah format Pecahan · Desimal · Persen di kanan atas — nilainya tetap sama.</li>
        </ul>
      </Section>
      <DeviceSettings />
    </>
  );
};

/* -------------------------------------------------------------------- 2B --- */

/** KaTeX steps of F_h = P(A) × n, honouring the value format. */
function fhSteps(nA: number, nS: number, n: number, fmt: ProbFormat): string[] {
  const fh = expectedFrequency(nA, nS, n);
  const [a, b] = simplify(nA, nS);
  const nTex = fmtNum(n, 0);
  const val = fmtNum(fh.value, 2).replace(',', '{,}');
  const pSimple = probTex(nA, nS, fmt, false);
  const x = (nA / Math.max(1, nS)) * 10000;
  const pExact = fmt === 'pecahan' || Math.abs(x - Math.round(x)) < 1e-9;
  let last: string;
  if (fmt === 'pecahan' && nA > 0 && b !== 1) {
    last = `F_h(A) = \\tfrac{${fmtNum(a * n, 0)}}{${b}}`;
    if (!fh.isInteger && (fh.frac[0] !== a * n || fh.frac[1] !== b)) last += ` = \\tfrac{${fmtNum(fh.frac[0], 0)}}{${fh.frac[1]}}`;
    last += fh.isInteger ? ` = ${val}` : ` \\approx ${val}`;
  } else {
    last = `F_h(A) ${pExact ? '=' : '\\approx'} ${val}`;
  }
  return [`P(A) = \\dfrac{n(A)}{n(S)} = ${probTex(nA, nS, fmt)}`, `F_h(A) = P(A) \\times n`, `F_h(A) = ${pSimple} \\times ${nTex}`, last];
}

const Panel2B: React.FC = () => {
  const cfg = useDevice((s) => s.cfg);
  const eventA = useDevice((s) => s.eventA);
  const fmt = useUi((s) => s.probFormat);
  const n = useTeoretis((s) => s.n);
  const run = useTeoretis((s) => s.run);
  const running = useTeoretis((s) => s.running);
  const S = sampleSpace(cfg);
  const nA = eventOutcomes(S, buildEvent(cfg, eventA)).length;
  const fh = expectedFrequency(nA, S.length, n);
  const steps = fhSteps(nA, S.length, n, fmt);
  return (
    <>
      <Section title="Kejadian target A" accent={BLUE}>
        <EventBuilder name="A" color={BLUE} spec={eventA} onChange={setEventA} />
        <div className="mt-2">
          <EventSummary name="A" color={BLUE} spec={eventA} />
        </div>
      </Section>
      <Section title="Banyak percobaan n" accent="#f59e0b" right={<NumberInput value={n} onChange={setN} ariaLabel="Banyak percobaan" width="w-20" />}>
        <input
          type="range"
          min={N_MIN}
          max={N_MAX}
          step={N_STEP}
          value={n}
          onChange={(e) => setN(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer"
          style={{ accentColor: '#f59e0b' }}
          aria-label="Slider banyak percobaan"
        />
        <div className="mt-1 flex justify-between text-[11px] font-semibold text-slate-400">
          <span>12</span>
          <span>1.200</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {N_QUICK.map((q) => (
            <Chip key={q} active={n === q} color="#f59e0b" onClick={() => setN(q)}>
              {fmtNum(q, 0)}
            </Chip>
          ))}
        </div>
      </Section>
      <Section title="Kalkulator frekuensi harapan" accent={PRED}>
        <div className="space-y-2 text-[15px] text-slate-800">
          {steps.map((t, i) => (
            <div key={i} className={i === steps.length - 1 ? 'rounded-xl bg-violet-50 px-3 py-2' : 'px-1'}>
              <KatexMath tex={t} />
            </div>
          ))}
          <p className="px-1 text-xs text-slate-700">
            {fh.isInteger ? (
              <>
                Dari <b>{fmtNum(n, 0)}</b> percobaan, kejadian A diharapkan muncul <b className="text-violet-700">{fmtNum(fh.value, 0)} kali</b>.
              </>
            ) : (
              <>
                <KatexMath tex="F_h" /> tidak bulat, jadi dari <b>{fmtNum(n, 0)}</b> percobaan A diharapkan muncul <b className="text-violet-700">≈ {fmtNum(fh.rounded, 0)} kali</b> (tepatnya {fmtNum(fh.value, 2)}).
              </>
            )}
          </p>
          <p className="px-1 text-[11px] text-slate-500">Frekuensi harapan adalah prediksi, bukan janji: hasil percobaan sungguhan biasanya sedikit berbeda.</p>
        </div>
      </Section>
      {run && !running && (
        <Section title="Hasil percobaan terakhir" accent={BLUE}>
          <div className="space-y-1 text-xs text-slate-700">
            <KatexMath tex={`n = ${fmtNum(run.n, 0)},\\; F_h = ${fmtNum(expectedFrequency(run.nA, run.nS, run.n).value, 2).replace(',', '{,}')},\\; f = ${run.hits}`} />
            <p>Bandingkan beberapa nilai n di tabel riwayat: semakin besar n, f/n cenderung semakin dekat ke P(A).</p>
          </div>
        </Section>
      )}
      <DeviceSettings showCount={false} />
    </>
  );
};

/* ------------------------------------------------------------------ dock --- */

export const TeoretisDock: React.FC = () => {
  const sub = useTeoretis((s) => s.sub);
  const n = useTeoretis((s) => s.n);
  const run = useTeoretis((s) => s.run);
  const running = useTeoretis((s) => s.running);
  const picked = useTeoretis((s) => s.picked);
  const history = useTeoretis((s) => s.history);
  const png = () => void downloadStagePng(sub === '2a' ? 'peluanglab-komparator-peluang.png' : 'peluanglab-frekuensi-harapan.png');
  if (sub === '2a')
    return (
      <>
        <DockButton
          primary
          onClick={() => {
            const d = getDevice();
            setEventA(d.eventB);
            setEventB(d.eventA);
          }}
        >
          <ArrowLeftRight className="h-4 w-4" />
          Tukar A ⇄ B
        </DockButton>
        <DockButton disabled={!picked} onClick={() => setTeoretis({ picked: null })}>
          <Eraser className="h-4 w-4" />
          Bersihkan titik terpilih
        </DockButton>
        <DockButton onClick={png} title="Simpan gambar kanvas (PNG)">
          <Camera className="h-4 w-4" />
          PNG
        </DockButton>
      </>
    );
  return (
    <>
      <DockButton primary disabled={running} onClick={() => runTrials()}>
        <Play className="h-4 w-4" />
        Lakukan {fmtNum(n, 0)} Percobaan
      </DockButton>
      {running ? (
        <DockButton onClick={skipAnimation}>
          <FastForward className="h-4 w-4" />
          Lewati animasi
        </DockButton>
      ) : (
        <DockButton disabled={!run} onClick={repeatRun} title={run ? `Ulangi ${fmtNum(run.n, 0)} percobaan` : undefined}>
          <RotateCcw className="h-4 w-4" />
          Ulangi
        </DockButton>
      )}
      <DockButton disabled={history.length === 0 || running} onClick={clearHistory}>
        <Trash2 className="h-4 w-4" />
        Hapus riwayat
      </DockButton>
      <span className="mx-0.5 h-5 w-px bg-slate-200" />
      <DockButton disabled={history.length === 0} onClick={exportHistoryCsv} title="Unduh riwayat (CSV)">
        <FileSpreadsheet className="h-4 w-4" />
        CSV
      </DockButton>
      <DockButton onClick={png} title="Simpan gambar kanvas (PNG)">
        <Camera className="h-4 w-4" />
        PNG
      </DockButton>
    </>
  );
};
