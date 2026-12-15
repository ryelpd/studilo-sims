import React from 'react';
import { setCiri, STATIONS, useCiri, type StationId } from '../../../store/ciriStore';
import { useUi } from '../../../store/uiStore';
import { BENCH, LabBackdrop, StandItem } from '../../kit/LabBench';
import { NamePill, Tray } from './kit';
import { EndapanFisika, EndapanKimia, GasFisika, GasKimia, SuhuFisika, SuhuKimia, WarnaFisika, WarnaKimia, type BenchProps } from './stations';

/* ============================================================================
 * Sub-Lab 1A — Meja Pengamatan 4 Ciri Reaksi Kimia vs Pembanding Fisika.
 * One station at a time (picked in the Nav / station strip), on the shared
 * LabBackdrop. The chemical bench sits in the middle; the empty tray + wall sign
 * on the right ("Uji Pembanding Perubahan Fisika") slides it left and brings in
 * the physical counterexample on the right half of the same worktop.
 * ========================================================================== */

const BENCH_OF: Record<StationId, [React.FC<BenchProps>, React.FC<BenchProps>]> = {
  gas: [GasKimia, GasFisika],
  endapan: [EndapanKimia, EndapanFisika],
  warna: [WarnaKimia, WarnaFisika],
  suhu: [SuhuKimia, SuhuFisika],
};

export const ObservationLab: React.FC = () => {
  const station = useCiri((s) => s.station);
  const compare = useCiri((s) => s.compare[station]);
  const micro = useUi((s) => s.micro);
  const [Chem, Phys] = BENCH_OF[station];
  const ox = compare ? 0 : 200;
  const st = STATIONS.find((s) => s.id === station)!;
  return (
    <g>
      <LabBackdrop />
      {/* a little lab realism on the far right of the shelf */}
      <StandItem set="m1-papan" id="kacamata" cx={1520} bottom={BENCH.shelf} size={120} />
      <g style={{ transform: `translate(${ox}px, 0px)`, transition: 'transform 0.55s cubic-bezier(.2,.7,.2,1)' }}>
        <Chem key={station} ox={ox} />
      </g>
      {compare ? (
        <g key={`p-${station}`}>
          <animate attributeName="opacity" from="0" to="1" dur="0.6s" fill="freeze" />
          {/* divider: a strip of tape across the worktop + a small "vs" badge at its back end */}
          <path d={`M 800 ${BENCH.back + 50} L 800 ${BENCH.front - 4}`} stroke="#94a3b8" strokeWidth={4} strokeDasharray="16 12" opacity={0.45} pointerEvents="none" />
          <g transform="translate(800 0)">
            <Phys ox={800} />
          </g>
          <g pointerEvents="none">
            <circle cx={800} cy={BENCH.back + 26} r={22} fill="#ffffff" stroke="#cbd5e1" strokeWidth={2} filter="url(#soft-shadow)" />
            <text x={800} y={BENCH.back + 33} textAnchor="middle" fontSize={18} fontWeight={900} fill="#475569">
              vs
            </text>
          </g>
        </g>
      ) : (
        <CompareInvite station={station} label={st.label} micro={micro} />
      )}
    </g>
  );
};

/* the empty comparison spot on the right half of the bench (shown until opened) */
const INV = { cx: 1300, w: 400 };
const TRAY = { w: 380, h: 112, bottom: 812 };

const CompareInvite: React.FC<{ station: StationId; label: string; micro: boolean }> = ({ station, label, micro }) => {
  const open = (e: React.PointerEvent) => {
    e.stopPropagation();
    setCiri((s) => ({ compare: { ...s.compare, [station]: true } }));
  };
  const cue = label.toLowerCase().replace('perubahan ', '').replace('pembentukan ', '');
  const sx = INV.cx - INV.w / 2;
  const sy = BENCH.sign;
  return (
    <g>
      <g onPointerDown={open} style={{ cursor: 'pointer' }}>
        {/* wall sign */}
        <rect x={sx} y={sy} width={INV.w} height={100} rx={14} fill="#ffffff" fillOpacity={0.95} stroke="#7dd3fc" strokeWidth={2} filter="url(#soft-shadow)" />
        <rect x={sx + 12} y={sy + 11} width={150} height={26} rx={13} fill="#0284c7" />
        <text x={sx + 87} y={sy + 29} textAnchor="middle" fontSize={14} fontWeight={800} fill="#fff" letterSpacing={0.6}>
          PERUBAHAN FISIKA
        </text>
        <text x={sx + 174} y={sy + 31} fontSize={20} fontWeight={800} fill="#0f172a">
          Uji Pembanding
        </text>
        <text x={sx + 16} y={sy + 62} fontSize={16} fontWeight={600} fill="#334155">
          Apakah ciri "{cue}" selalu berarti
        </text>
        <text x={sx + 16} y={sy + 84} fontSize={16} fontWeight={600} fill="#334155">
          reaksi kimia? Coba bandingkan di meja ini.
        </text>
        {/* empty tray waiting on the bench */}
        <ellipse cx={INV.cx} cy={TRAY.bottom - 4} rx={TRAY.w * 0.5} ry={10} fill="#0f172a" opacity={0.08} />
        <Tray x={INV.cx - TRAY.w / 2} bottom={TRAY.bottom} w={TRAY.w} h={TRAY.h} />
        <rect x={INV.cx - TRAY.w / 2 - 14} y={TRAY.bottom - TRAY.h - 14} width={TRAY.w + 28} height={TRAY.h + 24} rx={22} fill="none" stroke="#0ea5e9" strokeWidth={3} strokeDasharray="10 9">
          <animate attributeName="opacity" values="0.25;0.9;0.25" dur="1.8s" repeatCount="indefinite" />
        </rect>
        <rect x={INV.cx - 110} y={TRAY.bottom - TRAY.h * 0.62} width={220} height={40} rx={20} fill="#0284c7" />
        <text x={INV.cx} y={TRAY.bottom - TRAY.h * 0.62 + 26} textAnchor="middle" fontSize={17} fontWeight={800} fill="#fff">
          Bandingkan →
        </text>
      </g>
      <NamePill cx={INV.cx} y={TRAY.bottom + 14} text="meja pembanding (kosong)" />
      {!micro && (
        <g pointerEvents="none">
          <rect x={sx} y={sy + 112} width={INV.w} height={30} rx={15} fill="#f5f3ff" stroke="#c4b5fd" strokeWidth={1.2} />
          <text x={INV.cx} y={sy + 132} textAnchor="middle" fontSize={15} fontWeight={700} fill="#6d28d9">
            Nyalakan Lensa Molekul: lihat ikatan putus & terbentuk
          </text>
        </g>
      )}
    </g>
  );
};
