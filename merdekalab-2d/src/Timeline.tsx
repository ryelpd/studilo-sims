import { useState, useRef, useLayoutEffect, type CSSProperties } from "react";
import {
  MapPin,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ScrollText,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import { eras } from "./history";
import { avatar } from "./Atlas";

const typed = [
  "Kami bangsa Indonesia dengan ini menjatakan kemerdekaan Indonesia.",
  "Hal² jang mengenai pemindahan kekoeasaan d.l.l., diselenggarakan dengan tjara saksama dan dalam tempo jang sesingkat-singkatnja.",
  "Djakarta, hari 17 boelan 8 tahoen 05",
  "Atas nama bangsa Indonesia.",
  "Soekarno / Hatta.",
];
const concept = [
  typed[0],
  typed[1].replace("tempo ", "tempoh "),
  "Djakarta, 17-8-05",
  "Wakil² bangsa Indonesia.",
];
/* Konsep tulisan tangan di atas kertas pada era3.webp (1024×576).
   Empat sudut lembar depan (kiri atas, kanan atas, kanan bawah, kiri bawah)
   dalam piksel gambar; tulisan dipetakan ke sana dengan perspektif asli. */
const sheet = [
  [224, 388],
  [477, 359],
  [616, 551],
  [309, 586],
];
const paper = { w: 300, h: 420 };
function wrap(text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && line.length + 1 + word.length > max) {
      out.push(line);
      line = word;
    } else line = line ? line + " " + word : word;
  }
  return line ? [...out, line] : out;
}
const hand = [...wrap(concept[0], 34), ...wrap(concept[1], 34)];
/* Matriks perspektif: kotak w×h -> empat titik gambar, diskalakan k. */
function fitBox(pts: number[][], w: number, h: number, k: number) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = pts;
  const dx1 = x1 - x2,
    dx2 = x3 - x2,
    dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2,
    dy2 = y3 - y2,
    dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den,
    q = (dx1 * dy3 - dx3 * dy1) / den;
  const m = [
    (k * (x1 - x0 + g * x1)) / w,
    (k * (y1 - y0 + g * y1)) / w,
    0,
    g / w,
    (k * (x3 - x0 + q * x3)) / h,
    (k * (y3 - y0 + q * y3)) / h,
    0,
    q / h,
    0,
    0,
    1,
    0,
    k * x0,
    k * y0,
    0,
    1,
  ];
  return "matrix3d(" + m.join(",") + ")";
}
function Draft() {
  const box = useRef<HTMLDivElement>(null);
  const [k, fit] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => fit(el.clientWidth / 1024);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div className="draft" ref={box} aria-hidden="true">
      {k > 0 && (
        <div
          className="handwriting"
          style={{
            width: paper.w,
            height: paper.h,
            transform: fitBox(sheet, paper.w, paper.h, k),
          }}
        >
          <b>Proklamasi</b>
          {hand.map((line, i) => (
            <p
              key={i}
              style={
                {
                  top: 62 + i * 19 + (i > 1 ? 6 : 0),
                  "--i": i,
                } as CSSProperties
              }
            >
              {line}
            </p>
          ))}
          <p className="when" style={{ "--i": hand.length } as CSSProperties}>
            {concept[2]}
          </p>
          <p
            className="who"
            style={{ "--i": hand.length + 1 } as CSSProperties}
          >
            {concept[3]}
          </p>
        </div>
      )}
    </div>
  );
}
export function Scene({
  index,
  spot,
  pick,
  showText,
}: {
  index: number;
  spot: number;
  pick: (i: number) => void;
  showText: () => void;
}) {
  const v = eras[index];
  return (
    <div className="photo sheet">
      <div className="frame">
        <img className="scene" src={"./era" + index + ".webp"} alt={v.title} />
        <div className="sunlight" key={index} aria-hidden="true" />
        <div className="dateline">{v.date}</div>
        {index === 3 && (
          <>
            <Draft />
            <img className="flagProp" src="./st10.webp" alt="" />
          </>
        )}
        {v.spots.map(([x, y, label], i) => (
          <button
            key={i}
            title={label}
            aria-label={label}
            className="target"
            aria-pressed={spot === i}
            style={{ left: x + "%", top: y + "%" }}
            onClick={() => pick(i)}
          >
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
      <div className="caption">
        <div>
          <h1>{v.title}</h1>
          <div className="place">
            <MapPin />
            {v.place}
          </div>
        </div>
        {index === 4 ? (
          <button className="red" onClick={showText}>
            <ScrollText />
            Buka naskah
          </button>
        ) : (
          <span className="count">0{index + 1} / 05</span>
        )}
      </div>
    </div>
  );
}
export function EraNotes({
  index,
  spot,
  pick,
}: {
  index: number;
  spot: number;
  pick: (i: number) => void;
}) {
  const v = eras[index],
    p = v.spots[spot];
  return (
    <>
      <p>{v.lead}</p>
      <div className="noteList">
        {v.spots.map(([, , title], i) => (
          <button key={i} aria-pressed={i === spot} onClick={() => pick(i)}>
            <b>{i + 1}</b>
            {title}
            <ChevronRight />
          </button>
        ))}
      </div>
      <div className="memo" key={spot}>
        {p[4] !== undefined && avatar(p[4])}
        <h3>{p[2]}</h3>
        {p[3]}
      </div>
    </>
  );
}
export function TimeDock({
  index,
  choose,
  docs,
}: {
  index: number;
  choose: (i: number) => void;
  docs: () => void;
}) {
  return (
    <>
      <button
        aria-label="Sebelumnya"
        disabled={index === 0}
        onClick={() => choose(index - 1)}
      >
        <ChevronLeft />
      </button>
      <div className="rail">
        <input
          aria-label="Lini masa"
          aria-valuetext={eras[index].date}
          type="range"
          min="0"
          max="4"
          step="1"
          value={index}
          onChange={(e) => choose(+e.target.value)}
        />
        <div className="segments">
          {eras.map((v, i) => (
            <button
              key={v.short}
              aria-pressed={index === i}
              onClick={() => choose(i)}
            >
              <b>
                {
                  [
                    "1908–1928",
                    "Mar–Agu 1945",
                    "16 Agu",
                    "Malam 16–17",
                    "17 Agu",
                  ][i]
                }
              </b>
              {v.short}
            </button>
          ))}
        </div>
      </div>
      <button
        className="red"
        aria-label="Berikutnya"
        disabled={index === 4}
        onClick={() => choose(index + 1)}
      >
        <ChevronRight />
      </button>
      <button onClick={docs} className="paperAction">
        <Columns2 />
        Bandingkan naskah
      </button>
    </>
  );
}
export function Documents({ compare }: { compare: boolean }) {
  const [cut, set] = useState(50),
    [both, show] = useState(compare);
  return (
    <div className="documents">
      <div className="switcher">
        <button aria-pressed={!both} onClick={() => show(false)}>
          <BookOpen />
          Naskah ketikan
        </button>
        <button aria-pressed={both} onClick={() => show(true)}>
          <Columns2 />
          Bandingkan
        </button>
      </div>
      {both && (
        <div className="spread">
          <button onClick={() => set(100)}>Konsep tangan</button>
          <input
            type="range"
            aria-label="Geser batas kedua naskah"
            min="0"
            max="100"
            value={cut}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                set(
                  e.key === "ArrowLeft"
                    ? cut > 63
                      ? 63
                      : cut > 37
                        ? cut - 1
                        : 0
                    : cut < 37
                      ? 37
                      : cut < 63
                        ? cut + 1
                        : 100,
                );
              }
            }}
            onChange={(e) => {
              const n = +e.target.value;
              set(n < 20 ? 0 : n > 80 ? 100 : Math.min(63, Math.max(37, n)));
            }}
          />
          <button onClick={() => set(0)}>Hasil ketikan</button>
        </div>
      )}
      <div
        className={"manuscript " + (both ? "twins" : "")}
        style={{
          gridTemplateColumns: both ? cut + "% " + (100 - cut) + "%" : "100%",
        }}
      >
        {[typed, ...(both ? [concept] : [])].map((v, i) => (
          <article
            key={i}
            className={i ? "script" : ""}
            style={{
              gridColumn: i ? 1 : both ? 2 : 1,
              visibility: both && cut === (i ? 0 : 100) ? "hidden" : "visible",
            }}
          >
            <h2>PROKLAMASI</h2>
            {v.map((s, j) => (
              <p key={j}>
                {j === 1 ? (
                  <>
                    {s.split("dalam ")[0]}dalam{" "}
                    <mark>{i ? "tempoh" : "tempo"}</mark> jang
                    sesingkat-singkatnja.
                  </>
                ) : j === 2 || j === 3 ? (
                  <mark>{s}</mark>
                ) : (
                  s
                )}
              </p>
            ))}
          </article>
        ))}
        {both && <i style={{ left: cut + "%" }} />}
      </div>
      <div className="docFooter">
        <span>Transkripsi ejaan lama · 05 merujuk tahun 2605 (1945).</span>
      </div>
      {both && (
        <div className="changes">
          <span>
            tempoh <ArrowRight /> tempo
          </span>
          <span>
            Wakil² bangsa Indonesia <ArrowRight /> Atas nama bangsa Indonesia
          </span>
          <span>
            17-8-05 <ArrowRight /> hari 17 boelan 8 tahoen 05
          </span>
        </div>
      )}
    </div>
  );
}
