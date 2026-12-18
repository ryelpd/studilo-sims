import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Boxes,
  NotebookPen,
  Rows3,
  Ruler,
  Table2,
  ChartColumn,
  Maximize,
  RotateCcw,
  Eye,
  EyeOff,
  PanelRight,
  ChartNoAxesCombined,
  Camera,
  Scan,
  Tags,
  ChevronLeft,
  ChevronRight,
  Check,
  Layers,
} from "lucide-react";
import { SceneRoot as Scene } from "./three/SceneRoot";
import {
  collections,
  groups,
  itemsFor,
  stations,
  samples,
  units,
  sampleLabel,
  examples,
  rows,
  frequency,
  summary,
  sortRows,
  compare,
  order,
  sources,
  palette,
  type Props,
  type Row,
} from "./data";
import { download } from "./plot";
import "./style.css";

const tabs = [
  "Kumpul & Urut",
  "Lab Ukur",
  "Tabel & Piktogram",
  "Diagram Batang",
];
const icons = [Boxes, Ruler, Table2, ChartColumn];
function menu(
  name: string,
  items: string[],
  active: number,
  set: (i: number) => void,
) {
  return (
    <select
      aria-label={name}
      value={active}
      onChange={(e) => set(+e.target.value)}
    >
      {items.map((t, i) => (
        <option key={i} value={i}>
          {t}
        </option>
      ))}
    </select>
  );
}
function switches(
  items: string[],
  active: number,
  set: (i: number) => void,
  icons: ReactNode[] = [],
) {
  return (
    <div className="switch" role="group">
      {items.map((t, i) => (
        <button key={i} aria-pressed={active === i} onClick={() => set(i)}>
          {icons[i]}
          {t}
        </button>
      ))}
    </div>
  );
}
function Tally({ n }: { n: number }) {
  return (
    <span className="tally" aria-label={n + " turus"}>
      {Array.from({ length: Math.ceil(n / 5) }, (_, i) => (
        <i key={i} className={n >= 5 * i + 5 ? "full" : ""}>
          {"|".repeat(Math.min(4, n - i * 5))}
        </i>
      ))}
    </span>
  );
}
const storage = "datalab.angka.v1";
function initial(): Row[] {
  try {
    const r = JSON.parse(localStorage.getItem(storage) || "null");
    if (
      Array.isArray(r) &&
      r.length >= 2 &&
      r.length <= 8 &&
      r.every(
        (v, i) =>
          v.id === i &&
          typeof v.label === "string" &&
          Number.isInteger(v.n) &&
          v.n >= 0 &&
          v.n <= 100,
      )
    )
      return r;
  } catch {}
  return rows(["Merah", "Biru", "Hijau", "Ungu"], [7, 12, 10, 5]);
}
function App() {
  const [mod, change] = useState(0),
    [sc, scenario] = useState(0),
    [st, station] = useState(0),
    [source, setSource] = useState(3);
  const [picked, collect] = useState<number[]>([]),
    [auto, play] = useState(false),
    [sort, orderBy] = useState(0),
    [pair, pairUp] = useState<number[]>([]);
  const [sample, choose] = useState(0),
    [logged, log] = useState<number[]>([]),
    [freq, summarize] = useState(false),
    [cal, slide] = useState(12),
    [steel, material] = useState(true);
  const [custom, edit] = useState(initial),
    [scale, scaleTo] = useState(2),
    [axis, tick] = useState(5),
    [horizontal, rotate] = useState(false),
    [extreme, highlight] = useState(false),
    [labels, show] = useState(true),
    [notes, write] = useState<Record<string, string>>({});
  const [ortho, lock] = useState(false),
    [high, quality] = useState(false),
    [focus, hide] = useState(false),
    [open, inspect] = useState(innerWidth >= 1000),
    [reset, restart] = useState(0),
    [error, fail] = useState(false);
  useEffect(() => {
    const q = matchMedia("(min-width:1000px)");
    const changeSize = () => inspect(q.matches);
    q.addEventListener("change", changeSize);
    return () => q.removeEventListener("change", changeSize);
  }, []);
  const items = itemsFor(sc);
  const sorted = rows(
    groups[sc],
    groups[sc].map((_, k) => picked.filter((id) => items[id].k === k).length),
  );
  const raw = logged.map((id) => ({
    id,
    label: sampleLabel(st, id),
    n: samples[st][id],
  }));
  const counts = frequency(raw, units[st]);
  const sets = [sorted, counts, raw, ...examples, custom];
  const index = mod === 0 ? 0 : mod === 1 ? (freq ? 1 : 2) : source;
  const data = sortRows(sets[index], sort);
  const unit =
    index === 2
      ? units[st]
      : index === 0
        ? ["buah", "benda", "benda"][sc]
        : index === 1
          ? ["pot", "sampel", "hari"][st]
          : ["siswa", "kg", "buku", "data"][index - 3];
  const title =
    index === 0
      ? collections[sc]
      : index <= 2
        ? (index === 1 ? "Frekuensi · " : "") + stations[st]
        : sources[index];
  const stats = summary(data);
  const measured = samples[st][sample];
  const note = notes[title] || "";
  const selected = pair
    .map((id) => data.find((r) => r.id === id))
    .filter(Boolean) as Row[];
  const remainder = data.filter((r) => scale > 1 && r.n % scale);
  useEffect(() => {
    try {
      localStorage.setItem(storage, JSON.stringify(custom));
    } catch {
      fail(true);
    }
  }, [custom]);
  useEffect(() => {
    if (!auto) return;
    if (picked.length >= items.length) {
      play(false);
      return;
    }
    const timer = setTimeout(
      () =>
        collect((old) => {
          const next = items.find((o) => !old.includes(o.id));
          return next ? [...old, next.id] : old;
        }),
      180,
    );
    return () => clearTimeout(timer);
  }, [auto, picked, sc]);
  function pick(id: number) {
    if (!picked.includes(id)) {
      play(false);
      collect([...picked, id]);
    }
  }
  function select(id: number) {
    pairUp(
      pair.includes(id)
        ? pair.filter((n) => n !== id)
        : pair.length === 2
          ? [id]
          : [...pair, id],
    );
  }
  function clear() {
    orderBy(0);
    pairUp([]);
    play(false);
    highlight(false);
  }
  function sourceTo(i: number) {
    clear();
    setSource(i);
    tick(
      i === 2 ? (units[st] === "g" ? 20 : 5) : i === 1 ? 1 : i === 0 ? 2 : 5,
    );
    if (i === 6) inspect(true);
  }
  function go(m: number) {
    clear();
    change(m);
    lock(m === 3);
    if (innerWidth < 1000) inspect(false);
    if (m >= 2 && mod < 2)
      sourceTo(
        mod === 0 && picked.length
          ? 0
          : mod === 1 && logged.length
            ? freq
              ? 1
              : 2
            : picked.length
              ? 0
              : logged.length
                ? 1
                : 3,
      );
  }
  function wipe() {
    clear();
    restart(reset + 1);
    lock(mod === 3);
    if (!mod) collect([]);
    if (mod === 1) {
      choose(0);
      log([]);
      summarize(false);
      slide(12);
    }
    if (mod >= 2) {
      scaleTo(2);
      rotate(false);
      tick(5);
      show(true);
    }
  }
  function logSample() {
    if (st === 0) slide(measured);
    if (!logged.includes(sample)) log([...logged, sample]);
    summarize(false);
    pairUp([]);
  }
  const p: Props = {
    mod,
    data,
    sc,
    st,
    sample,
    logged,
    cal,
    steel,
    picked,
    pick,
    pair,
    select,
    ortho,
    high,
    labels,
    scale,
    horizontal,
    axis,
    extreme,
    title,
    unit,
    choose,
    reset,
  };
  const orderMenu = menu("Urutkan", order, sort, orderBy);
  const chooseData =
    mod === 0
      ? menu("Skenario", collections, sc, (i) => {
          scenario(i);
          wipe();
        })
      : mod === 1
        ? menu("Stasiun", stations, st, (i) => {
            station(i);
            wipe();
          })
        : menu("Sumber data", sources, source, sourceTo);
  const compareText =
    selected.length === 2 && mod !== 2
      ? compare(selected[0], selected[1], unit)
      : "";
  const table = (
    <div className="ledger">
      <div className="columns">
        <span>
          {index === 2 ? "Sampel" : "Kategori"}
          {index === 2 && (
            <i className="count">
              {data.length}/{samples[st].length}
            </i>
          )}
        </span>
        {index !== 2 && <span>Turus</span>}
        <span>{index === 2 ? unit : "Jumlah"}</span>
      </div>
      {data.map((r) => (
        <button
          className="row"
          aria-disabled={mod === 2 || (mod === 1 && freq)}
          key={r.id}
          aria-pressed={(mod === 0 || mod === 3) && pair.includes(r.id)}
          onClick={() =>
            mod === 1 ? !freq && choose(r.id) : mod !== 2 && select(r.id)
          }
        >
          <span>
            <i className="dot" style={{ background: palette[r.id] }} />
            {r.label}
          </span>
          {index !== 2 && r.n <= 40 && <Tally n={r.n} />}
          <b>{r.n}</b>
        </button>
      ))}
      {!data.length && (
        <div className="empty">
          <NotebookPen aria-hidden="true" />
          <b>Belum ada sampel tercatat</b>
          <span>
            {mod === 1
              ? "Ukur sampel di meja, lalu tekan “Catat ke tabel”."
              : "Ukur dan catat sampel di Lab Ukur lebih dulu."}
          </span>
          {mod >= 2 && (
            <button onClick={() => go(1)}>
              <Ruler aria-hidden="true" />
              Buka Lab Ukur
            </button>
          )}
        </div>
      )}
      <div className="sum">
        Total{" "}
        <b>
          {stats.total} {unit}
        </b>
      </div>
    </div>
  );
  return (
    <main className={focus ? "focus" : "paper-grid"}>
      <header>
        {!focus && (
          <>
            <nav className="paper-bar">
              <strong>
                <ChartNoAxesCombined />
                <span>
                  DataLab 3D<em>Pengolahan Data</em>
                </span>
              </strong>
              {tabs.map((name, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={name}
                    aria-pressed={mod === i}
                    onClick={() => go(i)}
                  >
                    <Icon />
                    <span className="tab-label">{name}</span>
                  </button>
                );
              })}
            </nav>
            <div className="paper-bar">{chooseData}</div>
          </>
        )}
        <div className="paper-bar tools">
          {!focus && (
            <>
              <button onClick={() => lock(!ortho)} aria-pressed={ortho}>
                {ortho ? <Scan /> : <Camera />}
                {ortho ? "Orto" : "Orbit"}
              </button>
              {mod === 3 && (
                <button
                  title="Label nilai"
                  aria-pressed={labels}
                  onClick={() => show(!labels)}
                >
                  <Tags />
                </button>
              )}
              <button
                aria-label={high ? "High PBR" : "Seimbang"}
                title="Kualitas"
                aria-pressed={high}
                onClick={() => quality(!high)}
              >
                <Layers />
                {high ? "High PBR" : "Seimbang"}
              </button>
              <button title="Reset meja aktif" onClick={wipe}>
                <RotateCcw />
              </button>
              {document.fullscreenEnabled && (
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
              )}
              <button
                title="Buka atau tutup catatan"
                aria-pressed={open}
                onClick={() => inspect(!open)}
              >
                <PanelRight />
              </button>
            </>
          )}
          <button title="Mode fokus" onClick={() => hide(!focus)}>
            {focus ? <Eye /> : <EyeOff />}
          </button>
        </div>
      </header>
      <section className={"stage " + (open && !focus ? "hasPanel" : "")}>
        <Scene p={p} />
      </section>
      {!focus && (
        <>
          {open && (
            <aside className="sheet-wrap">
              <span aria-hidden="true" className="paper-tape" />
              <div className="notebook-sheet">
                <div className="top">
                  <small>
                    Modul {mod + 1} • {tabs[mod]}
                  </small>
                  <button title="Tutup" onClick={() => inspect(false)}>
                    <ChevronRight />
                  </button>
                </div>
                <h2>
                  {
                    [
                      "Hasil pengelompokan",
                      "Buku pengukuran",
                      "Legenda & data",
                      "Analisis data",
                    ][mod]
                  }
                </h2>
                {mod === 0 && (
                  <>
                    <p>
                      Ketuk benda di baki untuk memilahnya. Pilih dua wadah
                      untuk membandingkan.
                    </p>
                    <progress max={items.length} value={picked.length} />
                  </>
                )}
                {mod === 1 && (
                  <>
                    <p>
                      {
                        [
                          "Geser penanda ke pucuk bibit. Nol sejajar dengan tanah.",
                          "Pilih benda, lalu baca layar timbangan.",
                          "Baca bagian bawah lengkungan air sejajar mata.",
                        ][st]
                      }
                    </p>
                    <div className="reading">
                      <div>
                        <small>Sampel dipilih</small>
                        <span>{sampleLabel(st, sample)}</span>
                      </div>
                      <b>
                        {measured}
                        <span className="unit">{units[st]}</span>
                      </b>
                    </div>
                    {switches(
                      ["Data mentah", "Frekuensi"],
                      +freq,
                      (i) => {
                        summarize(!!i);
                        orderBy(0);
                      },
                      [<Rows3 key="raw" />, <ChartColumn key="freq" />],
                    )}
                  </>
                )}
                {mod === 2 && (
                  <>
                    <p>
                      {scale
                        ? (scale === 1 ? "1 gambar" : "1 keping") +
                          " = " +
                          scale +
                          " " +
                          unit
                        : "Setiap lima turus diikat satu garis miring."}
                    </p>
                    {!!remainder.length && (
                      <div className="hint">
                        {remainder.map((r) => (
                          <div key={r.id}>
                            {r.label} · {Math.floor(r.n / scale)} utuh +{" "}
                            {r.n % scale === scale / 2
                              ? "½"
                              : (r.n % scale) + "/" + scale}{" "}
                            keping
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {mod >= 2 && source === 6 && (
                  <div className="inputs">
                    {custom.map((r, j) => (
                      <div key={j}>
                        <input
                          aria-label={"Kategori " + (j + 1)}
                          maxLength={16}
                          value={r.label}
                          onChange={(e) =>
                            edit(
                              custom.map((v) =>
                                v === r ? { ...r, label: e.target.value } : v,
                              ),
                            )
                          }
                        />
                        <input
                          onFocus={(e) => e.currentTarget.select()}
                          type="number"
                          aria-label={"Nilai " + (j + 1)}
                          min={0}
                          max={100}
                          value={r.n}
                          onChange={(e) =>
                            edit(
                              custom.map((v) =>
                                v === r
                                  ? {
                                      ...r,
                                      n: Math.min(
                                        100,
                                        Math.max(
                                          0,
                                          Math.trunc(+e.target.value),
                                        ),
                                      ),
                                    }
                                  : v,
                              ),
                            )
                          }
                        />
                      </div>
                    ))}
                    <button
                      disabled={custom.length >= 8}
                      onClick={() =>
                        edit([
                          ...custom,
                          {
                            id: custom.length,
                            label: "Data " + (custom.length + 1),
                            n: 1,
                          },
                        ])
                      }
                    >
                      + Baris
                    </button>
                    <button
                      disabled={custom.length <= 2}
                      onClick={() => {
                        edit(custom.slice(0, -1));
                        pairUp([]);
                      }}
                    >
                      − Baris
                    </button>
                    <p>
                      {error
                        ? "Penyimpanan tidak tersedia."
                        : "Nilai 0–100 · Disimpan di perangkat ini."}
                    </p>
                  </div>
                )}
                {mod === 3 && data.length > 0 && (
                  <>
                    <div className="hint">
                      Tertinggi · {stats.high} ({stats.max})<br />
                      Terendah · {stats.low} ({stats.min})
                    </div>
                    <p>
                      Pilih dua batang untuk melihat selisih. Arahkan penunjuk
                      ke batang untuk membaca skala.
                    </p>
                  </>
                )}
                {table}
                {mod === 1 && !freq && (
                  <button
                    className="action"
                    disabled={!logged.length}
                    title={
                      logged.length
                        ? undefined
                        : "Catat minimal satu sampel dulu"
                    }
                    onClick={() => {
                      summarize(true);
                      orderBy(0);
                    }}
                  >
                    <span>
                      <ChartColumn aria-hidden="true" />
                      Ringkas ke frekuensi
                    </span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                )}
                {mod === 3 && (
                  <>
                    <h3>Temuanku</h3>
                    <textarea
                      maxLength={280}
                      value={note}
                      placeholder="Tulis 2–3 kalimat. Data tertinggi adalah … Selisihnya dengan …"
                      onChange={(e) =>
                        write({ ...notes, [title]: e.target.value })
                      }
                    />
                  </>
                )}
              </div>
            </aside>
          )}
          {compareText && (
            <output className={open ? "with-notes" : ""}>{compareText}</output>
          )}
          <footer className="paper-bar">
            {mod === 0 && (
              <>
                <span>
                  {picked.length} / {items.length}
                </span>
                <button
                  className="primary"
                  disabled={picked.length === items.length}
                  onClick={() => play(!auto)}
                >
                  {auto ? "Jeda" : "Pilah otomatis"}
                </button>
                {orderMenu}
                <button disabled={!picked.length} onClick={() => go(2)}>
                  Ke tabel <ChevronRight />
                </button>
              </>
            )}
            {mod === 1 && (
              <>
                <button
                  title="Sebelumnya"
                  onClick={() =>
                    choose(
                      (sample + samples[st].length - 1) % samples[st].length,
                    )
                  }
                >
                  <ChevronLeft />
                </button>
                <span>{sampleLabel(st, sample)}</span>
                <button
                  title="Berikutnya"
                  onClick={() => choose((sample + 1) % samples[st].length)}
                >
                  <ChevronRight />
                </button>
                {st === 0 && (
                  <>
                    <button onClick={() => material(!steel)}>
                      {steel ? "Besi" : "Kayu"}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={21}
                      step={0.1}
                      value={cal}
                      aria-label="Penanda tinggi"
                      onChange={(e) => slide(+e.target.value)}
                    />
                  </>
                )}
                <button
                  className="primary"
                  disabled={logged.includes(sample)}
                  onClick={logSample}
                >
                  {logged.includes(sample) ? (
                    <>
                      <Check />
                      Tercatat
                    </>
                  ) : (
                    "Catat ke tabel"
                  )}
                </button>
                {orderMenu}
                <button onClick={() => go(2)} disabled={!logged.length}>
                  Piktogram
                </button>
              </>
            )}
            {mod === 2 && (
              <>
                {switches(
                  ["Tabel", "Gambar 1:1", "1 = 2", "1 = 5", "1 = 10"],
                  [0, 1, 2, 5, 10].indexOf(scale),
                  (i) => scaleTo([0, 1, 2, 5, 10][i]),
                )}
                <button className="primary" onClick={() => go(3)}>
                  Diagram <ChevronRight />
                </button>
              </>
            )}
            {mod === 3 && (
              <>
                {switches(["Vertikal", "Horizontal"], +horizontal, (i) =>
                  rotate(!!i),
                )}
                {menu(
                  "Skala sumbu",
                  [1, 2, 5, 10, 20].map((n) => "Skala " + n),
                  [1, 2, 5, 10, 20].indexOf(axis),
                  (i) => tick([1, 2, 5, 10, 20][i]),
                )}
                {orderMenu}
                <button
                  aria-pressed={extreme}
                  onClick={() => highlight(!extreme)}
                >
                  Sorot ekstrem
                </button>
                <button
                  aria-pressed={!!pair.length}
                  onClick={() =>
                    pairUp(pair.length ? [] : [data[0]?.id, data[1]?.id])
                  }
                  disabled={data.length < 2}
                >
                  {pair.length ? "Hapus pilihan" : "Selisih"}
                </button>
                <button
                  className="primary"
                  disabled={!data.length}
                  onClick={() => download(p, note, false)}
                >
                  PNG
                </button>
                <button
                  disabled={!data.length}
                  onClick={() => download(p, note, true)}
                >
                  PDF
                </button>
              </>
            )}
          </footer>
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
