import React from 'react';
import { CloudRain, ClipboardPlus, Pause, Play, ScanLine, Undo2 } from 'lucide-react';
import { Chip, DockButton, FactorSlider, Section, ShareBar, StatusBadge, SubTabs } from '../ui';
import { loadRegion, logProfile, setFactor, setPembentukan, setYears, usePembentukan, type PembentukanSub } from '../../../store/pembentukanStore';
import { COMPONENTS, FUNCTIONS, SITES, type SampleSite } from '../../../science/composition';
import { LIMITS, PARENT_LABEL, REGIONS, STAGE_LABEL, TIMELINE, formSoil, type ParentMaterial, type RegionId } from '../../../science/formation';

const TABS: Array<{ id: PembentukanSub; label: string }> = [
  { id: '1a', label: '1A · Komposisi & Fungsi' },
  { id: '1b', label: '1B · Pelapukan & CLORPT' },
];

export const PembentukanNav: React.FC = () => {
  const sub = usePembentukan((s) => s.sub);
  const site = usePembentukan((s) => s.site);
  const region = usePembentukan((s) => s.region);
  return (
    <SubTabs tabs={TABS} value={sub} onChange={(v) => setPembentukan({ sub: v })}>
      {sub === '1a'
        ? (Object.keys(SITES) as SampleSite[]).map((id) => (
            <Chip key={id} active={site === id} color="#92400e" onClick={() => setPembentukan({ site: id })}>
              {SITES[id].label}
            </Chip>
          ))
        : (Object.keys(REGIONS) as RegionId[]).map((id) => (
            <Chip key={id} active={region === id} color="#92400e" onClick={() => loadRegion(id)} title={REGIONS[id].place}>
              {REGIONS[id].label}
            </Chip>
          ))}
    </SubTabs>
  );
};

export const PembentukanPanel: React.FC = () => {
  const sub = usePembentukan((s) => s.sub);
  return sub === '1a' ? <Panel1A /> : <Panel1B />;
};

const Panel1A: React.FC = () => {
  const site = usePembentukan((s) => s.site);
  const comp = usePembentukan((s) => s.component);
  const fn = usePembentukan((s) => s.fn);
  const scanned = usePembentukan((s) => s.scanned);
  const pct = SITES[site].pct;
  return (
    <>
      <Section title="Pemindai komposisi" accent="#92400e">
        <p className="mb-2 text-xs text-slate-600">
          <b>{SITES[site].label}</b> — {SITES[site].desc}
        </p>
        <div className="space-y-1.5">
          {COMPONENTS.map((c) => (
            <button key={c.id} type="button" onClick={() => setPembentukan({ component: comp === c.id ? null : c.id, scanned: true })} className={`w-full rounded-xl p-1.5 text-left transition ${comp === c.id ? 'bg-amber-50 ring-1 ring-amber-300' : 'hover:bg-slate-50'}`}>
              <ShareBar label={c.label} value={pct[c.id] / 100} color={c.color} text={`${pct[c.id]}%`} />
            </button>
          ))}
        </div>
        {comp && <p className="mt-2 rounded-xl bg-slate-50 p-2 text-xs text-slate-700">{COMPONENTS.find((c) => c.id === comp)!.desc}</p>}
        {!scanned && <p className="mt-2 text-[11px] text-slate-500">Tekan “Pindai Komposisi” untuk memecah gumpalan tanah menjadi komponennya.</p>}
        <p className="mt-2 text-[11px] text-slate-500">Tanah sehat ideal: 45% mineral, 25% air, 25% udara, 5% bahan organik. Air + udara = ruang pori (± 50%).</p>
      </Section>
      <Section title="Fungsi tanah bagi kehidupan" accent="#15803d">
        <div className="space-y-1">
          {FUNCTIONS.map((f) => (
            <button key={f.id} type="button" onClick={() => setPembentukan(fn === f.id ? { fn: null } : f.id === 'air' ? { fn: f.id, rain: true } : { fn: f.id })} className={`w-full rounded-xl px-2 py-1.5 text-left text-xs transition ${fn === f.id ? 'bg-emerald-50 ring-1 ring-emerald-300' : 'hover:bg-slate-50'}`}>
              <span className="font-bold text-slate-800">
                {f.no}. {f.label}
              </span>
              {fn === f.id && <span className="mt-0.5 block text-slate-600">{f.desc}</span>}
            </button>
          ))}
        </div>
      </Section>
    </>
  );
};

const PARENTS: ParentMaterial[] = ['vulkanik', 'kapur', 'aluvial', 'gambut'];

const Panel1B: React.FC = () => {
  const f = usePembentukan((s) => s.factors);
  const region = usePembentukan((s) => s.region);
  const p = formSoil(f);
  const tone = p.fertility >= 65 ? 'good' : p.fertility >= 40 ? 'warn' : 'bad';
  return (
    <>
      <Section title="Hasil pembentukan" accent="#92400e">
        <p className="text-sm font-bold text-slate-900">{STAGE_LABEL[p.stage]}</p>
        <p className="text-xs text-slate-600">
          {Math.round(f.years).toLocaleString('id-ID')} tahun · {p.soilName}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
          <Stat label="Solum A+B" value={`${Math.round(p.solum)} cm`} />
          <Stat label="pH" value={p.pH.toFixed(1).replace('.', ',')} />
          <Stat label="Kesuburan" value={`${p.fertility}%`} />
        </div>
        <div className="mt-2 space-y-1.5">
          <ShareBar label="Pelapukan fisik" value={p.weathering.fisik} color="#64748b" />
          <ShareBar label="Pelapukan kimiawi" value={p.weathering.kimiawi} color="#2563eb" />
          <ShareBar label="Pelapukan biologis" value={p.weathering.biologis} color="#16a34a" />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <StatusBadge tone="info">Laju × {p.rate.toFixed(2).replace('.', ',')}</StatusBadge>
          {p.erosion > 0.15 && <StatusBadge tone="warn">Erosi lereng {Math.round(p.erosion * 100)}%</StatusBadge>}
          <StatusBadge tone={tone}>{p.fertility >= 65 ? 'Subur' : p.fertility >= 40 ? 'Cukup subur' : 'Kurang subur'}</StatusBadge>
        </div>
        {region && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-900">{REGIONS[region].note}</p>}
      </Section>
      <Section title="5 tuas faktor CLORPT" accent="#b45309">
        <div className="space-y-3">
          <FactorSlider label="Iklim · curah hujan" value={f.rain} min={LIMITS.rain[0]} max={LIMITS.rain[1]} step={100} unit=" mm/th" color="#2563eb" onChange={(v) => setFactor('rain', v)} hint="Hujan lebat mempercepat pelapukan kimiawi dan pencucian mineral." />
          <FactorSlider label="Iklim · suhu rata-rata" value={f.temp} min={LIMITS.temp[0]} max={LIMITS.temp[1]} unit=" °C" color="#dc2626" onChange={(v) => setFactor('temp', v)} />
          <FactorSlider label="Organisme" value={f.organisms} min={0} max={100} step={5} unit="%" color="#16a34a" onChange={(v) => setFactor('organisms', v)} hint="Vegetasi perintis dan mikroba menambah bahan organik." />
          <FactorSlider label="Topografi · lereng" value={f.slope} min={0} max={40} unit="°" color="#7c3aed" onChange={(v) => setFactor('slope', v)} hint="Lereng curam → erosi → solum tipis." />
          <div>
            <span className="text-xs font-bold text-slate-800">Bahan induk</span>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {PARENTS.map((id) => (
                <Chip key={id} active={f.parent === id} color="#92400e" onClick={() => setFactor('parent', id)} className="!rounded-xl !px-2 text-[11px]">
                  {PARENT_LABEL[id].split(' (')[0]}
                </Chip>
              ))}
            </div>
          </div>
          <FactorSlider label="Waktu" value={Math.round(f.years)} min={0} max={LIMITS.years[1]} step={10} unit=" tahun" color="#0f172a" onChange={(v) => setYears(v)} />
        </div>
      </Section>
    </>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 px-1 py-1.5">
    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
    <div className="text-sm font-bold tabular-nums text-slate-900">{value}</div>
  </div>
);

export const PembentukanDock: React.FC = () => {
  const sub = usePembentukan((s) => s.sub);
  const scanned = usePembentukan((s) => s.scanned);
  const years = usePembentukan((s) => s.factors.years);
  const playing = usePembentukan((s) => s.playing);
  const rain = usePembentukan((s) => s.rain);
  if (sub === '1a')
    return (
      <>
        <DockButton primary onClick={() => setPembentukan({ scanned: !scanned, component: null })}>
          {scanned ? <Undo2 className="h-4 w-4" /> : <ScanLine className="h-4 w-4" />}
          {scanned ? 'Gabungkan Kembali' : 'Pindai Komposisi'}
        </DockButton>
        <DockButton active={rain} onClick={() => setPembentukan({ rain: !rain })} title="Hujan turun: air meresap ke tanah dan mengisi air tanah">
          <CloudRain className="h-4 w-4" />
          {rain ? 'Hentikan Hujan' : 'Turunkan Hujan'}
        </DockButton>
      </>
    );
  return (
    <>
      <DockButton primary onClick={() => setPembentukan((s) => ({ playing: !s.playing, factors: s.factors.years >= 2000 && !s.playing ? { ...s.factors, years: 0 } : s.factors }))}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        {playing ? 'Jeda' : 'Putar Waktu'}
      </DockButton>
      <span className="px-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Timeline</span>
      {TIMELINE.map((y) => (
        <DockButton key={y} active={Math.round(years) === y} onClick={() => setYears(y)}>
          {y === 2000 ? '1.000+' : y.toLocaleString('id-ID')}
        </DockButton>
      ))}
      <span className="mx-0.5 h-5 w-px bg-slate-200" />
      <DockButton active={rain} onClick={() => setPembentukan({ rain: !rain })}>
        <CloudRain className="h-4 w-4" />
        Hujan
      </DockButton>
      <DockButton onClick={logProfile} title="Simpan hasil ke Tabel Data Praktikum">
        <ClipboardPlus className="h-4 w-4" />
        Catat
      </DockButton>
    </>
  );
};
