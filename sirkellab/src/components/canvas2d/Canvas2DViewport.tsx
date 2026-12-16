import React, { createContext, useContext, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useSirkel } from '../../store/SirkelContext';
import { VirtualTools2D } from './VirtualTools2D';

interface Canvas2DTransformContextValue {
  pxPerUnit: number;
  zoom: number;
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number };
}

const Canvas2DTransformContext = createContext<Canvas2DTransformContextValue>({
  pxPerUnit: 22,
  zoom: 1,
  screenToWorld: () => ({ x: 0, y: 0 }),
});

export function useCanvas2DTransform() {
  return useContext(Canvas2DTransformContext);
}

/**
 * Fullscreen Interactive 2D Graph-Paper SVG Viewport (#F8FAFC)
 * Supports background pan, wheel zoom, crisp coordinate grid, and Virtual Measuring Tools.
 */
export const Canvas2DViewport: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { showGrid, showTools } = useSirkel();
  const svgRef = useRef<SVGSVGElement>(null);

  const [pan, setPan] = useState({ x: -70, y: 12 });
  const [zoom, setZoom] = useState(1);
  const panningRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const pxPerUnit = 22; // 22px per cm at zoom = 1

  const screenToWorld = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const cx = rect.width * 0.5 + pan.x;
    const cy = rect.height * 0.5 + pan.y;
    return {
      x: (clientX - rect.left - cx) / (pxPerUnit * zoom),
      y: -(clientY - rect.top - cy) / (pxPerUnit * zoom),
    };
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    const factor = e.deltaY < 0 ? 1.09 : 0.91;
    setZoom((z) => Math.max(0.45, Math.min(2.6, Number((z * factor).toFixed(3)))));
  };

  const startPan = (e: React.PointerEvent<SVGRectElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    panningRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const movePan = (e: React.PointerEvent<SVGRectElement>) => {
    if (!panningRef.current.active) return;
    setPan({
      x: panningRef.current.origX + (e.clientX - panningRef.current.startX),
      y: panningRef.current.origY + (e.clientY - panningRef.current.startY),
    });
  };

  const endPan = () => {
    panningRef.current.active = false;
  };

  return (
    <Canvas2DTransformContext.Provider value={{ pxPerUnit, zoom, screenToWorld }}>
      <div className="fixed inset-0 h-screen w-screen overflow-hidden bg-[#f8fafc] select-none">
        <svg
          ref={svgRef}
          onWheel={handleWheel}
          className="h-full w-full touch-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="grid-minor"
              width={pxPerUnit * zoom}
              height={pxPerUnit * zoom}
              patternUnits="userSpaceOnUse"
              x={pan.x}
              y={pan.y}
            >
              <path
                d={`M ${pxPerUnit * zoom} 0 L 0 0 0 ${pxPerUnit * zoom}`}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="1"
              />
            </pattern>
            <pattern
              id="grid-major"
              width={pxPerUnit * 5 * zoom}
              height={pxPerUnit * 5 * zoom}
              patternUnits="userSpaceOnUse"
              x={pan.x}
              y={pan.y}
            >
              <rect width={pxPerUnit * 5 * zoom} height={pxPerUnit * 5 * zoom} fill="url(#grid-minor)" />
              <path
                d={`M ${pxPerUnit * 5 * zoom} 0 L 0 0 0 ${pxPerUnit * 5 * zoom}`}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="1.2"
              />
            </pattern>
          </defs>

          {/* Pan capture background */}
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill={showGrid ? 'url(#grid-major)' : '#ffffff'}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={startPan}
            onPointerMove={movePan}
            onPointerUp={endPan}
            onPointerCancel={endPan}
          />

          {/* Centered Cartesian world transform: +X right, +Y up (negated inside world group) */}
          <g
            style={{
              transform: `translate(calc(50% + ${pan.x}px), calc(50% + ${pan.y}px)) scale(${zoom})`,
            }}
          >
            {showGrid && (
              <g pointerEvents="none" opacity={0.55}>
                <line x1={-1600} y1={0} x2={1600} y2={0} stroke="#94a3b8" strokeWidth={1.2} strokeDasharray="6 6" />
                <line x1={0} y1={-1200} x2={0} y2={1200} stroke="#94a3b8" strokeWidth={1.2} strokeDasharray="6 6" />
              </g>
            )}

            {children}
          </g>

          {/* Virtual Draggable & Rotatable Ruler & Protractor Overlay */}
          {showTools && <VirtualTools2D pxPerUnit={pxPerUnit * zoom} />}
        </svg>

        {/* Subtle Bottom-Left 2D Zoom Pill */}
        <div className="no-print frosted-hud fixed bottom-4 left-4 z-20 flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-slate-700">
          <button
            type="button"
            title="Perkecil"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
            className="rounded-full p-1.5 hover:bg-slate-900/5"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[44px] text-center font-mono-tech">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            title="Perbesar"
            onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
            className="rounded-full p-1.5 hover:bg-slate-900/5"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Reset Pandangan 2D"
            onClick={() => {
              setZoom(1);
              setPan({ x: -70, y: 12 });
            }}
            className="rounded-full p-1.5 hover:bg-slate-900/5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </Canvas2DTransformContext.Provider>
  );
};
