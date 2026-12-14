import React, { useMemo } from 'react';
import { dist, fmtDeg, fmtLen, rigidFit, rigidPose } from '../../../math/geom';
import { NAMES_1, NAMES_2, sideName, syaratVerdict } from '../../../math/segiEmpat';
import { HINGE_MAX, HINGE_MIN, RECT_MAX, RECT_MIN, SIDE, setHinge, setRect, syaratShapes, useSE } from '../../../store/segiEmpatStore';
import { KatexMath } from '../KatexMath';
import { CoefSlider, Section, StatusBadge } from '../ui';
import { CheckRow } from './ProofTable';

/* Inspector for Sub-Lab 3A — Eksperimen Syarat Ganda. */

const BLUE = '#2563eb';
const ORANGE = '#ea580c';

export const SyaratInspector: React.FC = () => {
  const kasus = useSE((s) => s.kasus);
  const hinge = useSE((s) => s.hinge);
  const rectW = useSE((s) => s.rectW);
  const rectH = useSE((s) => s.rectH);
  const animT = useSE((s) => s.animT);
  const { abcd, pqrs } = useMemo(() => syaratShapes({ kasus, hinge, rectW, rectH }), [kasus, hinge, rectW, rectH]);
  const v = useMemo(() => syaratVerdict(abcd, pqrs), [abcd, pqrs]);
  const r = v.report;
  const gap = useMemo(() => {
    if (animT < 1) return null;
    const pts = rigidPose(pqrs, rigidFit(pqrs, abcd), 1).pts;
    return Math.max(...pts.map((p, i) => dist(p, abcd[i])));
  }, [animT, abcd, pqrs]);

  return (
    <div className="space-y-3">
      <Section title={kasus === 'sisi' ? 'Penyangkal 1 · Hanya Sisi Sama' : 'Penyangkal 2 · Hanya Sudut Sama'} accent={ORANGE}>
        <p className="mb-2 text-[12px] leading-snug text-slate-600">
          {kasus === 'sisi'
            ? `Persegi ABCD dan belah ketupat PQRS sama-sama bersisi ${SIDE} cm. Geser engsel ∠P dari 90° ke 60°: panjang keempat sisi tetap, tetapi bentuknya berubah.`
            : `Persegi ABCD dan persegi panjang PQRS: keempat sudut sama-sama 90°, tetapi panjang sisi bersesuaian berbeda.`}
        </p>
        {kasus === 'sisi' ? (
          <CoefSlider label="∠P" value={hinge} min={HINGE_MIN} max={HINGE_MAX} step={1} color={ORANGE} onChange={setHinge} />
        ) : (
          <div className="space-y-1.5">
            <CoefSlider label="p" value={rectW} min={RECT_MIN} max={RECT_MAX} step={0.5} color={ORANGE} onChange={(w) => setRect(w, rectH)} />
            <CoefSlider label="l" value={rectH} min={RECT_MIN} max={7} step={0.5} color={ORANGE} onChange={(h) => setRect(rectW, h)} />
          </div>
        )}
      </Section>

      <Section title="Unsur Bersesuaian">
        <table className="w-full text-[12px] tabular-nums">
          <thead>
            <tr className="text-[10px] uppercase tracking-wide text-slate-500">
              <th className="py-1 text-left">Pasangan</th>
              <th className="py-1 text-right" style={{ color: BLUE }}>
                ABCD
              </th>
              <th className="py-1 text-right" style={{ color: ORANGE }}>
                PQRS
              </th>
              <th className="w-6 py-1" />
            </tr>
          </thead>
          <tbody>
            {r.sides.map((s, i) => (
              <tr key={`s${i}`} className="border-t border-slate-100">
                <td className="py-1 font-semibold text-slate-700">
                  {sideName(NAMES_1, i)} ↔ {sideName(NAMES_2, i)}
                </td>
                <td className="py-1 text-right font-semibold text-blue-700">{fmtLen(s.a)}</td>
                <td className="py-1 text-right font-semibold text-orange-700">{fmtLen(s.b)}</td>
                <td className={`py-1 text-center font-black ${s.equal ? 'text-green-600' : 'text-red-500'}`}>{s.equal ? '✓' : '✗'}</td>
              </tr>
            ))}
            {r.angles.map((s, i) => (
              <tr key={`a${i}`} className={`border-t ${i === 0 ? 'border-slate-300' : 'border-slate-100'}`}>
                <td className="py-1 font-semibold text-slate-700">
                  ∠{NAMES_1[i]} ↔ ∠{NAMES_2[i]}
                </td>
                <td className="py-1 text-right font-semibold text-blue-700">{fmtDeg(s.a)}</td>
                <td className="py-1 text-right font-semibold text-orange-700">{fmtDeg(s.b)}</td>
                <td className={`py-1 text-center font-black ${s.equal ? 'text-green-600' : 'text-red-500'}`}>{s.equal ? '✓' : '✗'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Checklist Syarat Ganda">
        <CheckRow ok={r.allSides} note={r.allSides ? 'AB = PQ, BC = QR, CD = RS, DA = SP' : 'ada pasangan sisi yang berbeda panjang'}>
          Sisi bersesuaian sama panjang
        </CheckRow>
        <CheckRow ok={r.allAngles} note={r.allAngles ? '∠A = ∠P, ∠B = ∠Q, ∠C = ∠R, ∠D = ∠S' : 'ada pasangan sudut yang berbeda besar'}>
          Sudut bersesuaian sama besar
        </CheckRow>
        <div className={`mt-2 rounded-xl px-3 py-2 ${r.congruent ? 'bg-green-50' : 'bg-red-50'}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`whitespace-nowrap text-[14px] ${r.congruent ? 'text-green-800' : 'text-red-700'}`}>
              <KatexMath tex={r.congruent ? 'ABCD \\cong PQRS' : 'ABCD \\not\\cong PQRS'} />
            </span>
            <StatusBadge tone={r.congruent ? 'good' : 'bad'}>{r.congruent ? 'Kongruen' : 'Tidak kongruen'}</StatusBadge>
          </div>
          <p className={`mt-1 text-[12px] leading-snug ${r.congruent ? 'text-green-800' : 'text-red-700'}`}>{v.text}</p>
        </div>
      </Section>

      <Section title="Uji Impit">
        {gap === null ? (
          <p className="text-[12px] leading-snug text-slate-600">
            Tekan <b>Uji Impit</b> untuk menerbangkan PQRS ke atas ABCD (translasi → rotasi) dan melihat apakah keduanya berimpit.
          </p>
        ) : gap < 0.05 ? (
          <StatusBadge tone="good">Berimpit sempurna — kedua syarat terpenuhi</StatusBadge>
        ) : (
          <p className="text-[12px] leading-snug text-red-700">
            Tidak berimpit: titik sudut meleset hingga <b>{fmtLen(gap)}</b> (garis putus-putus merah). Satu syarat saja tidak cukup.
          </p>
        )}
      </Section>

      <p className="px-1 text-[11px] leading-snug text-slate-500">
        Kesimpulan: dua segi empat kongruen <b>jika dan hanya jika</b> sisi-sisi bersesuaian sama panjang <b>dan</b> sudut-sudut bersesuaian sama besar.
      </p>
    </div>
  );
};
