import { FolderHeart, Landmark, MapPin, Trash2, X } from 'lucide-react';
import { ERA_META } from '../../data/heritagePresets';
import type { CulturalItem, HistoricalSite } from '../../types/heritage';

interface CollectionModalProps {
  open: boolean;
  onClose: () => void;
  customRegionName: string;
  onChangeRegionName: (name: string) => void;
  customSites: HistoricalSite[];
  onDeleteSite: (id: string) => void;
  customCulture: CulturalItem[];
  onDeleteCulture: (id: string) => void;
}

export function CollectionModal({
  open,
  onClose,
  customRegionName,
  onChangeRegionName,
  customSites,
  onDeleteSite,
  customCulture,
  onDeleteCulture,
}: CollectionModalProps) {
  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="koleksi-title"
    >
      <div className="paper-taped relative w-full max-w-2xl max-h-[84vh] flex flex-col rounded-xl bg-[#fffdf9] border border-slate-300 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-rose-100 text-rose-800">
              <FolderHeart className="h-5 w-5" />
            </span>
            <div>
              <h2 id="koleksi-title" className="text-xl font-bold text-slate-900">
                Koleksi Catatan &ldquo;Daerahku&rdquo;
              </h2>
              <p className="text-xs text-slate-500">
                Semua peninggalan &amp; warisan budaya lokal yang kamu catat tersimpan otomatis di perangkat ini.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Tutup Koleksi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="lab-scroll flex-1 overflow-y-auto p-5 space-y-5">
          {/* Nama Daerah */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
            <label htmlFor="custom-region-input" className="block text-xs font-bold text-amber-900 mb-1">
              Nama Kota / Kabupaten Daerahku
            </label>
            <input
              id="custom-region-input"
              type="text"
              value={customRegionName}
              onChange={(e) => onChangeRegionName(e.target.value)}
              placeholder="Contoh: Malang, Jawa Timur"
              className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-600"
            />
          </div>

          {/* Catatan Peninggalan Sejarah */}
          <section>
            <div className="flex items-center gap-2 mb-2.5">
              <MapPin className="h-4 w-4 text-amber-700" />
              <h3 className="text-base font-bold text-slate-900">
                Peninggalan Sejarah di Sekitarku ({customSites.length})
              </h3>
            </div>
            {customSites.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-500">
                Belum ada peninggalan lokal yang dicatat. Buka Modul 1 (Peta Sejarah) dan klik tombol &ldquo;Catat Peninggalan di Sekitarku&rdquo;.
              </p>
            ) : (
              <div className="space-y-2">
                {customSites.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900">{s.name}</span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            color: ERA_META[s.era].color,
                            backgroundColor: ERA_META[s.era].bg,
                          }}
                        >
                          {ERA_META[s.era].shortLabel}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {s.type} &bull; {s.locationLabel}
                      </div>
                      <p className="text-xs text-slate-700">{s.historicalClue}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteSite(s.id)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                      title="Hapus catatan ini"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Catatan Budaya Daerahku */}
          <section>
            <div className="flex items-center gap-2 mb-2.5">
              <Landmark className="h-4 w-4 text-sky-700" />
              <h3 className="text-base font-bold text-slate-900">
                Kartu Warisan Budaya Daerahku ({customCulture.length})
              </h3>
            </div>
            {customCulture.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-500">
                Belum ada kartu budaya lokal. Buka Modul 2 (Museum Budaya) dan buat kartu &ldquo;Budaya Daerahku&rdquo;.
              </p>
            ) : (
              <div className="space-y-2">
                {customCulture.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900">{c.name}</span>
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                          {c.category === 'benda' ? 'Budaya Benda' : 'Budaya Tak Benda'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">{c.shortDesc}</p>
                      <p className="text-[11px] text-slate-500">Manfaat: {c.presentDayImpact}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCulture(c.id)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                      title="Hapus kartu ini"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
