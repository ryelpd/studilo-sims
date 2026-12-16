import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Maximize2, Sparkles, X } from 'lucide-react';
import { useLab } from '../../store/LabContext';
import { GlossaryText } from '../common/GlossaryText';

const BADGE_COLORS = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
};

export const InspectorPanel: React.FC = () => {
  const {
    hudHidden,
    inspector,
    setInspector,
    inspectorMinimized,
    setInspectorMinimized,
  } = useLab();

  if (hudHidden || !inspector) return null;

  const badgeCls = BADGE_COLORS[inspector.badgeColor ?? 'blue'];

  return (
    <AnimatePresence>
      <motion.aside
        key={inspector.title}
        data-no-pan="true"
        initial={{ opacity: 0, x: 24, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
        exit={{ opacity: 0, x: 20, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30, mass: 0.7 }}
        className={
          inspectorMinimized
            ? 'pointer-events-auto fixed bottom-24 right-4 sm:right-6 md:top-20 md:bottom-auto z-30'
            : 'pointer-events-auto fixed bottom-0 left-0 right-0 md:left-auto md:bottom-auto md:top-20 md:right-5 md:w-[320px] z-30 paper-taped'
        }
      >
        {inspectorMinimized ? (
          <div className="frosted-hud rounded-full px-3.5 py-2 flex items-center gap-2.5 max-w-[280px]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="text-xs font-semibold text-slate-800 truncate">{inspector.title}</span>
            <button
              type="button"
              onClick={() => setInspectorMinimized(false)}
              title="Perluas kartu"
              className="p-1 rounded-full hover:bg-slate-900/5 text-slate-600 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setInspector(null)}
              title="Tutup kartu"
              className="p-1 rounded-full hover:bg-slate-900/5 text-slate-500 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="frosted-hud rounded-t-3xl md:rounded-2xl overflow-hidden flex flex-col max-h-[58vh] md:max-h-[calc(100vh-195px)]">
            {/* Mobile bottom-sheet handle */}
            <div className="md:hidden flex justify-center pt-2 pb-1">
              <div className="w-10 h-1 rounded-full bg-slate-300" />
            </div>

            {/* Header */}
            <div className="px-4 pt-3 pb-2.5 border-b border-slate-900/8 flex items-start justify-between gap-2">
              <div className="min-w-0">
                {inspector.badge && (
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border mb-1 ${badgeCls}`}
                  >
                    {inspector.badge}
                  </span>
                )}
                <h3 className="text-sm font-bold text-slate-900 leading-snug">{inspector.title}</h3>
                {inspector.subtitle && (
                  <p className="text-xs text-slate-500 mt-0.5">{inspector.subtitle}</p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setInspectorMinimized(true)}
                  title="Ciutkan"
                  className="p-1.5 rounded-lg hover:bg-slate-900/6 text-slate-500 transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setInspector(null)}
                  title="Tutup"
                  className="p-1.5 rounded-lg hover:bg-slate-900/6 text-slate-500 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-4 overflow-y-auto lab-scroll space-y-3">
              {inspector.imageUrl && (
                <div className="w-full h-28 rounded-xl bg-slate-100/80 border border-slate-900/6 flex items-center justify-center p-2 overflow-hidden">
                  <img
                    src={inspector.imageUrl}
                    alt={inspector.title}
                    className="max-h-full max-w-full object-contain drop-shadow-sm"
                  />
                </div>
              )}

              {inspector.analogy && (
                <div className="rounded-xl bg-amber-50/90 border border-amber-200/80 px-3 py-2 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <span className="font-semibold text-amber-900">Analogi: </span>
                    <span className="text-amber-800">{inspector.analogy}</span>
                  </div>
                </div>
              )}

              {inspector.sections.map((sec) => (
                <div key={sec.label} className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {sec.label}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    <GlossaryText text={sec.content} />
                  </p>
                </div>
              ))}

              {inspector.actionHint && (
                <div className="text-[11px] text-slate-500 bg-slate-100/80 rounded-lg px-2.5 py-2 border border-slate-200/70">
                  {inspector.actionHint}
                </div>
              )}
            </div>
          </div>
        )}
      </motion.aside>
    </AnimatePresence>
  );
};
