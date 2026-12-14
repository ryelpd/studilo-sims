import React, { useMemo, useRef } from 'react';
import { useFrame } from '../../canvas/Stage';
import { ArtLayer, artMap, getManifest } from '../../canvas/art';
import { Card } from '../../canvas/Card';
import { useUi } from '../../../store/uiStore';
import { selectSubstance, useMacam } from '../../../store/macamStore';
import { ACTIVITY, examplesOf, gaugeAngle, gaugeValue, waveform } from '../../../science/macam';
import { EFFECT, SUBSTANCES, hasEffect } from '../../../science/substances';
import { ExampleSprite, SHORT } from './common';

/* "Efek pada Saraf": generated analog gauge (separate needle layer), live
 * vector "grafik aktivitas saraf", the halusinogen perception plate, and the
 * substances filtered by the global effect. */

const GAUGE = { x: 18, y: 12, w: 690, h: 580 };
const CHART = { x: 730, y: 12, w: 852, h: 392 };
const PERS = { x: 730, y: 424, w: 852, h: 564 };
const STRIP = { x: 18, y: 612, w: 690, h: 376 };

const PLOT = { x: CHART.x + 70, y: CHART.y + 112, w: CHART.w - 100, h: CHART.h - 150 };
const N = 220;
const STRIP_NAME: Record<string, string> = { opium: 'Opium', nikotin: 'Nikotin', psilosibin: 'Psilosibin', metamfetamin: 'Sabu', inhalansia: 'Inhalan' };

export const SarafView: React.FC = () => {
  const effect = useUi((s) => s.effect);
  const sel = useMacam((s) => s.selected);
  const gm = getManifest('m2-gauge');
  const pm = getManifest('m2-persepsi');
  const ga = useMemo(() => (gm ? artMap(gm, GAUGE.x + 45, GAUGE.y + 84, 600) : null), [gm]);
  const pa = useMemo(() => (pm ? artMap(pm, PERS.x + 26, PERS.y + 100, PERS.w - 52) : null), [pm]);

  // needle pivot = centre of the round hub at the bottom of the needle layer
  const pivot = useMemo(() => {
    if (!ga) return [0, 0] as const;
    const b = ga.layer('jarum').bbox;
    return [ga.x(b[0] + b[2] / 2), ga.y(b[1] + b[3] - b[2] / 2)] as const;
  }, [ga]);

  const needle = useRef<SVGGElement>(null);
  const trace = useRef<SVGPolylineElement>(null);
  const ref0 = useRef<SVGPolylineElement>(null);
  const wobble = useRef<SVGGElement>(null);
  const readout = useRef<SVGTextElement>(null);
  const v = useRef(0.5);

  const toPts = (ys: number[]) => ys.map((y, i) => `${(PLOT.x + (PLOT.w * i) / (N - 1)).toFixed(1)},${(PLOT.y + PLOT.h / 2 - (y * PLOT.h) / 2.3).toFixed(1)}`).join(' ');

  useFrame((dt, t) => {
    const target = gaugeValue(effect, t);
    v.current += (target - v.current) * Math.min(1, dt * (effect === 'halusinogen' ? 6 : 3));
    needle.current?.setAttribute('transform', `rotate(${gaugeAngle(v.current).toFixed(2)} ${pivot[0]} ${pivot[1]})`);
    trace.current?.setAttribute('points', toPts(waveform(effect, t, N, 4)));
    if (effect) ref0.current?.setAttribute('points', toPts(waveform(null, t, N, 4)));
    if (readout.current) readout.current.textContent = `${Math.round(v.current * 100)}`;
    if (wobble.current) {
      if (effect === 'halusinogen') {
        const sx = 1.8 * Math.sin(t * 1.7);
        const sy = 1 + 0.012 * Math.sin(t * 2.3);
        const cx = PERS.x + PERS.w / 2;
        const cy = PERS.y + 100 + 220;
        wobble.current.setAttribute('transform', `translate(${cx} ${cy}) skewX(${sx.toFixed(2)}) scale(1 ${sy.toFixed(3)}) translate(${-cx} ${-cy})`);
      } else wobble.current.removeAttribute('transform');
    }
  });

  const act = ACTIVITY[effect ?? 'normal'];
  const color = effect ? EFFECT[effect].color : '#16a34a';
  const halu = effect === 'halusinogen';
  // zone labels on the dial face
  const zone = (deg: number, r: number) => [pivot[0] + Math.sin((deg * Math.PI) / 180) * r, pivot[1] - Math.cos((deg * Math.PI) / 180) * r] as const;
  const rFace = ga ? 160 * ga.s : 100;

  return (
    <g>
      {/* gauge */}
      <Card x={GAUGE.x} y={GAUGE.y} w={GAUGE.w} h={GAUGE.h} title="Aktivitas Saraf Pusat" subtitle={effect ? `${EFFECT[effect].label} (${EFFECT[effect].alias})` : 'Normal — tanpa zat'} accent={color} />
      {ga && (
        <g>
          <ArtLayer a={ga} id="dial" />
          {([
            [-58, 'Depresan', EFFECT.depresan.color],
            [0, 'Normal', '#16a34a'],
            [58, 'Stimulan', EFFECT.stimulan.color],
          ] as const).map(([deg, label, c]) => {
            const [x, y] = zone(deg, rFace);
            return (
              <text key={label} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={17} fontWeight={800} fill={c} pointerEvents="none">
                {label}
              </text>
            );
          })}
          {/* speed scale under the gauge (vector) */}
          <g pointerEvents="none">
            <line x1={GAUGE.x + 90} x2={GAUGE.x + GAUGE.w - 90} y1={GAUGE.y + 528} y2={GAUGE.y + 528} stroke="#cbd5e1" strokeWidth={3} markerEnd="url(#m2-arrow)" markerStart="url(#m2-arrow-l)" />
            <text x={GAUGE.x + 90} y={GAUGE.y + 556} fontSize={16} fontWeight={700} fill={EFFECT.depresan.color}>
              lebih lambat
            </text>
            <text x={GAUGE.x + GAUGE.w / 2} y={GAUGE.y + 556} textAnchor="middle" fontSize={16} fontWeight={800} fill={halu ? EFFECT.halusinogen.color : '#64748b'}>
              {halu ? 'jarum tidak stabil — persepsi kacau' : 'kecepatan kerja saraf'}
            </text>
            <text x={GAUGE.x + GAUGE.w - 90} y={GAUGE.y + 556} textAnchor="end" fontSize={16} fontWeight={700} fill={EFFECT.stimulan.color}>
              lebih cepat
            </text>
          </g>
          <g ref={needle}>
            <ArtLayer a={ga} id="jarum" />
          </g>
          <text ref={readout} x={GAUGE.x + GAUGE.w - 30} y={GAUGE.y + 46} textAnchor="end" dominantBaseline="middle" fontSize={26} fontWeight={800} fill={color} className="font-mono-tech">
            50
          </text>
          <text x={GAUGE.x + GAUGE.w - 30} y={GAUGE.y + 76} textAnchor="end" fontSize={13} fontWeight={600} fill="#94a3b8">
            indeks aktivitas (0–100)
          </text>
        </g>
      )}

      {/* waveform chart (vector) */}
      <Card x={CHART.x} y={CHART.y} w={CHART.w} h={CHART.h} title="Grafik Aktivitas Saraf" subtitle={`Ritme impuls: ${act.label} (${act.rate})${effect ? ' · garis putus-putus = normal' : ''}`} accent={color} />
      <g pointerEvents="none">
        <rect x={PLOT.x} y={PLOT.y} width={PLOT.w} height={PLOT.h} rx={10} fill="#f8fafc" stroke="#e2e8f0" />
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={PLOT.x} x2={PLOT.x + PLOT.w} y1={PLOT.y + PLOT.h * f} y2={PLOT.y + PLOT.h * f} stroke="#e2e8f0" strokeDasharray={f === 0.5 ? undefined : '4 6'} />
        ))}
        {[1, 2, 3].map((k) => (
          <line key={k} x1={PLOT.x + (PLOT.w * k) / 4} x2={PLOT.x + (PLOT.w * k) / 4} y1={PLOT.y} y2={PLOT.y + PLOT.h} stroke="#eef2f7" />
        ))}
        <text x={PLOT.x - 12} y={PLOT.y + 14} textAnchor="end" fontSize={14} fill="#94a3b8" fontWeight={700}>
          kuat
        </text>
        <text x={PLOT.x - 12} y={PLOT.y + PLOT.h / 2 + 4} textAnchor="end" fontSize={14} fill="#94a3b8" fontWeight={700}>
          0
        </text>
        <text x={PLOT.x - 12} y={PLOT.y + PLOT.h - 4} textAnchor="end" fontSize={14} fill="#94a3b8" fontWeight={700}>
          lemah
        </text>
        {['−4 s', '−3 s', '−2 s', '−1 s', 'kini'].map((l, k) => (
          <text key={l} x={PLOT.x + (PLOT.w * k) / 4} y={PLOT.y + PLOT.h + 18} textAnchor="middle" fontSize={14} fill="#94a3b8" fontWeight={600}>
            {l}
          </text>
        ))}
        {effect && <polyline ref={ref0} fill="none" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 5" strokeOpacity={0.7} />}
        <polyline ref={trace} fill="none" stroke={color} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
      </g>

      {/* perception (generated plate crossfade + wobble for halusinogen) */}
      <Card
        x={PERS.x}
        y={PERS.y}
        w={PERS.w}
        h={PERS.h}
        title="Persepsi Visual"
        subtitle={halu ? 'Simulasi halusinogen: bentuk, jarak & warna tidak sesuai kenyataan' : 'Persepsi normal: jalan di depan sekolah terlihat apa adanya'}
        accent={halu ? EFFECT.halusinogen.color : '#0ea5e9'}
      />
      {pa && (
        <g>
          <clipPath id="m2-pers-clip">
            <rect x={pa.x(0)} y={pa.y(0)} width={pa.m.width * pa.s} height={pa.m.height * pa.s} rx={16} />
          </clipPath>
          <g clipPath="url(#m2-pers-clip)">
            <image href={pa.href(pa.m.base)} x={pa.x(0)} y={pa.y(0)} width={pa.m.width * pa.s} height={pa.m.height * pa.s} preserveAspectRatio="none" />
            <g ref={wobble}>
              <ArtLayer a={pa} id="kacau" opacity={halu ? 1 : 0} style={{ transition: 'opacity 1.2s ease' }} />
            </g>
          </g>
          {halu && (
            <g pointerEvents="none">
              <rect x={pa.x(0) + 16} y={pa.y(pa.m.height) - 58} width={500} height={40} rx={20} fill="#ffffff" fillOpacity={0.9} />
              <text x={pa.x(0) + 36} y={pa.y(pa.m.height) - 37} dominantBaseline="middle" fontSize={15} fontWeight={700} fill="#86198f">
                Bahaya: salah menilai jarak kendaraan & arah jalan
              </text>
            </g>
          )}
        </g>
      )}

      {/* substances by effect */}
      <Card x={STRIP.x} y={STRIP.y} w={STRIP.w} h={STRIP.h} title="Zat menurut efeknya" subtitle={effect ? `Yang bersifat ${EFFECT[effect].label.toLowerCase()} disorot` : 'Pilih Stimulan / Depresan / Halusinogen'} accent={color} />
      {SUBSTANCES.map((s, i) => {
        const cols = 7;
        const cw = (STRIP.w - 40) / cols;
        const chh = 122;
        const cx = STRIP.x + 20 + cw * (i % cols) + cw / 2;
        const cy = STRIP.y + 160 + chh * Math.floor(i / cols);
        const on = !effect || hasEffect(s, effect);
        const main = effect && s.effect === effect;
        const selected = sel?.kind === 'substance' && sel.id === s.id;
        return (
          <g key={s.id} className="m2-hit" opacity={on ? 1 : 0.2} style={{ transition: 'opacity .25s' }} onClick={() => selectSubstance(s.id)}>
            <title>{s.name}</title>
            <rect
              x={cx - cw / 2 + 4}
              y={cy - 58}
              width={cw - 8}
              height={chh - 8}
              rx={14}
              fill={effect && on ? `${EFFECT[effect].color}14` : '#f8fafc'}
              stroke={selected ? '#0f172a' : effect && on ? EFFECT[effect].color : '#e2e8f0'}
              strokeWidth={selected ? 3.5 : main ? 3 : 2}
              strokeDasharray={effect && on && !main ? '6 4' : undefined}
            />
            <ExampleSprite id={examplesOf(s.id)[0].id} cx={cx} cy={cy - 14} size={68} />
            <text x={cx} y={cy + 42} textAnchor="middle" fontSize={14} fontWeight={700} fill="#334155" pointerEvents="none">
              {STRIP_NAME[s.id] ?? (SHORT[s.id] ?? s.name).split(' (')[0]}
            </text>
            <circle cx={cx + cw / 2 - 16} cy={cy - 44} r={6} fill={EFFECT[s.effect].color} />
          </g>
        );
      })}
    </g>
  );
};
