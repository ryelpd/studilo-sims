import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, ACC_TINT, H, INK, LINE, PAD, SOFT, W } from '../kit/token';
import { Angka, Label, Lembar, Selotip, Teks } from '../kit/lembar';
import { Benda } from '../kit/benda';
import { useAmbil, useFlights, type Pose } from '../kit/gerak';
import { cerita, pilihTanda, pindah, setScene, stepOf, storyOf } from '../../store/labStore';
import { PAD_RATIO, pad, strokeD } from '../../store/padStore';
import { setUi } from '../../store/uiStore';
import { SCENE, SCENES, type Sign } from '../../math/cerita';
import { PIC, TATA, gambar, jendela, tokohOf } from './tata';

/* Modul 4 · Panggung Soal Cerita: one picture, the story under it, and the sentence the child builds. */

const WORLD = { w: W, h: H };
export const assetHref = (path: string) => `${import.meta.env.BASE_URL}assets/layers/${path}.webp`;
export const wadahHref = (scene: keyof typeof SCENE) => {
  const set = SCENE[scene].wadah;
  return assetHref(`${set}/${set.replace('wadah-', '')}`);
};

const Gambar: React.FC = () => {
  const s = cerita.use((x) => x);
  const st = storyOf(s);
  const info = SCENE[s.scene];
  const T = TATA[s.scene];
  const kids = st.actor === 'anak';
  const list = tokohOf(s);
  const EDGE = 400;
  const act = (id: string) => {
    const inside = list[+id]?.inside;
    pindah((s.sign === '+') === inside ? -1 : 1);
  };
  const { drag, props } = useAmbil(act, (id, _x, y) => {
    const inside = list[+id]?.inside;
    if (inside === y - PIC.y > EDGE) act(id);
  });
  const targets: Record<string, Pose> = Object.fromEntries(list.map((t) => [`${t.id}`, { x: t.x, y: t.y, s: t.s }]));
  const shown = useFlights(targets, drag ? { id: drag.id, x: drag.x - PIC.x, y: drag.y - PIC.y } : null, 0.6, 0);
  const seated = (id: number) => kids && list[id].inside && Math.abs(shown[id].y - targets[id].y) < 1 && Math.abs(shown[id].s - targets[id].s) < 1;
  const nOut = list.filter((t) => !t.inside).length;
  const sorted = [...list].sort((a, b) => Number(!a.inside) - Number(!b.inside));
  return (
    <g transform={`translate(${PIC.x} ${PIC.y})`}>
      <defs>
        <clipPath id="pic">
          <rect width={PIC.w} height={PIC.h} rx={12} />
        </clipPath>
        {kids &&
          T.cells.map((c, i) => {
            const j = jendela(c);
            return (
              <clipPath key={i} id={`jendela-${i}`}>
                <rect x={j.x} y={j.y} width={j.w} height={j.h} rx={12} />
              </clipPath>
            );
          })}
      </defs>
      <g clipPath="url(#pic)">
        <image href={assetHref(`${info.bg}/base`)} width={PIC.w} height={PIC.h} preserveAspectRatio="xMidYMax slice" />
        {T.props.map((p, i) => (
          <g key={i}>
            <ellipse cx={p.x + p.w / 2} cy={p.y + p.h - 6} rx={p.w * 0.47} ry={14} fill="#2b2115" opacity={0.2} style={{ filter: 'blur(6px)' }} />
            <image href={wadahHref(s.scene)} x={p.x} y={p.y} width={p.w} height={p.h} preserveAspectRatio="none" />
          </g>
        ))}
        {T.cells.map((c, i) => {
          if (!kids) {
            return (
              <g key={i}>
                {i % 5 !== 0 && <path d={`M ${c.x} ${c.y + 8} V ${c.y + c.h - 8}`} stroke="#b98d57" strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" />}
                {i % 10 > 4 && <path d={`M ${c.x + 6} ${c.y} H ${c.x + c.w - 6}`} stroke="#b98d57" strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" />}
              </g>
            );
          }
          const j = jendela(c);
          return (
            <g key={i}>
              <rect x={j.x} y={j.y} width={j.w} height={j.h} rx={12} fill="#d3e6ef" />
              {i in list && seated(i) && (
                <g clipPath={`url(#jendela-${i})`}>
                  <Benda id={gambar('anak', i)} x={shown[i].x} y={shown[i].y} size={shown[i].s} shadow={false} />
                </g>
              )}
              <rect x={j.x} y={j.y} width={j.w} height={j.h} rx={12} fill="none" stroke="#6b4a14" strokeOpacity={0.55} strokeWidth={3} />
            </g>
          );
        })}
      </g>
      {sorted.map((t) => {
        const c = t.inside ? TATA[s.scene].cells[t.id] : { x: t.x - 52, y: t.y - (kids ? 80 : 50), w: 104, h: kids ? 160 : 100 };
        return (
          <g key={t.id} {...props(String(t.id))}>
            <rect x={c.x} y={c.y} width={c.w} height={c.h} fill="transparent" />
            {!seated(t.id) && <Benda id={gambar(st.actor, t.id)} x={shown[t.id].x} y={shown[t.id].y} size={shown[t.id].s} />}
          </g>
        );
      })}
      {nOut > 0 && <Label x={PIC.w - 120} y={PIC.h - 40} text={s.sign === '+' ? info.outsidePlus : info.outsideMinus} color={INK} tint="#ffffff" />}
    </g>
  );
};

const Tanda: React.FC<{ x: number; y: number; sign: Sign; on: boolean; ask: boolean }> = ({ x, y, sign, on, ask }) => (
  <g onClick={() => pilihTanda(sign)} style={{ cursor: 'pointer' }} role="button" aria-label={sign === '+' ? 'Bertambah' : 'Berkurang'}>
    <rect x={x - 62} y={y - 54} width={124} height={108} rx={16} fill={on ? ACC : '#fff'} stroke={on ? ACC : ask ? ACC : LINE} strokeWidth={2.5} />
    <path d={sign === '+' ? `M ${x - 18} ${y - 10} h 36 M ${x} ${y - 28} v 36` : `M ${x - 18} ${y - 10} h 36`} stroke={on ? '#fff' : ACC} strokeWidth={8} strokeLinecap="round" />
    <text x={x} y={y + 32} textAnchor="middle" dominantBaseline="central" fontSize={21} fontWeight={700} fill={on ? '#fff' : SOFT}>
      {sign === '+' ? 'bertambah' : 'berkurang'}
    </text>
  </g>
);

/** Story text (left) and the sentence with the sign choice and the result box (right). */
const Naskah: React.FC = () => {
  const s = cerita.use((x) => x);
  const strokes = pad.use((x) => x.cerita);
  const st = storyOf(s);
  const step = stepOf(s);
  const y = 818;
  const BX = { x: 1208, w: 124, h: 124 };
  const ink = { w: BX.w - 12, h: (BX.w - 12) * PAD_RATIO };
  return (
    <>
      {st.lines.map((l, i) => (
        <Teks key={i} x={PAD} y={748 + i * 62} size={33} weight={i === 1 ? 700 : 500} anchor="start" color={i === 1 ? ACC : INK}>
          {l}
        </Teks>
      ))}
      <path d={`M 690 716 V 918`} stroke={LINE} strokeWidth={2.5} strokeLinecap="round" />
      <Angka x={756} y={y} n={st.a} size={80} />
      <Tanda x={884} y={y} sign="+" on={s.sign === '+'} ask={step === 2 && !s.sign} />
      <Tanda x={1016} y={y} sign="-" on={s.sign === '-'} ask={step === 2 && !s.sign} />
      <Angka x={1122} y={y} n={s.moved} size={80} />
      <Teks x={1176} y={y - 4} size={68} weight={700} color={ACC}>
        =
      </Teks>
      <g onClick={() => setUi({ inspectorOpen: true })} style={{ cursor: 'pointer' }} role="button" aria-label="Tulis hasil">
        <rect x={BX.x} y={y - BX.h / 2} width={BX.w} height={BX.h} rx={14} fill={step === 3 ? ACC_TINT : '#fff'} stroke={step === 3 ? ACC : '#c9c5be'} strokeWidth={2.5} strokeDasharray={step === 3 ? undefined : '10 10'} />
        {s.answer !== null ? (
          <Angka x={BX.x + BX.w / 2} y={y} n={s.answer} size={88} />
        ) : (
          <g transform={`translate(${BX.x + 6} ${y - ink.h / 2})`}>
            {strokes.map((k, i) => (
              <path key={i} d={strokeD(k, ink.w, ink.h)} fill="none" stroke={ACC} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </g>
        )}
      </g>
    </>
  );
};

export const CeritaScene: React.FC = () => {
  const scene = cerita.use((s) => s.scene);
  return (
    <Stage world={WORLD} bg={MEJA_BG()} back={<Lembar tabs={SCENES.map((id) => ({ id, label: SCENE[id].tab }))} active={scene} onTab={setScene} />}>
      <Gambar key={scene} />
      <Naskah />
      <Selotip />
    </Stage>
  );
};
