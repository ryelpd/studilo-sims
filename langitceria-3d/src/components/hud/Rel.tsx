import React, { useEffect, useRef } from 'react';
import { Moon, Sun } from 'lucide-react';
import { SEMUA_WAKTU, WAKTU, dariRel, gelap, keRel, waktuDari } from '../../math/langit';
import { geserJam, keWaktu, kini, langitStore } from '../../store/labStore';

/* The time rail: four coloured parts of the day and one knob. Tap a part, or slide. */

export const Rel: React.FC = () => {
  const waktu = langitStore.use((s) => s.waktu);
  const rel = useRef<HTMLDivElement>(null);
  const kenop = useRef<HTMLDivElement>(null);
  const [siang, malam] = [useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)];
  useEffect(() => {
    // the knob follows the sky, which changes in every frame
    let id = 0;
    let lama = -1;
    const ikut = () => {
      if (kini.jam !== lama && kenop.current) {
        lama = kini.jam;
        kenop.current.style.left = `${keRel(lama) * 100}%`;
        const g = gelap(lama) > 0.5;
        siang.current!.style.display = g ? 'none' : '';
        malam.current!.style.display = g ? '' : 'none';
      }
      id = requestAnimationFrame(ikut);
    };
    ikut();
    return () => cancelAnimationFrame(id);
  }, []);
  const tekan = (e: React.PointerEvent) => {
    const el = rel.current!;
    el.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    let geser = false;
    const di = (x: number) => { const r = el.getBoundingClientRect(); return (x - r.left) / r.width; };
    const move = (ev: PointerEvent) => {
      if (!geser && Math.abs(ev.clientX - x0) < 6) return;
      geser = true;
      geserJam(dariRel(di(ev.clientX)));
    };
    const lepas = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', lepas);
      el.removeEventListener('pointercancel', lepas);
      if (!geser && ev.type === 'pointerup') keWaktu(waktuDari(dariRel(di(ev.clientX))));
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', lepas);
    el.addEventListener('pointercancel', lepas);
  };
  const kunci = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.5 : 0;
    if (!d) return;
    e.preventDefault();
    geserJam(langitStore.get().jam + d);
  };
  return (
    <div ref={rel} role="slider" tabIndex={0} aria-label="Waktu" aria-valuemin={0} aria-valuemax={3} aria-valuenow={SEMUA_WAKTU.indexOf(waktu)} aria-valuetext={WAKTU[waktu].nama} onPointerDown={tekan} onKeyDown={kunci} className="relative mx-6 h-16 w-[min(500px,46vw)] cursor-pointer touch-none select-none">
      <div className="absolute inset-x-0 top-[9px] flex h-5 overflow-hidden rounded-full">{SEMUA_WAKTU.map((w) => <span key={w} className="flex-1" style={{ background: WAKTU[w].warna }} />)}</div>
      <div className="absolute inset-x-0 bottom-0 flex h-7">{SEMUA_WAKTU.map((w) => <span key={w} className={`flex-1 text-center text-[17px] leading-7 ${w === waktu ? 'font-bold text-slate-900' : 'font-semibold text-slate-500'}`}>{WAKTU[w].nama}</span>)}</div>
      <div ref={kenop} className="pointer-events-none absolute top-[-3px] -ml-[22px] flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_2px_7px_rgba(20,20,19,0.32)]">
        <span ref={siang}><Sun className="h-7 w-7 text-[#e8950c]" fill="#ffc933" /></span>
        <span ref={malam} style={{ display: 'none' }}><Moon className="h-6 w-6 text-[#4a5597]" fill="#c9cff0" /></span>
      </div>
    </div>
  );
};
