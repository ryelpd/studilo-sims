import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';

/* ============================================================================
 * Text labels drawn on a canvas and shown as camera-facing sprites (no DOM),
 * so they stay in place with the 3D scene: paper tags ("Terkecil") and round
 * number badges. `height` is in world units.
 * ========================================================================== */

let fontsReady = typeof document === 'undefined' || !document.fonts;
const waiters = new Set<() => void>();
if (!fontsReady) {
  Promise.all([document.fonts.load('700 54px Kalam'), document.fonts.ready]).finally(() => {
    fontsReady = true;
    waiters.forEach((w) => w());
  });
}
function useFontsReady() {
  const [ok, setOk] = useState(fontsReady);
  useEffect(() => {
    if (ok) return;
    const w = () => setOk(true);
    waiters.add(w);
    return () => void waiters.delete(w);
  }, [ok]);
  return ok;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export const Label3D: React.FC<{
  text: string;
  position: [number, number, number];
  height?: number;
  /** 'tag': white paper slip; 'badge': round coloured disc */
  kind?: 'tag' | 'badge';
  color?: string;
  textColor?: string;
  /** keep drawn over the scene */
  onTop?: boolean;
}> = ({ text, position, height = 0.34, kind = 'tag', color = '#ffffff', textColor, onTop = true }) => {
  const ready = useFontsReady();
  const { tex, aspect } = useMemo(() => {
    const H = 96;
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    const font = `700 ${kind === 'badge' ? 58 : 54}px Kalam, "Comic Sans MS", cursive`;
    g.font = font;
    const tw = g.measureText(text).width;
    const W = kind === 'badge' ? H : Math.ceil(tw + 52);
    c.width = W * 2;
    c.height = H * 2;
    g.scale(2, 2);
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (kind === 'badge') {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(H / 2, H / 2, H / 2 - 2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = color;
      g.beginPath();
      g.arc(H / 2, H / 2, H / 2 - 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = textColor ?? '#ffffff';
      g.fillText(text, H / 2, H / 2 + 4);
    } else {
      g.shadowColor = 'rgba(60,40,20,0.28)';
      g.shadowBlur = 6;
      g.shadowOffsetY = 2;
      g.fillStyle = color;
      roundRect(g, 6, 8, W - 12, H - 18, 8);
      g.fill();
      g.shadowColor = 'transparent';
      g.fillStyle = textColor ?? '#1f1d1b';
      g.fillText(text, W / 2, H / 2 + 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { tex: t, aspect: W / H };
  }, [text, kind, color, textColor, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <sprite position={position} scale={[height * aspect, height, 1]} renderOrder={onTop ? 20 : 0}>
      <spriteMaterial map={tex} transparent depthTest={!onTop} depthWrite={false} toneMapped={false} />
    </sprite>
  );
};
