import React from 'react';

interface HoverLabelProps {
  visible: boolean;
  x: number;
  y: number;
  label: string;
  sublabel?: string;
}

export const HoverLabel: React.FC<HoverLabelProps> = ({ visible, x, y, label, sublabel }) => {
  if (!visible || !label) return null;

  return (
    <div
      style={{
        left: x + 14,
        top: y - 14,
      }}
      className="no-print pointer-events-none fixed z-40 -translate-y-full frosted-hud rounded-xl px-3 py-1.5 max-w-[240px] transition-opacity duration-100"
    >
      <div className="text-xs font-bold text-slate-900 leading-tight">{label}</div>
      {sublabel && <div className="text-[10px] font-medium text-emerald-700">{sublabel}</div>}
    </div>
  );
};
