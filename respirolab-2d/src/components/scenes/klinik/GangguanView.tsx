import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { IllustrationCard } from '../../canvas/parts';
import { CardSpec, DISORDERS, Disorder, HEALTHY } from '../../../data/gangguan';
import { useKlinik } from '../../../store/klinikStore';
import { Box, Card, HEALTHY_COLOR, INK, Label, PulseRing, Tag, smooth } from './common';
import { EmfisemaStrip, PneumoniaStrip, TbcStrip, TubeStrip, tbcDamage } from './mechanisms';

/* ============================================================================
 * Modul 4A — Split-View: healthy (left) vs disorder (right). Each side has an
 * illustration card with callouts and an animated mechanism strip below.
 * World 1600 × 1000.
 * ========================================================================== */

export const WORLD_4A = { w: 1600, h: 1000 };

const COL_W = 740;
const COLS = [40, 820];
const IMG_Y = 84;
const K = COL_W / 960; // illustration px → world
const IMG_H = 720 * K;
const STRIP_Y = IMG_Y + IMG_H + 18;
const STRIP_H = 284;

/** Readout of the mechanism strip for a disorder at severity `sev`. */
function stripReadout(d: Disorder, sev: number): string {
  switch (d.id) {
    case 'asma':
    case 'bronkitis':
    case 'kanker':
      return `Aliran udara ${Math.round(100 - (HEALTHY.aliran - d.compare.aliran) * sev)}%`;
    case 'emfisema':
      return `Luas difusi ${Math.round(100 - 65 * smooth(sev))}%`;
    case 'pneumonia':
      return `Difusi O₂ ${Math.round(100 - (100 - d.compare.difusi) * smooth(sev))}%`;
    case 'tbc':
      return `Jaringan rusak ${tbcDamage(sev)}%`;
  }
}

const Strip: React.FC<{ d: Disorder; box: Box; t: number; sev: number }> = ({ d, box, t, sev }) => {
  switch (d.id) {
    case 'asma':
      return <TubeStrip box={box} t={t} o={{ narrow: 0.62 * sev, swell: 0.4 * sev, mucus: 0.55 * sev, muscle: true, wheeze: sev > 0.35 ? (sev - 0.35) / 0.65 : 0, flow: 1 - 0.6 * sev }} />;
    case 'bronkitis':
      return <TubeStrip box={box} t={t} o={{ narrow: 0.12 * sev, swell: sev, mucus: sev, cilia: 1 - 0.75 * sev, flow: 1 - 0.35 * sev }} />;
    case 'kanker':
      return <TubeStrip box={box} t={t} o={{ tumor: sev, flow: 1 - 0.5 * sev }} />;
    case 'emfisema':
      return <EmfisemaStrip box={box} t={t} sev={sev} />;
    case 'pneumonia':
      return <PneumoniaStrip box={box} t={t} sev={sev} />;
    case 'tbc':
      return <TbcStrip box={box} t={t} sev={sev} />;
  }
};

const ImageSide: React.FC<{ spec: CardSpec; x: number; color: string; t: number; sick: boolean; sev: number }> = ({ spec, x, color, t, sick, sev }) => {
  const P = (p: [number, number]): [number, number] => [x + p[0] * K, IMG_Y + p[1] * K];
  return (
    <g>
      <IllustrationCard id={spec.image} x={x} y={IMG_Y} w={COL_W} h={IMG_H} r={22} />
      {sick &&
        spec.pulses?.map((p, i) => {
          const [cx, cy] = P(p.at);
          return <PulseRing key={i} x={cx} y={cy} r={p.r * K} color={color} t={t} phase={i * 0.3} />;
        })}
      <g opacity={sick ? 0.35 + 0.65 * Math.min(1, sev * 1.5) : 1}>
        {spec.callouts.map((c, i) => (
          <Tag key={i} from={P(c.at)} to={P(c.label)} text={c.text} color={color} />
        ))}
      </g>
      <Label x={x + COL_W / 2} y={IMG_Y - 26} text={spec.header} color={color} filled size={21} />
    </g>
  );
};

export const GangguanView: React.FC = () => {
  const id = useKlinik((s) => s.disorder);
  const animate = useKlinik((s) => s.animate);
  const replay = useKlinik((s) => s.replay);
  const serangan = useKlinik((s) => s.asmaSerangan);
  const d = DISORDERS[id];
  const st = useRef({ t: 0, p: 0, attack: serangan ? 1 : 0 });
  const [, force] = useState(0);

  useEffect(() => {
    st.current.p = animate ? 0 : 1;
    force((n) => n + 1);
  }, [id, replay]);

  useFrame((dt) => {
    const s = st.current;
    s.t += dt;
    s.p = Math.min(1, s.p + dt / 2.8);
    s.attack += ((serangan ? 1 : 0) - s.attack) * Math.min(1, dt * 2.2);
    force((n) => (n + 1) % 1e6);
  }, animate);

  const s = st.current;
  const onset = animate ? smooth(s.p) : 1;
  const attack = animate ? s.attack : serangan ? 1 : 0;
  const sev = id === 'asma' ? onset * attack : onset;

  const sickBox: Box = { x: COLS[1], y: STRIP_Y, w: COL_W, h: STRIP_H };
  const okBox: Box = { x: COLS[0], y: STRIP_Y, w: COL_W, h: STRIP_H };
  const inner = (b: Box): Box => ({ x: b.x + 20, y: b.y + 60, w: b.w - 40, h: b.h - 76 });

  return (
    <g>
      <ImageSide spec={d.healthy} x={COLS[0]} color={HEALTHY_COLOR} t={s.t} sick={false} sev={0} />
      <ImageSide spec={d.sick} x={COLS[1]} color={d.color} t={s.t} sick sev={sev} />

      {/* VS badge */}
      <g pointerEvents="none">
        <circle cx={800} cy={IMG_Y + IMG_H / 2} r={30} fill="#ffffff" stroke="#cbd5e1" strokeWidth={3} filter="url(#soft-shadow)" />
        <text x={800} y={IMG_Y + IMG_H / 2 + 8} fontSize={22} fontWeight={800} fill={INK} textAnchor="middle">
          VS
        </text>
      </g>

      <Card box={okBox} title={d.mechanismTitle} readout={stripReadout(d, 0)} readoutColor={HEALTHY_COLOR}>
        <Strip d={d} box={inner(okBox)} t={s.t} sev={0} />
      </Card>
      <Card box={sickBox} title={d.mechanismTitle} readout={stripReadout(d, sev)} readoutColor={d.color}>
        <Strip d={d} box={inner(sickBox)} t={s.t} sev={sev} />
      </Card>
      {id === 'asma' && (
        <Label x={COLS[1] + COL_W / 2} y={STRIP_Y + STRIP_H + 26} text={serangan ? 'Serangan: otot polos berkontraksi' : 'Reda: saluran kembali melebar'} color={serangan ? d.color : HEALTHY_COLOR} size={18} />
      )}
    </g>
  );
};
