import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import { computeConservationSummary } from '../../science/hydrology';
import { actionStore, useActionPlan } from '../../store/actionStore';
import { setUi } from '../../store/uiStore';

function downloadActionCardPng(
  studentName: string,
  studentClass: string,
  summary: ReturnType<typeof computeConservationSummary>
) {
  const W = 1080;
  const H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm paper background
  ctx.fillStyle = '#faf9f6';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Top header band
  ctx.fillStyle = 'var(--mod)';
  ctx.fillRect(36, 36, W - 72, 148);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px "Google Sans", sans-serif';
  ctx.fillText('KARTU RENCANA AKSI HEMAT AIR', 76, 108);
  ctx.font = '500 22px "Google Sans", sans-serif';
  ctx.fillStyle = '#dbeafe';
  ctx.fillText('IPAS Kelas V SD — Air sebagai Sumber Kehidupan', 76, 148);

  // Student info
  ctx.fillStyle = '#222120';
  ctx.font = 'bold 24px "Google Sans", sans-serif';
  ctx.fillText(`Nama: ${studentName.trim() || '........................'}`, 76, 236);
  ctx.fillText(`Kelas: ${studentClass.trim() || 'Kelas V SD'}`, 620, 236);

  // Summary boxes
  const boxes = [
    { label: 'Hemat Harian', val: `${summary.dailyLiters} Liter/hari`, bg: '#ecfdf5', fg: '#065f46' },
    { label: 'Setara Mingguan', val: `${summary.weeklyGallons} Galon`, bg: '#eff6ff', fg: '#1e40af' },
    { label: 'Setara Bulanan', val: `${summary.monthlyGallons} Galon`, bg: '#fffbeb', fg: '#92400e' },
  ];
  boxes.forEach((b, i) => {
    const bx = 76 + i * 316;
    ctx.fillStyle = b.bg;
    ctx.fillRect(bx, 268, 296, 102);
    ctx.fillStyle = b.fg;
    ctx.font = '600 18px "Google Sans", sans-serif';
    ctx.fillText(b.label, bx + 20, 304);
    ctx.font = 'bold 30px "Google Sans", sans-serif';
    ctx.fillText(b.val, bx + 20, 348);
  });

  // Action lists
  let y = 425;
  const drawGroup = (heading: string, items: typeof summary.selectedActions) => {
    ctx.fillStyle = 'var(--mod)';
    ctx.font = 'bold 26px "Google Sans", sans-serif';
    ctx.fillText(heading, 76, y);
    y += 16;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(76, y);
    ctx.lineTo(W - 76, y);
    ctx.stroke();
    y += 34;

    if (items.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = 'italic 20px "Google Sans", sans-serif';
      ctx.fillText('Belum ada aksi dipilih di lokasi ini.', 76, y);
      y += 42;
      return;
    }

    items.forEach((it, idx) => {
      ctx.fillStyle = '#222120';
      ctx.font = 'bold 20px "Google Sans", sans-serif';
      const line = `${idx + 1}. [${it.room}] ${it.action}`;
      ctx.fillText(line.slice(0, 76), 76, y);
      y += 26;
      ctx.fillStyle = '#475569';
      ctx.font = '500 18px "Google Sans", sans-serif';
      ctx.fillText(`Jadwal: ${it.schedule}  |  Penghematan: ${it.savingLitersPerDay} L/hari`, 104, y);
      y += 36;
    });
    y += 14;
  };

  drawGroup(
    'Aksi Prioritas di Rumah',
    summary.selectedActions.filter((a) => a.site === 'rumah')
  );
  drawGroup(
    'Aksi Prioritas di Sekolah',
    summary.selectedActions.filter((a) => a.site === 'sekolah')
  );

  ctx.fillStyle = '#64748b';
  ctx.font = '500 18px "Google Sans", sans-serif';
  ctx.fillText('Dibuat dengan Simulasi Siklus & Penghematan Air (IPAS Kelas V SD)', 76, H - 64);

  const a = document.createElement('a');
  const safe = (studentName || 'siswa').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.download = `kartu-rencana-hemat-air-${safe}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}

export const ActionCardModal: React.FC = () => {
  const fixedIds = useActionPlan((s) => s.fixedIds);
  const schedules = useActionPlan((s) => s.schedules);
  const studentName = useActionPlan((s) => s.studentName);
  const studentClass = useActionPlan((s) => s.studentClass);
  const summary = computeConservationSummary(fixedIds, schedules);

  const homeActions = summary.selectedActions.filter((a) => a.site === 'rumah');
  const schoolActions = summary.selectedActions.filter((a) => a.site === 'sekolah');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
      <div
        id="action-card-print"
        className="frosted-hud paper-taped relative flex max-h-[90vh] w-full max-w-2xl flex-col p-5"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Kartu Rencana Aksi Hemat Air</h2>
            <p className="text-xs text-slate-500">Tugas IPAS Kelas V SD — Air sebagai Sumber Kehidupan</p>
          </div>
          <button
            type="button"
            onClick={() => setUi({ actionCardOpen: false })}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="lab-scroll min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="text-xs font-bold text-slate-700">
              Nama Siswa
              <input
                type="text"
                placeholder="Tulis namamu di sini..."
                value={studentName}
                onChange={(e) => actionStore.set({ studentName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 outline-none focus:border-[var(--mod)]"
              />
            </label>
            <label className="text-xs font-bold text-slate-700">
              Kelas / Sekolah
              <input
                type="text"
                value={studentClass}
                onChange={(e) => actionStore.set({ studentClass: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 outline-none focus:border-[var(--mod)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-emerald-50 p-2.5">
              <div className="text-[11px] font-semibold text-emerald-700">Total Hemat / Hari</div>
              <div className="font-mono-tech text-lg font-bold text-emerald-900">{summary.dailyLiters} L</div>
            </div>
            <div className="rounded-xl bg-[var(--mod-tint)] p-2.5">
              <div className="text-[11px] font-semibold text-[var(--mod)]">Setara / Minggu</div>
              <div className="font-mono-tech text-lg font-bold text-slate-900">{summary.weeklyGallons} Galon</div>
            </div>
            <div className="rounded-xl bg-amber-50 p-2.5">
              <div className="text-[11px] font-semibold text-amber-700">Setara / Bulan</div>
              <div className="font-mono-tech text-lg font-bold text-amber-900">{summary.monthlyGallons} Galon</div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Lokasi</th>
                  <th className="px-3 py-2">Aksi Penghematan Air</th>
                  <th className="px-3 py-2">Jadwal</th>
                  <th className="px-3 py-2 text-right">Hemat</th>
                </tr>
              </thead>
              <tbody>
                {[...homeActions, ...schoolActions].map((a) => (
                  <tr key={a.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-semibold text-slate-700">
                      {a.site === 'rumah' ? 'Rumah' : 'Sekolah'} · {a.room}
                    </td>
                    <td className="px-3 py-2 text-slate-800">{a.action}</td>
                    <td className="px-3 py-2 text-slate-600">{a.schedule}</td>
                    <td className="px-3 py-2 text-right font-mono-tech font-bold text-emerald-700">
                      {a.savingLitersPerDay} L/hari
                    </td>
                  </tr>
                ))}
                {summary.selectedActions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-4 text-center italic text-slate-400">
                      Pilih minimal 1 titik aksi di Rumah 3D atau Sekolah 3D terlebih dahulu.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200"
          >
            <Printer className="h-4 w-4" /> Cetak / PDF
          </button>
          <button
            type="button"
            onClick={() => downloadActionCardPng(studentName, studentClass, summary)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--mod)] px-4 py-2 text-xs font-bold text-white hover:brightness-105"
          >
            <Download className="h-4 w-4" /> Unduh Kartu PNG
          </button>
        </div>
      </div>
    </div>
  );
};
