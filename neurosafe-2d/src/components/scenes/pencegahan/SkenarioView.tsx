import React, { useEffect, useMemo, useState } from "react";
import { ArtLayer, SheetItem, artMap, getManifest } from "../../canvas/art";
import { Card } from "../../canvas/Card";
import {
  RESPONSES,
  TECHNIQUE,
  consequenceFlow,
  refusalsFor,
  responseById,
  scenarioById,
  type FlowNode,
  type ResponseId,
  type Tone,
} from "../../../science/pencegahan";
import { setPc, usePc } from "../../../store/pencegahanStore";
import { WrapText, wrappedHeight } from "./svgText";

/* ============================================================================
 * Sub-Lab 4B — Simulator Skenario Situasi Sosial (Decision Path Sandbox).
 * Left: the generated scenario scene; the chosen response crossfades its
 * plate (pasif / agresif / asertif). Dialogue strip, response buttons and the
 * 4-step assertive technique below. Right: branching consequence flow.
 * ========================================================================== */

const SCENE_CARD = { x: 24, y: 24, w: 920, h: 650 };
const PIC = { x: 94, y: 118, w: 780 };
const RESP_Y = 692;
const TECH_CARD = { x: 24, y: 790, w: 920, h: 186 };
const FLOW_CARD = { x: 968, y: 24, w: 608, h: 952 };

export const TONE_COLOR: Record<
  Tone | "netral",
  { stroke: string; fill: string; text: string }
> = {
  risiko: { stroke: "#d97706", fill: "#fffbeb", text: "#92400e" },
  konflik: { stroke: "#dc2626", fill: "#fef2f2", text: "#991b1b" },
  aman: { stroke: "#16a34a", fill: "#f0fdf4", text: "#166534" },
  netral: { stroke: "#64748b", fill: "#f8fafc", text: "#334155" },
};

const PLATES: ResponseId[] = ["pasif", "agresif", "asertif"];

export const SkenarioView: React.FC = () => {
  const scenarioId = usePc((s) => s.scenario);
  const response = usePc((s) => s.response);
  const selStep = usePc((s) => s.selStep);
  const sc = scenarioById(scenarioId);
  const man = getManifest(sc.set);
  const a = useMemo(
    () => (man ? artMap(man, PIC.x, PIC.y, PIC.w) : null),
    [man],
  );
  const picH = a ? a.m.height * a.s : 450;
  const out = response ? sc.outcomes[response] : null;
  const bank = refusalsFor(scenarioId);

  const offerH = wrappedHeight(sc.offer, 700, 18, 1.3, 2);
  const replyY = PIC.y + picH + 22 + offerH + 12;

  return (
    <g>
      {/* ---------------------------------------------------- scene card */}
      <Card
        {...SCENE_CARD}
        title={`Skenario ${sc.no} · ${sc.title}`}
        subtitle={sc.place}
        accent="#0891b2"
      />
      <clipPath id="m4-pic-clip">
        <rect x={PIC.x} y={PIC.y} width={PIC.w} height={picH} rx={18} />
      </clipPath>
      <g clipPath="url(#m4-pic-clip)">
        {a && (
          <image
            href={a.href(a.m.base)}
            x={PIC.x}
            y={PIC.y}
            width={PIC.w}
            height={picH}
            preserveAspectRatio="none"
          />
        )}
        {a &&
          PLATES.map((id) => (
            <ArtLayer
              key={id}
              a={a}
              id={id}
              style={{
                opacity: response === id ? 1 : 0,
                transition: "opacity 650ms ease",
              }}
            />
          ))}
      </g>
      <rect
        x={PIC.x}
        y={PIC.y}
        width={PIC.w}
        height={picH}
        rx={18}
        fill="none"
        stroke="#e2e8f0"
        strokeWidth={2}
      />
      {out && (
        <g>
          <rect
            x={PIC.x + PIC.w - 236}
            y={PIC.y + 14}
            width={222}
            height={36}
            rx={18}
            fill={responseById(response!).color}
          />
          <text
            x={PIC.x + PIC.w - 125}
            y={PIC.y + 33}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={17}
            fontWeight={800}
            fill="#fff"
          >
            {responseById(response!).label}
          </text>
        </g>
      )}

      {/* dialogue */}
      <g pointerEvents="none">
        <rect
          x={PIC.x}
          y={PIC.y + picH + 18}
          width={86}
          height={28}
          rx={14}
          fill="#e2e8f0"
        />
        <text
          x={PIC.x + 43}
          y={PIC.y + picH + 33}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={15}
          fontWeight={800}
          fill="#334155"
        >
          Teman
        </text>
        <WrapText
          x={PIC.x + 100}
          y={PIC.y + picH + 22}
          width={700}
          size={18}
          maxLines={2}
          fill="#334155"
          weight={600}
          italic
          text={sc.offer}
        />
        <rect
          x={PIC.x}
          y={replyY - 4}
          width={86}
          height={28}
          rx={14}
          fill={out ? responseById(response!).color : "#cbd5e1"}
        />
        <text
          x={PIC.x + 43}
          y={replyY + 11}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={15}
          fontWeight={800}
          fill="#fff"
        >
          {sc.protagonist}
        </text>
        <WrapText
          x={PIC.x + 100}
          y={replyY}
          width={700}
          size={18}
          maxLines={2}
          fill={out ? "#0f172a" : "#94a3b8"}
          weight={out ? 700 : 500}
          text={
            out
              ? out.line
              : "Bagaimana kamu akan merespons? Pilih salah satu respons di bawah."
          }
        />
      </g>

      {/* ----------------------------------------------- response buttons */}
      {RESPONSES.map((r, i) => {
        const bw = (SCENE_CARD.w - 28) / 3;
        const x = SCENE_CARD.x + i * (bw + 14);
        const sel = response === r.id;
        return (
          <g
            key={r.id}
            style={{ cursor: "pointer" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setPc({ response: sel ? null : r.id });
            }}
          >
            <rect
              x={x}
              y={RESP_Y}
              width={bw}
              height={80}
              rx={20}
              fill={sel ? r.color : "#ffffff"}
              stroke={sel ? r.color : "#e2e8f0"}
              strokeWidth={sel ? 3 : 2}
              filter="url(#card-shadow)"
            />
            <rect
              x={x + 16}
              y={RESP_Y + 16}
              width={8}
              height={48}
              rx={4}
              fill={sel ? "#ffffff" : r.color}
            />
            <text
              x={x + 40}
              y={RESP_Y + 29}
              dominantBaseline="middle"
              fontSize={21}
              fontWeight={800}
              fill={sel ? "#fff" : "#0f172a"}
            >
              {r.label}
            </text>
            <text
              x={x + 40}
              y={RESP_Y + 56}
              dominantBaseline="middle"
              fontSize={16}
              fontWeight={600}
              fill={sel ? "#ffffffdd" : "#64748b"}
            >
              {r.sub}
            </text>
          </g>
        );
      })}

      {/* ---------------------------------------------- assertive technique */}
      <Card {...TECH_CARD} />
      <text
        x={TECH_CARD.x + 26}
        y={TECH_CARD.y + 26}
        dominantBaseline="middle"
        fontSize={17}
        fontWeight={800}
        fill="#0f172a"
      >
        Teknik Penolakan Asertif
      </text>
      <text
        x={TECH_CARD.x + 260}
        y={TECH_CARD.y + 26}
        dominantBaseline="middle"
        fontSize={15}
        fontWeight={600}
        fill="#64748b"
      >
        {response === "asertif"
          ? "Langkah-langkah ini dipakai dalam jawaban asertif."
          : "Contoh kalimat untuk skenario ini; bank lengkap ada di Inspektor."}
      </text>
      {TECHNIQUE.map((t, i) => {
        const w = (TECH_CARD.w - 40 - 36) / 4;
        const x = TECH_CARD.x + 20 + i * (w + 12);
        const y = TECH_CARD.y + 48;
        const on = response === "asertif";
        const sel = selStep === t.id;
        return (
          <g
            key={t.id}
            style={{ cursor: "pointer" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setPc({ selStep: sel ? null : t.id });
            }}
          >
            <rect
              x={x}
              y={y}
              width={w}
              height={124}
              rx={16}
              fill={on ? "#f0fdf4" : "#f8fafc"}
              stroke={sel ? "#0f172a" : on ? "#86efac" : "#e2e8f0"}
              strokeWidth={sel ? 3 : 2}
            />
            <circle
              cx={x + 24}
              cy={y + 24}
              r={14}
              fill={on ? "#16a34a" : "#94a3b8"}
            />
            <text
              x={x + 24}
              y={y + 25}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={15}
              fontWeight={800}
              fill="#fff"
            >
              {t.no}
            </text>
            <WrapText
              x={x + 46}
              y={y + 13}
              width={w - 54}
              size={15}
              lineHeight={1.2}
              maxLines={2}
              weight={800}
              fill="#0f172a"
              text={t.label}
            />
            <WrapText
              x={x + 14}
              y={y + 56}
              width={w - 24}
              size={14}
              lineHeight={1.3}
              maxLines={3}
              weight={600}
              italic
              fill="#475569"
              text={`“${bank.find((b) => b.step === t.id)?.text ?? t.desc}”`}
            />
          </g>
        );
      })}

      {/* ------------------------------------------------- consequence flow */}
      <FlowView />
    </g>
  );
};

/* -------------------------------------------------------------- flow ---- */

const FlowView: React.FC = () => {
  const scenarioId = usePc((s) => s.scenario);
  const response = usePc((s) => s.response);
  const { x, y, w } = FLOW_CARD;
  const inner = { x: x + 24, w: w - 48 };
  const halfW = (inner.w - 20) / 2;
  const L = {
    situasi: { y: y + 112, h: 84 },
    respons: { y: y + 236, h: 142 },
    pendekLabel: y + 418,
    pendek: { y: y + 442, h: 212 },
    panjangLabel: y + 690,
    panjang: { y: y + 714, h: 212 },
  };

  const flow = response ? consequenceFlow(scenarioId, response) : null;
  const nodeBox = (n: FlowNode) => {
    if (n.kind === "situasi")
      return { x: inner.x, y: L.situasi.y, w: inner.w, h: L.situasi.h };
    if (n.kind === "respons")
      return { x: inner.x, y: L.respons.y, w: inner.w, h: L.respons.h };
    const row = n.kind === "pendek" ? L.pendek : L.panjang;
    return { x: inner.x + n.row * (halfW + 20), y: row.y, w: halfW, h: row.h };
  };
  const sc = scenarioById(scenarioId);

  return (
    <g>
      <Card
        {...FLOW_CARD}
        title="Alur Konsekuensi"
        subtitle="Amati sebab-akibatnya, tanpa skor"
        accent="#16a34a"
      />
      <defs>
        <marker
          id="m4-arrow"
          viewBox="0 0 10 10"
          refX={8}
          refY={5}
          markerWidth={7}
          markerHeight={7}
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" fill="#64748b" />
        </marker>
      </defs>
      <text
        x={inner.x}
        y={L.pendekLabel}
        fontSize={16}
        fontWeight={800}
        fill="#64748b"
        letterSpacing={1}
      >
        JANGKA PENDEK
      </text>
      <text
        x={inner.x}
        y={L.panjangLabel}
        fontSize={16}
        fontWeight={800}
        fill="#64748b"
        letterSpacing={1}
      >
        JANGKA PANJANG
      </text>

      {!flow && (
        <g>
          <FlowBox
            box={{ x: inner.x, y: L.situasi.y, w: inner.w, h: L.situasi.h }}
            tone="netral"
            title="Situasi"
            text={sc.title}
          />
          <line
            x1={inner.x + inner.w / 2}
            y1={L.situasi.y + L.situasi.h}
            x2={inner.x + inner.w / 2}
            y2={L.respons.y - 6}
            stroke="#94a3b8"
            strokeWidth={3}
            markerEnd="url(#m4-arrow)"
          />
          {/* the three possible branches, dimmed */}
          {RESPONSES.map((r, i) => {
            const bw = (inner.w - 24) / 3;
            const bx = inner.x + i * (bw + 12);
            return (
              <g
                key={r.id}
                style={{ cursor: "pointer" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setPc({ response: r.id });
                }}
              >
                <rect
                  x={bx}
                  y={L.respons.y}
                  width={bw}
                  height={L.respons.h}
                  rx={16}
                  fill="#ffffff"
                  stroke={r.color}
                  strokeWidth={2.5}
                  strokeDasharray="8 6"
                />
                <WrapText
                  x={bx + 14}
                  y={L.respons.y + 18}
                  width={bw - 24}
                  size={17}
                  weight={800}
                  fill={r.color}
                  maxLines={2}
                  text={r.label}
                />
                <WrapText
                  x={bx + 14}
                  y={L.respons.y + 68}
                  width={bw - 24}
                  size={14}
                  weight={500}
                  fill="#64748b"
                  maxLines={3}
                  text={r.sub}
                />
              </g>
            );
          })}
          {[L.pendek, L.panjang].map((row, k) =>
            [0, 1].map((i) => (
              <rect
                key={`${k}${i}`}
                x={inner.x + i * (halfW + 20)}
                y={row.y}
                width={halfW}
                height={row.h}
                rx={16}
                fill="#f8fafc"
                stroke="#e2e8f0"
                strokeWidth={2}
                strokeDasharray="8 6"
              />
            )),
          )}
          <WrapText
            x={inner.x + inner.w / 2}
            y={L.pendek.y + 80}
            width={inner.w - 80}
            size={18}
            weight={600}
            fill="#94a3b8"
            anchor="middle"
            text="Pilih satu respons untuk melihat ke mana alurnya bercabang."
          />
        </g>
      )}

      {flow && (
        <g key={`${scenarioId}-${response}`}>
          {flow.edges.map((e, i) => {
            const a = nodeBox(flow.nodes.find((n) => n.id === e.from)!);
            const b = nodeBox(flow.nodes.find((n) => n.id === e.to)!);
            const x1 = a.x + a.w / 2;
            const y1 = a.y + a.h;
            const x2 = b.x + b.w / 2;
            const y2 = b.y - 6;
            const my = (y1 + y2) / 2;
            return (
              <FadeIn key={i} delay={i * 120}>
                <path
                  d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth={3}
                  markerEnd="url(#m4-arrow)"
                />
              </FadeIn>
            );
          })}
          {flow.nodes.map((n, i) => (
            <FadeIn key={n.id} delay={i * 140}>
              <FlowBox
                box={nodeBox(n)}
                tone={n.tone}
                title={n.title}
                text={n.text}
                icon={n.icon}
                italic={n.kind === "respons"}
              />
            </FadeIn>
          ))}
        </g>
      )}
    </g>
  );
};

const FlowBox: React.FC<{
  box: { x: number; y: number; w: number; h: number };
  tone: Tone | "netral";
  title: string;
  text: string;
  icon?: string;
  italic?: boolean;
}> = ({ box, tone, title, text, icon, italic }) => {
  const c = TONE_COLOR[tone];
  const { x, y, w, h } = box;
  if (icon) {
    return (
      <g>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={18}
          fill={c.fill}
          stroke={c.stroke}
          strokeWidth={2.5}
        />
        <circle
          cx={x + 44}
          cy={y + 44}
          r={32}
          fill="#ffffff"
          stroke={c.stroke}
          strokeOpacity={0.4}
          strokeWidth={2}
        />
        <SheetItem
          set="m4-akibat"
          id={icon}
          cx={x + 44}
          cy={y + 44}
          size={50}
        />
        <WrapText
          x={x + 86}
          y={y + 20}
          width={w - 96}
          size={19}
          lineHeight={1.2}
          weight={800}
          fill={c.text}
          maxLines={3}
          text={title}
        />
        <WrapText
          x={x + 16}
          y={y + 90}
          width={w - 28}
          size={17}
          lineHeight={1.3}
          weight={500}
          fill="#334155"
          maxLines={5}
          text={text}
        />
      </g>
    );
  }
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={18}
        fill={c.fill}
        stroke={c.stroke}
        strokeWidth={2.5}
      />
      <text
        x={x + 18}
        y={y + 16}
        dominantBaseline="hanging"
        fontSize={16}
        fontWeight={800}
        fill={c.text}
        letterSpacing={0.5}
      >
        {title.toUpperCase()}
      </text>
      <WrapText
        x={x + 18}
        y={y + 44}
        width={w - 36}
        size={18}
        weight={italic ? 600 : 700}
        italic={italic}
        fill="#0f172a"
        maxLines={4}
        text={text}
      />
    </g>
  );
};

/** Fades children in after mount (inline opacity, so PNG snapshots show the final state). */
const FadeIn: React.FC<{ delay: number; children: React.ReactNode }> = ({
  delay,
  children,
}) => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <g
      style={{
        opacity: on ? 1 : 0,
        transition: `opacity 450ms ease ${delay}ms`,
      }}
    >
      {children}
    </g>
  );
};
