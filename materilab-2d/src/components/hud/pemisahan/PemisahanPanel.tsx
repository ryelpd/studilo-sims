import React from 'react';
import { Beaker, ClipboardPlus, Flame, FlaskConical, Play, RotateCcw, TestTubes } from 'lucide-react';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { CASES, METHODS, TOPICS, caseById, methodInfo, topicById, type MixtureComponent } from '../../../data/pemisahan';
import { evaluate, filterOutput, oralitState, pupukState, riverState, smogState, alloyProps, type FilterLayer } from '../../../math/pemisahan';
import {
  getPisah,
  logRun,
  logTopic,
  resetRun,
  selectCase,
  selectMethod,
  setPisah,
  startRun,
  toggleBurner,
  usePisah,
  usePisahPick,
} from '../../../store/pemisahanStore';
import { KIND_COLOR } from '../../../theme';

/* ============================================================================
 * Modul 4 HUD: Nav (sub-lab + case / topic switcher), Inspector panel, Dock.
 * ========================================================================== */

const STATE_LABEL: Record<MixtureComponent['state'], string> = {
  liquid: 'cair',
  solid: 'padat',
  solid_dissolved: 'padat, terlarut',
  solid_suspended: 'padat, tak larut',
  pigment_dissolved: 'zat warna terlarut',
};

const verdictTone = (v: string) => (v === 'Efektif' ? 'good' : v === 'Sebagian' ? 'warn' : 'bad') as 'good' | 'warn' | 'bad';

export const PemisahanNav: React.FC = () => {
  const { sub, caseId, topic } = usePisahPick('sub', 'caseId', 'topic');
  return (
    <div className="frosted-hud flex max-w-[calc(100vw-420px)] flex-wrap items-center gap-1 rounded-2xl p-1.5">
      <Chip active={sub === 'uji'} color="#0f172a" onClick={() => setPisah({ sub: 'uji' })}>
        <FlaskConical className="h-3.5 w-3.5" /> Uji Metode
      </Chip>
      <Chip active={sub === 'kasus'} color="#0f172a" onClick={() => setPisah({ sub: 'kasus' })}>
        <TestTubes className="h-3.5 w-3.5" /> Studi Kasus
      </Chip>
      <span className="mx-1 h-5 w-px bg-slate-200" />
      {sub === 'uji'
        ? CASES.map((c) => (
            <Chip key={c.mixture_id} active={caseId === c.mixture_id} color="#0d9488" onClick={() => selectCase(c.mixture_id)}>
              {c.short}
            </Chip>
          ))
        : TOPICS.map((t) => (
            <Chip key={t.id} active={topic === t.id} color={t.side === 'manfaat' ? '#16a34a' : '#dc2626'} onClick={() => setPisah({ topic: t.id })}>
              {t.label}
            </Chip>
          ))}
    </div>
  );
};

/* ------------------------------------------------------------------ Uji panel */

const UjiPanel: React.FC = () => {
  const { caseId, method, status, temp } = usePisahPick('caseId', 'method', 'status', 'temp');
  const c = caseById(caseId);
  const m = methodInfo(method);
  const e = evaluate(caseId, method);
  return (
    <>
      <Section title="Kasus campuran" accent={KIND_COLOR[c.classification]}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-slate-900">{c.label}</span>
          <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: KIND_COLOR[c.classification] }}>
            {c.classification === 'homogen' ? 'Homogen' : 'Heterogen'}
          </span>
        </div>
        <p className="mb-2 text-xs text-slate-600">Tujuan: {c.goal}</p>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wide text-slate-400">
              <th className="pb-1 font-bold">Komponen</th>
              <th className="pb-1 font-bold">Wujud</th>
              <th className="pb-1 text-right font-bold">Titik didih</th>
            </tr>
          </thead>
          <tbody>
            {c.components.map((k, i) => (
              <tr key={i} className="border-t border-slate-100 align-top">
                <td className="py-1 pr-1">
                  <span className="font-bold text-slate-900">{k.formula}</span>
                  {k.formula !== k.name && <span className="block text-[11px] text-slate-500">{k.name}</span>}
                </td>
                <td className="py-1 pr-1 text-slate-600">
                  {STATE_LABEL[k.state]}
                  {k.magnetic && <span className="block text-[11px] font-semibold text-red-600">magnetik</span>}
                </td>
                <td className="py-1 text-right font-semibold tabular-nums text-slate-800">{k.boiling_point_c === null ? '—' : `${k.boiling_point_c.toLocaleString('id-ID')} °C`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Metode pemisahan" accent={m.color}>
        <div className="mb-2 grid grid-cols-2 gap-1.5">
          {METHODS.map((q) => (
            <Chip key={q.id} active={q.id === method} color={q.color} onClick={() => selectMethod(q.id)} className="justify-start">
              {q.short}
            </Chip>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-slate-700">{m.principle}</p>
        <p className="mt-1.5 text-[11px] text-slate-500">
          <b className="text-slate-700">Dasar:</b> {m.basis}
          <br />
          <b className="text-slate-700">Alat:</b> {m.tools}
        </p>
        {method === 'destilasi' && status !== 'idle' && (
          <p className="mt-1.5 text-xs font-bold text-red-700">Termometer: {Math.round(temp)} °C</p>
        )}
      </Section>

      <Section title="Hasil evaluasi" right={status === 'done' ? <StatusBadge tone={verdictTone(e.verdict)}>{e.verdict}</StatusBadge> : undefined}>
        {status !== 'done' ? (
          <p className="text-xs text-slate-500">{status === 'idle' ? 'Tekan Jalankan untuk menguji metode ini pada sampel.' : 'Simulasi sedang berjalan…'}</p>
        ) : (
          <div className="space-y-1.5 text-xs text-slate-700">
            <p>
              <b className="text-slate-900">Diperoleh:</b> {e.recovered}
            </p>
            <p>
              <b className="text-slate-900">Alasan:</b> {e.reason}
            </p>
            {!e.recommended && (
              <p className="text-sky-700">
                <b>{e.verdict === 'Efektif' ? 'Lebih sederhana:' : 'Lebih tepat:'}</b> {c.recommended.map((r) => methodInfo(r).short).join(' atau ')}
              </p>
            )}
          </div>
        )}
      </Section>
      <TriedMatrix />
    </>
  );
};

/** combinations the student has already run (no answers for untried cells) */
const TriedMatrix: React.FC = () => {
  const tried = usePisah((s) => s.tried);
  const set = new Set(tried);
  return (
    <Section title="Riwayat uji">
      <table className="w-full text-center text-[10px]">
        <thead>
          <tr className="text-slate-400">
            <th />
            {METHODS.map((m) => (
              <th key={m.id} className="pb-1 font-bold" title={m.label}>
                {m.short.slice(0, 5)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CASES.map((c) => (
            <tr key={c.mixture_id}>
              <td className="whitespace-nowrap pr-1 text-left font-semibold text-slate-600">{c.short}</td>
              {METHODS.map((m) => {
                const k = `${c.mixture_id}:${m.id}`;
                const v = set.has(k) ? evaluate(c.mixture_id, m.id).verdict : null;
                const cls = v === 'Efektif' ? 'bg-green-100 text-green-700' : v === 'Sebagian' ? 'bg-amber-100 text-amber-700' : v ? 'bg-red-100 text-red-700' : 'bg-slate-50 text-slate-300';
                return (
                  <td key={m.id} className="p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        selectCase(c.mixture_id);
                        selectMethod(m.id);
                      }}
                      className={`h-6 w-full rounded-md font-bold ${cls}`}
                      title={`${c.label} × ${m.label}`}
                    >
                      {v === 'Efektif' ? '✓' : v === 'Sebagian' ? '◐' : v ? '✕' : '·'}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1.5 text-[11px] text-slate-500">Sel terisi setelah kombinasi dijalankan. Klik sel untuk mencobanya.</p>
    </Section>
  );
};

/* --------------------------------------------------------------- Kasus panel */

const Toggle: React.FC<{ on: boolean; onClick: () => void; label: string; hint?: string }> = ({ on, onClick, label, hint }) => (
  <button type="button" onClick={onClick} className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${on ? 'bg-teal-50 ring-1 ring-teal-300' : 'bg-slate-50 hover:bg-slate-100'}`}>
    <span className={`mt-0.5 flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition ${on ? 'bg-teal-600' : 'bg-slate-300'}`}>
      <span className={`h-3 w-3 rounded-full bg-white transition ${on ? 'translate-x-3' : ''}`} />
    </span>
    <span>
      <b className="text-slate-900">{label}</b>
      {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
    </span>
  </button>
);

const Slider: React.FC<{ label: string; value: number; min: number; max: number; step?: number; unit: string; color: string; onChange: (v: number) => void }> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  color,
  onChange,
}) => (
  <label className="block">
    <span className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
      {label}
      <span className="tabular-nums text-slate-900">
        {String(Number(value.toFixed(2))).replace('.', ',')} {unit}
      </span>
    </span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-1.5 w-full cursor-pointer" style={{ accentColor: color }} />
  </label>
);

const KasusControls: React.FC = () => {
  const s = usePisahPick('topic', 'waste', 'boom', 'ipal', 'traffic', 'factory', 'dustFilter', 'catalyst', 'filterLayers', 'oralitMl', 'pupukDose', 'alloy', 'alloyPct');
  switch (s.topic) {
    case 'sungai': {
      const r = riverState(s.waste, s.boom, s.ipal);
      return (
        <Section title="Atur sebab" accent="#dc2626">
          <div className="space-y-2.5">
            <Slider label="Limbah deterjen & minyak" value={s.waste} min={0} max={100} unit="%" color="#dc2626" onChange={(v) => setPisah({ waste: v })} />
            <Toggle on={s.boom} onClick={() => setPisah({ boom: !s.boom })} label="Oil boom & skimmer" hint="Memisahkan lapisan minyak dari permukaan (beda massa jenis)" />
            <Toggle on={s.ipal} onClick={() => setPisah({ ipal: !s.ipal })} label="IPAL sebelum dibuang" hint="Pengendapan + filtrasi + pengolahan busa deterjen" />
            <p className="text-xs text-slate-600">
              Cahaya {Math.round(r.light)}% · O₂ {r.o2.toFixed(1).replace('.', ',')} mg/L · Ikan {r.fish.toLowerCase()} · Tumbuhan {r.plant.toLowerCase()}
            </p>
          </div>
        </Section>
      );
    }
    case 'polusi_udara': {
      const a = smogState(s.traffic, s.factory, s.dustFilter, s.catalyst);
      return (
        <Section title="Atur sebab" accent="#dc2626">
          <div className="space-y-2.5">
            <Slider label="Kepadatan kendaraan" value={s.traffic} min={0} max={100} unit="%" color="#ea580c" onChange={(v) => setPisah({ traffic: v })} />
            <Slider label="Asap pabrik" value={s.factory} min={0} max={100} unit="%" color="#7c2d12" onChange={(v) => setPisah({ factory: v })} />
            <Toggle on={s.dustFilter} onClick={() => setPisah({ dustFilter: !s.dustFilter })} label="Filter debu & siklon cerobong" hint="Memisahkan partikulat padat dari gas buang pabrik" />
            <Toggle on={s.catalyst} onClick={() => setPisah({ catalyst: !s.catalyst })} label="Katalis & uji emisi kendaraan" hint="Mengurangi jelaga dan gas CO dari knalpot" />
            <p className="text-xs text-slate-600">
              PM2,5 ≈ {Math.round(a.pm25)} µg/m³ · ISPU {a.category.toLowerCase()}
            </p>
          </div>
        </Section>
      );
    }
    case 'air_bersih': {
      const o = filterOutput(s.filterLayers);
      const names: Record<FilterLayer, [string, string]> = {
        kerikil: ['Kerikil', 'menahan kotoran besar (daun, kerikil kecil)'],
        pasir: ['Pasir halus', 'menahan butir lumpur halus'],
        arang: ['Arang aktif', 'menyerap warna, bau dan zat kimia'],
        ijuk: ['Ijuk & kapas', 'menahan butir pasir agar tak ikut turun'],
      };
      return (
        <Section title="Lapisan saringan" accent="#16a34a">
          <div className="space-y-1.5">
            {(Object.keys(names) as FilterLayer[]).map((k) => (
              <Toggle key={k} on={s.filterLayers[k]} onClick={() => setPisah({ filterLayers: { ...s.filterLayers, [k]: !s.filterLayers[k] }, pour: 0 })} label={names[k][0]} hint={names[k][1]} />
            ))}
            <p className="pt-1 text-xs text-slate-600">
              Hasil: <b>{o.label}</b> · kekeruhan {Math.round(o.turbidity * 100)}% · warna/bau {Math.round(o.color * 100)}%
            </p>
          </div>
        </Section>
      );
    }
    case 'oralit': {
      const o = oralitState(s.oralitMl);
      return (
        <Section title="Takaran" accent="#16a34a">
          <Slider label="Air untuk 1 bungkus oralit" value={s.oralitMl} min={50} max={500} step={10} unit="mL" color="#0284c7" onChange={(v) => setPisah({ oralitMl: v })} />
          <p className="mt-2 text-xs text-slate-600">
            <b>{o.label}</b> · Na⁺ ≈ {Math.round(o.na)} mmol/L · glukosa ≈ {Math.round(o.glucose)} mmol/L
          </p>
        </Section>
      );
    }
    case 'pupuk': {
      const o = pupukState(s.pupukDose);
      return (
        <Section title="Dosis" accent="#16a34a">
          <Slider label="Pupuk cair per liter air" value={s.pupukDose} min={0} max={10} step={0.5} unit="mL/L" color="#16a34a" onChange={(v) => setPisah({ pupukDose: v })} />
          <p className="mt-2 text-xs text-slate-600">
            <b>{o.label}</b> · pertumbuhan {Math.round(o.growth * 100)}% · sisa terbawa ke air {Math.round(o.runoff * 100)}%
          </p>
        </Section>
      );
    }
    case 'aloi': {
      const o = alloyProps(s.alloy, s.alloyPct);
      return (
        <Section title="Komposisi aloi" accent="#16a34a">
          <div className="mb-2 flex gap-1.5">
            <Chip active={s.alloy === 'baja'} color="#475569" onClick={() => setPisah({ alloy: 'baja', alloyPct: 0.8 })}>
              Baja (Fe + C)
            </Chip>
            <Chip active={s.alloy === 'perunggu'} color="#b45309" onClick={() => setPisah({ alloy: 'perunggu', alloyPct: 12 })}>
              Perunggu (Cu + Sn)
            </Chip>
          </div>
          {s.alloy === 'baja' ? (
            <Slider label="Karbon dalam besi" value={s.alloyPct} min={0} max={2} step={0.1} unit="%" color="#475569" onChange={(v) => setPisah({ alloyPct: v })} />
          ) : (
            <Slider label="Timah dalam tembaga" value={s.alloyPct} min={0} max={20} step={1} unit="%" color="#b45309" onChange={(v) => setPisah({ alloyPct: v })} />
          )}
          <p className="mt-2 text-xs text-slate-600">
            Kekerasan ≈ {o.hardness.toFixed(1).replace('.', ',')}× logam murni · kelenturan {Math.round(o.ductility * 100)}%
          </p>
        </Section>
      );
    }
  }
};

const KasusPanel: React.FC = () => {
  const topic = usePisah((s) => s.topic);
  const t = topicById(topic);
  return (
    <>
      <Section title={t.side === 'manfaat' ? 'Manfaat campuran' : 'Dampak campuran'} accent={t.side === 'manfaat' ? '#16a34a' : '#dc2626'}>
        <p className="text-sm font-bold text-slate-900">{t.title}</p>
        <p className="mt-1 text-xs text-slate-700">{t.mixture}</p>
        <p className="mt-1 text-[11px] font-semibold text-violet-700">{t.classification}</p>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{t.summary}</p>
      </Section>
      <KasusControls />
      <Section title={t.side === 'manfaat' ? 'Catatan pemisahan' : 'Strategi mitigasi'} accent="#0284c7">
        <p className="text-xs leading-relaxed text-slate-700">{t.separation}</p>
      </Section>
    </>
  );
};

export const PemisahanPanel: React.FC = () => {
  const sub = usePisah((s) => s.sub);
  return sub === 'uji' ? <UjiPanel /> : <KasusPanel />;
};

/* --------------------------------------------------------------------- Dock */

function topicSummary(): { result: string; verdict?: string } {
  const s = getPisah();
  switch (s.topic) {
    case 'sungai': {
      const r = riverState(s.waste, s.boom, s.ipal);
      return {
        result: `Limbah ${Math.round(s.waste)}%${s.boom ? ' + oil boom' : ''}${s.ipal ? ' + IPAL' : ''}: cahaya ${Math.round(r.light)}%, O₂ ${r.o2.toFixed(1)} mg/L, ikan ${r.fish.toLowerCase()}, tumbuhan ${r.plant.toLowerCase()}`,
        verdict: r.fish === 'Sehat' ? 'Ekosistem sehat' : r.fish === 'Stres' ? 'Ekosistem terganggu' : 'Ekosistem rusak',
      };
    }
    case 'polusi_udara': {
      const a = smogState(s.traffic, s.factory, s.dustFilter, s.catalyst);
      return {
        result: `Kendaraan ${Math.round(s.traffic)}%, pabrik ${Math.round(s.factory)}%${s.dustFilter ? ' + filter debu' : ''}${s.catalyst ? ' + katalis' : ''}: PM2,5 ≈ ${Math.round(a.pm25)} µg/m³, jarak pandang ${a.visibility.toFixed(1)} km`,
        verdict: `ISPU ${a.category}`,
      };
    }
    case 'air_bersih': {
      const o = filterOutput(s.filterLayers);
      const on = (Object.keys(s.filterLayers) as FilterLayer[]).filter((k) => s.filterLayers[k]);
      return { result: `Lapisan: ${on.join(', ') || 'tidak ada'} → kekeruhan ${Math.round(o.turbidity * 100)}%, warna/bau ${Math.round(o.color * 100)}%`, verdict: o.label };
    }
    case 'oralit': {
      const o = oralitState(s.oralitMl);
      return { result: `1 bungkus oralit dalam ${s.oralitMl} mL air: Na⁺ ≈ ${Math.round(o.na)} mmol/L`, verdict: o.label };
    }
    case 'pupuk': {
      const o = pupukState(s.pupukDose);
      return { result: `Dosis ${s.pupukDose} mL/L: pertumbuhan ${Math.round(o.growth * 100)}%, sisa ke air ${Math.round(o.runoff * 100)}%`, verdict: o.label };
    }
    case 'aloi': {
      const o = alloyProps(s.alloy, s.alloyPct);
      return {
        result: `${s.alloy === 'baja' ? 'Baja: besi + ' + s.alloyPct + '% karbon' : 'Perunggu: tembaga + ' + s.alloyPct + '% timah'} → kekerasan ≈ ${o.hardness.toFixed(1)}× logam murni`,
        verdict: 'Aloi lebih keras',
      };
    }
  }
}


export const PemisahanDock: React.FC = () => {
  const { sub, method, status, burner, topic } = usePisahPick('sub', 'method', 'status', 'burner', 'topic');
  if (sub === 'kasus') {
    return (
      <>
        {topic === 'air_bersih' && (
          <DockButton primary onClick={() => setPisah({ pour: getPisah().pour + 1 })}>
            <Beaker className="h-4 w-4" /> Tuang Air Keruh
          </DockButton>
        )}
        <DockButton
          primary={topic !== 'air_bersih'}
          onClick={() => {
            const r = topicSummary();
            logTopic(r.result, r.verdict);
          }}
        >
          <ClipboardPlus className="h-4 w-4" /> Catat ke Tabel
        </DockButton>
      </>
    );
  }
  const heat = methodInfo(method).heat;
  return (
    <>
      <DockButton primary onClick={startRun} disabled={status === 'running'}>
        <Play className="h-4 w-4" /> {status === 'done' ? 'Jalankan lagi' : status === 'running' ? 'Berjalan…' : 'Jalankan'}
      </DockButton>
      <DockButton onClick={resetRun}>
        <RotateCcw className="h-4 w-4" /> Ulangi
      </DockButton>
      {heat && (
        <DockButton active={burner} onClick={toggleBurner} disabled={status === 'done'}>
          <Flame className="h-4 w-4" /> {burner ? 'Matikan Pembakar' : 'Nyalakan Pembakar'}
        </DockButton>
      )}
      <DockButton onClick={logRun} disabled={status !== 'done'} title={status !== 'done' ? 'Jalankan sampai selesai dulu' : undefined}>
        <ClipboardPlus className="h-4 w-4" /> Catat ke Tabel
      </DockButton>
    </>
  );
};
