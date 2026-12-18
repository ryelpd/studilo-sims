import { Clinic } from "./Clinic";
import { BodyProcess, Process, organMotion } from "./Digestion";
import { Player, usePlayback } from "./Player";
import { useState as state, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Wheat,
  Fish,
  Carrot,
  Apple,
  Plus,
  Check,
  X,
  Trash2,
  Utensils,
  Layers,
  Route,
  Salad,
  HeartPulse,
  Tags,
  RotateCcw,
  Maximize,
  Eye,
  Notebook,
  ChevronRight,
  Scan,
  ZoomIn,
  ZoomOut,
  Microscope,
} from "lucide-react";
import {
  names,
  info,
  cases,
  food,
  groups,
  nutrient,
  roles,
  values,
  group,
} from "./data";
import "../paper.css";
import "./style.css";
import "./nutrition.css";
const foodIcons = [Wheat, Fish, Carrot, Apple, Utensils];
const tabs = [
    "Organ tubuh",
    "Alur pencernaan",
    "Lab nutrisi",
    "Gangguan & cegah",
  ],
  icons = [Layers, Route, Salad, HeartPulse];
const pic = (id: string, alt = "") => (
  <img src={"./" + id + ".webp"} alt={alt} draggable={false} />
);
// Center, size, label position, separated center and size (% of model).
const coords = [
  [50, 22.8, 8, 8.5, 22, 16, 35, 11, 11, 11.7],
  [50.55, 35.5, 13, 23, 80, 32, 65, 12, 11, 19],
  [53.4, 51, 19, 17, 80, 46, 65, 32, 17, 15.2],
  [50.1, 71.2, 17, 17.8, 80, 73, 65, 68, 15, 15.7],
  [49.7, 71.5, 27.5, 32, 20, 71, 35, 77, 20, 23.3],
  [52.2, 89.1, 10, 13, 80, 91, 65, 88, 11, 14.3],
  [43.9, 48.6, 15.6, 14.4, 20, 41, 35, 32, 18, 16.6],
  [42.6, 52.45, 5, 5.8, 20, 55, 35, 51, 9, 10.4],
  [52.6, 57.65, 14.6, 7.8, 80, 58, 65, 51, 18, 9.6],
];
const at = (x: number, y: number) => ({ left: x + "%", top: y + "%" });
// Use one reversible clock for the organs, labels and leader lines.
function useSeparation(split: boolean) {
  const progress = useRef(0);
  const [fraction, setFraction] = state(0);
  useEffect(() => {
    const target = Number(split);
    if (progress.current === target) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      progress.current = target;
      setFraction(target);
      return;
    }
    let frame = 0,
      previous = performance.now();
    function update(now: number) {
      const elapsed = Math.max(0, now - previous);
      previous = now;
      const t = (progress.current = Math.max(
        0,
        Math.min(1, progress.current + ((split ? 1 : -1) * elapsed) / 780),
      ));
      setFraction(t * t * t * (10 + t * (-15 + 6 * t)));
      if (t !== target) frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [split]);
  return fraction;
}
function App() {
  const [dragFood, setDragFood] = state<number | null>(null);
  const [mod, M] = state(0),
    [org, O] = state(2),
    [split, S] = state(false),
    [labels, L] = state(true),
    [layers, B] = state([true, true]),
    [focus, F] = state(false),
    [open, P] = state(true),
    [solo, I] = state(false),
    [zoom, Z] = state(1),
    [pan, D] = state([0, 0]),
    drag = useRef<number[]>([]);
  const player = usePlayback(mod === 1),
    { step } = player,
    [sample, U] = state(0),
    [plate, H] = state<number[]>([]),
    [rack, R] = state(0),
    [nut, N] = state(0),
    [ill, C] = state(0),
    [risk, K] = state<number[]>([]),
    [tips, G] = state<number[]>([]);
  const id = [org, step, 0, [0, 2, 3, 4, 4][ill]][mod],
    lab = mod === 2,
    clinic = mod === 3,
    flow = mod === 1,
    active = !!risk.length;
  const item = cases[ill];
  const fraction = useSeparation(split);
  const spread = mod === 0 && !solo ? fraction : 0;
  const mix = (from: number, to: number) => from + (to - from) * spread;
  const layout = coords.map(([x, y, w, h, lx, ly, a, b, aw, ah]) => [
    mix(x, a),
    mix(y, b),
    mix(w, aw),
    mix(h, ah),
    mix(lx, a < 50 ? 12 : 88),
    mix(ly, b),
  ]);
  function reset() {
    Z(1);
    D([0, 0]);
    I(false);
    S(false);
    B([true, true]);
    L(true);
    player.stop();
    K([]);
  }
  function choose(i: number) {
    P(true);
    Z(1);
    D([0, 0]);
    if (flow) {
      player.play(false);
      player.jump(i);
    } else if (clinic) {
      C(i);
      K([]);
    } else {
      O(i);
      I(true);
      B(layers.map((v, j) => v || j === +(i >= 6)));
    }
  }

  const scores = nutrient.map((_, j) =>
    Math.min(
      100,
      plate.reduce((s, f) => s + Number(values[f][j]) * 12, 0),
    ),
  );
  const balanced =
    [0, 1, 2, 3].every((g) => plate.some((f) => group(f) === g)) &&
    plate.includes(20);
  const tired = plate.length > 0 && plate.every((f) => [22, 23].includes(f));
  const toggle = (a: number[], i: number) =>
    a.includes(i) ? a.filter((x) => x !== i) : [...a, i];
  function add(i: number) {
    H([
      ...plate.filter(
        (f) => f !== i && (group(i) === 4 || group(f) !== group(i)),
      ),
      i,
    ]);
    P(true);
  }
  function save() {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 220 + tips.length * 180;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fffaf0";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#215d45";
    g.font = "bold 52px Kalam";
    g.fillText("CernaLab  •  Panduan menjaga pencernaan", 55, 100);
    tips.forEach((v, i) => {
      let y = 185 + i * 180;
      g.font = "bold 34px Nunito";
      g.fillText(cases[v][0], 55, y);
      g.font = "28px Nunito";
      let line = "";
      for (const w of cases[v][4].split(" ")) {
        if (g.measureText(line + w).width > 1080) {
          g.fillText(line, 55, (y += 40));
          line = "";
        }
        line += w + " ";
      }
      g.fillText(line, 55, y + 40);
    });
    const a = document.createElement("a");
    a.href = c.toDataURL();
    a.download = "Panduan-CernaLab.png";
    a.click();
  }
  const options = clinic
    ? cases.map((c) => c[0])
    : names.slice(0, flow ? 6 : 9);
  return (
    <main className={"paper-grid " + (focus ? "focus" : "")}>
      <header>
        <nav className="paper-bar">
          <strong>
            <Microscope /> CernaLab
          </strong>
          {tabs.map((s, i) => {
            const Icon = icons[i];
            return (
              <button
                key={s}
                aria-pressed={i === mod}
                onClick={() => {
                  reset();
                  M(i);
                  P(true);
                }}
              >
                <Icon />
                {i + 1}. {s}
              </button>
            );
          })}
        </nav>
        {!lab && (
          <details
            className="paper-bar"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                e.currentTarget.open = false;
            }}
          >
            <summary>{options[clinic ? ill : id]} ﹀</summary>
            <div className="paper-bar">
              {options.map((s, i) => (
                <button
                  key={s}
                  aria-pressed={i === (clinic ? ill : id)}
                  onClick={(e) => {
                    choose(i);
                    e.currentTarget.closest("details")!.open = false;
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </details>
        )}
        <div className="paper-bar tools">
          {!lab && (
            <button
              title="Label organ"
              aria-pressed={labels}
              onClick={() => L(!labels)}
            >
              <Tags />
            </button>
          )}
          <button title="Catatan" aria-pressed={open} onClick={() => P(!open)}>
            <Notebook />
          </button>
          <button
            title="Atur ulang"
            onClick={() => {
              reset();
              if (lab) H([]);
            }}
          >
            <RotateCcw />
          </button>
          <button
            title="Layar penuh"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            <Maximize />
          </button>
          <button title="Mode fokus" onClick={() => F(!focus)}>
            <Eye />
          </button>
        </div>
      </header>
      <section
        className={
          (open && !focus ? "with " : "") + (clinic ? "clinic-stage" : "")
        }
        onPointerDown={(e) => {
          if (lab || (e.target as Element).closest("button")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX - pan[0], e.clientY - pan[1]];
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            D([e.clientX - drag.current[0], e.clientY - drag.current[1]]);
        }}
        onWheel={(e) =>
          !lab && Z(Math.max(1, Math.min(3, zoom - e.deltaY * 0.001)))
        }
      >
        {lab ? (
          <div
            className="plate"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              setDragFood(null);
              const v = e.dataTransfer.getData("food");
              if (v && food[+v]) add(+v);
            }}
          >
            <div className="dish">{pic("a10")}</div>
            <div className="sectors" />
            {[0, 1, 2, 3, 20, 21, 22, 23].map((g, i) => {
              const Icon = foodIcons[g];
              const f = plate.find((f) => (g < 4 ? group(f) === g : f === g));
              return (
                <button
                  key={g}
                  aria-label={
                    f !== undefined
                      ? "Hapus " + food[f]
                      : "Tambah " + (groups[g] || food[g])
                  }
                  className={
                    "slot slot" +
                    g +
                    (f !== undefined ? " filled" : "") +
                    (dragFood !== null &&
                    (g < 4 ? group(dragFood) === g : g === dragFood)
                      ? " target"
                      : "")
                  }
                  style={at(
                    ...([
                      [32, 39],
                      [61, 31],
                      [68, 61],
                      [39, 69],
                      [-6, 32],
                      [-6, 68],
                      [106, 32],
                      [106, 68],
                    ][i] as [number, number]),
                  )}
                  onClick={() =>
                    f === undefined
                      ? g === 20
                        ? add(20)
                        : R(Math.min(4, g))
                      : H(toggle(plate, f))
                  }
                >
                  {f !== undefined ? (
                    <>
                      <img
                        key={f}
                        src={"./f" + f + ".webp"}
                        alt=""
                        draggable={false}
                      />
                      <span className="remove">
                        <X />
                      </span>
                    </>
                  ) : g < 4 ? (
                    <>
                      <Icon />
                      <span>{g === 0 ? "Makanan pokok" : groups[g]}</span>
                      <i>
                        <Plus />
                      </i>
                    </>
                  ) : g === 20 ? (
                    <>
                      <img src="./f20.webp" alt="" draggable={false} />
                      <span>
                        <Plus /> Air putih
                      </span>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className={
              flow
                ? "model tracing"
                : mod === 0 && !solo
                  ? "model inspect"
                  : "model"
            }
            style={{
              transform:
                "translate(" +
                pan[0] +
                "px," +
                pan[1] +
                "px) scale(" +
                zoom +
                ")",
            }}
          >
            {!solo && (
              <img
                src="./a11.webp"
                alt=""
                draggable={false}
                style={{ opacity: 0.68 - 0.47 * spread }}
              />
            )}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              {!solo &&
                labels &&
                layout.map(
                  ([cx, cy, , , x, y], i) =>
                    layers[+(i >= 6)] && (
                      <line
                        key={i}
                        x1={i === 8 ? mix(55, 65) : i === 4 ? mix(39, 28) : cx}
                        y1={cy}
                        x2={x}
                        y2={y}
                        stroke={i === id ? "#267350" : "#917a65"}
                        strokeWidth=".23"
                        strokeDasharray=".7 .45"
                      />
                    ),
                )}
            </svg>
            {layout.map(
              ([cx, cy, w, h, x, y], i) =>
                layers[+(i >= 6)] &&
                (!solo || i === id) && (
                  <div key={i}>
                    <button
                      className={
                        "organ " +
                        (id === i || (clinic && ill === 2 && i === 4)
                          ? "lit"
                          : "") +
                        (clinic &&
                        active &&
                        (i === id || (ill === 2 && i === 4))
                          ? " sore"
                          : "")
                      }
                      style={{
                        ...(solo ? at(50, 50) : at(cx, cy)),
                        width: (solo ? (w * 50) / Math.max(w, h) : w) + "%",
                        height: (solo ? (h * 50) / Math.max(w, h) : h) + "%",
                        transform:
                          !solo && i === 1
                            ? "translate(-50%, -50%) rotate(" +
                              mix(-3.4, 0) +
                              "deg)"
                            : undefined,
                        zIndex: solo ? 6 : [4, 1, 5, 4, 2, 1, 7, 6, 3][i],
                      }}
                      data-organ={i}
                      aria-label={names[i]}
                      onClick={() => {
                        if (solo) I(false);
                        else if (!mod) choose(i);
                        else if (flow) choose(i < 6 ? i : 3);
                        else choose([0, 1, 1, 2, 3, 3, 1, 1, 1][i]);
                      }}
                    >
                      {flow && i === step ? (
                        <img
                          src={"./o" + i + ".webp"}
                          alt=""
                          draggable={false}
                          style={{
                            transform: organMotion({
                              time: player.time,
                              step,
                              sample,
                            }),
                          }}
                        />
                      ) : (
                        pic("o" + i)
                      )}
                    </button>
                    {labels && !solo && (
                      <button
                        className="label"
                        style={at(x, y)}
                        onClick={() =>
                          choose(
                            !mod
                              ? i
                              : flow
                                ? i < 6
                                  ? i
                                  : 3
                                : [0, 1, 1, 2, 3, 3, 1, 1, 1][i],
                          )
                        }
                      >
                        <span className={id === i ? "on" : ""}>{names[i]}</span>
                      </button>
                    )}
                  </div>
                ),
            )}
            {flow && (
              <BodyProcess time={player.time} step={step} sample={sample} />
            )}
            {solo && (
              <button className="back" onClick={() => I(false)}>
                ← Kembali ke tubuh
              </button>
            )}
          </div>
        )}
        {clinic && (
          <Clinic key={ill + "-" + risk.join()} ill={ill} risk={risk} />
        )}
        {!lab && !focus && (
          <div className="paper-bar zoom">
            <button
              title="Perbesar"
              onClick={() => Z(Math.min(3, zoom + 0.25))}
            >
              <ZoomIn />
            </button>
            <button
              title="Perkecil"
              onClick={() => {
                Z(Math.max(1, zoom - 0.25));
                D([0, 0]);
              }}
            >
              <ZoomOut />
            </button>
          </div>
        )}
      </section>
      {open && !focus && (
        <aside>
          <div className="paper-tape" />
          <article key={mod} className="notebook-sheet">
            <button className="close" title="Tutup" onClick={() => P(false)}>
              <ChevronRight />
            </button>
            <small>
              Modul {mod + 1} • {tabs[mod]}
            </small>
            <h2>
              {lab
                ? "Isi Piringku"
                : clinic
                  ? item[0]
                  : (flow ? step + 1 + " / 6 · " : "") + names[id]}
            </h2>
            {lab ? (
              <>
                <div className="avatar">
                  {pic(
                    "a" +
                      (balanced
                        ? 0
                        : tired
                          ? 1
                          : !plate.length
                            ? 0
                            : plate.includes(20) && scores[4] < 30
                              ? 3
                              : 2),
                  )}
                  <b>
                    {balanced
                      ? "Lengkap! Ada makanan pokok, lauk, sayur, buah, dan air."
                      : tired
                        ? "Camilan saja kurang serat. Tambahkan sayur dan lauk agar menu lebih beragam."
                        : !plate.length
                          ? "Pilih makanan dari rak atau seret ke piringmu."
                          : !plate.includes(20)
                            ? "Tambahkan air putih untuk membantu pencernaan."
                            : "Lengkapi keempat bagian piring."}
                  </b>
                </div>
                <div className="menu-progress">
                  {[0, 1, 2, 3, 20].map((g) => (
                    <span
                      key={g}
                      className={
                        plate.some((f) =>
                          g === 20 ? f === 20 : group(f) === g,
                        )
                          ? "done"
                          : ""
                      }
                    >
                      {g === 20 ? "Air" : groups[g]}
                    </span>
                  ))}
                </div>
                {nutrient.map((s, i) => (
                  <button
                    className={"meter meter" + i}
                    aria-pressed={i === nut}
                    key={s}
                    onClick={() => N(i)}
                  >
                    {pic("a" + (4 + i))}
                    {s}
                    <span className="gauge">
                      <i style={{ width: scores[i] + "%" }} />
                    </span>
                  </button>
                ))}
                <p className="note">
                  {nutrient[nut]} · {roles[nut]}
                </p>
                <div className="fine">
                  Bilah menunjukkan perkiraan kandungan gizi. Ketuk makanan di
                  piring untuk menghapusnya.
                </div>
              </>
            ) : clinic ? (
              <>
                <div className="pair">
                  {["Sehat", "Terganggu"].map((s, i) => (
                    <div key={s} className={"status" + i}>
                      {pic("m" + (6 + ill * 2 + i))}
                      {s}
                    </div>
                  ))}
                </div>
                <p>{item[3]}</p>
                <p className="note">{item[4]}</p>
                <button className="green" onClick={() => G(toggle(tips, ill))}>
                  {tips.includes(ill)
                    ? "✓ Hapus dari panduan"
                    : "+ Tambah ke panduan"}
                </button>
                <p>{tips.map((i) => cases[i][0]).join(" · ")}</p>
                <button disabled={!tips.length} onClick={save}>
                  Unduh PNG ({tips.length})
                </button>
                <button disabled={!tips.length} onClick={() => print()}>
                  Cetak / PDF
                </button>
              </>
            ) : (
              <>
                {flow ? (
                  <Process time={player.time} step={step} sample={sample} />
                ) : (
                  <div className="inset" key={id}>
                    {pic(solo && id < 5 ? "m" + id : "o" + id)}
                  </div>
                )}
                <b className="badge">{info[id][0]}</b>
                <p>{info[id][1]}</p>
                <p className="note">{info[id][2]}</p>
                {flow ? (
                  <b>
                    {step === 5
                      ? "Ingat, mengunyah mengubah bentuk makanan. Enzim mengubah molekulnya."
                      : [
                          [
                            "Pati nasi mulai diurai di mulut.",
                            "Protein ikan mulai diurai di lambung.",
                            "Pati, protein, dan lemak diurai di tempat berbeda.",
                          ][sample],
                          "Bolus didorong menuju lambung.",
                          sample === 0
                            ? "Nasi bercampur dengan getah lambung."
                            : "Pepsin bekerja pada protein.",
                          [
                            "Pati akhirnya menjadi glukosa.",
                            "Protein menjadi asam amino. Lemak diurai oleh lipase.",
                            "Glukosa, asam amino, dan hasil penguraian lemak diserap.",
                          ][sample],
                          "Sisa yang tidak tercerna menuju rektum.",
                        ][step]}
                  </b>
                ) : (
                  <button className="green" onClick={() => I(!solo)}>
                    <Scan />
                    {solo ? "Lihat seluruh tubuh" : "Perbesar organ"}
                  </button>
                )}
              </>
            )}
          </article>
        </aside>
      )}
      <footer
        className={
          flow
            ? "paper-bar player"
            : lab
              ? "paper-bar pantry"
              : clinic
                ? "paper-bar triggers"
                : "paper-bar"
        }
      >
        {!mod ? (
          <>
            {["Saluran utama", "Organ pelengkap"].map((s, i) => (
              <button
                key={s}
                aria-pressed={layers[i]}
                onClick={() => {
                  I(false);
                  const next = [...layers];
                  next[i] = !next[i];
                  if (!next.some(Boolean)) next[1 - i] = true;
                  B(next);
                  if (!next[+(org >= 6)]) O(i ? 2 : 6);
                }}
              >
                <Layers />
                {s}
              </button>
            ))}
            <button
              className="green"
              onClick={() => {
                I(false);
                Z(1);
                D([0, 0]);
                S(!split);
              }}
            >
              {split ? "Satukan organ" : "Pisahkan organ"}
            </button>
          </>
        ) : flow ? (
          <Player player={player} sample={sample} select={U} />
        ) : lab ? (
          <>
            <div>
              {groups.map((s, i) => {
                const Icon = foodIcons[i];
                return (
                  <button
                    key={s}
                    aria-pressed={i === rack}
                    onClick={() => R(i)}
                  >
                    <Icon />
                    {s}
                  </button>
                );
              })}
              <button
                className="clear"
                disabled={!plate.length}
                onClick={() => H([])}
              >
                <Trash2 />
                Kosongkan
              </button>
            </div>
            <div>
              {food.map(
                (s, i) =>
                  group(i) === rack && (
                    <button
                      draggable
                      aria-pressed={plate.includes(i)}
                      onDragEnd={() => setDragFood(null)}
                      key={s}
                      onDragStart={(e) => {
                        setDragFood(i);
                        e.dataTransfer.setData("food", String(i));
                      }}
                      onClick={() => add(i)}
                    >
                      {pic("f" + i)}
                      {s}
                      {plate.includes(i) && <Check />}
                    </button>
                  ),
              )}
            </div>
          </>
        ) : (
          <>
            <b>Pemicu</b>
            {[1, 2].map((i) => (
              <button
                key={i}
                aria-pressed={risk.includes(i)}
                onClick={() => K(toggle(risk, i))}
              >
                {item[i]}
              </button>
            ))}
            <button
              className="green"
              onClick={() => {
                K([]);
                P(true);
              }}
            >
              Lihat kondisi sehat
            </button>
          </>
        )}
      </footer>
      <div id="print">
        <h1>Panduan menjaga pencernaan</h1>
        {tips.map((i) => (
          <div key={i}>
            <h2>{cases[i][0]}</h2>
            {cases[i][4]}
          </div>
        ))}
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
