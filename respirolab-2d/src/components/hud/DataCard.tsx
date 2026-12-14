import React, { useState } from 'react';
import { Download, Trash2, X } from 'lucide-react';
import { setUi } from '../../store/uiStore';
import { ACTIVITY_LABEL, clearRecords, downloadCsv, removeRecord, useRecords } from '../../store/recordsStore';

/* "Tabel Data Pengamatan": every saved breathing-rate count and spirometer trial. */

const fmt = (n: number) => n.toLocaleString('id-ID');

export const DataCard: React.FC = () => {
  const freq = useRecords((s) => s.freq);
  const spiro = useRecords((s) => s.spiro);
  const [tab, setTab] = useState<'freq' | 'spiro'>('freq');
  const rows = tab === 'freq' ? freq.length : spiro.length;

  return (
    <div className="flex min-h-0 flex-col">
      <header className="flex items-center justify-between px-4 py-3">
        <h2 className="text-sm font-bold text-slate-900">Tabel Data Pengamatan</h2>
        <button type="button" title="Tutup" onClick={() => setUi({ dataOpen: false })} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="flex gap-1 px-3">
        {(
          [
            ['freq', `Frekuensi (${freq.length})`],
            ['spiro', `Spirometer (${spiro.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`flex-1 rounded-xl px-2 py-1.5 text-xs font-semibold ${tab === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="lab-scroll mt-2 min-h-0 flex-1 overflow-y-auto px-3">
        {rows === 0 ? (
          <p className="rounded-2xl bg-slate-50 p-3 text-xs text-slate-500">
            {tab === 'freq'
              ? 'Belum ada data. Buka Modul 2 → Frekuensi Napas, jalankan stopwatch, lalu simpan hasil hitungan.'
              : 'Belum ada data. Buka Modul 2 → Spirometer, lakukan keempat uji napas, lalu simpan hasilnya.'}
          </p>
        ) : tab === 'freq' ? (
          <table className="w-full text-xs">
            <thead className="text-left text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-1">#</th>
                <th>Aktivitas</th>
                <th className="text-right">napas/mnt</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {freq.map((r, i) => (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="py-1.5 text-slate-400">{i + 1}</td>
                  <td>
                    <div className="font-semibold text-slate-800">{ACTIVITY_LABEL[r.activity]}</div>
                    <div className="text-[10px] text-slate-500">
                      {r.age} · {r.sex} · {String(r.tempC).replace('.', ',')}°C · {r.posture}
                    </div>
                  </td>
                  <td className="text-right text-sm font-bold tabular-nums text-slate-900">{r.bpm}</td>
                  <td className="pl-1 text-right">
                    <button type="button" title="Hapus baris" onClick={() => removeRecord('freq', r.id)} className="rounded p-0.5 text-slate-400 hover:text-red-600">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs">
            <thead className="text-left text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-1">#</th>
                <th>Profil</th>
                <th className="text-right">KV</th>
                <th className="text-right">KTP</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {spiro.map((r, i) => (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="py-1.5 text-slate-400">{i + 1}</td>
                  <td>
                    <div className="font-semibold text-slate-800">{r.profile}</div>
                    <div className="text-[10px] text-slate-500">
                      VT {fmt(r.vt)} · VCI {fmt(r.vci)} · VCE {fmt(r.vce)} · VR {fmt(r.vr)}
                    </div>
                  </td>
                  <td className="text-right font-bold tabular-nums">{fmt(r.kv)}</td>
                  <td className="text-right font-bold tabular-nums">{fmt(r.ktp)}</td>
                  <td className="pl-1 text-right">
                    <button type="button" title="Hapus baris" onClick={() => removeRecord('spiro', r.id)} className="rounded p-0.5 text-slate-400 hover:text-red-600">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <footer className="flex gap-2 p-3">
        <button
          type="button"
          disabled={rows === 0}
          onClick={() => downloadCsv(tab)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" /> Ekspor CSV
        </button>
        <button
          type="button"
          disabled={rows === 0}
          onClick={() => clearRecords(tab)}
          className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" /> Kosongkan
        </button>
      </footer>
    </div>
  );
};
