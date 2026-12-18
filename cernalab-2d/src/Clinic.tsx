import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Search } from "lucide-react";
import { cases } from "./data";
import "./clinic.css";

const story = [
  [
    "Email melindungi bagian dalam gigi.",
    "Gula dari makanan manis menempel pada gigi.",
    "Plak yang berisi bakteri menumpuk di gigi.",
    "Bakteri mengolah gula menjadi asam. Lama-kelamaan email terkikis.",
    "Jika kerusakan berlanjut, lubang bisa terbentuk pada gigi.",
  ],
  [
    "Lapisan lendir melindungi dinding lambung.",
    "Bakteri H. pylori menetap di lapisan pelindung lambung.",
    "Obat tertentu bisa melemahkan pelindung lambung.",
    "Pertahanan dinding lambung melemah. Jaringan lebih mudah teriritasi.",
    "Dinding lambung dapat meradang dan terasa nyeri.",
  ],
  [
    "Usus menyerap air dari makanan yang lewat.",
    "Air tercemar dapat membawa kuman ke usus.",
    "Kuman dari tangan bisa ikut tertelan bersama makanan.",
    "Kuman mengganggu keseimbangan air di usus.",
    "Lebih banyak air ikut keluar bersama feses. Tubuh kehilangan cairan.",
  ],
  [
    "Feses yang lunak mudah bergerak di usus besar.",
    "Kurang serat dapat membuat sisa makanan bergerak lebih lambat.",
    "Saat kurang minum, feses bisa menjadi lebih kering.",
    "Semakin lama feses tertahan, semakin banyak air diserap kembali.",
    "Feses menjadi keras dan lebih sulit dikeluarkan.",
  ],
  [
    "Apendiks adalah kantong kecil yang terhubung ke usus besar.",
    "Sumbatan dapat menutup jalan keluar dari apendiks.",
    "Jaringan yang membengkak dapat mempersempit saluran apendiks.",
    "Cairan terperangkap dan bakteri dapat berkembang biak.",
    "Apendiks membengkak dan meradang. Segera minta bantuan orang dewasa.",
  ],
];
const list = (n: number) => Array.from({ length: n }, (_, i) => i);
const ramp = (v: number) => Math.max(0, Math.min(1, v));
function Germ({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g
      transform={"translate(" + x + " " + y + ") scale(" + r + ")"}
      stroke="#396336"
      strokeWidth="2"
      strokeLinecap="round"
    >
      {list(8).map((i) => (
        <path
          key={i}
          transform={"rotate(" + i * 45 + ")"}
          d="M0 -8V-13m-1 0h2"
        />
      ))}
      <circle r="9" fill="#aacc57" />
      <path d="M-4 -2v2m8 -2v2M-3 4q3 -2 6 0" />
    </g>
  );
}
function Diagram({ ill, risk, t }: { ill: number; risk: number[]; t: number }) {
  const enter = ramp((t - 0.08) * 4),
    change = ramp((t - 0.32) * 2.5),
    end = ramp((t - 0.62) * 3);
  const a = risk.includes(1) ? enter : 0,
    b = risk.includes(2) ? enter : 0;
  const wave = Math.sin(t * 40);
  const wall = "url(#clinicWall)";
  return (
    <svg className="cutaway" viewBox="0 0 320 210" aria-hidden="true">
      <defs>
        <linearGradient id="clinicWall" x2="0" y2="1">
          <stop stopColor="#ffbe9d" />
          <stop offset=".55" stopColor="#f98873" />
          <stop offset="1" stopColor="#d85054" />
        </linearGradient>
        <linearGradient id="enamel" x2=".5" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#f2dec3" />
        </linearGradient>
        <radialGradient id="hot">
          <stop stopColor="#ee3725" />
          <stop offset="1" stopColor="#ff4b2d" stopOpacity="0" />
        </radialGradient>
      </defs>
      {ill === 0 && (
        <>
          <path d="M-10 120Q70 101 154 129T330 116V230H-10Z" fill={wall} />
          <path
            d="M105 175C100 125 49 86 85 52Q105 32 139 48Q158 58 185 46C248 20 267 85 226 122C204 145 222 189 193 189Q181 189 171 149Q157 113 145 155C134 203 110 193 105 175Z"
            fill="url(#enamel)"
            stroke="#e1c8ad"
            strokeWidth="3"
          />
          <path
            d="M95 74Q100 54 120 60"
            stroke="white"
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
          />
          <g opacity={b}>
            <path
              d="M153 56Q190 27 223 46L209 63Q187 54 153 66Z"
              fill="#edc04f"
            />
          </g>
          <g opacity={a}>
            {list(7).map((i) => (
              <rect
                key={i}
                x={148 + 11 * i}
                y={-10 + enter * (40 + (i % 3) * 5)}
                width="10"
                height="10"
                rx="2"
                fill="#ffc658"
                stroke="#ba7134"
                transform={"rotate(" + i * 19 + " " + (153 + 11 * i) + " 36)"}
              />
            ))}
          </g>
          {list(3).map((i) => (
            <Germ
              key={i}
              x={160 + i * 30 + wave * 3}
              y={28 + (i % 2) * 4}
              r={enter * (0.7 + i * 0.1)}
            />
          ))}
          <ellipse
            cx="194"
            cy="55"
            rx={46 * change}
            ry={24 * change}
            fill="#f6a51d"
            opacity=".48"
          />
          <path
            transform={"translate(195 49) scale(" + end + ")"}
            d="M-24 1Q-9 -8 15 -6L23 6L12 16L7 29L-7 23L-15 11Z"
            fill="#82482e"
            stroke="#b87841"
            strokeWidth="4"
          />
        </>
      )}
      {ill === 1 && (
        <>
          <path d="M0 146Q160 111 320 146V210H0Z" fill="#d24e51" />
          {list(10).map((i) => (
            <rect
              key={i}
              x={i * 34 - 8}
              y={103 + 9 * Math.sin(i * 1.4) - end * (i % 3) * 7}
              width="37"
              height="84"
              rx="18"
              fill={wall}
              stroke="#cc5654"
              strokeWidth="2"
            />
          ))}
          <path
            d="M-10 93Q30 106 81 89T170 89T250 89T340 91"
            fill="none"
            stroke="#efcd65"
            strokeWidth={23 - 19 * change}
            strokeLinecap="round"
          />
          {list(6).map((i) => (
            <Germ
              key={i}
              x={41 + 46 * i + wave * 5}
              y={-15 + a * (80 + 15 * Math.sin(i + t * 13))}
              r={a}
            />
          ))}
          <g
            opacity={b}
            transform={"translate(148 " + (65 * b - 20) + ") rotate(-32)"}
          >
            <rect
              width="52"
              height="22"
              rx="11"
              fill="white"
              stroke="#c45748"
            />
            <path d="M26 0H11A11 11 0 0 0 11 22H26Z" fill="#e65e50" />
          </g>
          {list(4).map((i) => (
            <circle
              key={i}
              cx={50 + i * 70}
              cy="130"
              r={51 * end}
              fill="url(#hot)"
            />
          ))}
        </>
      )}
      {(ill === 2 || ill === 3) && (
        <>
          <rect width="320" height="210" fill="#ffe3bf" />
          {list(10).map((i) => (
            <g key={i}>
              {[0, 163].map((y) => (
                <rect
                  key={y}
                  x={i * 36 - 14}
                  y={y + Math.sin(i + 8 * t) * 4 - 5}
                  width="43"
                  height="56"
                  rx="19"
                  fill={wall}
                  stroke="#d36052"
                  strokeWidth="2"
                />
              ))}
            </g>
          ))}
          {ill === 2 ? (
            <>
              <path
                d={
                  "M0 " +
                  (151 - change * 70) +
                  " q40 -13 80 0t80 0t80 0t80 0V161H0Z"
                }
                fill="#64c5e4"
                opacity=".65"
              />
              {list(6).map((i) => (
                <Germ
                  key={i}
                  x={-30 + enter * (55 + i * 52) + wave * 6}
                  y={80 + Math.sin(t * 16 + i) * 20 + (b ? 14 : 0)}
                  r={enter * (0.65 + change * 0.45)}
                />
              ))}
            </>
          ) : (
            <g
              transform={
                "translate(" + (80 + 135 * (1 - Math.exp(-t * 3))) + " 103)"
              }
            >
              <rect
                x="-70"
                y="-29"
                width="140"
                height="58"
                rx="29"
                fill="#bb7843"
                opacity={1 - change}
              />
              {list(4).map((i) => (
                <circle
                  key={i}
                  cx={-51 + i * 32}
                  cy={i % 2 ? 6 : -6}
                  r={change * 17}
                  fill="#855032"
                  stroke="#60361f"
                  strokeWidth="2"
                />
              ))}
            </g>
          )}
          {list(15).map((i) => {
            const u = (t * 3 + i * 0.27) % 1;
            return (
              <path
                key={i}
                transform={
                  "translate(" +
                  (14 + i * 21) +
                  " " +
                  (110 +
                    u * 78 * (i % 2 ? 1 : -1) * (ill === 2 ? 1 - change : 1)) +
                  ")"
                }
                d="M0 -9Q-13 8 0 9Q13 8 0 -9"
                fill="#309dd5"
                stroke="white"
                strokeWidth="1.5"
                opacity={
                  (ill === 3 ? 1 - 0.95 * change : 1) * Math.sin(u * Math.PI)
                }
              />
            );
          })}
        </>
      )}
      {ill === 4 && (
        <>
          <path
            d="M131 -10V93Q130 124 181 121Q240 116 233 170"
            stroke={wall}
            strokeWidth={53 + end * 18}
            fill="none"
            strokeLinecap="round"
          />
          <rect x="62" y="-45" width="138" height="184" rx="58" fill={wall} />
          <path
            d="M131 -10V93Q130 124 181 121Q240 116 233 170"
            stroke="#a54741"
            strokeWidth={27 - 12 * b}
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M132 0V92"
            stroke="#a54741"
            strokeWidth="79"
            strokeLinecap="round"
          />
          <circle cx="162" cy="120" r={a * 17} fill="#714534" />
          <circle cx="222" cy="148" r={end * 72} fill="url(#hot)" />
          {list(4).map((i) => (
            <Germ
              key={i}
              x={188 + 14 * i}
              y={121 + i * i * 5 + wave * 3}
              r={change * 0.65}
            />
          ))}
        </>
      )}
      {end > 0 && (
        <g
          transform={
            "translate(" +
            (ill === 0 ? 247 : ill === 4 ? 269 : 260) +
            " " +
            (ill === 4 ? 82 : 44) +
            ") scale(" +
            end +
            ")"
          }
        >
          <path
            d="M0 0L-15 24H-3L-8 43L16 16H4L14 0Z"
            fill="#ffc43f"
            stroke="white"
            strokeWidth="3"
          />
        </g>
      )}
    </svg>
  );
}
export function Clinic({ ill, risk }: { ill: number; risk: number[] }) {
  const index = ill;
  const [t, set] = useState(
      risk.length && matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 0,
    ),
    [playing, play] = useState(
      risk.length > 0 &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  useEffect(() => {
    if (!playing) return;
    let frame = 0,
      last = performance.now();
    function tick(now: number) {
      const dt = Math.min(100, now - last);
      last = now;
      set((v) => Math.min(1, v + dt / 9500));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => {
    if (t === 1) play(false);
  }, [t]);
  const stage = t < 0.08 ? 0 : t < 0.36 ? 1 : t < 0.68 ? 2 : 3;
  const text =
    stage === 1 && risk.length === 2
      ? risk.map((i) => story[index][i]).join(" ")
      : story[index][
          stage === 0 ? 0 : stage === 1 ? risk[risk.length - 1] : stage + 1
        ];
  return (
    <div
      data-phase={stage}
      className="clinic-card paper-bar"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <span className="paper-tape" />
      <div className="clinic-heading">
        <Search />
        {cases[index][0]}
      </div>
      <Diagram ill={index} risk={risk} t={t} />
      <div className="sequence">
        {["Sehat", "Pemicu", "Proses", "Gangguan"].map((s, i) => (
          <button
            key={s}
            disabled={!risk.length}
            aria-current={stage === i ? "step" : undefined}
            onClick={() => {
              play(false);
              set([0, 0.32, 0.61, 1][i]);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <p aria-live="polite">{text}</p>
      {risk.length ? (
        <div className="clinic-track">
          <button
            title={t === 1 ? "Putar ulang" : playing ? "Jeda" : "Putar"}
            onClick={() => {
              if (t === 1) set(0);
              play(t === 1 || !playing);
            }}
          >
            {t === 1 ? <RotateCcw /> : playing ? <Pause /> : <Play />}
          </button>
          <input
            aria-label="Proses gangguan"
            type="range"
            min="0"
            max="1"
            step=".001"
            value={t}
            onChange={(e) => {
              play(false);
              set(+e.target.value);
            }}
          />
        </div>
      ) : (
        <div className="try">
          Pilih pemicu di bawah untuk melihat prosesnya.
        </div>
      )}
    </div>
  );
}
