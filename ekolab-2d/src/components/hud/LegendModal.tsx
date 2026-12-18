import { useEffect } from 'react';
import { Flame, Layers, Leaf, Sparkles, Sun, X, Zap } from 'lucide-react';
import { ECOSYSTEM_PRESETS } from '../../data/ecosystemData';
import type { EcosystemId } from '../../types/ecosystem';

export interface LegendModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeEcosystem: EcosystemId;
}

const TROPHIC_LEGEND = [
  {
    badge: 'Produsen',
    color: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    desc: 'Tumbuhan hijau & fitoplankton yang membuat makanan sendiri lewat fotosintesis.',
  },
  {
    badge: 'Konsumen I (Herbivora)',
    color: 'bg-sky-100 text-sky-900 border-sky-300',
    desc: 'Hewan pemakan tumbuhan secara langsung, seperti belalang, rusa, atau ikan kecil.',
  },
  {
    badge: 'Konsumen II (Karnivora/Omnivora)',
    color: 'bg-amber-100 text-amber-900 border-amber-300',
    desc: 'Hewan yang memangsa Konsumen I, misalnya katak, tikus, atau ikan kakap.',
  },
  {
    badge: 'Konsumen III (Puncak)',
    color: 'bg-rose-100 text-rose-900 border-rose-300',
    desc: 'Predator puncak penjaga keseimbangan populasi, seperti elang, harimau, atau hiu.',
  },
  {
    badge: 'Dekomposer / Pengurai',
    color: 'bg-stone-200 text-stone-900 border-stone-400',
    desc: 'Jamur, bakteri, cacing, atau teripang yang menguraikan sisa organisme mati menjadi nutrisi tanah.',
  },
];

export function LegendModal({ isOpen, onClose, activeEcosystem }: LegendModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const preset = ECOSYSTEM_PRESETS[activeEcosystem];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legend-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="notebook-sheet relative w-full max-w-2xl max-h-[86vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 id="legend-modal-title" className="text-xl font-bold text-slate-900 leading-none">
                Legenda &amp; Panduan EkoLab 2D
              </h2>
              <p className="text-[11px] font-medium text-slate-500 mt-1">
                Ekosistem aktif: <strong className="text-slate-800">{preset.name}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Legenda"
            className="touch-target flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="lab-scroll flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs text-slate-700">
          {/* 1. Komponen Biotik & Abiotik */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-emerald-950 text-sm mb-1">
                <Leaf className="h-4 w-4 text-emerald-700" />
                Komponen Biotik (Makhluk Hidup)
              </div>
              <p className="leading-relaxed text-emerald-900/90">
                Semua makhluk hidup di ekosistem: tumbuhan, hewan, dan pengurai. Mereka bernapas,
                tumbuh, serta saling makan-dimakan membentuk jaring kehidupan.
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-amber-950 text-sm mb-1">
                <Sun className="h-4 w-4 text-amber-700" />
                Komponen Abiotik (Tak Hidup)
              </div>
              <p className="leading-relaxed text-amber-900/90">
                Faktor lingkungan tak hidup seperti <strong>cahaya matahari, air, suhu, tanah,</strong>{' '}
                dan udara yang menentukan kelangsungan hidup komponen biotik.
              </p>
            </div>
          </section>

          {/* 2. Peran Trofik */}
          <section className="paper-grid rounded-xl border border-slate-200 p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
              <Layers className="h-4 w-4 text-sky-700" />
              Peran Trofik dalam Rantai &amp; Jaring Makanan
            </div>
            <div className="space-y-1.5">
              {TROPHIC_LEGEND.map((item) => (
                <div
                  key={item.badge}
                  className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 rounded-lg bg-slate-50 px-2.5 py-2 border border-slate-200/70"
                >
                  <span
                    className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-bold w-fit ${item.color}`}
                  >
                    {item.badge}
                  </span>
                  <span className="text-slate-700 leading-snug">{item.desc}</span>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Aturan 10% Energi */}
          <section className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-sky-950 text-sm">
              <Zap className="h-4 w-4 text-sky-700" />
              Aturan 10% Aliran Energi
            </div>
            <p className="leading-relaxed text-sky-950/90">
              Saat makhluk hidup dimakan, hanya sekitar <strong>10% energi</strong> yang berpindah ke
              tingkat trofik di atasnya (misalnya{' '}
              <span className="font-mono-tech font-bold">10.000 → 1.000 → 100 → 10 kkal</span>).
            </p>
            <div className="flex items-center gap-2 rounded-lg bg-white/80 px-3 py-2 border border-sky-200 text-[11px] text-slate-700">
              <Flame className="h-4 w-4 text-orange-600 shrink-0" />
              <span>
                Sekitar <strong>90% sisanya</strong> dipakai untuk bergerak, tumbuh, bernapas, dan
                dilepaskan sebagai panas tubuh.
              </span>
            </div>
          </section>

          {/* 4. Diorama 2.5D Nano Banana 3 */}
          <section className="paper-ruled rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="font-bold text-slate-900 text-sm">
              Cara Menggunakan Diorama 2.5D Nano Banana 3
            </div>
            <ul className="list-disc pl-4 space-y-1 text-slate-700 leading-relaxed">
              <li>
                Gerakkan kursor di atas diorama untuk melihat efek kedalaman 2.5D berlapis kertas.
              </li>
              <li>
                Di <strong>Modul 1</strong>, ubah <em>Tingkat Organisasi</em> atau geser 3 slider
                abiotik (Cahaya, Air, Suhu) untuk melihat diorama berubah menjadi subur atau kering.
              </li>
              <li>
                Aktifkan <strong>Sorot Lapisan Biotik</strong> untuk menandai area makhluk hidup pada
                diorama.
              </li>
              <li>
                Di <strong>Modul 2</strong>, klik dua organisme untuk menyambungkan panah energi, lalu
                uji skenario <em>What-If Gangguan</em>.
              </li>
            </ul>
          </section>
        </div>

        <div className="border-t border-slate-200 px-5 py-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="touch-target rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            Mengerti, Ayo Jelajahi!
          </button>
        </div>
      </div>
    </div>
  );
}
