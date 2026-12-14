import React from 'react';
import { Stage } from '../canvas/Stage';
import { Card } from '../canvas/Card';
import { ExperimentView } from '../devices/ExperimentView';
import { EmpiricalPiece } from '../devices/DeviceArt';
import { useDevice } from '../../store/deviceStore';
import { useUi } from '../../store/uiStore';
import { settle, setRelatif, useRelatif, type RelatifState } from '../../store/relatifStore';
import { COLORS, buildEvent, sampleSpace } from '../../math/devices';
import { RODA_SECTORS } from '../../math/empiris';
import { fmtNum, type ProbFormat } from '../../math/fraction';
import { observation, wrapText } from '../../math/relatif';
import { buildModel, frText, type RelatifModel } from './relatif/model';
import { FrequencyTable } from './relatif/FrequencyTable';
import { CanvasToggle, ConvergenceChart } from './relatif/ConvergenceChart';
import { EmpiricalToss, UnequalSpinner } from './relatif/EmpiricalDevices';

/* ============================================================================
 * Modul 3 — Lab Frekuensi Relatif & Hukum Bilangan Besar (world 1600 × 1000):
 * Meja Percobaan + Pengamatan (left), Tabel Frekuensi + Grafik Konvergensi
 * (right).
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };

export const RelatifScene: React.FC = () => {
  const s = useRelatif((st) => st);
  const cfg = useDevice((d) => d.cfg);
  const spec = useDevice((d) => d.eventA);
  const fmt = useUi((u) => u.probFormat);
  const model = buildModel(s, cfg, spec, fmt);
  const n = model.log.n;
  return (
    <Stage world={WORLD}>
      <Card
        x={30}
        y={30}
        w={520}
        h={530}
        title="Meja Percobaan"
        subtitle={model.title}
        accent="#f59e0b"
        right={
          <g>
            <rect x={380} y={34} width={150} height={56} rx={16} fill="#0f172a" />
            <text x={455} y={52} textAnchor="middle" dominantBaseline="middle" fontSize={14} fontWeight={700} fill="#cbd5e1">
              percobaan
            </text>
            <text x={455} y={74} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={800} fill="#ffffff">
              n = {fmtNum(n, 0)}
            </text>
          </g>
        }
      >
        <Device s={s} />
        <Recent s={s} model={model} />
      </Card>
      <Observation model={model} fmt={fmt} notice={s.notice} x={30} y={590} w={520} h={380} />
      <Card x={580} y={30} w={990} h={480} title="Tabel Frekuensi" subtitle={`A = “${model.eventLabel}”`} accent="#16a34a">
        <FrequencyTable model={model} fmt={fmt} x={610} y={130} w={930} h={360} />
      </Card>
      <Card
        x={580}
        y={540}
        w={990}
        h={430}
        title="Grafik Konvergensi"
        subtitle={model.p !== null ? 'fᵣ(A) mendekati P(A) saat n makin besar (Hukum Bilangan Besar)' : 'Ke mana fᵣ(A) menetap saat n makin besar?'}
        accent="#2563eb"
        right={<CanvasToggle x={1352} y={562} options={['Linear', 'Log']} value={s.logScale ? 1 : 0} onChange={(i) => setRelatif({ logScale: i === 1 })} />}
      >
        <ConvergenceChart series={model.series} p={model.p} pText={model.pText} logScale={s.logScale} fmt={fmt} x={600} y={650} w={950} h={310} />
      </Card>
    </Stage>
  );
};

/* ------------------------------------------------------------- device --- */

const Device: React.FC<{ s: RelatifState }> = ({ s }) => {
  const cfg = useDevice((d) => d.cfg);
  const spec = useDevice((d) => d.eventA);
  const box = { x: 50, y: 112, w: 480, h: 360 };
  const batching = s.batchLeft > 0;
  if (s.source === 'simetris') {
    const ev = buildEvent(cfg, spec);
    const hl = cfg.kind === 'spinner' ? sampleSpace(cfg).filter(ev.test).map((o) => Number(o.parts[0].v)) : undefined;
    return <ExperimentView cfg={cfg} outcome={s.outcome} nonce={s.nonce} {...box} highlightSectors={hl} onSettled={settle} />;
  }
  if (s.source === 'roda')
    return <UnequalSpinner angles={s.hidden.roda} target={s.rodaTarget} reveal={s.reveal.roda} cat={s.empCat} nonce={s.nonce} batching={batching} {...box} onSettled={settle} />;
  return <EmpiricalToss key={s.source} item={s.source} cat={s.empCat} nonce={s.nonce} batching={batching} {...box} onSettled={settle} />;
};

/** The latest results, newest first. */
const Recent: React.FC<{ s: RelatifState; model: RelatifModel }> = ({ s, model }) => {
  const cfg = useDevice((d) => d.cfg);
  const spec = useDevice((d) => d.eventA);
  const recent = model.log.recent.slice().reverse();
  const x0 = 56;
  const y0 = 492;
  const maxX = 524;
  const S = s.source === 'simetris' ? sampleSpace(cfg) : [];
  const ev = s.source === 'simetris' ? buildEvent(cfg, spec) : null;
  let x = x0 + 150;
  const items: React.ReactNode[] = [];
  for (let i = 0; i < recent.length; i++) {
    const c = recent[i];
    let wItem: number;
    let node: React.ReactNode;
    const inA = ev ? !!S[c] && ev.test(S[c]) : !!model.rows[c]?.inA;
    if (s.source === 'paku' || s.source === 'tutup') {
      wItem = 44;
      node = <EmpiricalPiece item={s.source} up={c === 0} cx={x + 20} cy={y0 + 22} size={38} />;
    } else if (s.source === 'roda') {
      wItem = 40;
      node = <circle cx={x + 18} cy={y0 + 22} r={14} fill={COLORS[RODA_SECTORS[c].color].hex} stroke="#ffffff" strokeWidth={2} />;
    } else {
      const label = S[c]?.label ?? '?';
      wItem = label.length * 11 + 24;
      node = (
        <g>
          <rect x={x} y={y0 + 6} width={wItem - 6} height={32} rx={10} fill={inA ? '#dcfce7' : '#f1f5f9'} />
          <text x={x + (wItem - 6) / 2} y={y0 + 23} textAnchor="middle" dominantBaseline="middle" fontSize={17} fontWeight={800} fill={inA ? '#14532d' : '#334155'}>
            {label}
          </text>
        </g>
      );
    }
    if (x + wItem > maxX) break;
    items.push(
      <g key={i} opacity={1 - i * 0.05}>
        {node}
        {inA && s.source !== 'simetris' && <circle cx={x + wItem / 2 - 2} cy={y0 + 44} r={3} fill="#16a34a" />}
      </g>,
    );
    x += wItem;
  }
  return (
    <g>
      <line x1={x0} y1={y0 - 8} x2={maxX} y2={y0 - 8} stroke="#e2e8f0" strokeWidth={2} />
      <text x={x0} y={y0 + 16} fontSize={16} fontWeight={800} fill="#64748b">
        Hasil terakhir
      </text>
      <text x={x0} y={y0 + 36} fontSize={14} fontWeight={600} fill="#94a3b8">
        (terbaru di kiri)
      </text>
      {recent.length === 0 ? (
        <text x={x0 + 150} y={y0 + 24} fontSize={17} fontWeight={600} fill="#94a3b8">
          belum ada
        </text>
      ) : (
        items
      )}
    </g>
  );
};

/* -------------------------------------------------------- observation --- */

const Observation: React.FC<{ model: RelatifModel; fmt: ProbFormat; notice: string | null; x: number; y: number; w: number; h: number }> = ({ model, fmt, notice, x, y, w, h }) => {
  const { n, hits } = model.log;
  const tiles: Array<{ label: string; value: string; color: string; bg: string }> = [
    { label: 'n', value: fmtNum(n, 0), color: '#0f172a', bg: '#f1f5f9' },
    { label: 'f(A)', value: fmtNum(hits, 0), color: '#14532d', bg: '#dcfce7' },
    { label: 'fᵣ(A) = f/n', value: frText(hits, n, fmt), color: '#1e3a8a', bg: '#dbeafe' },
    { label: model.empirical ? 'P(A) sebenarnya' : 'P(A) teoretis', value: model.pText, color: '#334155', bg: model.p === null ? '#f8fafc' : '#ecfdf5' },
  ];
  const tw = (w - 52 - 3 * 10) / 4;
  const sentences = notice && n === 0 ? [notice, ...observation(model.series, n, hits, model.p)] : observation(model.series, n, hits, model.p);
  // paragraphs of wrapped lines, as many as fit below the tiles
  const LH = 26;
  const PG = 10;
  const room = h - 190;
  const lines: Array<{ text: string; dy: number; para: number }> = [];
  let dy = 0;
  sentences.forEach((sTxt, pi) => {
    const ls = wrapText(sTxt, 46);
    const need = ls.length * LH + (lines.length ? PG : 0);
    if (dy + need > room) return;
    if (lines.length) dy += PG;
    for (const l of ls) {
      lines.push({ text: l, dy, para: pi });
      dy += LH;
    }
  });
  const warn = !!notice && n === 0;
  return (
    <Card x={x} y={y} w={w} h={h} title="Pengamatan" accent="#2563eb">
      {tiles.map((t, i) => {
        const tx = x + 26 + i * (tw + 10);
        const long = t.value.length > 7;
        return (
          <g key={t.label}>
            <rect x={tx} y={y + 82} width={tw} height={84} rx={16} fill={t.bg} />
            <text x={tx + tw / 2} y={y + 106} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={700} fill="#64748b">
              {t.label}
            </text>
            <text x={tx + tw / 2} y={y + 142} textAnchor="middle" dominantBaseline="middle" fontSize={long ? Math.max(15, 24 - (t.value.length - 7) * 1.4) : 26} fontWeight={800} fill={t.color}>
              {t.value}
            </text>
          </g>
        );
      })}
      {lines.map((l, i) => (
        <text key={i} x={x + 30} y={y + 200 + l.dy} fontSize={18.5} fontWeight={warn && l.para === 0 ? 800 : 600} fill={warn && l.para === 0 ? '#b45309' : '#334155'}>
          {l.text}
        </text>
      ))}
    </Card>
  );
};
