import { useId } from "react";
import { travel, chapter } from "./Player";
import "./digestion.css";

type Props = { time: number; step: number; sample: number };
const tau = 2 * Math.PI;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const palettes = [
  ["#fff7cf", "#fffbef", "#ffdd88"],
  ["#ffae73", "#ffdbad", "#ffbf9d"],
  ["#ffdb73", "#a4cf60", "#ff9656"],
];
const colors = ["#ffc636", "#35b9ca", "#ffc636"];
const path = [
  [50, 22.8],
  [50.55, 35.5],
  [51.1, 44.6],
  [53, 49],
  [56, 51],
  [54, 54],
  [49, 55],
  [46, 62],
  [55, 68],
  [44, 70],
  [54, 73],
  [45, 76],
  [39, 77],
  [39, 67],
  [39, 62],
  [49, 63],
  [61, 62],
  [61, 77],
  [52.2, 84],
  [52.2, 90],
];
const stops = [0, 1, 4, 10, 13, 19];
function phase({ time, step }: Props) {
  const t = clamp(time / chapter - step);
  const chew = Math.sin(Math.PI * 4 * clamp(t / 0.72)) ** 2;
  return { t, chew, mash: clamp(t / 0.69), spin: t * tau * 2.8 };
}
function crumbs(sample: number, count: number, spread: number, r: number) {
  return seq(count).map((i) => {
    const a = i * 2.4,
      d = Math.sqrt(i / count) * spread;
    return (
      <ellipse
        key={i}
        cx={Math.cos(a) * d}
        cy={Math.sin(a) * d * 0.64}
        rx={r * (1 + (i % 3) * 0.2)}
        ry={r * 0.8}
        stroke="#9f5227"
        strokeWidth={r * 0.09}
        fill={palettes[sample][i % 3]}
        transform={
          "rotate(" +
          i * 13 +
          " " +
          Math.cos(a) * d +
          " " +
          Math.sin(a) * d * 0.64 +
          ")"
        }
      />
    );
  });
}
export function BodyProcess(p: Props) {
  const { sample, step, time } = p,
    { t, chew, mash, spin } = phase(p);
  const [x, y] = travel(time, path, stops);
  const mix = step === 2 ? 1 - clamp((t - 0.61) * 9) : 0;
  return (
    <svg
      className="bodyProcess"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {step === 2 && (
        <g
          opacity={mix}
          transform={
            "translate(56 50.8) scale(" + (1 - 0.08 * Math.sin(spin)) + " 1)"
          }
        >
          <ellipse
            rx="4.35"
            ry="4.15"
            fill="#e38936"
            stroke="#ffd899"
            strokeWidth=".4"
          />
          {seq(18).map((i) => (
            <circle
              key={i}
              cx={Math.cos(spin + i * 2.4) * (1 + (i % 4) * 0.72)}
              cy={Math.sin(spin + i * 2.4) * (1 + (i % 4) * 0.72)}
              r={1.05 - mash * 0.79}
              fill={palettes[sample][i % 3]}
            />
          ))}
          <path
            d="M-3 0 Q-2 -3 1 -2 L.5 -3 M3 0 Q2 3 -1 2 L-.5 3"
            stroke="white"
            strokeWidth=".38"
            fill="none"
            transform={"rotate(" + spin * 57 + ")"}
          />
        </g>
      )}
      {step === 1 &&
        [-1, 1].map((side) => (
          <path
            key={side}
            d={
              "M" +
              (x + side * 2.6) +
              " " +
              (y - 3.6) +
              " l" +
              -side * 1.25 +
              " 1.15 l" +
              side * 1.25 +
              " 1.15"
            }
            fill="none"
            stroke="#bf532e"
            strokeWidth=".55"
            strokeLinecap="round"
          />
        ))}
      <g
        transform={
          "translate(" + x + " " + (y + (step === 5 ? 5 * t : 0)) + ")"
        }
        opacity={step === 5 ? clamp((1 - t) * 4) : 1 - mix}
      >
        {step <= 1 ? (
          <g transform={"scale(1 " + (step === 0 ? 1 - 0.52 * chew : 1) + ")"}>
            {crumbs(
              sample,
              step === 0 ? 5 + Math.floor(mash * 14) : 19,
              1.55,
              step === 0 ? 1.02 - 0.52 * mash : 0.5,
            )}
          </g>
        ) : (
          <ellipse
            rx={step === 2 ? 1.65 : 1.24}
            ry="1.28"
            fill={step < 4 ? "#f9b22f" : "#95502d"}
            stroke="white"
            strokeWidth=".32"
          />
        )}
      </g>
      {(step === 3 || step === 4) &&
        seq(18).map((i) => {
          const u = (t * 3 + i * 0.277) % 1,
            a = i * 2.4;
          return (
            <circle
              key={i}
              cx={x + Math.cos(a) * u * 9}
              cy={y + Math.sin(a) * u * 8}
              r=".64"
              opacity={Math.sin(u * Math.PI)}
              fill={
                step === 4 ? "#42cafa" : colors[sample === 2 ? i % 3 : sample]
              }
              stroke="white"
              strokeWidth=".17"
            />
          );
        })}
    </svg>
  );
}
export function organMotion(p: Props) {
  const { chew, spin, t } = phase(p);
  if (p.step === 0) return "scaleY(" + (1 - 0.33 * chew) + ")";
  if (p.step === 2)
    return (
      "scale(" +
      (1 + 0.055 * Math.sin(spin)) +
      "," +
      (1 - 0.065 * Math.sin(spin)) +
      ") rotate(" +
      3 * Math.sin(spin) +
      "deg)"
    );
  if (p.step === 1) return "scaleX(" + (1 - 0.11 * Math.sin(t * tau * 3)) + ")";
}
function Bite({ sample }: { sample: number }) {
  if (sample === 0) return <>{crumbs(0, 27, 49, 10)}</>;
  return (
    <>
      <path
        d="M-55 4 Q-40 -27 15 -21 L54 -7 Q65 4 48 15 Q-28 32 -55 4Z"
        fill="#ffae78"
        stroke="#c76740"
        strokeWidth="3"
      />
      {seq(5).map((i) => (
        <path
          key={i}
          d={"M" + (-36 + i * 17) + " -13 q13 15 1 29"}
          fill="none"
          stroke="#ffe6c3"
          strokeWidth="4"
        />
      ))}
      {sample === 2 && (
        <>
          <g transform="translate(-30 0)">{crumbs(0, 16, 27, 9)}</g>
          <path
            d="M15 17Q38 -21 64 -4Q50 27 15 17"
            fill="#8bc84e"
            stroke="#528838"
            strokeWidth="2"
          />
        </>
      )}
    </>
  );
}
const titles = [
  "Gigi mengunyah makanan",
  "Otot mendorong makanan",
  "Lambung mengaduk makanan",
  "Vili menyerap zat gizi",
  "Usus menyerap air",
  "Sisa makanan dikeluarkan",
];
export function Process({ time, step, sample }: Props) {
  const id = useId(),
    { t, chew, mash, spin } = phase({ time, step, sample });
  const stomach =
    "M88 -10 Q80 49 129 65 C159 76 155 6 220 20 C317 43 250 208 151 170 Q88 142 68 196 L21 196 Q29 109 113 126 Q143 110 113 95 Q47 82 49 -10Z";
  const water = step === 4;
  const pos = step === 5 ? 65 + 155 * clamp((t - 0.35) * 1.7) : 20 + t * 159;
  return (
    <figure className="digestion">
      <svg viewBox="0 0 300 190" role="img" aria-label={titles[step]}>
        <defs>
          <linearGradient id={id + "wall"} x2="0" y2="1">
            <stop stopColor="#ffbd99" />
            <stop offset=".48" stopColor="#f98a76" />
            <stop offset="1" stopColor="#d95151" />
          </linearGradient>
          <linearGradient id={id + "cream"} x2="0" y2="1">
            <stop stopColor="#fff" />
            <stop offset="1" stopColor="#f4dab9" />
          </linearGradient>
          <clipPath id={id + "bowl"}>
            <path d={stomach} />
          </clipPath>
        </defs>
        {step === 0 && (
          <>
            <rect width="300" height="190" fill="#8c333a" />
            <ellipse cx="150" cy="150" rx="128" ry="48" fill="#e57477" />
            {[0, 1].map((j) => (
              <g
                key={j}
                transform={
                  "translate(0 " +
                  (j ? 190 - 32 * chew : 32 * chew) +
                  ") scale(1 " +
                  (j ? -1 : 1) +
                  ")"
                }
              >
                {seq(7).map((i) => (
                  <rect
                    key={i}
                    x={i * 44 - 3}
                    y="-8"
                    width="42"
                    height={59 + Math.abs(i - 3) * 3}
                    rx="14"
                    fill={"url(#" + id + "cream)"}
                    stroke="#e5bca0"
                    strokeWidth="2"
                  />
                ))}
                <path
                  d="M0 -38H300V28 Q150 7 0 28Z"
                  fill={"url(#" + id + "wall)"}
                />
              </g>
            ))}
            <g
              transform={
                "translate(" +
                (150 + clamp((t - 0.78) * 5) * 210) +
                " " +
                (110 - 15 * chew) +
                ") scale(1 " +
                (1 - 0.6 * chew) +
                ")"
              }
            >
              <g opacity={1 - clamp((t - 0.06) * 9)}>
                <Bite sample={sample} />
              </g>
              <g opacity={clamp((t - 0.06) * 9)}>
                {crumbs(
                  sample,
                  9 + Math.floor(mash * 37),
                  55 + Math.sin(spin) * 8,
                  16 - 10 * mash,
                )}
              </g>
            </g>
            {seq(7).map((i) => (
              <circle
                key={i}
                cx={50 + i * 33}
                cy={53 + ((i * 0.37 + t * 3) % 1) * 55}
                r="3.5"
                fill="#8ee6fa"
                opacity=".8"
              />
            ))}
          </>
        )}
        {(step === 1 || step === 5) && (
          <>
            <rect width="300" height="190" fill="#ffdfc9" />
            <path d="M107 -5H193V200H107Z" fill="#9f3840" />
            {[-1, 1].map((s) => (
              <g
                key={s}
                transform={s === 1 ? "translate(300 0) scale(-1 1)" : ""}
              >
                {seq(20).map((i) => (
                  <rect
                    key={i}
                    x="53"
                    y={i * 10 - 4}
                    width={
                      55 + 37 * Math.exp(-(((i * 10 - pos + 37) / 23) ** 2))
                    }
                    height="14"
                    rx="7"
                    fill={"url(#" + id + "wall)"}
                  />
                ))}
                <path
                  d="M18 0H48 M36 -10L48 0 36 10"
                  transform={"translate(0 " + Math.max(14, pos - 35) + ")"}
                  stroke="#a14435"
                  strokeWidth="5"
                  fill="none"
                  strokeLinecap="round"
                />
              </g>
            ))}
            <g transform={"translate(150 " + pos + ")"}>
              {step === 1 ? (
                crumbs(sample, 33, 29, 7)
              ) : (
                <rect
                  x="-24"
                  y="-35"
                  width="48"
                  height="70"
                  rx="22"
                  fill="#a55c36"
                />
              )}
            </g>
          </>
        )}
        {step === 2 && (
          <g
            transform={
              "translate(180 100) scale(" +
              (1 + 0.05 * Math.sin(spin)) +
              " " +
              (1 - 0.07 * Math.sin(spin)) +
              ") translate(-180 -100)"
            }
          >
            <path
              d={stomach}
              fill="#aa403c"
              stroke={"url(#" + id + "wall)"}
              strokeWidth="22"
            />
            <g clipPath={"url(#" + id + "bowl)"}>
              <path
                d={
                  "M0 84 Q100 54 160 " +
                  (83 + 16 * Math.sin(spin)) +
                  " T305 73 V210 H0Z"
                }
                fill="#e78930"
              />
              <path
                d={
                  "M0 115 Q100 75 160 " +
                  (108 - 12 * Math.sin(spin)) +
                  " T305 97 V210 H0Z"
                }
                fill="#ffc65a"
              />
              {seq(44).map((i) => {
                const a = i * 2.4 + spin * (1 + (i % 3) * 0.12),
                  r = 20 + (i % 7) * 8;
                return (
                  <circle
                    key={i}
                    cx={188 + r * Math.cos(a) - clamp((t - 0.73) * 4) * 180}
                    cy={
                      104 + r * 0.69 * Math.sin(a) + clamp((t - 0.73) * 4) * 44
                    }
                    r={(5 + (i % 5)) * (1 - 0.82 * mash)}
                    fill={palettes[sample][i % 3]}
                    stroke="#fff3c8"
                    strokeWidth=".8"
                  />
                );
              })}
              <g
                transform={"rotate(" + spin * 57 + " 190 100)"}
                stroke="white"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              >
                <path d="M146 92 Q160 48 211 60 L202 51 M234 108 Q220 152 169 140 L178 149" />
              </g>
            </g>
          </g>
        )}
        {(step === 3 || water) && (
          <>
            <rect width="300" height="190" fill="#fff2cd" />
            <rect y="126" width="300" height="64" fill="#ffbb9e" />
            {seq(5).map((i) => (
              <g
                key={i}
                transform={
                  "translate(" + (30 + 60 * i) + " " + (water ? 48 : 0) + ")"
                }
              >
                <path
                  d="M-30 137 Q-22 130 -21 87 C-21 28 21 28 21 87 Q22 130 30 137"
                  fill={"url(#" + id + "wall)"}
                  stroke="#cb5450"
                  strokeWidth="3"
                />
                <path
                  d="M-8 163V91Q0 50 8 91V163"
                  fill="none"
                  stroke="#ac3547"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </g>
            ))}
            <path d="M0 164H300" stroke="#b93247" strokeWidth="24" />
            <path
              d="M0 164H300"
              stroke="#ff8880"
              strokeWidth="5"
              strokeDasharray="14 22"
              strokeDashoffset={-t * 260}
            />
            {seq(20).map((i) => {
              const u = (t * 2 + i * 0.257) % 1,
                x =
                  30 +
                  60 * (i % 5) +
                  16 * Math.sin(u * 6 + i) * (1 - u) +
                  Math.max(0, u - 0.8) * 370,
                y = Math.min(164, 4 + u * 200);
              return (
                <g
                  key={i}
                  transform={"translate(" + x + " " + y + ")"}
                  opacity={clamp((1 - u) * 9)}
                >
                  {water ? (
                    <path
                      d="M0 -10Q-12 6 0 8Q12 6 0 -10"
                      fill="#219ac9"
                      stroke="white"
                      strokeWidth="1.5"
                    />
                  ) : (
                    <circle
                      r="5.4"
                      fill={colors[sample === 2 ? i % 3 : sample]}
                      stroke="#fff"
                      strokeWidth="1.6"
                    />
                  )}
                </g>
              );
            })}
            {water && (
              <g
                transform={
                  "translate(" +
                  (38 + 218 * t) +
                  " 40) scale(" +
                  (1 - 0.45 * t) +
                  ")"
                }
              >
                <rect
                  x="-38"
                  y="-20"
                  width="76"
                  height="40"
                  rx="20"
                  fill="#ab6536"
                />
              </g>
            )}
          </>
        )}
      </svg>
      <figcaption>
        {step === 2 && t > 0.67
          ? "Makanan menjadi bubur (kimus)"
          : step === 3
            ? [
                "Glukosa masuk ke darah",
                "Asam amino masuk ke darah",
                "Glukosa dan asam amino diserap",
              ][sample]
            : titles[step]}
      </figcaption>
    </figure>
  );
}
