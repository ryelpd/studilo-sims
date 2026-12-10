import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Search, X } from 'lucide-react';
import { GLOSSARY_TERMS } from '../../data/glossary';
import { useLab } from '../../store/LabContext';
import type { GlossaryTerm } from '../../types/lab';

const CATEGORIES: ('Semua' | GlossaryTerm['category'])[] = [
  'Semua',
  'Sel',
  'Jaringan',
  'Organ',
  'Hierarki',
];

export const GlossaryDrawer: React.FC = () => {
  const { glossaryOpen, closeGlossary, glossarySearch, setGlossarySearch } = useLab();
  const [category, setCategory] = useState<'Semua' | GlossaryTerm['category']>('Semua');

  const filtered = useMemo(() => {
    const q = glossarySearch.trim().toLowerCase();
    return GLOSSARY_TERMS.filter((item) => {
      if (category !== 'Semua' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        (item.aliases ?? []).some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [category, glossarySearch]);

  return (
    <AnimatePresence>
      {glossaryOpen && (
        <motion.div
          data-no-pan="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="no-print fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-[2px] flex justify-end p-3 sm:p-5"
          onClick={closeGlossary}
        >
          <motion.div
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="frosted-hud w-full max-w-md h-full rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-900/8 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Glosarium Biologi</h2>
                  <p className="text-xs text-slate-500">Istilah penting Bab 1 — Sel & Perkembangannya</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeGlossary}
                className="p-1.5 rounded-lg hover:bg-slate-900/6 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 border-b border-slate-900/6">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={glossarySearch}
                  onChange={(e) => setGlossarySearch(e.target.value)}
                  placeholder="Cari istilah (mis. kloroplas, xilem, epitel)..."
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-white/90 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                {glossarySearch && (
                  <button
                    type="button"
                    onClick={() => setGlossarySearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                      category === cat
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto lab-scroll p-4 space-y-2.5">
              {filtered.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500">
                  Istilah tidak ditemukan untuk kata kunci "{glossarySearch}".
                </div>
              ) : (
                filtered.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white/80 border border-slate-200/80 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{item.term}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{item.definition}</p>
                    {item.example && (
                      <p className="text-[11px] text-emerald-700 font-medium">
                        Contoh: {item.example}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
