import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Download, Printer, RotateCcw, X } from 'lucide-react';
import { useLab } from '../../store/LabContext';

export const LabReportModal: React.FC = () => {
  const {
    reportOpen,
    setReportOpen,
    report,
    progress,
    updateStudentInfo,
    resetAllProgress,
  } = useLab();

  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportJson = () => {
    const payload = {
      app: 'BioHierarchy Lab: Dari Sel ke Organisme',
      chapter_id: 'IPA-SMP-BAB1-SEL',
      exported_at: new Date().toISOString(),
      student: {
        name: progress.studentName || 'Siswa Peneliti Muda',
        class: progress.studentClass || 'VIII',
      },
      summary: {
        total_score: report.totalScore,
        predicate: report.predicate,
        completed_missions: `${report.completedMissions}/${report.totalMissions}`,
      },
      rubric_breakdown: report.rows,
      raw_progress: progress,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (progress.studentName || 'siswa').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `laporan-biohierarchy-lab-${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const predicateColor =
    report.totalScore >= 85
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
      : report.totalScore >= 70
      ? 'bg-blue-100 text-blue-800 border-blue-200'
      : report.totalScore >= 55
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : 'bg-rose-100 text-rose-800 border-rose-200';

  return (
    <AnimatePresence>
      {reportOpen && (
        <motion.div
          data-no-pan="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setReportOpen(false)}
        >
          <motion.div
            initial={{ scale: 0.95, y: 16, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="print-only-report frosted-hud bg-white/95 w-full max-w-2xl max-h-[90vh] rounded-3xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Laporan Laboratorium Digital
                  </h2>
                  <p className="text-xs text-slate-500">
                    IPA SMP Kelas VIII — Bab 1: Sel dan Perkembangannya
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="no-print p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto lab-scroll p-6 space-y-5">
              {/* Student metadata + Total score */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
                <div className="sm:col-span-2 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Nama Siswa
                    </label>
                    <input
                      type="text"
                      value={progress.studentName}
                      onChange={(e) => updateStudentInfo(e.target.value, progress.studentClass)}
                      placeholder="Masukkan nama lengkap..."
                      className="w-full px-3 py-1.5 text-xs font-semibold rounded-xl bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Kelas
                    </label>
                    <input
                      type="text"
                      value={progress.studentClass}
                      onChange={(e) => updateStudentInfo(progress.studentName, e.target.value)}
                      placeholder="Mis. VIII-A"
                      className="w-full px-3 py-1.5 text-xs font-semibold rounded-xl bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-900 text-white p-3.5 flex flex-col justify-between">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Skor Akhir
                  </div>
                  <div className="flex items-baseline gap-2 my-1">
                    <span className="font-mono-tech text-3xl font-extrabold">{report.totalScore}</span>
                    <span className="text-xs text-slate-400">/ 100</span>
                  </div>
                  <span
                    className={`inline-flex self-start px-2 py-0.5 rounded-full text-[11px] font-bold border ${predicateColor}`}
                  >
                    {report.predicate}
                  </span>
                </div>
              </div>

              {/* Rubric Table */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Rubrik Penguasaan Tujuan Pembelajaran (TP 1–6)
                </div>
                <div className="space-y-2">
                  {report.rows.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-2xl bg-white border border-slate-200/90 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono-tech text-[11px] font-bold">
                            {row.tpLabel}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-slate-900">
                            {row.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-slate-400 font-mono-tech">Bobot {row.weight}%</span>
                          <span className="font-mono-tech font-bold text-emerald-700">
                            {row.weightedPoints} / {row.weight}
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-300"
                          style={{ width: `${row.rawScorePct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{row.detail}</span>
                        <span className="font-mono-tech font-semibold text-slate-700">
                          {row.rawScorePct}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommendation */}
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 p-3.5 text-xs text-emerald-900">
                <span className="font-bold">Catatan Guru Digital: </span>
                {report.recommendation}
              </div>
            </div>

            {/* Footer actions */}
            <div className="no-print px-6 py-3.5 border-t border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
              <div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Progres</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-rose-700 font-semibold">Yakin hapus semua?</span>
                    <button
                      type="button"
                      onClick={() => {
                        resetAllProgress();
                        setConfirmReset(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Ya, Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak / Simpan PDF</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
