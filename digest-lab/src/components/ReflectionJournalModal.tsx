import React from "react";
import { Download, Printer, X } from "lucide-react";
import {
  DIGESTIVE_STAGES,
  REFLECTION_PROMPTS,
} from "../data/digestiveData";
import {
  buildReflectionExportText,
  type FoodTestRecord,
} from "../logic/simulationEngine";

export interface ReflectionEntry {
  tags: string[];
  note: string;
}

interface ReflectionJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentName: string;
  onChangeStudentName: (name: string) => void;
  visitedStageIds: string[];
  testRecords: FoodTestRecord[];
  reflections: Record<string, ReflectionEntry>;
  onToggleTag: (promptId: string, tag: string) => void;
  onChangeNote: (promptId: string, note: string) => void;
}

export const ReflectionJournalModal: React.FC<ReflectionJournalModalProps> = ({
  isOpen,
  onClose,
  studentName,
  onChangeStudentName,
  visitedStageIds,
  testRecords,
  reflections,
  onToggleTag,
  onChangeNote,
}) => {
  if (!isOpen) return null;

  const visitedOrganNames = DIGESTIVE_STAGES.filter((s) =>
    visitedStageIds.includes(s.id)
  ).map((s) => s.organ);

  const handleDownloadTxt = () => {
    const content = buildReflectionExportText(
      studentName,
      visitedOrganNames,
      testRecords,
      reflections
    );
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `jurnal-digestilab-${(studentName || "siswa").toLowerCase().replace(/\s+/g, "-")}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Jurnal Observasi dan Refleksi Pengamatan"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div>
            <p className="text-xs font-medium text-teal-700">
              TP 5 · Ruang Refleksi Mandiri (Non-Kuis · Tersimpan Otomatis)
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Jurnal Observasi &amp; Refleksi Pengamatan
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Teks (.txt)
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jurnal refleksi"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto lab-scroll space-y-6">
          {/* Student identity */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3 flex-1 min-w-[240px]">
              <label
                htmlFor="student-name-input"
                className="text-xs font-semibold text-slate-700 whitespace-nowrap"
              >
                Nama &amp; Kelas:
              </label>
              <input
                id="student-name-input"
                type="text"
                value={studentName}
                onChange={(e) => onChangeStudentName(e.target.value)}
                placeholder="Contoh: Aulia Nuril — Kelas VIII-A"
                className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:outline-2 focus:outline-teal-600"
              />
            </div>
            <p className="text-xs text-slate-500 tabular-nums">
              Organ diamati: <strong>{visitedOrganNames.length}/6</strong> · Uji reagen: <strong>{testRecords.length}</strong>
            </p>
          </div>

          {/* 1. Automatic Summary Table */}
          <section>
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              1. Tabel Ringkasan Otomatis: Mekanis vs Kimiawi
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <th className="py-2.5 px-3 font-semibold">Organ</th>
                    <th className="py-2.5 px-3 font-semibold">Proses Mekanis</th>
                    <th className="py-2.5 px-3 font-semibold">Enzim &amp; Proses Kimiawi</th>
                    <th className="py-2.5 px-3 font-semibold">Perubahan Bentuk Zat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {DIGESTIVE_STAGES.map((stage) => {
                    const visited = visitedStageIds.includes(stage.id);
                    return (
                      <tr
                        key={stage.id}
                        className={visited ? "bg-white" : "bg-slate-50/40 text-slate-500"}
                      >
                        <td className="py-2.5 px-3 font-semibold text-slate-900 align-top whitespace-nowrap">
                          {stage.organ}
                          <div className="text-[11px] font-normal text-slate-500 font-mono">
                            pH {stage.optimalPh.toFixed(1)} · {visited ? "Diamati" : "Belum"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top leading-relaxed">
                          {stage.mechanicalTitle}
                        </td>
                        <td className="py-2.5 px-3 align-top leading-relaxed">
                          {stage.enzymes.length > 0
                            ? stage.enzymes
                                .map((e) => `${e.name} (${e.substrate} → ${e.product})`)
                                .join("; ")
                            : stage.chemicalTitle}
                        </td>
                        <td className="py-2.5 px-3 align-top leading-relaxed">
                          {stage.substanceTransform}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. Guided Reflection Prompts */}
          <section className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                2. Pemantik Refleksi Pengamatan Terpandu
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih kata kunci konsep yang sesuai dengan hasil pengamatanmu, lalu tuliskan refleksi singkat untuk bahan diskusi kelas.
              </p>
            </div>

            {REFLECTION_PROMPTS.map((prompt, index) => {
              const entry = reflections[prompt.id] ?? { tags: [], note: "" };
              return (
                <div
                  key={prompt.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3"
                >
                  <p className="text-xs font-bold text-slate-900 leading-relaxed">
                    {index + 1}. {prompt.question}
                  </p>

                  {/* Selectable Concept Tag Buttons */}
                  <div className="flex flex-wrap gap-1.5">
                    {prompt.conceptTags.map((tag) => {
                      const active = entry.tags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => onToggleTag(prompt.id, tag)}
                          aria-pressed={active}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                            active
                              ? "bg-teal-700 text-white border-teal-700"
                              : "bg-white text-slate-700 border-slate-200 hover:border-teal-400"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label htmlFor={`note-${prompt.id}`} className="sr-only">
                      Catatan refleksi {index + 1}
                    </label>
                    <textarea
                      id={`note-${prompt.id}`}
                      rows={2}
                      value={entry.note}
                      onChange={(e) => onChangeNote(prompt.id, e.target.value)}
                      placeholder={prompt.placeholder}
                      className="w-full text-xs bg-white border border-slate-200 rounded-xl p-3 text-slate-900 focus:outline-2 focus:outline-teal-600 resize-y"
                    />
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
