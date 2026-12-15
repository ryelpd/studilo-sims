import React from 'react';
import { Stage } from '../canvas/Stage';
import { SheetItem } from '../canvas/art';
import { Vessel } from './Vessel';
import { MOLECULES, Molecule } from './Molecule';
import { SvgFormula } from '../chem/Formula';
import { universal } from '../../science/ph';

/* Dev-only kit gallery: open the app with ?kit. */
export const KitShowcase: React.FC = () => (
  <Stage world={{ w: 1600, h: 1000 }}>
    <Vessel kind="gelas-kimia" x={40} y={60} w={240} level={0.55} color={universal(2).hex} opacity={0.6} bubbles={14} />
    <Vessel kind="erlenmeyer" x={270} y={60} w={240} level={0.4} color="#a855f7" opacity={0.55} />
    <Vessel kind="tabung" x={500} y={40} w={150} level={0.5} color="#f1f5f9" opacity={0.4} precipitate={{ amount: 0.8, color: '#facc15' }} cloudy={0.4} />
    <Vessel kind="buret" x={640} y={20} w={170} level={0.8} color="#e0f2fe" opacity={0.5} />
    <Vessel kind="kalorimeter" x={800} y={60} w={240} level={0.6} color="#bae6fd" opacity={0.45} frost={0.8} extras={['tutup']} />
    {['ph_meter', 'termometer', 'pipet', 'lumpang', 'bunsen', 'stopwatch', 'lakmus_merah', 'lakmus_biru', 'strip_universal', 'spuit', 'statif', 'botol'].map((id, i) => (
      <SheetItem key={id} set="alat" id={id} cx={90 + i * 125} cy={560} size={110} />
    ))}
    {['H2O', 'HCl', 'CO2', 'MgCl2', 'CaCO3', 'NaOH', 'H2O2', 'PbI2', 'KI'].map((k, i) => (
      <g key={k}>
        <Molecule spec={MOLECULES[k]} cx={100 + i * 160} cy={760} r={16} labels />
        <text x={100 + i * 160} y={830} textAnchor="middle" fontSize={22} fontWeight={700} fill="#0f172a">
          <SvgFormula f={k} size={22} />
        </text>
      </g>
    ))}
    <text x={1080} y={200} fontSize={30} fontWeight={700} fill="#0f172a">
      <SvgFormula f="Pb(NO3)2" coef={2} state="aq" size={30} />
    </text>
    <text x={1080} y={260} fontSize={30} fontWeight={700} fill="#0f172a">
      <SvgFormula f="OH-" size={30} />
      <tspan> + </tspan>
      <SvgFormula f="Ca2+" size={30} />
    </text>
  </Stage>
);
