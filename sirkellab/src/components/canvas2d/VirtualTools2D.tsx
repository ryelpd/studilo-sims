import React, { useRef, useState } from 'react';

interface VirtualTools2DProps {
  pxPerUnit: number;
}

/**
 * Interactive Translucent 2D Precision Ruler & 180° Protractor
 * Both can be freely dragged across the canvas and rotated via dedicated grab handles.
 */
export const VirtualTools2D: React.FC<VirtualTools2DProps> = ({ pxPerUnit }) => {
  const [ruler, setRuler] = useState({ x: 140, y: 520, angle: 0 });
  const [prot, setProt] = useState({ x: 460, y: 310, angle: 0 });

  const dragState = useRef<{
    target: 'ruler-move' | 'ruler-rot' | 'prot-move' | 'prot-rot' | null;
    startX: number;
    startY: number;
    initX: number;
    initY: number;
    initAngle: number;
  }>({ target: null, startX: 0, startY: 0, initX: 0, initY: 0, initAngle: 0 });

  const rulerLenCm = 20;
  const rulerW = rulerLenCm * pxPerUnit;
  const rulerH = 44;

  const protR = 135;

  const beginDrag = (
    target: 'ruler-move' | 'ruler-rot' | 'prot-move' | 'prot-rot',
    e: React.PointerEvent<SVGElement>,
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const isRuler = target.startsWith('ruler');
    dragState.current = {
      target,
      startX: e.clientX,
      startY: e.clientY,
      initX: isRuler ? ruler.x : prot.x,
      initY: isRuler ? ruler.y : prot.y,
      initAngle: isRuler ? ruler.angle : prot.angle,
    };
  };

  const onMove = (e: React.PointerEvent<SVGElement>) => {
    const st = dragState.current;
    if (!st.target) return;
    e.stopPropagation();

    if (st.target === 'ruler-move') {
      setRuler((prev) => ({
        ...prev,
        x: st.initX + (e.clientX - st.startX),
        y: st.initY + (e.clientY - st.startY),
      }));
    } else if (st.target === 'prot-move') {
      setProt((prev) => ({
        ...prev,
        x: st.initX + (e.clientX - st.startX),
        y: st.initY + (e.clientY - st.startY),
      }));
    } else if (st.target === 'ruler-rot') {
      const ang = (Math.atan2(e.clientY - ruler.y, e.clientX - ruler.x) * 180) / Math.PI;
      setRuler((prev) => ({ ...prev, angle: Math.round(ang) }));
    } else if (st.target === 'prot-rot') {
      const ang = (Math.atan2(e.clientY - prot.y, e.clientX - prot.x) * 180) / Math.PI;
      setProt((prev) => ({ ...prev, angle: Math.round(ang) }));
    }
  };

  const endDrag = () => {
    dragState.current.target = null;
  };

  return (
    <g>
      {/* 1. Translucent Metric Ruler (0..20 cm synced to canvas pxPerUnit) */}
      <g transform={`translate(${ruler.x}, ${ruler.y}) rotate(${ruler.angle})`}>
        <rect
          x={0}
          y={0}
          width={rulerW + 28}
          height={rulerH}
          rx={6}
          fill="rgba(255, 251, 235, 0.86)"
          stroke="#d97706"
          strokeWidth={1.5}
          className="cursor-move"
          onPointerDown={(e) => beginDrag('ruler-move', e)}
          onPointerMove={onMove}
          onPointerUp={endDrag}
        />
        {Array.from({ length: rulerLenCm * 2 + 1 }).map((_, idx) => {
          const cm = idx * 0.5;
          const x = 14 + cm * pxPerUnit;
          const isCm = idx % 2 === 0;
          const is5 = idx % 10 === 0;
          return (
            <g key={idx} pointerEvents="none">
              <line
                x1={x}
                y1={0}
                x2={x}
                y2={is5 ? 18 : isCm ? 13 : 8}
                stroke="#78350f"
                strokeWidth={is5 ? 1.6 : 1}
              />
              {isCm && (idx % 4 === 0 || is5) && (
                <text x={x} y={31} textAnchor="middle" fontSize="10" fontWeight={700} fill="#78350f">
                  {cm}
                </text>
              )}
            </g>
          );
        })}
        <text x={rulerW + 8} y={38} textAnchor="end" fontSize="9" fontWeight={600} fill="#b45309" pointerEvents="none">
          cm
        </text>
        {/* Rotate handle */}
        <circle
          cx={rulerW + 18}
          cy={rulerH * 0.5}
          r={8}
          fill="#f59e0b"
          stroke="#ffffff"
          strokeWidth={2}
          className="cursor-grab"
          onPointerDown={(e) => beginDrag('ruler-rot', e)}
          onPointerMove={onMove}
          onPointerUp={endDrag}
        />
      </g>

      {/* 2. Transparent 0-180° Protractor */}
      <g transform={`translate(${prot.x}, ${prot.y}) rotate(${prot.angle})`}>
        <path
          d={`M ${-protR} 0 A ${protR} ${protR} 0 0 1 ${protR} 0 Z`}
          fill="rgba(224, 242, 254, 0.72)"
          stroke="#0284c7"
          strokeWidth={1.6}
          className="cursor-move"
          onPointerDown={(e) => beginDrag('prot-move', e)}
          onPointerMove={onMove}
          onPointerUp={endDrag}
        />
        <path
          d={`M ${-protR * 0.45} 0 A ${protR * 0.45} ${protR * 0.45} 0 0 1 ${protR * 0.45} 0`}
          fill="none"
          stroke="#0284c7"
          strokeWidth={1}
          strokeDasharray="3 3"
          pointerEvents="none"
        />
        {/* Crosshair center */}
        <circle cx={0} cy={0} r={4} fill="#0284c7" pointerEvents="none" />
        <line x1={-protR} y1={0} x2={protR} y2={0} stroke="#0284c7" strokeWidth={1.2} pointerEvents="none" />
        {Array.from({ length: 37 }).map((_, idx) => {
          const deg = idx * 5;
          const rad = (deg * Math.PI) / 180;
          const isMajor = deg % 30 === 0;
          const isTen = deg % 10 === 0;
          const r1 = protR - (isMajor ? 16 : isTen ? 11 : 6);
          return (
            <g key={deg} pointerEvents="none">
              <line
                x1={Math.cos(rad) * r1}
                y1={-Math.sin(rad) * r1}
                x2={Math.cos(rad) * protR}
                y2={-Math.sin(rad) * protR}
                stroke="#0369a1"
                strokeWidth={isMajor ? 1.5 : 0.9}
              />
              {isMajor && (
                <text
                  x={Math.cos(rad) * (protR - 26)}
                  y={-Math.sin(rad) * (protR - 26) + 3}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={700}
                  fill="#0c4a6e"
                >
                  {deg}°
                </text>
              )}
            </g>
          );
        })}
        {/* Rotate handle */}
        <circle
          cx={protR + 14}
          cy={0}
          r={8}
          fill="#0284c7"
          stroke="#ffffff"
          strokeWidth={2}
          className="cursor-grab"
          onPointerDown={(e) => beginDrag('prot-rot', e)}
          onPointerMove={onMove}
          onPointerUp={endDrag}
        />
      </g>
    </g>
  );
};
