import { Growth, Feeling, Movie, Room, Boundary } from "./Story";
import { useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Sprout,
  ShieldCheck,
  NotebookPen,
  HeartPulse,
  Maximize,
  Eye,
  EyeOff,
  RotateCcw,
  ChevronRight,
  BookOpen,
  Check,
} from "lucide-react";
import {
  modules,
  tabs,
  ages,
  body,
  moods,
  calm,
  friends,
  bath,
  food,
  layers,
  cases,
  steps,
  habits,
} from "./data";
import { Guide } from "./Guide";
import "./style.css";
import "./story.css";

const icons = [Sprout, HeartPulse, ShieldCheck, NotebookPen];
function choices(
  items: readonly string[],
  selected: number | number[],
  pick: (i: number) => void,
  cls = "choices",
) {
  return (
    <div className={cls}>
      {items.map((label, i) => {
        const on =
          typeof selected === "number" ? selected === i : selected.includes(i);
        return (
          <button key={label} aria-pressed={on} onClick={() => pick(i)}>
            {on && Array.isArray(selected) && <Check size={16} />}
            {label}
          </button>
        );
      })}
    </div>
  );
}
function toggle(list: number[], i: number) {
  return list.includes(i) ? list.filter((n) => n !== i) : [...list, i];
}
const key = "tumbuhlab.guide.v1";
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "null");
    if (data && Array.isArray(data.plan) && Array.isArray(data.people))
      return data;
  } catch {}
  return { plan: [], people: ["", "", "", "", ""] };
}
function App() {
  const [mod, setMod] = useState(0),
    [tab, setTab] = useState(0),
    [boy, gender] = useState(0);
  const [open, inspect] = useState(() => innerWidth > 950),
    [focus, hide] = useState(false),
    [reset, restart] = useState(0);
  const [plan, setPlan] = useState<number[]>(() => load().plan),
    [people, setPeople] = useState<string[]>(() => load().people);
  const [notice, msg] = useState("");
  const names = people.map((n) => n.trim()).filter(Boolean);
  const ready =
    plan.length >= 4 && new Set(names.map((n) => n.toLowerCase())).size >= 3;
  const guide = { plan: plan.map((i) => habits[i]), names };
  function change(m: number, t = 0) {
    setMod(m);
    setTab(t);
    msg("");
    if (innerWidth <= 950) inspect(false);
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ plan, people }));
      msg("Tersimpan di perangkat ini.");
    } catch {
      msg("Penyimpanan tidak tersedia. Gunakan PNG atau PDF.");
    }
  }
  function clear() {
    if (!confirm("Hapus panduan di perangkat ini dan kosongkan isinya?"))
      return;
    try {
      localStorage.removeItem(key);
      setPeople(["", "", "", "", ""]);
      setPlan([]);
      msg("Panduan sudah dihapus.");
    } catch {
      msg("Penyimpanan tidak dapat diakses.");
    }
  }
  function panel(title: string, content: ReactNode) {
    return (
      !focus &&
      (open ? (
        <aside className="paper note">
          <button
            className="close"
            aria-label="Tutup catatan"
            onClick={() => inspect(false)}
          >
            <ChevronRight />
          </button>
          <small>
            MODUL {mod + 1} · {tabs[mod][tab]}
          </small>
          <h2>{title}</h2>
          <div aria-live="polite">{content}</div>
        </aside>
      ) : (
        <button className="peek bar" onClick={() => inspect(true)}>
          <BookOpen /> Catatan
        </button>
      ))
    );
  }
  return (
    <main className={focus ? "focus" : ""}>
      <header>
        {!focus && (
          <nav className="bar">
            <strong>
              <Sprout />
              TumbuhLab 2D
            </strong>
            {modules.map((label, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={label}
                  aria-pressed={mod === i}
                  onClick={() => change(i)}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </nav>
        )}
        <div className="bar tools">
          {!focus && (
            <>
              {mod !== 3 && choices(["Perempuan", "Laki-laki"], boy, gender)}
              <button
                aria-label="Atur ulang kanvas"
                title="Atur ulang kanvas"
                onClick={() => {
                  change(mod);
                  gender(0);
                  inspect(innerWidth > 950);
                  restart(reset + 1);
                }}
              >
                <RotateCcw />
              </button>
              {document.fullscreenEnabled && (
                <button
                  aria-label="Layar penuh"
                  onClick={() =>
                    document.fullscreenElement
                      ? document.exitFullscreen()
                      : document.documentElement.requestFullscreen()
                  }
                >
                  <Maximize />
                </button>
              )}
            </>
          )}
          <button
            aria-label="Mode fokus"
            aria-pressed={focus}
            onClick={() => hide(!focus)}
          >
            {focus ? <Eye /> : <EyeOff />}
          </button>
        </div>
      </header>
      <div className="workspace">
        <div className="desk">
          {mod === 3 ? (
            <section className="paper planner">
              <small>BUKU PANDUAN DIRIKU</small>
              <div className="guide-story">
                <img
                  src={
                    "./" +
                    (tab
                      ? 30 + boy * 3
                      : plan.length >= 4
                        ? 18 + boy * 8
                        : 16 + boy * 8) +
                    ".webp"
                  }
                  key={tab + "-" + plan.length}
                  alt=""
                />
                <h1>
                  {tab ? "Siapa yang bisa kuhubungi?" : "Kebiasaan pilihanku"}
                </h1>
              </div>
              {tab ? (
                <>
                  <p>
                    Tulis 3–5 orang dewasa berbeda. Gunakan sapaan seperti Ibu
                    atau Guru UKS, tanpa nomor telepon.
                  </p>
                  {people.map((value, i) => (
                    <label className="person" key={i}>
                      {i + 1}
                      <input
                        maxLength={28}
                        value={value}
                        placeholder={i < 3 ? "Orang tepercaya" : "Tambahan"}
                        onChange={(e) => {
                          msg("");
                          setPeople(
                            people.map((a, j) =>
                              j === i ? e.target.value : a,
                            ),
                          );
                        }}
                      />
                    </label>
                  ))}
                </>
              ) : (
                <>
                  <p>
                    Pilih 4–6 kebiasaan harian. Sudah dipilih {plan.length}.
                  </p>
                  {choices(
                    habits,
                    plan,
                    (i) => {
                      msg("");
                      if (plan.length < 6 || plan.includes(i))
                        setPlan(toggle(plan, i));
                      else msg("Lepas satu pilihan untuk menggantinya.");
                    },
                    "tiles",
                  )}
                </>
              )}
              <p className="hint">
                Di komputer bersama, hapus panduan setelah selesai. Tombol reset
                kanvas tidak menghapusnya.
              </p>
              <div className="choices">
                <button className="green" onClick={save}>
                  Simpan lokal
                </button>
                <button onClick={clear}>Hapus panduan</button>
              </div>
              <p role="status">{notice}</p>
              <Guide {...guide} ready={ready} />
            </section>
          ) : (
            <Lab
              key={mod + "-" + reset}
              mod={mod}
              tab={tab}
              boy={boy}
              panel={panel}
              reveal={() => {
                if (!focus) inspect(true);
              }}
            />
          )}
        </div>
        {mod === 3 &&
          panel(
            "Panduan diriku",
            <>
              <h3>Rawat diri</h3>
              {guide.plan.join(" · ") || "Pilih kebiasaanmu."}
              <h3>Lingkaran dukungan</h3>
              <div className="bubbles">
                {names.map((n, i) => (
                  <span key={i}>{n}</span>
                ))}
              </div>
              {!names.length && "Tambahkan orang tepercaya."}
              <Protocol />
            </>,
          )}
      </div>
      {!focus && (
        <footer className="bar">
          {choices(tabs[mod], tab, (i) => change(mod, i))}
        </footer>
      )}
    </main>
  );
}
function Protocol() {
  return (
    <div className="protocol">
      <h3>Ingat 3B</h3>
      {steps.map((s, i) => (
        <p key={s} style={{ animationDelay: i * 0.25 + "s" }}>
          {s}
        </p>
      ))}
      <em>
        Jika belum dibantu, ceritakan lagi kepada orang dewasa lain. Kamu tidak
        bersalah.
      </em>
    </div>
  );
}
type Props = {
  mod: number;
  tab: number;
  boy: number;
  panel: (s: string, c: ReactNode) => ReactNode;
  reveal: () => void;
};
function Lab({ mod, tab, boy, panel, reveal }: Props) {
  const [manual, changeAge] = useState(0);
  function pickAge(age: number) {
    changeAge((n) => n + 1);
    grow(age);
  }
  const [age, grow] = useState(1),
    [pin, point] = useState(0),
    [mood, feel] = useState(0),
    [mode, soothe] = useState(-1),
    [social, friend] = useState(0);
  const [wash, station] = useState(0),
    [routine, care] = useState([0, 1, 2, 3]),
    [meal, eat] = useState([0, 1, 2, 3, 4]),
    [hours, sleep] = useState(9),
    [move, play] = useState(1);
  const [layer, select] = useState(0),
    [card, read] = useState(0);
  let title = "",
    view: ReactNode,
    note: ReactNode,
    heading = "";
  if (mod === 0 && tab === 0) {
    const facts = body(!!boy);
    title = "Bagaimana tubuhku berubah?";
    heading = facts[pin][0];
    const fact = facts[pin][age + 1];
    view = (
      <>
        <div className="mirror">
          <Growth key={manual} boy={boy} age={age} pin={pin} grow={grow} />
          {facts.map(([label], i) => (
            <button
              key={i}
              className={"pin p" + i}
              aria-pressed={pin === i}
              onClick={() => {
                point(i);
                if (innerWidth > 950) reveal();
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="fact">{fact}</p>
        <input
          type="range"
          min="0"
          max="2"
          aria-label="Tahap pertumbuhan"
          aria-valuetext={ages[age]}
          value={age}
          onChange={(e) => pickAge(+e.target.value)}
        />
        {choices(ages, age, pickAge, "ages")}
      </>
    );
    note = (
      <>
        <h3>
          {age === 2 ? "Sebelumnya" : "Tahap berikutnya"} ·{" "}
          {ages[age === 2 ? 1 : age + 1]}
        </h3>
        <p>{facts[pin][age === 2 ? 2 : age + 2]}</p>
        <p className="hint">
          Setiap anak punya waktu tumbuh sendiri. Usia di sini hanya contoh.
        </p>
        <p>
          Geser penanda usia, lalu ketuk label di sekitar tubuh. Apa yang
          berubah?
        </p>
      </>
    );
  } else if (mod === 0 && tab === 1) {
    title = "Apa yang sedang kurasakan?";
    heading = "Mengapa ini terjadi?";
    view = (
      <>
        {choices(
          moods.map((m) => m[0]),
          mood,
          (i) => {
            feel(i);
            soothe(-1);
          },
        )}
        <Feeling boy={boy} mood={mood} mode={mode} />
        <h3>Coba tenangkan diri</h3>
        {choices(
          calm.map((c) => c[0]),
          mode,
          soothe,
        )}
      </>
    );
    note = (
      <>
        {moods[mood][2]}
        {mode >= 0 && <p className="hint">{calm[mode][1]}</p>}
        <p>
          Termometer menunjukkan contoh intensitas perasaan. Setiap orang bisa
          merasakan hal berbeda.
        </p>
      </>
    );
  } else if (mod === 0) {
    title = "Aku dan teman-temanku";
    heading = "Saling menghargai";
    view = (
      <>
        <Movie key={social} kind="social" boy={boy} index={social} />
        {choices(
          friends.map((f) => f[0]),
          social,
          friend,
          "bubbles",
        )}
        <p className="hint">{friends[social][1]}</p>
      </>
    );
    note =
      "Mulai senang bersama teman itu wajar. Teman yang baik mau mendengar, menghargai batasan, dan tidak memaksa.";
  } else if (mod === 1) {
    title = tabs[1][tab];
    heading = "Apa pengaruhnya?";
    let controls: ReactNode,
      result = "";
    if (!tab) {
      const regular = routine.includes(wash);
      controls = (
        <>
          {choices(
            bath.map((b) => b[0]),
            wash,
            station,
            "tiles",
          )}
          <p>{bath[wash][1]}</p>
          {choices(["Jarang merawat", "Rutin merawat"], +regular, (i) => {
            if (i !== +regular) care(toggle(routine, wash));
          })}
        </>
      );
      result = bath[wash][regular ? 3 : 2];
      note = (
        <>
          {bath.map((b, i) => (
            <p key={i}>
              <b>{b[0]}</b>
              <br />
              {routine.includes(i) ? "Rutin" : "Jarang"}
            </p>
          ))}
        </>
      );
    } else if (tab === 1) {
      controls = (
        <>
          <h3>Susun menu makanmu</h3>
          {choices(food, meal, (i) => eat(toggle(meal, i)))}
        </>
      );
      result = [
        meal.includes(0) ? "Nasi memberi energi." : "Tambahkan sumber energi.",
        meal.includes(1)
          ? "Protein membantu pertumbuhan."
          : "Coba tambah protein.",
        meal.includes(2) ? "Bayam mengandung zat besi." : "Tambahkan sayuran.",
        meal.includes(3)
          ? "Vitamin C membantu penyerapan zat besi."
          : "Buah melengkapi menu.",
        meal.includes(4)
          ? "Air membantu menjaga hidrasi kulit."
          : "Jangan lupa air putih.",
        meal.some((i) => i > 4)
          ? "Batasi gula dan minyak berlebih. Camilan saja belum memenuhi kebutuhan tubuh."
          : "",
      ].join(" ");
      note = (
        <>
          {result}
          <p>
            Minum air putih secara teratur, terutama saat panas atau banyak
            bergerak.
          </p>
        </>
      );
      result = meal.length
        ? meal.map((i) => food[i]).join(" · ")
        : "Pilih makanan untuk mengisi nampan.";
    } else {
      controls = (
        <>
          <h2>Tidur {hours} jam</h2>
          <input
            type="range"
            aria-label="Jam tidur"
            min="5"
            max="12"
            value={hours}
            onChange={(e) => sleep(+e.target.value)}
          />
          {choices(["Sedikit gerak", "Aktif bermain"], move, play)}
        </>
      );
      result =
        (hours < 9
          ? "Kurang tidur bisa membuatmu lelah, mudah kesal, dan sulit fokus."
          : "Tidur cukup mendukung suasana hati dan konsentrasi.") +
        (move
          ? " Bergerak aktif membantu menjaga kebugaran."
          : " Coba selingi duduk dengan berjalan atau bermain.");
      note =
        "Saat tidur nyenyak, tubuh melepaskan hormon pertumbuhan. Anak usia 6–12 tahun umumnya perlu 9–12 jam tidur sehari.";
    }
    view = (
      <>
        <div className="split">
          <Room
            boy={boy}
            tab={tab}
            meal={meal}
            regular={routine.includes(wash)}
            hours={hours}
            move={move}
          />
          <div>{controls}</div>
        </div>
        <p className="hint" aria-live="polite">
          {result}
        </p>
      </>
    );
  } else if (!tab) {
    title = "Lingkaran privasiku";
    heading = layers[layer][0];
    view = (
      <>
        <Boundary boy={boy} layer={layer} />
        {choices(
          layers.map((l) => l[0]),
          layer,
          select,
        )}
        <p>{layers[layer][1]}</p>
        <p className="hint">{layers[layer][2]}</p>
      </>
    );
    note = <Protocol />;
  } else {
    const c = cases[card];
    title = "Bagaimana jika…";
    heading = "Jika merasa tidak aman";
    view = (
      <>
        {choices(
          cases.map((c) => c[0]),
          card,
          read,
          "tiles cases",
        )}
        <article key={card}>
          <h2>{c[1]}</h2>
          <b>{c[3] ? "Menghargai privasi" : "Melanggar privasi"}</b>
          <span> · {c[2]}</span>
          {c[3] && <p>Jika kamu merasa tidak aman, coba 3B.</p>}
          <Movie kind="protect" index={card} boy={boy} />
        </article>
      </>
    );
    note = (
      <>
        {" "}
        <Protocol />
        <p>
          Kamu boleh langsung mencari bantuan tanpa harus menghadapi orang itu.
          Jangan simpan rahasia yang membuatmu takut.
        </p>
      </>
    );
  }
  return (
    <>
      <section className="paper lab" key={tab}>
        <small>
          MODUL {mod + 1} · {modules[mod]}
        </small>
        <h1>{title}</h1>
        {view}
      </section>
      {panel(heading, note)}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
