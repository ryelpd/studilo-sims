import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Flag,
  Map,
  Handshake,
  BookOpen,
  Notebook,
  Eye,
  Maximize,
  Minimize,
  RotateCcw,
  ChevronRight,
  Columns2,
  Link2,
  MapPin,
  Info,
  X,
  ArrowRight,
  ArrowLeft,
  Layers,
  Users,
  PenTool,
} from "lucide-react";
import { battles, treaties } from "./history";
import { Scene, EraNotes, TimeDock, Documents } from "./Timeline";
import { TacticDetail } from "./Tactic";
import { BattleBoard, Conference, avatar } from "./Atlas";
import { StoryBoard, StoryDock, Palette, useStory } from "./Story";
import "../paper.css";
import "./style.css";
import "./story.css";
const MapCard = lazy(() => import("./TreatyMap"));
const tabs = [
  "Proklamasi 1945",
  "Peta Pertempuran",
  "Meja Diplomasi",
  "Isi Kemerdekaan",
];
const labels = [
  "Lorong waktu",
  "Peta perjuangan",
  "Meja diplomasi",
  "Studio cerita",
];
const icons = [Flag, Map, Handshake, BookOpen];
const sources = [
  [
    "Museum Sumpah Pemuda · Kongres Pemuda II",
    "https://muspada.kemenbud.go.id/sejarah-sumpah-pemuda/",
  ],
  [
    "BPIP · Lahirnya Pancasila",
    "https://bpip.go.id/public/buku/wp-content/uploads/2024/11/BUKU-PANCASILA-DARI-INDONESIA-UNTUK-DUNIA-E-BOOK-OK.pdf",
  ],
  [
    "Museum Perumusan Naskah Proklamasi",
    "https://repositori.kemendikdasmen.go.id/14147/1/Museum%20perumusan%20naskah%20proklamasi.pdf",
  ],
  [
    "Kemendikbud · Perjuangan dan perundingan",
    "https://emodul.kemdikbud.go.id/C-Sejarah-10/C-Sejarah-10.pdf",
  ],
  [
    "Yogyakarta dalam Lintasan Sejarah",
    "https://repositori.kemdikbud.go.id/1112/1/Yogyakarta_dalam_Lintansan_Sejarah.pdf",
  ],
  [
    "Natural Earth · Data peta skala 1:10 juta",
    "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/",
  ],
];
function App() {
  const [m, module] = useState(0),
    [era, E] = useState(0),
    [spot, S] = useState(0),
    [battle, B] = useState(0),
    [treaty, T] = useState(0),
    [other, O] = useState(1),
    [compare, C] = useState(false);
  const [delegate, selectDelegate] = useState(-1),
    [ratio, resize] = useState(50);
  const [link, L] = useState(false),
    [legend, G] = useState(true),
    [open, P] = useState(true),
    [focus, F] = useState(false),
    [full, U] = useState(false),
    [modal, D] = useState("");
  const story = useStory(),
    stage = m === 3 && story.mode === "stage",
    notes = open && !focus && !stage;
  const dialog = useRef<HTMLDialogElement>(null);
  const b = battles[battle],
    v = treaties[treaty];
  const headings = [
    [
      "Pergerakan nasional",
      "Persiapan kemerdekaan",
      "Rengasdengklok",
      "Perumusan naskah",
      "Hari Proklamasi",
    ][era],
    b.title,
    v.name === "KMB" ? "Konferensi Meja Bundar" : v.name,
    story.mode === "values" ? "Dulu dan kini" : "Buku ceritaku",
  ];
  function chooseEra(i: number) {
    E(i);
    S(0);
  }
  function chooseTreaty(i: number) {
    selectDelegate(-1);
    if (other === i) O(treaty);
    T(i);
  }
  function change(i: number) {
    module(i);
    P(true);
    F(false);
  }
  function reset() {
    if (m === 0) chooseEra(0);
    if (m === 1) B(0);
    if (m === 2) {
      T(0);
      O(1);
      C(false);
      resize(50);
      selectDelegate(-1);
    }
    if (m === 3) story.reset();
    L(false);
    G(true);
    P(true);
    F(false);
  }
  useEffect(() => {
    const update = () => U(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  useEffect(() => {
    document.querySelector(".workspace")?.scrollTo(0, 0);
  }, [m, stage, compare]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        modal ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target as HTMLElement).closest("input,textarea,select")
      )
        return;
      if (e.key === "Escape") {
        F(false);
        if (stage) story.modeTo("edit");
        return;
      }
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const offset = e.key === "ArrowRight" ? 1 : -1;
      const next = (current: number, last: number) =>
        Math.min(last, Math.max(0, current + offset));
      if (m === 0) chooseEra(next(era, 4));
      if (m === 1) B(next(battle, 5));
      if (m === 2) chooseTreaty(next(treaty, 3));
      if (stage) story.open(next(story.i, 3));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <main
      className={
        "paper-grid " +
        (focus ? "focus " : "") +
        (stage ? "stage " : "") +
        (notes ? "notes " : "") +
        "module" +
        m
      }
    >
      {!stage && (
        <header>
          {!focus && (
            <nav className="paper-bar">
              <strong>
                <Flag fill="currentColor" />
                <span>
                  MerdekaLab<em>IPAS · Kelas VI</em>
                </span>
              </strong>
              {tabs.map((s, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={s}
                    aria-pressed={m === i}
                    onClick={() => change(i)}
                  >
                    <Icon />
                    <span>{s}</span>
                  </button>
                );
              })}
            </nav>
          )}
          <div className="tools paper-bar">
            {!focus && (
              <>
                {(m === 1 || m === 2) && (
                  <>
                    <button
                      title="Legenda peta"
                      aria-pressed={legend}
                      onClick={() => G(!legend)}
                    >
                      <Layers />
                    </button>
                    <button
                      title="Hubungan perjuangan fisik dan diplomasi"
                      aria-pressed={link}
                      onClick={() => {
                        L(!link);
                        P(true);
                      }}
                    >
                      <Link2 />
                      <span>Hubungan</span>
                    </button>
                  </>
                )}
                <button
                  title="Buka atau tutup catatan"
                  aria-pressed={notes}
                  onClick={() => P(!open)}
                >
                  <Notebook />
                  <span>Catatan</span>
                </button>
                <button title="Panduan dan sumber" onClick={() => D("sources")}>
                  <Info />
                </button>
                <button title="Atur ulang tampilan" onClick={reset}>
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
                    {full ? <Minimize /> : <Maximize />}
                  </button>
                )}
              </>
            )}
            <button
              title="Mode fokus"
              aria-pressed={focus}
              onClick={() => F(!focus)}
            >
              <Eye />
              <span>{focus ? "Tampilkan menu" : "Fokus"}</span>
            </button>
          </div>
        </header>
      )}
      <section className="workspace">
        {m === 0 ? (
          <Scene
            index={era}
            spot={spot}
            pick={(i) => {
              S(i);
              P(true);
              F(false);
              requestAnimationFrame(() =>
                document
                  .querySelector(".memo")
                  ?.scrollIntoView({ block: "nearest" }),
              );
            }}
            showText={() => D("text")}
          />
        ) : m === 1 ? (
          <BattleBoard
            index={battle}
            zoom={() => D("tactic")}
            select={(i) => {
              B(i);
              P(true);
            }}
            legend={legend}
            link={link}
            go={() => {
              chooseTreaty(b.treaty);
              C(false);
              change(2);
            }}
          />
        ) : m === 2 ? (
          <Suspense fallback={<span>Memuat peta...</span>}>
            <div className="diplomacy">
              {compare ? (
                <>
                  <div className="balance">
                    <label htmlFor="ratio">Lebar peta</label>
                    <input
                      id="ratio"
                      type="range"
                      min="34"
                      max="66"
                      value={ratio}
                      onChange={(e) => resize(+e.target.value)}
                    />
                    <button title="Samakan ukuran" onClick={() => resize(50)}>
                      <Columns2 />
                    </button>
                  </div>
                  <div
                    className="comparisons"
                    style={{
                      gridTemplateColumns: ratio + "fr " + (100 - ratio) + "fr",
                    }}
                  >
                    {[treaty, other].map((value, i) => (
                      <div key={i}>
                        <select
                          aria-label={"Peta " + (i + 1)}
                          value={value}
                          onChange={(e) =>
                            i
                              ? O(+e.target.value)
                              : chooseTreaty(+e.target.value)
                          }
                        >
                          {treaties.map((t, j) => (
                            <option
                              key={j}
                              value={j}
                              disabled={j === (i ? treaty : other)}
                            >
                              {t.name}
                            </option>
                          ))}
                        </select>
                        <MapCard comparison index={value} legend={legend} />
                        <p>{treaties[value].result}</p>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <Conference
                    index={treaty}
                    chosen={delegate}
                    pick={(i) => {
                      selectDelegate(i);
                      P(true);
                      F(false);
                    }}
                  />
                  <MapCard index={treaty} legend={legend} />
                </>
              )}
              <span className="fine">
                Skema untuk belajar · Batas wilayah disederhanakan.
              </span>
            </div>
          </Suspense>
        ) : (
          <StoryBoard s={story} />
        )}
      </section>
      {notes && (
        <aside>
          <span className="paper-tape" />
          <article className="notebook-sheet" key={m + ":" + headings[m]}>
            <button
              title="Tutup catatan"
              className="close"
              onClick={() => P(false)}
            >
              <ChevronRight />
            </button>
            <small>
              Modul {m + 1} · {labels[m]}
            </small>
            <h2>{headings[m]}</h2>
            {m === 0 ? (
              <EraNotes index={era} spot={spot} pick={S} />
            ) : m === 1 ? (
              <>
                <div className="date">{b.date}</div>
                <p>{b.cause}</p>
                <div className="heroes">
                  {b.heroes.length ? (
                    b.heroes.map((avatarIndex) => (
                      <div key={avatarIndex}>{avatar(avatarIndex)}</div>
                    ))
                  ) : (
                    <Users />
                  )}
                </div>
                <h3>{b.person}</h3>
                {battle === 3 && (
                  <span className="fine">Ilustrasi Mohammad Toha</span>
                )}
                <div className="memo">
                  <h3>Maknanya</h3>
                  {b.meaning}
                </div>
                {link && (
                  <div className="connection">
                    <b>Di meja perundingan</b>
                    <p>{b.link}</p>
                    <button
                      onClick={() => {
                        C(false);
                        chooseTreaty(b.treaty);
                        change(2);
                      }}
                    >
                      {treaties[b.treaty].name}
                      <ArrowRight />
                    </button>
                  </div>
                )}
              </>
            ) : m === 2 ? (
              <>
                <div className="date">{v.date}</div>
                <div className="place">
                  <MapPin />
                  {v.place}
                </div>
                {delegate >= 0 && !compare && (
                  <div className="delegateNote">
                    <h3>{v.delegates[delegate]}</h3>
                    {
                      [
                        "Mewakili Republik Indonesia dalam pembicaraan dengan Belanda.",
                        "Mewakili pihak Belanda untuk merundingkan syarat kesepakatan.",
                        treaty === 1
                          ? "Tiga negara membantu kedua pihak menyelesaikan perselisihan."
                          : treaty === 0
                            ? "Wakil Inggris yang membantu kedua pihak mencapai kesepakatan."
                            : "Komisi PBB untuk Indonesia (UNCI) membantu kedua pihak mencari jalan keluar.",
                        "Mewakili BFO, kelompok negara bagian yang ikut membentuk RIS.",
                      ][delegate]
                    }
                  </div>
                )}
                <h3>Kesepakatan</h3>
                <p>{v.result}</p>
                <div className="memo">
                  <h3>Dampaknya</h3>
                  {v.impact}
                </div>
                {compare && (
                  <>
                    <h3>{treaties[other].name}</h3>
                    <p>{treaties[other].impact}</p>
                  </>
                )}
                {link && (
                  <div className="connection">
                    <h3>Dua jalan perjuangan</h3>
                    <p>
                      Rakyat menjaga Republik di lapangan. Para perunding
                      membawa bukti perjuangan itu untuk mencari dukungan dan
                      pengakuan dunia.
                    </p>
                    {battles.map(
                      (item, i) =>
                        item.treaty === treaty && (
                          <button
                            key={i}
                            onClick={() => {
                              B(i);
                              change(1);
                            }}
                          >
                            <ArrowLeft />
                            {item.city}
                          </button>
                        ),
                    )}
                  </div>
                )}
              </>
            ) : (
              <Palette s={story} />
            )}
          </article>
        </aside>
      )}
      {!focus && (
        <footer className={"paper-bar dock dock" + m}>
          {m === 0 ? (
            <TimeDock
              index={era}
              choose={chooseEra}
              docs={() => D("compare")}
            />
          ) : m === 1 ? (
            battles.map((v, i) => (
              <button aria-pressed={battle === i} key={i} onClick={() => B(i)}>
                <b>{i + 1}</b>
                {v.city}
              </button>
            ))
          ) : m === 2 ? (
            <>
              {treaties.map((v, i) => (
                <button
                  key={i}
                  aria-pressed={treaty === i}
                  onClick={() => chooseTreaty(i)}
                >
                  {v.name}
                </button>
              ))}
              <button
                className="paperAction"
                aria-pressed={compare}
                onClick={() => C(!compare)}
              >
                <Columns2 />
                {compare ? "Kembali ke meja" : "Bandingkan peta"}
              </button>
            </>
          ) : (
            <StoryDock s={story} />
          )}
        </footer>
      )}
      <dialog
        ref={dialog}
        aria-label={modal === "tactic" ? "Ilustrasi " + b.title : undefined}
        onClose={() => D("")}
        onClick={(e) => {
          if (e.target === e.currentTarget) D("");
        }}
      >
        <div className="dialogBody">
          <button title="Tutup" className="close" onClick={() => D("")}>
            <X />
          </button>
          {modal === "tactic" ? (
            <TacticDetail index={battle} />
          ) : modal === "sources" ? (
            <>
              <h2>Panduan penjelajah</h2>
              <p>
                Ketuk nomor pada gambar atau peta. Gunakan tombol panah kiri dan
                kanan untuk berpindah. Di Studio Cerita, ketuk stiker untuk
                menambahkannya lalu geser ke posisi pilihanmu.
              </p>
              <p>Gambar dan potret adalah ilustrasi pembelajaran.</p>
              <h3>Bacaan dan data peta</h3>
              {sources.map(([title, url]) => (
                <a key={title} href={url} target="_blank" rel="noreferrer">
                  {title} ↗
                </a>
              ))}
            </>
          ) : (
            modal && (
              <>
                <h2>
                  <PenTool /> Naskah Proklamasi
                </h2>
                <Documents compare={modal === "compare"} />
              </>
            )
          )}
        </div>
      </dialog>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
