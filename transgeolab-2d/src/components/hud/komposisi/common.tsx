import React from 'react';
import { Section } from '../ui';

/* Shared bits of the Modul 3 inspector. */

/** Short story card that opens every scenario. */
export const StoryCard: React.FC<{
  title: string;
  icon: React.ReactNode;
  accent: string;
  children: React.ReactNode;
  task: React.ReactNode;
}> = ({ title, icon, accent, children, task }) => (
  <Section title={title} accent={accent}>
    <div className="flex gap-2.5">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: accent }}>
        {icon}
      </span>
      <p className="text-[12.5px] leading-snug text-slate-700">{children}</p>
    </div>
    <p className="mt-2 rounded-xl bg-violet-50 px-2.5 py-1.5 text-[12px] leading-snug text-violet-900">
      <b>Tugas:</b> {task}
    </p>
  </Section>
);

/** Scrollable KaTeX line on a soft background. */
export const MathLine: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`lab-scroll overflow-x-auto rounded-xl bg-slate-50 px-2 py-1.5 text-[13px] ${className}`}>{children}</div>
);

export const SmallIconButton: React.FC<{ title: string; onClick: () => void; disabled?: boolean; children: React.ReactNode; tone?: 'default' | 'danger' }> = ({
  title,
  onClick,
  disabled,
  children,
  tone = 'default',
}) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    disabled={disabled}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={`rounded-lg p-1 transition disabled:cursor-not-allowed disabled:opacity-30 ${
      tone === 'danger' ? 'text-slate-500 hover:bg-red-50 hover:text-red-600' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    {children}
  </button>
);

export const fmtNum = (v: number, digits = 2) =>
  (Math.abs(v - Math.round(v)) < 1e-9 ? `${Math.round(v)}` : Number(v.toFixed(digits)).toString()).replace('.', ',').replace(/^-/, '−');
