import React from 'react';
import { FlipHorizontal2, GitCompareArrows, Layers, RotateCcw, RotateCw, Scissors, Square } from 'lucide-react';
import { SCENARIOS } from '../../../math/segiEmpat';
import {
  drawDiagonal,
  flipCopy,
  playImpit,
  resetCopy,
  rotateCopy,
  setHinge,
  setKasus,
  setRect,
  setScenario,
  setSub,
  setTool,
  stopImpit,
  useSE,
} from '../../../store/segiEmpatStore';
import { DockButton } from '../ui';
import { SyaratInspector } from './SyaratInspector';
import { BuktiInspector } from './BuktiInspector';

/* ============================================================================
 * Modul 3 HUD — inspector, bottom dock and the sub-lab / scenario picker.
 * ========================================================================== */

export const SegiEmpatPanel: React.FC = () => {
  const sub = useSE((s) => s.sub);
  return sub === 'syarat' ? <SyaratInspector /> : <BuktiInspector />;
};

const Sep = () => <span className="mx-1 h-6 w-px shrink-0 bg-slate-200" />;

/** Contextual actions in the bottom dock. */
export const SegiEmpatDock: React.FC = () => {
  const sub = useSE((s) => s.sub);
  const kasus = useSE((s) => s.kasus);
  const tool = useSE((s) => s.tool);
  const playing = useSE((s) => s.playing);
  const animT = useSE((s) => s.animT);
  const diagT = useSE((s) => s.diagT);

  if (sub === 'syarat') {
    return (
      <>
        <DockButton primary onClick={playImpit} disabled={playing} title="Terbangkan PQRS ke atas ABCD">
          <Layers className="h-4 w-4" /> Uji Impit
        </DockButton>
        <DockButton onClick={stopImpit} disabled={animT === 0} title="Kembalikan PQRS ke tempatnya">
          <RotateCcw className="h-4 w-4" /> Kembalikan
        </DockButton>
        <Sep />
        {kasus === 'sisi' ? (
          <>
            <DockButton onClick={() => setHinge(90)} title="Engsel 90°: belah ketupat menjadi persegi">
              <Square className="h-4 w-4" /> Engsel 90°
            </DockButton>
            <DockButton onClick={() => setHinge(60)} title="Engsel 60°">
              Engsel 60°
            </DockButton>
          </>
        ) : (
          <>
            <DockButton onClick={() => setRect(6, 6)} title="Samakan p dan l dengan sisi persegi">
              <Square className="h-4 w-4" /> p = l = 6 cm
            </DockButton>
            <DockButton onClick={() => setRect(9, 4)} title="Persegi panjang 9 cm × 4 cm">
              9 × 4 cm
            </DockButton>
          </>
        )}
      </>
    );
  }

  return (
    <>
      <DockButton active={tool === 'cocok'} onClick={() => setTool('cocok')} title="Ketuk pasangan titik, sisi, dan sudut">
        <GitCompareArrows className="h-4 w-4" /> Cocokkan Unsur
      </DockButton>
      <DockButton active={tool === 'diagonal' && diagT >= 1} onClick={drawDiagonal} title="Tarik diagonal AC dan PR">
        <Scissors className="h-4 w-4" /> Tarik Diagonal
      </DockButton>
      <Sep />
      <DockButton primary onClick={playImpit} disabled={playing} title="Animasi translasi → rotasi → refleksi PQRS ke atas ABCD">
        <Layers className="h-4 w-4" /> Uji Impit
      </DockButton>
      <DockButton onClick={() => rotateCopy(15)} disabled={playing} title="Putar PQRS 15° berlawanan arah jarum jam">
        <RotateCw className="h-4 w-4" /> Putar 15°
      </DockButton>
      <DockButton onClick={flipCopy} disabled={playing} title="Balik (cerminkan) PQRS terhadap garis vertikal">
        <FlipHorizontal2 className="h-4 w-4" /> Balik / Refleksi
      </DockButton>
      <DockButton
        onClick={() => {
          stopImpit();
          resetCopy();
        }}
        disabled={tool !== 'gerak'}
        title="Kembalikan PQRS ke posisi awal"
      >
        <RotateCcw className="h-4 w-4" /> Kembalikan
      </DockButton>
    </>
  );
};

/** Sub-lab + scenario picker shown under the module pill. */
export const SegiEmpatNav: React.FC = () => {
  const sub = useSE((s) => s.sub);
  const kasus = useSE((s) => s.kasus);
  const scenario = useSE((s) => s.scenario);
  const chip = (active: boolean, onClick: () => void, label: React.ReactNode, title?: string) => (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
        active ? 'bg-orange-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="frosted-hud flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
      <div className="flex shrink-0 rounded-xl bg-slate-100 p-0.5">
        {(
          [
            ['syarat', '3A · Syarat Ganda'],
            ['bukti', '3B · Ruang Bukti'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => sub !== id && setSub(id)}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${sub === id ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" />
      {sub === 'syarat' ? (
        <>
          {chip(kasus === 'sisi', () => setKasus('sisi'), 'Penyangkal 1 · Hanya Sisi', 'Persegi vs belah ketupat (s = 6 cm)')}
          {chip(kasus === 'sudut', () => setKasus('sudut'), 'Penyangkal 2 · Hanya Sudut', 'Persegi vs persegi panjang (semua 90°)')}
        </>
      ) : (
        SCENARIOS.map((s, i) => <React.Fragment key={s.id}>{chip(scenario === s.id, () => setScenario(s.id), `${i + 1} · ${s.label}`, s.title)}</React.Fragment>)
      )}
    </div>
  );
};
