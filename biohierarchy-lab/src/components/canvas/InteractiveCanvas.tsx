import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useLab } from '../../store/LabContext';

interface InteractiveCanvasProps {
  children: React.ReactNode;
}

const PAN_THRESHOLD_PX = 5;

export const InteractiveCanvas: React.FC<InteractiveCanvasProps> = ({ children }) => {
  const { camera, setCamera } = useLab();
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{
    px: number;
    py: number;
    camX: number;
    camY: number;
    pointerId: number;
    activated: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-no-pan="true"]')) {
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStartRef.current = {
      px: e.clientX,
      py: e.clientY,
      camX: camera.x,
      camY: camera.y,
      pointerId: e.pointerId,
      activated: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStartRef.current;
    if (!state) return;

    const dx = e.clientX - state.px;
    const dy = e.clientY - state.py;

    if (!state.activated) {
      if (Math.hypot(dx, dy) <= PAN_THRESHOLD_PX) {
        return;
      }
      state.activated = true;
      setDragging(true);
      try {
        (e.currentTarget as HTMLDivElement).setPointerCapture(state.pointerId);
      } catch {
        // ignore if unsupported
      }
    }

    const nextX = Math.max(-520, Math.min(520, state.camX + dx));
    const nextY = Math.max(-420, Math.min(420, state.camY + dy));
    setCamera((prev) => ({ ...prev, x: nextX, y: nextY }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStartRef.current;
    dragStartRef.current = null;
    if (!state?.activated) return;
    setDragging(false);
    try {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('.lab-scroll')) return;
    const delta = -e.deltaY * 0.0011;
    setCamera((prev) => ({
      ...prev,
      scale: Math.max(0.55, Math.min(2.3, Number((prev.scale + delta).toFixed(3)))),
    }));
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      className={`fixed inset-0 overflow-hidden scientific-dot-grid select-none touch-none ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <motion.div
        className="w-full h-full flex items-center justify-center"
        animate={{
          x: camera.x,
          y: camera.y,
          scale: camera.scale,
        }}
        transition={
          dragging
            ? { type: 'tween', duration: 0 }
            : { type: 'spring', stiffness: 320, damping: 32, mass: 0.7 }
        }
      >
        {children}
      </motion.div>
    </div>
  );
};
