import React, { useEffect, useRef, useState } from 'react';
import { useStage } from '../../canvas/Stage';
import { ArtBase, artMap, getManifest } from '../../canvas/art';
import { Sticker } from '../../kit/sticker';
import { TAPES, Washi } from '../../kit/paper';
import { SCENE_INFO, countNow, type SceneId } from '../../../math/cerita';
import { currentStory, toggleActor, useCerita } from '../../../store/ceritaStore';
import { BOX_POS, PIC, PIC_K, inArea, outLabel, posesOf, toPic, type Pose } from './layout';

/* ============================================================================
 * The story picture: the generated background (latar-dahan / -bekal / -taman)
 * as a big print taped to the oak table, with the sticker actors on it. Tap
 * an actor to move it (bird flies in / away, food is eaten, a friend comes /
 * goes home) or drag it in / out of the play area.
 * ========================================================================== */

const EASE = 'transform 760ms cubic-bezier(.45,.05,.25,1), opacity 500ms ease';

const Ring: React.FC<{ p: Pose; scene: SceneId }> = ({ p, scene }) => {
  if (!p.ring) return null;
  if (scene === 'taman') return <ellipse cx={0} cy={p.size / 2 - 6} rx={p.size * 0.3} ry={p.size * 0.07} fill={p.ring} opacity={0.42} />;
  return <circle cx={0} cy={0} r={p.size * 0.42} fill={p.ring} fillOpacity={0.14} stroke={p.ring} strokeOpacity={0.7} strokeWidth={4} />;
};

/** Crumbs left where food was eaten. */
const Crumbs: React.FC<{ color: string }> = ({ color }) => (
  <g pointerEvents="none">
    <circle cx={0} cy={0} r={64} fill="none" stroke={color} strokeWidth={4} strokeDasharray="10 9" opacity={0.85} />
    {[
      [-26, 30, 5],
      [-6, 40, 4],
      [18, 34, 6],
      [34, 22, 3.5],
      [-38, 14, 3],
      [8, 48, 3],
    ].map(([x, y, r], i) => (
      <circle key={i} cx={x} cy={y} r={r} fill="#a16207" opacity={0.8} />
    ))}
  </g>
);

/** Puff of crumbs / feathers / dust when an actor changes place. */
const Puff: React.FC<{ color: string }> = ({ color }) => (
  <g className="ct-puff" pointerEvents="none">
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return <circle key={i} cx={Math.cos(a) * 46} cy={Math.sin(a) * 46} r={9} fill={i % 2 ? color : '#f5d7a1'} />;
    })}
  </g>
);

const Actor: React.FC<{ p: Pose; scene: SceneId; svgPoint: (e: React.PointerEvent) => [number, number] }> = ({ p, scene, svgPoint }) => {
  const [drag, setDrag] = useState<[number, number] | null>(null);
  const press = useRef<{ id: number; x: number; y: number; far: boolean } | null>(null);
  const prev = useRef(p.zone);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (prev.current === p.zone) return;
    prev.current = p.zone;
    setMoving(true);
    const t = setTimeout(() => setMoving(false), 820);
    return () => clearTimeout(t);
  }, [p.zone]);

  const x = drag ? drag[0] : p.cx;
  const y = drag ? drag[1] : p.cy;
  // birds fly between the sky and the branch: wings out, facing where they go
  const flying = scene === 'dahan' && (moving || !!drag);
  const sticker = flying ? 'burung_terbang' : p.sticker;
  const flip = flying ? (drag ? false : p.zone === 'in') : p.flip;
  const hit = Math.max(64, p.size * 0.52);

  return (
    <g
      style={{ transform: `translate(${x}px, ${y}px)`, transition: drag ? 'none' : EASE, cursor: p.movable ? 'grab' : 'pointer' }}
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        const [px, py] = svgPoint(e);
        press.current = { id: e.pointerId, x: px, y: py, far: false };
      }}
      onPointerMove={(e) => {
        const pr = press.current;
        if (!pr || pr.id !== e.pointerId || !p.movable) return;
        const [px, py] = svgPoint(e);
        if (!pr.far && Math.hypot(px - pr.x, py - pr.y) < 14) return;
        pr.far = true;
        setDrag([p.cx + px - pr.x, p.cy + py - pr.y]);
      }}
      onPointerUp={(e) => {
        const pr = press.current;
        if (!pr || pr.id !== e.pointerId) return;
        press.current = null;
        if (!pr.far) return toggleActor(p.id);
        const d = drag ?? [p.cx, p.cy];
        setDrag(null);
        const inside = inArea(scene, d[0], d[1]);
        // dropped on the other side of the line: the actor moves (else it slides back)
        if (p.gone ? inside : (p.zone === 'in') !== inside) toggleActor(p.id);
      }}
      onPointerCancel={() => {
        press.current = null;
        setDrag(null);
      }}
    >
      <circle r={hit} fill="transparent" />
      <g className={moving && scene === 'taman' ? 'ct-bob' : undefined} opacity={p.opacity} style={{ transition: 'opacity 500ms ease' }}>
        {!drag && <Ring p={p} scene={scene} />}
        <Sticker id={sticker} cx={0} cy={0} size={drag ? p.size * 1.08 : p.size} flip={flip} shadow={scene !== 'dahan' || p.zone === 'in'} />
      </g>
      {p.gone && scene === 'bekal' && <Crumbs color={p.ring ?? '#e11d48'} />}
      {moving && p.gone && scene === 'bekal' && <Puff color="#d6a35c" />}
    </g>
  );
};

export const Picture: React.FC = () => {
  const map = useStage();
  const scene = useCerita((s) => s.scene);
  const sign = useCerita((s) => s.sign);
  const moved = useCerita((s) => s.moved);
  useCerita((s) => s.pick);
  const story = currentStory();
  const m = getManifest(SCENE_INFO[scene].layer);
  const a = m ? artMap(m, PIC.x, PIC.y, PIC.w) : null;
  const poses = posesOf(story, sign, moved).sort((p, q) => p.cy + p.size / 2 - (q.cy + q.size / 2));
  // label the waiting / leaving place only while someone is there
  const lbl = poses.some((p) => p.zone === 'out' && !(scene === 'bekal' && p.gone)) ? outLabel(scene, sign) : null;
  const n = countNow(story, sign, moved);

  const svgPoint = (e: React.PointerEvent): [number, number] => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement;
    const r = svg!.getBoundingClientRect();
    const [wx, wy] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    return toPic(wx, wy);
  };

  return (
    <g data-cerita-picture>
      {/* the print: white border, lifted off the table */}
      <rect x={PIC.x - 14} y={PIC.y - 14} width={PIC.w + 28} height={PIC.h + 28} rx={4} fill="#fff" filter="url(#card-shadow)" />
      <clipPath id="ct-pic-clip">
        <rect x={PIC.x} y={PIC.y} width={PIC.w} height={PIC.h} rx={2} />
      </clipPath>
      <g clipPath="url(#ct-pic-clip)">
        {a ? <ArtBase a={a} /> : <rect x={PIC.x} y={PIC.y} width={PIC.w} height={PIC.h} fill="#e8f1e4" />}
        <g transform={`translate(${PIC.x} ${PIC.y}) scale(${PIC_K})`}>
          {scene === 'bekal' && sign === '+' && (
            <>
              <Sticker id="anak_4" cx={1222} cy={395} size={300} />
              <Sticker id="kotak_bekal" cx={BOX_POS.cx} cy={BOX_POS.cy} size={BOX_POS.size} />
            </>
          )}
          {lbl && (
            <g pointerEvents="none">
              <rect x={lbl.x - lbl.text.length * 9.5 - 18} y={lbl.y - 26} width={lbl.text.length * 19 + 36} height={52} rx={26} fill="#fff" opacity={0.92} />
              <text x={lbl.x} y={lbl.y + 1} textAnchor="middle" dominantBaseline="middle" fontSize={34} fontWeight={700} fill={story.colorB} style={{ fontFamily: 'var(--font-hand)' }}>
                {lbl.text}
              </text>
            </g>
          )}
          {poses.map((p) => (
            <Actor key={`${story.id}-${sign ?? 'x'}-${p.id}`} p={p} scene={scene} svgPoint={svgPoint} />
          ))}
        </g>
      </g>
      <rect x={PIC.x} y={PIC.y} width={PIC.w} height={PIC.h} rx={2} fill="none" stroke="#141413" strokeOpacity={0.12} strokeWidth={1.5} pointerEvents="none" />
      {/* tape on the corners */}
      <Washi cx={PIC.x + 8} cy={PIC.y + 4} w={120} h={30} rot={-38} color={TAPES.kuning} seed={41} />
      <Washi cx={PIC.x + PIC.w - 8} cy={PIC.y + 4} w={120} h={30} rot={38} color={TAPES.oranye} seed={43} />
      {/* title tag */}
      <g pointerEvents="none">
        <rect x={PIC.x + 22} y={PIC.y + 20} width={SCENE_INFO[scene].title.length * 16 + 48} height={58} rx={6} fill="#fff" opacity={0.95} filter="url(#soft-shadow)" />
        <text x={PIC.x + 46} y={PIC.y + 50} dominantBaseline="middle" fontSize={32} fontWeight={700} fill="#222120" style={{ fontFamily: 'var(--font-hand)' }}>
          {SCENE_INFO[scene].title}
        </text>
      </g>
      {/* count badge: how many in the scene now */}
      <g pointerEvents="none" transform={`translate(${PIC.x + 92} ${PIC.y + PIC.h - 74})`}>
        <circle r={74} fill="#fff" filter="url(#card-shadow)" />
        <circle r={64} fill="none" stroke="var(--mod)" strokeWidth={5} />
        <text y={-8} textAnchor="middle" dominantBaseline="middle" fontSize={80} fontWeight={800} fill="#222120" className="tabular-nums">
          {n}
        </text>
        <text y={44} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={700} fill="#57534e">
          {story.noun}
        </text>
      </g>
    </g>
  );
};
