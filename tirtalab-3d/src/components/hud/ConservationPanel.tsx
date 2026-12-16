import React from 'react';
import { CheckCircle2, Circle, FileDown, Home, School } from 'lucide-react';
import {
  ActionSchedule,
  CONSERVATION_HOTSPOTS,
  computeConservationSummary,
} from '../../science/hydrology';
import { actionStore, setHotspotSchedule, toggleHotspot, useActionPlan } from '../../store/actionStore';
import { setUi } from '../../store/uiStore';
import { Chip, DockButton, Section, WhatHappens } from './ui';

export const ConservationNav: React.FC = () => {
  const location = useActionPlan((s) => s.location);
  return (
    <div className="frosted-hud inline-flex items-center gap-1 rounded-2xl p-1">
      <Chip active={location === 'rumah'} onClick={() => actionStore.set({ location: 'rumah' })}>
        <Home className="h-3.5 w-3.5" /> Rumah 3D
      </Chip>
      <Chip active={location === 'sekolah'} onClick={() => actionStore.set({ location: 'sekolah' })}>
        <School className="h-3.5 w-3.5" /> Sekolah 3D
      </Chip>
    </div>
  );
};

export const ConservationPanel: React.FC = () => {
  const location = useActionPlan((s) => s.location);
  const fixedIds = useActionPlan((s) => s.fixedIds);
  const schedules = useActionPlan((s) => s.schedules);
  const summary = computeConservationSummary(fixedIds, schedules);
  const fixedSet = new Set(fixedIds);
  const siteHotspots = CONSERVATION_HOTSPOTS.filter((h) => h.site === location);

  const scheduleChoices: ActionSchedule[] =
    location === 'rumah' ? ['Setiap Hari', 'Mingguan'] : ['Setiap Hari Sekolah', 'Mingguan'];

  const picked = summary.homeFixedCount + summary.schoolFixedCount;
  return (
    <>
      <WhatHappens title="Rencana Hemat Airku">
        {picked === 0 ? (
          <>Klik titik merah di {location === 'rumah' ? 'rumah' : 'sekolah'} 3D untuk memilih kebiasaan hemat air.</>
        ) : (
          <>
            Kamu sudah memilih <b>{picked} aksi</b>. Air yang bisa dihemat sekitar <span className="hl">{summary.dailyLiters} liter setiap hari</span>!
          </>
        )}
      </WhatHappens>
      <Section title="Meteran Penghematan Air" accent="#15803d">
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-xl bg-emerald-50 p-2">
            <div className="text-[10px] font-semibold text-emerald-700">Harian</div>
            <div className="font-mono-tech text-sm font-bold text-emerald-900">{summary.dailyLiters} L</div>
          </div>
          <div className="rounded-xl bg-[var(--mod-tint)] p-2">
            <div className="text-[10px] font-semibold text-[var(--mod)]">Mingguan</div>
            <div className="font-mono-tech text-sm font-bold text-slate-900">{summary.weeklyGallons} gln</div>
          </div>
          <div className="rounded-xl bg-amber-50 p-2">
            <div className="text-[10px] font-semibold text-amber-700">Bulanan</div>
            <div className="font-mono-tech text-sm font-bold text-amber-900">{summary.monthlyGallons} gln</div>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Aksi Rumah: {summary.homeFixedCount}</span>
          <span>Aksi Sekolah: {summary.schoolFixedCount}</span>
        </div>
      </Section>

      <Section
        title={location === 'rumah' ? 'Titik Aksi di Rumah 3D' : 'Titik Aksi di Sekolah 3D'}
       
      >
        <div className="space-y-2">
          {siteHotspots.map((h) => {
            const fixed = fixedSet.has(h.id);
            const sched = schedules[h.id] ?? h.defaultSchedule;
            return (
              <div
                key={h.id}
                className={`rounded-xl border p-2 text-xs transition ${
                  fixed ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleHotspot(h.id)}
                  className="flex w-full items-start gap-2 text-left"
                >
                  {fixed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span className="flex-1">
                    <span className="block text-[10px] font-bold uppercase text-slate-500">
                      {h.room} · Hemat {h.savingLitersPerDay} L/hari
                    </span>
                    <span className={`block font-bold leading-snug ${fixed ? 'text-emerald-950' : 'text-slate-800'}`}>
                      {fixed ? h.actionTitle : h.wastefulTitle}
                    </span>
                  </span>
                </button>
                {fixed && (
                  <div className="mt-1.5 flex items-center justify-between gap-2 pl-6">
                    <span className="text-[10px] text-emerald-800">Jadwal:</span>
                    <select
                      value={sched}
                      onChange={(e) => setHotspotSchedule(h.id, e.target.value as ActionSchedule)}
                      className="rounded-lg border border-emerald-200 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-800"
                    >
                      {scheduleChoices.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>
    </>
  );
};

export const ConservationDock: React.FC = () => {
  const location = useActionPlan((s) => s.location);
  return (
    <>
      <DockButton onClick={() => actionStore.set({ location: location === 'rumah' ? 'sekolah' : 'rumah' })}>
        {location === 'rumah' ? <School className="h-4 w-4" /> : <Home className="h-4 w-4" />}
        <span>{location === 'rumah' ? 'Pindah ke Sekolah 3D' : 'Pindah ke Rumah 3D'}</span>
      </DockButton>
      <DockButton primary onClick={() => setUi({ actionCardOpen: true })}>
        <FileDown className="h-4 w-4" />
        <span>Kartu Rencana Aksi (PNG/PDF)</span>
      </DockButton>
    </>
  );
};
