import React, { useState } from 'react';
import { Calculator, Glasses } from 'lucide-react';
import {
  EYE_NEAR_POINT_NORMAL_CM,
  prescribeLens,
  type CorrectionLensType,
  type EyeOpticsOutput,
} from '../../physics/opticsEngine';
import { useOptics } from '../../store/OpticsContext';

/** Slider range for each lens type (a concave lens can only have negative power, etc.). */
const POWER_RANGE: Record<Exclude<CorrectionLensType, 'none'>, [number, number]> = {
  concave: [-8, 0],
  convex: [0, 4],
  bifocal: [0, 4],
  cylindrical: [-3, 0],
};

const fmt = (v: number) => v.toString().replace('.', ',');
const fmtD = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(2).replace('.', ',')} D`;

interface Props {
  eyeRes: EyeOpticsOutput;
}

/**
 * Patient data (near point PP, far point PR) and the spectacle prescription. Students work
 * out P = −100/PR (miopi) or P = 4 − 100/PP (hipermetropi/presbiopi) themselves, set the lens,
 * and can then reveal the worked answer.
 */
export const EyeCorrectionPanel: React.FC<Props> = ({ eyeRes }) => {
  const {
    eyeCondition,
    eyePatient,
    setEyePatient,
    eyeCorrectionType,
    setEyeCorrectionType,
    eyeCorrectionDiopter,
    setEyeCorrectionDiopter,
  } = useOptics();
  const [showAnswer, setShowAnswer] = useState(false);

  const rx = prescribeLens(eyeCondition, eyePatient);
  const isMyopia = eyeCondition === 'miopi';
  const usesNearPoint = eyeCondition === 'hipermetropi' || eyeCondition === 'presbiopi';
  const range = eyeCorrectionType === 'none' ? null : POWER_RANGE[eyeCorrectionType];

  const chooseLens = (t: CorrectionLensType) => {
    setEyeCorrectionType(t);
    setShowAnswer(false);
    // Start from a weak lens of the right sign so the student still has to find the power.
    if (t === 'concave') setEyeCorrectionDiopter(-0.5);
    else if (t === 'convex' || t === 'bifocal') setEyeCorrectionDiopter(0.5);
    else if (t === 'cylindrical') setEyeCorrectionDiopter(-0.5);
    else setEyeCorrectionDiopter(0);
  };

  const applyPrescription = () => {
    setEyeCorrectionType(rx.type);
    setEyeCorrectionDiopter(rx.powerD);
  };

  return (
    <div className="space-y-3">
      {/* Patient card */}
      {(isMyopia || usesNearPoint || eyeCondition === 'normal') && (
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <Glasses className="w-3.5 h-3.5 text-rose-600" />
            <span>Data Pasien</span>
          </div>

          {eyeCondition === 'normal' ? (
            <p className="text-[11px] text-slate-600">
              Mata normal: PP = {EYE_NEAR_POINT_NORMAL_CM} cm, PR = ∞. Tidak perlu kacamata.
            </p>
          ) : (
            <>
              <label className="block space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>Titik Dekat (PP)</span>
                  <span className="font-mono-tech font-bold">{fmt(eyePatient.nearPointCm)} cm</span>
                </div>
                <input
                  type="range"
                  min={isMyopia ? 8 : 30}
                  max={isMyopia ? 25 : 200}
                  step={isMyopia ? 1 : 5}
                  value={eyePatient.nearPointCm}
                  onChange={(e) => {
                    setEyePatient({ ...eyePatient, nearPointCm: Number(e.target.value) });
                    setShowAnswer(false);
                  }}
                  className="w-full accent-rose-600 cursor-pointer"
                />
              </label>

              {isMyopia ? (
                <label className="block space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>Titik Jauh (PR)</span>
                    <span className="font-mono-tech font-bold">{fmt(eyePatient.farPointCm)} cm</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={400}
                    step={5}
                    value={eyePatient.farPointCm}
                    onChange={(e) => {
                      setEyePatient({ ...eyePatient, farPointCm: Number(e.target.value) });
                      setShowAnswer(false);
                    }}
                    className="w-full accent-rose-600 cursor-pointer"
                  />
                </label>
              ) : (
                <div className="flex justify-between font-semibold">
                  <span>Titik Jauh (PR)</span>
                  <span className="font-mono-tech font-bold">∞</span>
                </div>
              )}

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-[11px] text-slate-700">
                <div className="font-bold text-slate-800 mb-0.5">Rumus kacamata</div>
                {isMyopia ? (
                  <span className="font-mono-tech">P = −100 / PR (cm)</span>
                ) : (
                  <span className="font-mono-tech">P = 100/Sn − 100/PP = 4 − 100 / PP (cm)</span>
                )}
                <div className="text-slate-500 mt-0.5">
                  {isMyopia
                    ? 'Lensa membuat benda jauh tampak berada di titik jauh pasien.'
                    : 'Lensa membuat benda di 25 cm (Sn) tampak berada di titik dekat pasien.'}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Lens choice */}
      <label className="block space-y-1">
        <span className="font-bold text-slate-700">Lensa Kacamata Koreksi</span>
        <select
          value={eyeCorrectionType}
          onChange={(e) => chooseLens(e.target.value as CorrectionLensType)}
          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
        >
          <option value="none">Tanpa Lensa</option>
          <option value="concave">Lensa Cekung (− / Negatif)</option>
          <option value="convex">Lensa Cembung (+ / Positif)</option>
          <option value="bifocal">Lensa Rangkap (Bifokal)</option>
          <option value="cylindrical">Lensa Silinder</option>
        </select>
      </label>

      {range && (
        <label className="block space-y-1">
          <div className="flex justify-between font-semibold">
            <span>{eyeCorrectionType === 'bifocal' ? 'Kekuatan Bagian Baca' : 'Kekuatan Lensa (P)'}</span>
            <span className="font-mono-tech font-bold text-sky-700">{fmtD(eyeCorrectionDiopter)}</span>
          </div>
          <input
            type="range"
            min={range[0]}
            max={range[1]}
            step={0.25}
            value={eyeCorrectionDiopter}
            onChange={(e) => setEyeCorrectionDiopter(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono-tech">
            <span>{fmtD(range[0])}</span>
            <span>
              f = {eyeCorrectionDiopter === 0 ? '∞' : `${eyeCorrectionDiopter < 0 ? '−' : '+'}${fmt(Math.abs(Number((100 / eyeCorrectionDiopter).toFixed(1))))} cm`}
            </span>
            <span>{fmtD(range[1])}</span>
          </div>
        </label>
      )}

      {/* Result */}
      <div
        className={`rounded-xl p-2.5 border text-[11px] space-y-1 ${
          eyeRes.isSharp ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
        }`}
      >
        <div className="font-bold">{eyeRes.statusText}</div>
        {!eyeRes.isSharp && Math.abs(eyeRes.residualD) > 0.01 && (
          <div className="font-mono-tech">
            Sisa kesalahan: {fmtD(eyeRes.residualD)}{' '}
            {eyeRes.residualD > 0 ? '→ perlu lensa lebih negatif' : '→ perlu lensa lebih positif'}
          </div>
        )}
        <div className="text-slate-600">{eyeRes.recommendedFix}</div>
      </div>

      {eyeCondition !== 'normal' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 space-y-2">
          <button
            type="button"
            onClick={() => setShowAnswer(!showAnswer)}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-800 font-bold cursor-pointer hover:bg-amber-100"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{showAnswer ? 'Sembunyikan Jawaban' : 'Cek Jawaban Resep'}</span>
          </button>
          {showAnswer && (
            <>
              <div className="font-mono-tech text-[11px] text-amber-900 font-bold">{rx.formula}</div>
              <button
                type="button"
                onClick={applyPrescription}
                className="w-full py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
              >
                Pasang Lensa Resep
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
