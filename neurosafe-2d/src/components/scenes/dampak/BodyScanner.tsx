import React, { useState } from 'react';
import { artMap, getManifest, SheetItem, type ArtMap } from '../../canvas/art';
import { hitLayer } from '../../canvas/layers';
import { useStage } from '../../canvas/Stage';
import { Card } from '../../canvas/Card';
import { ORGANS, ORGAN_BY_ID, PROFILE, STAGES, damagePlates, hasInfectionPath, infectionRisk, organDamage, stageAt, type OrganId, type ProfileId } from '../../../science/dampak';
import { setDampak, useDampak } from '../../../store/dampakStore';
import { LevelBar, levelColor } from './charts';

/* ============================================================================
 * Pemindai Tubuh: Raka (set m3-tubuh) as a translucent anatomy scan. Each
 * organ reveals the damage plates `menengah` / `panjang` through its own
 * layer as an alpha mask; the blend comes from the model (zat × waktu).
 * Organs are drawn back-to-front; every organ first repaints its healthy
 * layer so damage of an organ behind never shows through one in front.
 * ========================================================================== */

const SET = 'm3-tubuh';
/** back-to-front draw order (the heart in `pembuluh` lies over the lungs) */
const DRAW: OrganId[] = ['paru', 'pembuluh', 'hati', 'ginjal', 'otak'];
/** front-to-back hit order; lungs win over the thin vessels except inside the heart */
const HIT: OrganId[] = ['otak', 'ginjal', 'hati', 'paru', 'pembuluh'];
const HEART = { cx: 612, cy: 800, rx: 62, ry: 66 };
const inHeart = (x: number, y: number) => ((x - HEART.cx) / HEART.rx) ** 2 + ((y - HEART.cy) / HEART.ry) ** 2 <= 1;

/** Label positions (canvas px of the set): organ anchor → label side. */
const LABELS: Record<OrganId, { at: [number, number]; side: 'l' | 'r'; ly: number }> = {
  otak: { at: [700, 250], side: 'r', ly: 215 },
  paru: { at: [470, 720], side: 'l', ly: 600 },
  pembuluh: { at: [655, 775], side: 'r', ly: 640 },
  hati: { at: [500, 935], side: 'l', ly: 905 },
  ginjal: { at: [705, 1070], side: 'r', ly: 1010 },
};

export const BODY = { x: 24, y: 16, w: 600, h: 968 };

const Plates: React.FC<{ a: ArtMap; organ: OrganId; d: number }> = ({ a, organ, d }) => {
  const p = damagePlates(d);
  const maskId = `m3-mask-${organ}`;
  const l = a.layer(organ);
  return (
    <g>
      <image href={a.href(l)} {...a.box(l)} preserveAspectRatio="none" />
      <mask id={maskId} maskUnits="userSpaceOnUse" style={{ maskType: 'alpha' }}>
        <image href={a.href(l)} {...a.box(l)} preserveAspectRatio="none" />
      </mask>
      <g mask={`url(#${maskId})`}>
        {p.menengah > 0.001 && <image href={a.href(a.layer('menengah'))} x={a.x(0)} y={a.y(0)} width={a.m.width * a.s} height={a.m.height * a.s} opacity={p.menengah} preserveAspectRatio="none" style={{ transition: 'opacity 0.25s' }} />}
        {p.panjang > 0.001 && <image href={a.href(a.layer('panjang'))} x={a.x(0)} y={a.y(0)} width={a.m.width * a.s} height={a.m.height * a.s} opacity={p.panjang} preserveAspectRatio="none" style={{ transition: 'opacity 0.25s' }} />}
      </g>
    </g>
  );
};

/** Outline ring around an organ (selection / hover), from the layer's alpha. */
const Outline: React.FC<{ a: ArtMap; organ: OrganId; color: string; strong?: boolean }> = ({ a, organ, color, strong }) => {
  const l = a.layer(organ);
  const fid = `m3-ring-${organ}-${strong ? 's' : 'h'}`;
  return (
    <g pointerEvents="none">
      <filter id={fid} x="-10%" y="-10%" width="120%" height="120%">
        <feMorphology in="SourceAlpha" operator="dilate" radius={strong ? 4 : 3} result="d" />
        <feFlood floodColor={color} floodOpacity={strong ? 1 : 0.75} />
        <feComposite in2="d" operator="in" result="ring" />
        <feComposite in="ring" in2="SourceAlpha" operator="out" />
      </filter>
      <image href={a.href(l)} {...a.box(l)} preserveAspectRatio="none" filter={`url(#${fid})`} />
    </g>
  );
};

export const BodyScanner: React.FC<{ profile: ProfileId; t: number }> = ({ profile, t }) => {
  const m = getManifest(SET);
  const organ = useDampak((s) => s.organ);
  const map = useStage();
  const [hover, setHover] = useState<OrganId | null>(null);
  if (!m) return <Card {...BODY} title="Pemindai Tubuh" subtitle="Gambar belum tersedia" />;

  const artW = 560;
  const a = artMap(m, BODY.x + (BODY.w - artW) / 2, BODY.y + 92, artW);
  const artH = m.height * a.s;
  const stage = STAGES.find((s) => s.id === stageAt(t))!;
  const narko = hasInfectionPath(profile);

  const pick = (e: React.PointerEvent): OrganId | null => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const [wx, wy] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    const px = (wx - a.x(0)) / a.s;
    const py = (wy - a.y(0)) / a.s;
    if (inHeart(px, py)) return 'pembuluh';
    return HIT.find((id) => hitLayer(m, a.layer(id), px, py)) ?? null;
  };

  return (
    <g>
      <Card {...BODY} title="Pemindai Tubuh & Pikiran" subtitle={`${PROFILE[profile].label} · ${stage.label}`} accent={PROFILE[profile].color} />
      <defs>
        <clipPath id="m3-scan-clip">
          <rect x={BODY.x + 12} y={a.y(0)} width={BODY.w - 24} height={artH} rx={18} />
        </clipPath>
        <linearGradient id="m3-scan-band" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#22d3ee" stopOpacity={0} />
          <stop offset="0.85" stopColor="#22d3ee" stopOpacity={0.18} />
          <stop offset="1" stopColor="#0891b2" stopOpacity={0.55} />
        </linearGradient>
      </defs>
      <g clipPath="url(#m3-scan-clip)">
        <image href={a.href(m.base)} x={a.x(0)} y={a.y(0)} width={m.width * a.s} height={artH} preserveAspectRatio="none" />
        {DRAW.map((id) => (
          <Plates key={id} a={a} organ={id} d={organDamage(profile, id, t)} />
        ))}
        {/* scanner sweep (UI chrome) */}
        <rect x={BODY.x + 12} width={BODY.w - 24} height={90} fill="url(#m3-scan-band)" pointerEvents="none">
          <animate attributeName="y" values={`${a.y(0) - 90};${a.y(0) + artH}`} dur="4.5s" repeatCount="indefinite" />
        </rect>
      </g>
      {hover && hover !== organ && <Outline a={a} organ={hover} color="#0ea5e9" />}
      {organ && <Outline a={a} organ={organ} color="#0f172a" strong />}

      {/* labels */}
      {ORGANS.map((o) => {
        const L = LABELS[o.id];
        const d = organDamage(profile, o.id, t);
        const [ox, oy] = a.p(L.at);
        const w = 192;
        const lx = L.side === 'l' ? BODY.x + 18 : BODY.x + BODY.w - 18 - w;
        const ly = a.y(L.ly);
        const sel = organ === o.id;
        const ex = L.side === 'l' ? lx + w : lx;
        return (
          <g key={o.id} style={{ cursor: 'pointer' }} onClick={() => setDampak({ organ: sel ? null : o.id })}>
            <path d={`M${ex} ${ly + 26} L${(ex + ox) / 2} ${ly + 26} L${ox} ${oy}`} fill="none" stroke={sel ? '#0f172a' : '#64748b'} strokeWidth={2} strokeDasharray={sel ? undefined : '5 4'} />
            <circle cx={ox} cy={oy} r={6} fill="#fff" stroke={sel ? '#0f172a' : '#64748b'} strokeWidth={2.5} />
            <rect x={lx} y={ly} width={w} height={52} rx={14} fill="#ffffff" fillOpacity={0.94} stroke={sel ? '#0f172a' : '#cbd5e1'} strokeWidth={sel ? 2.5 : 1.5} filter="url(#soft-shadow)" />
            <rect x={lx + 10} y={ly + 11} width={6} height={30} rx={3} fill={o.color} />
            <text x={lx + 24} y={ly + 21} fontSize={16} fontWeight={800} fill="#0f172a">
              {o.id === 'pembuluh' ? 'Jantung & Pembuluh' : o.label}
            </text>
            <text x={lx + 24} y={ly + 42} fontSize={15} fontWeight={700} fill={levelColor(d)}>
              Fungsi {Math.round((1 - d) * 100)}%
            </text>
          </g>
        );
      })}

      {/* click target over the art */}
      <rect
        x={a.x(0)}
        y={a.y(0)}
        width={m.width * a.s}
        height={artH}
        fill="transparent"
        style={{ cursor: hover ? 'pointer' : 'default' }}
        onPointerMove={(e) => {
          const h = pick(e);
          if (h !== hover) setHover(h);
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const id = pick(e as unknown as React.PointerEvent);
          setDampak({ organ: id && id !== organ ? id : null });
        }}
      />
      {hover && (
        <text x={BODY.x + BODY.w / 2} y={a.y(0) + artH - 14} textAnchor="middle" fontSize={18} fontWeight={800} fill="#0f172a" pointerEvents="none">
          {ORGAN_BY_ID[hover].label} — klik untuk detail
        </text>
      )}

      {/* footer: infection warning (narkotika) or plate legend */}
      <g transform={`translate(${BODY.x + 24} ${a.y(0) + artH + 14})`}>
        {narko ? (
          <g>
            <rect width={BODY.w - 48} height={BODY.y + BODY.h - (a.y(0) + artH + 14) - 18} rx={16} fill="#fef2f2" stroke="#fecaca" strokeWidth={1.5} />
            <SheetItem set="m3-sosial" id="jarum" cx={50} cy={52} size={84} />
            <text x={104} y={28} fontSize={17} fontWeight={800} fill="#991b1b">
              Infeksi menular: HIV/AIDS, Hepatitis B/C
            </text>
            <text x={104} y={49} fontSize={15} fontWeight={600} fill="#7f1d1d">
              Risiko dari jarum suntik yang dipakai bergantian.
            </text>
            <LevelBar x={104} y={70} w={BODY.w - 48 - 124} label="Risiko penularan" v={infectionRisk(profile, t)} color="#b91c1c" size={15} />
          </g>
        ) : (
          <g>
            {[
              { c: '#f9a8d4', l: 'Sehat' },
              { c: '#d6b98c', l: 'Rusak sedang' },
              { c: '#57534e', l: 'Rusak berat' },
            ].map((k, i) => (
              <g key={k.l} transform={`translate(${i * 172} 18)`}>
                <rect width={22} height={22} rx={6} fill={k.c} stroke="#0f172a" strokeWidth={1.5} />
                <text x={32} y={16} fontSize={16} fontWeight={700} fill="#334155">
                  {k.l}
                </text>
              </g>
            ))}
            <text x={0} y={78} fontSize={15} fontWeight={600} fill="#64748b">
              Klik organ untuk melihat rinciannya di Inspektor.
            </text>
          </g>
        )}
      </g>
    </g>
  );
};
