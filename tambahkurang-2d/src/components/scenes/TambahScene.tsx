import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { useTambah } from '../../store/tambahStore';
import { GabungLab, GabungOverlay } from './tambah/GabungLab';
import { PohonLab, PohonOverlay } from './tambah/PohonLab';
import { WORLD } from './tambah/layout';

/* ============================================================================
 * Modul 1 — Meja Arti Penjumlahan & Bingkai Sepuluh (PRD §3, Indikator 1 & 2):
 * 1A Gabung Bersama (baskets → Bingkai Sepuluh, Tukar Posisi a + b = b + a)
 * and 1B Pohon Pasangan Bilangan (number bonds 1–10), on the oak table.
 * ========================================================================== */

export const TambahScene: React.FC = () => {
  const sub = useTambah((s) => s.sub);
  return (
    <Stage world={WORLD} bg={MEJA_BG()} overlay={sub === 'gabung' ? <GabungOverlay /> : <PohonOverlay />}>
      {sub === 'gabung' ? <GabungLab /> : <PohonLab />}
    </Stage>
  );
};
