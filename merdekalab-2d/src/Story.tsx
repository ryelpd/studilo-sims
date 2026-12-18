import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Presentation,
  Compass,
  BookOpen,
  X,
  ArrowRight,
} from "lucide-react";
const lessons = [
  [
    "Semangat belajar",
    "Para perunding mempelajari persoalan dan mendengarkan pendapat yang berbeda.",
    "Aku membaca dari berbagai sumber dan berdiskusi dengan sopan.",
    0,
  ],
  [
    "Gotong royong",
    "Pemuda dari banyak daerah bersatu untuk satu Indonesia.",
    "Aku mengajak semua teman ikut piket dan membela teman yang dirundung.",
    7,
  ],
  [
    "Cinta tanah air",
    "Para pemuda menjunjung bahasa persatuan sambil menghargai budaya daerah.",
    "Aku merawat lingkungan, mengikuti upacara dengan tertib, dan belajar kesenian daerah.",
    12,
  ],
  [
    "Jujur dan gigih",
    "Para pejuang terus berusaha meski menghadapi banyak kesulitan.",
    "Aku mengerjakan tugas sendiri, berani mengakui kesalahan, lalu mencoba lagi.",
    16,
  ],
] as const;
const steps = [
  "Makna kemerdekaan",
  "Sikap teladan",
  "Aksiku hari ini",
  "Cita-citaku",
];
const prompts = [
  "Menurutku, kemerdekaan berarti…",
  "Sikap pahlawan yang ingin kutiru…",
  "Hari ini aku bisa…",
  "Saat dewasa, aku ingin…",
];
const places = ["Kelas", "Lapangan", "Taman", "Rumah", "Sanggar"];
const stickers = [
  "Membaca",
  "Buku",
  "Teknologi",
  "Diskusi",
  "Ide",
  "Piket",
  "Kerja sama",
  "Berteman",
  "Peduli",
  "Menyiram",
  "Bendera",
  "Menanam",
  "Angklung",
  "Batik",
  "Melukis",
  "Menulis",
  "Menolong",
  "Belajar",
  "Prestasi",
  "Pesawat kertas",
];
type Piece = { src: string; x: number; y: number };
type Panel = { bg: number; caption: string; pieces: Piece[] };
type Draft = { name: string; title: string; pages: Panel[] };
const key = "merdekalab.story.v1";
const blank = (): Draft => ({
  name: "",
  title: "Caraku Mengisi Kemerdekaan",
  pages: [1, 0, 2, 4].map((bg, i) => ({
    bg,
    caption: "",
    pieces: [{ src: "kid" + [2, 1, 5, 0][i], x: 33, y: 61 }],
  })),
});
function load(): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(key) || "null");
    if (d?.pages?.length === 4) return d;
  } catch {}
  return blank();
}
const size = (s: string) => (s.startsWith("kid") ? 37 : 20);
const url = (s: string) => "./" + s + ".webp";
function adjusted(src: string, x: number, y: number) {
  const pad = size(src) / 2;
  return {
    src,
    x: Math.min(100 - pad, Math.max(pad, x)),
    y: Math.min(100 - (pad * 16) / 9, Math.max((pad * 16) / 9, y)),
  };
}
export function useStory() {
  const [draft, write] = useState(load),
    [i, open] = useState(0),
    [lesson, learn] = useState(0),
    [mode, modeTo] = useState<"values" | "edit" | "stage">("values"),
    [tool, pick] = useState(0),
    [error, report] = useState(""),
    [busy, wait] = useState(false);
  const page = draft.pages[i];
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      report("Draf belum tersimpan. Unduh PNG sebelum keluar.");
    }
  }, [draft]);
  function update(change: Partial<Panel>, n = i) {
    write((d) => ({
      ...d,
      pages: d.pages.map((p, j) => (j === n ? { ...p, ...change } : p)),
    }));
  }
  function add(src: string, n = i, x?: number, y?: number) {
    const set = draft.pages[n].pieces,
      child = src.startsWith("kid"),
      prev = set.find((v) => v.src.startsWith("kid"));
    const same = set.find((v) => v.src === src);
    const a = set.filter((p) =>
      child ? !p.src.startsWith("kid") : p.src !== src,
    );
    if (a.length >= 5) {
      report("Sudah ada empat stiker. Hapus satu untuk menggantinya.");
      return;
    }
    const index = Math.max(0, a.length - 1);
    const piece = adjusted(
      src,
      x ?? (child ? (prev?.x ?? 33) : (same?.x ?? [73, 55, 85, 18][index])),
      y ?? (child ? (prev?.y ?? 61) : (same?.y ?? [58, 23, 22, 22][index])),
    );
    update({ pieces: child ? [piece, ...a] : [...a, piece] }, n);
    open(n);
    report("");
  }
  async function save(pdf: boolean) {
    wait(true);
    try {
      const canvas = await drawBook(draft);
      const a = document.createElement("a");
      if (pdf) {
        const { PDFDocument } = await import("pdf-lib");
        const book = await PDFDocument.create();
        const paper = book.addPage([842, 595]);
        const image = await book.embedJpg(canvas.toDataURL("image/jpeg", 0.94));
        const dims = image.scaleToFit(822, 575);
        paper.drawImage(image, {
          ...dims,
          x: (842 - dims.width) / 2,
          y: (595 - dims.height) / 2,
        });
        a.href = URL.createObjectURL(
          new Blob([new Uint8Array(await book.save())], {
            type: "application/pdf",
          }),
        );
      } else a.href = canvas.toDataURL();
      a.download = "Buku-MerdekaLab." + (pdf ? "pdf" : "png");
      a.click();
      if (pdf) setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      report("Buku belum dapat dibuat. Coba lagi setelah gambar dimuat.");
    } finally {
      wait(false);
    }
  }
  return {
    draft,
    write,
    i,
    open,
    page,
    mode,
    modeTo,
    lesson,
    learn,
    update,
    add,
    tool,
    pick,
    error,
    save,
    busy,
    reset: () => {
      open(0);
      learn(0);
      modeTo("values");
      pick(0);
      report("");
    },
  };
}
type Studio = ReturnType<typeof useStory>;
function Page({ s, n }: { s: Studio; n: number }) {
  const panel = s.draft.pages[n],
    stage = s.mode === "stage";
  const moving = useRef<number | null>(null);
  return (
    <div
      className={"page " + (n === s.i ? "selected" : "")}
      onClick={() => s.open(n)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const image = e.dataTransfer.getData("text/plain"),
          rect = e.currentTarget
            .querySelector(".illustration")!
            .getBoundingClientRect();
        if (/^(kid[0-5]|st[0-9]|st1[0-9])$/.test(image))
          s.add(
            image,
            n,
            ((e.clientX - rect.left) / rect.width) * 100,
            ((e.clientY - rect.top) / rect.height) * 100,
          );
        if (/^bg[0-4]$/.test(image)) {
          s.update({ bg: +image.slice(2) }, n);
          s.open(n);
        }
      }}
    >
      <button
        className="pageTitle"
        aria-pressed={s.i === n}
        onClick={() => s.open(n)}
      >
        <b>{n + 1}</b>
        {steps[n]}
      </button>
      <div
        className="illustration"
        style={{ backgroundImage: "url(" + url("bg" + panel.bg) + ")" }}
        onPointerMove={(e) => {
          const j = moving.current;
          if (
            stage ||
            j === null ||
            !e.currentTarget.hasPointerCapture(e.pointerId)
          )
            return;
          const r = e.currentTarget.getBoundingClientRect();
          s.update(
            {
              pieces: panel.pieces.map((v, k) =>
                k === j
                  ? adjusted(
                      v.src,
                      (100 * (e.clientX - r.left)) / r.width,
                      (100 * (e.clientY - r.top)) / r.height,
                    )
                  : v,
              ),
            },
            n,
          );
        }}
        onLostPointerCapture={() => (moving.current = null)}
      >
        {panel.pieces.map(({ src, x, y }, j) => (
          <img
            key={src}
            draggable={false}
            alt={j ? stickers[+src.slice(2)] : "Tokoh cerita"}
            src={url(src)}
            style={{ left: x + "%", top: y + "%", width: size(src) + "%" }}
            onPointerDown={(e) => {
              if (stage) return;
              s.open(n);
              moving.current = j;
              e.currentTarget.parentElement!.setPointerCapture(e.pointerId);
            }}
          />
        ))}
      </div>
      <p className={!panel.caption ? "prompt" : ""}>
        {panel.caption || prompts[n]}
      </p>
    </div>
  );
}
export function StoryBoard({ s }: { s: Studio }) {
  if (s.mode === "values")
    return (
      <div className="lessonBoard">
        <h1>Dari perjuangan mereka ke aksiku</h1>
        <div className="cards">
          {lessons.map(([title, then, now, icon], j) => (
            <button
              key={title}
              onClick={() => s.learn(j)}
              aria-pressed={j === s.lesson}
            >
              <img src={url("st" + icon)} alt="" />
              <h2>{title}</h2>
              <small>Dulu</small>
              {then}
              {s.lesson === j && (
                <div className="today">
                  <small>Kini</small>
                  {now}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  if (s.mode === "stage")
    return (
      <div className="performance">
        <h1>{s.draft.title}</h1>
        {s.draft.name && <b>{s.draft.name}</b>}
        <Page s={s} n={s.i} />
      </div>
    );
  return (
    <div className="book">
      {steps.map((_, n) => (
        <Page key={n} s={s} n={n} />
      ))}
    </div>
  );
}
export function Palette({ s }: { s: Studio }) {
  const [title, , example] = lessons[s.lesson];
  if (s.mode === "values")
    return (
      <>
        <p>Pilih salah satu kartu. Sikap mana yang pernah kamu praktikkan?</p>
        <div className="memo">
          <h3>{title}</h3>
          {example}
        </div>
        <p>
          Ingat satu kejadian di rumah atau di sekolah. Siapa yang kamu bantu?
          Apa yang berubah sesudahnya?
        </p>
        <button className="red" onClick={() => s.modeTo("edit")}>
          Susun ceritaku <ArrowRight />
        </button>
      </>
    );
  const prefix = ["bg", "kid", "st"][s.tool];
  return (
    <div className="editor">
      <input
        aria-label="Judul buku"
        placeholder="Judul buku"
        maxLength={48}
        value={s.draft.title}
        onChange={(e) => s.write({ ...s.draft, title: e.target.value })}
      />
      <input
        placeholder="Nama penulis (opsional)"
        aria-label="Nama penulis"
        maxLength={28}
        value={s.draft.name}
        onChange={(e) => s.write({ ...s.draft, name: e.target.value })}
      />
      <label>
        {s.i + 1}. {steps[s.i]}
        <textarea
          maxLength={115}
          placeholder={prompts[s.i]}
          value={s.page.caption}
          onChange={(e) =>
            s.update({ caption: e.target.value.replace(/\s+/g, " ") })
          }
        />
      </label>
      <div className="counter">{s.page.caption.length}/115</div>
      <div className="switcher">
        {["Latar", "Tokoh", "Stiker"].map((a, j) => (
          <button key={a} aria-pressed={j === s.tool} onClick={() => s.pick(j)}>
            {a}
          </button>
        ))}
      </div>
      <div className={"palette " + prefix}>
        {[places, ["Bima", "Ayu", "Yos", "Nina", "Reza", "Maya"], stickers][
          s.tool
        ].map((name, j) => (
          <button
            key={name}
            draggable
            onDragStart={(e) =>
              e.dataTransfer.setData("text/plain", prefix + j)
            }
            title={name}
            aria-pressed={
              s.tool === 0
                ? s.page.bg === j
                : s.page.pieces.some((p) => p.src === prefix + j)
            }
            onClick={() => (s.tool ? s.add(prefix + j) : s.update({ bg: j }))}
          >
            <img draggable={false} alt={name} src={url(prefix + j)} />
          </button>
        ))}
      </div>
      {s.page.pieces.length > 1 && (
        <div className="remove">
          {s.page.pieces.slice(1).map((v) => (
            <button
              key={v.src}
              title={"Hapus " + stickers[+v.src.slice(2)]}
              onClick={() =>
                s.update({
                  pieces: s.page.pieces.filter((p) => p.src !== v.src),
                })
              }
            >
              <img alt="" src={url(v.src)} />
              <X />
            </button>
          ))}
        </div>
      )}
      <p className="fine">
        {s.error ||
          "Pilih atau seret gambar ke panel. Geser tokoh dan stiker untuk mengatur posisi. Draf disimpan di perangkat ini."}
      </p>
    </div>
  );
}
export function StoryDock({ s }: { s: Studio }) {
  const stage = s.mode === "stage";
  return (
    <>
      {stage ? (
        <>
          <button onClick={() => s.modeTo("edit")}>
            <X />
            Keluar
          </button>
          <button
            title="Panel sebelumnya"
            disabled={s.i === 0}
            onClick={() => s.open(s.i - 1)}
          >
            <ChevronLeft />
          </button>
          {s.i + 1} / 4
          <button
            disabled={s.i === 3}
            title="Panel selanjutnya"
            onClick={() => s.open(s.i + 1)}
          >
            <ChevronRight />
          </button>
        </>
      ) : (
        <>
          <button
            aria-pressed={s.mode === "values"}
            onClick={() => s.modeTo("values")}
          >
            <Compass />
            Dulu & kini
          </button>
          <button
            aria-pressed={s.mode === "edit"}
            onClick={() => s.modeTo("edit")}
          >
            <BookOpen />
            Studio cerita
          </button>
          {s.mode === "edit" && (
            <button
              className="red"
              onClick={() => {
                s.open(0);
                s.modeTo("stage");
              }}
            >
              <Presentation />
              Panggung
            </button>
          )}
        </>
      )}
      {s.mode !== "values" && (
        <>
          <button disabled={s.busy} onClick={() => s.save(false)}>
            <Download />
            PNG
          </button>
          <button disabled={s.busy} onClick={() => s.save(true)}>
            <Printer />
            PDF
          </button>
        </>
      )}
    </>
  );
}

async function drawBook(d: Draft) {
  await document.fonts.ready;
  const c = document.createElement("canvas");
  c.width = 2000;
  c.height = 1450;
  const ctx = c.getContext("2d")!;
  async function draw(src: string, x: number, y: number, w: number, h = w) {
    const im = new Image();
    im.src = url(src);
    await im.decode();
    ctx.drawImage(im, x, y, w, h);
  }
  ctx.fillStyle = "#fff8e9";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#9f2923";
  ctx.font = "700 58px Kalam";
  ctx.fillText(d.title || "Ceritaku", 45, 80, 1360);
  ctx.font = "800 31px Nunito";
  ctx.fillText(d.name, 1470, 74, 480);
  for (const [n, p] of d.pages.entries()) {
    const x = 45 + (n % 2) * 975,
      y = 118 + Math.floor(n / 2) * 660,
      w = 840,
      h = (w * 9) / 16;
    ctx.fillStyle = "white";
    ctx.fillRect(x, y, 935, 640);
    ctx.fillStyle = "#233632";
    ctx.font = "800 30px Nunito";
    ctx.fillText(n + 1 + ". " + steps[n], x + 48, y + 39);
    await draw("bg" + p.bg, x + 48, y + 52, w, h);
    for (const v of p.pieces) {
      const width = (w * size(v.src)) / 100;
      await draw(
        v.src,
        x + 48 + (w * v.x) / 100 - width / 2,
        y + 52 + (h * v.y) / 100 - width / 2,
        width,
      );
    }
    ctx.font = "600 24px Nunito";
    let line = "",
      top = y + 557;
    for (const ch of p.caption) {
      if (ctx.measureText(line + ch).width > w) {
        const at =
          line.lastIndexOf(" ") > line.length * 0.63
            ? line.lastIndexOf(" ")
            : -1;
        ctx.fillText(at > 0 ? line.slice(0, at) : line, x + 48, top);
        line = at > 0 ? line.slice(at + 1) : "";
        top += 32;
      }
      line += ch;
    }
    ctx.fillText(line, x + 48, top);
  }
  return c;
}
