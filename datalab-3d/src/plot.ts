import { palette, summary, tokens, type Props } from "./data";
type Ctx = CanvasRenderingContext2D;
export function canvas(w = 1920, h = 1080) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}
export function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  size = 32,
  color = "#203747",
  align: CanvasTextAlign = "center",
  w = 1800,
) {
  c.fillStyle = color;
  c.font =
    "bold " +
    size +
    (size >= 50 && c.canvas.width === 1920
      ? "px Kalam, Arial"
      : "px Nunito, Arial");
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(s, x, y, w);
}
function line(
  c: Ctx,
  x: number,
  y: number,
  X: number,
  Y: number,
  color = "#d5dfe5",
  width = 3,
) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
export function tally(
  c: Ctx,
  n: number,
  x: number,
  y: number,
  width: number,
  h = 46,
) {
  const d = Math.min(17, width / Math.max(1, n));
  for (let i = 0; i < n; i++) {
    const xx = x + i * d;
    if (i % 5 === 4)
      line(
        c,
        xx - 4.25 * d,
        y + h / 3,
        xx - 0.65 * d,
        y - h / 3,
        "#bc573a",
        Math.min(5, d * 0.45),
      );
    else
      line(c, xx, y - h / 2, xx, y + h / 2, "#244e52", Math.min(5, d * 0.45));
  }
}
export const left = 282,
  right = 1820,
  top = 180,
  bottom = 918;
export function drawPlot(p: Props, laser = -1, flat = false) {
  const c = canvas(),
    { data, unit, mod, scale, horizontal: h, axis } = p;
  const { total, max, min } = summary(data);
  c.fillStyle = "#fffef9";
  c.fillRect(0, 0, 1920, 1080);
  for (let x = 0; x < 1920; x += 32) line(c, x, 0, x, 1080, "#e7e9e8", 1);
  for (let y = 0; y < 1080; y += 32) line(c, 0, y, 1920, y, "#e7e9e8", 1);
  line(c, 50, 0, 50, 1080, "#efc7bc", 2);
  text(c, p.title, 82, 82, 62, "#292823", "left", 1170);
  text(
    c,
    "Total  " + total + " " + unit,
    1840,
    78,
    37,
    "#1f6553",
    "right",
    590,
  );
  line(c, 70, 133, 1850, 133, "#9ab6b3");
  const bars: {
    x: number;
    y: number;
    w: number;
    h: number;
    id: number;
    glow: boolean;
  }[] = [];
  const coins: { x: number; y: number; r: number; f: number; id: number }[] =
    [];
  if (!data.length)
    text(c, "Catat sampel di Lab Ukur terlebih dahulu.", 960, 510, 46);
  else if (mod === 2) {
    const table = scale === 0;
    text(c, "Kategori", 78, 200, 34, "#4e6275", "left");
    text(
      c,
      table
        ? "Turus"
        : (scale === 1 ? "1 gambar" : "1 keping") + " = " + scale + " " + unit,
      420,
      200,
      34,
      "#4e6275",
      "left",
    );
    text(c, unit, 1740, 200, 34, "#4e6275");
    const dy = 745 / data.length;
    data.forEach(({ label, n, id }, i) => {
      const y = 242 + dy * (i + 0.5);
      line(c, 72, y - dy / 2, 1845, y - dy / 2);
      text(c, label, 78, y, 39, "#233541", "left", 310);
      text(c, String(n), 1740, y, 44);
      if (table) tally(c, n, 425, y, 1170, Math.min(62, dy * 0.63));
      else {
        const count = Math.ceil(max / scale),
          cols = Math.min(
            count,
            Math.max(20, Math.ceil(Math.sqrt((1250 * count) / dy))),
          );
        const d = Math.min(
          96,
          1220 / cols,
          (dy - 10) / Math.ceil(count / cols),
        );
        tokens(n, scale).forEach((f, j) =>
          coins.push({
            x: 414 + ((j % cols) + 0.5) * d,
            y:
              y +
              (Math.floor(j / cols) - (Math.ceil(n / scale / cols) - 1) / 2) *
                d,
            r: d * 0.435,
            f,
            id,
          }),
        );
      }
    });
  } else {
    const W = right - left,
      H = bottom - top,
      span = h ? W : H,
      goal = Math.max(1, Math.ceil(max / axis)),
      step = span / goal;
    const period = Math.max(1, Math.ceil((h ? 65 : 40) / step));
    for (let i = 0; i <= goal; i++) {
      const v = i * step;
      if (h)
        line(
          c,
          left + v,
          top,
          left + v,
          bottom,
          i ? "#d3dfe1" : "#456567",
          i ? 1.8 : 5,
        );
      else
        line(
          c,
          left,
          bottom - v,
          right,
          bottom - v,
          i ? "#d3dfe1" : "#456567",
          i ? 1.8 : 5,
        );
      if (i % period === 0)
        text(
          c,
          String(i * axis),
          h ? left + v : left - 36,
          h ? bottom + 50 : bottom - v,
          31,
          "#394f63",
          h ? "center" : "right",
        );
    }
    const band = (h ? H : W) / data.length;
    data.forEach(({ id, label, n }, i) => {
      const v = (n / axis) * step,
        t = (i + 0.5) * band,
        x = h ? left : left + t,
        y = h ? top + t : bottom;
      const w = h ? v : band * 0.58,
        b = h ? band * 0.62 : v;
      const glow =
        p.pair.includes(id) || (p.extreme && (n === max || n === min));
      bars.push({
        x: h ? x : x - w / 2,
        y: h ? y - b / 2 : y - b,
        w,
        h: b,
        id,
        glow,
      });
      text(
        c,
        label,
        h ? left - 26 : x,
        h ? y : bottom + 56,
        34,
        glow ? "#ac4716" : "#263f4e",
        h ? "right" : "center",
        h ? 236 : band * 0.94,
      );
      if (flat) {
        c.fillStyle = palette[id];
        c.fillRect(h ? x : x - w / 2, h ? y - b / 2 : y - b, w, b);
      }
      if (p.labels || flat || glow || laser === id)
        text(
          c,
          String(n),
          h ? x + v + 38 : x,
          h ? y : y - v - 26,
          34,
          "#113d45",
        );
      if (laser === id || (p.pair.length === 2 && p.pair.includes(id))) {
        c.setLineDash([13, 8]);
        line(
          c,
          h ? left + v : left,
          h ? top : bottom - v,
          h ? left + v : right,
          h ? bottom : bottom - v,
          "#d74c3c",
          4,
        );
        c.setLineDash([]);
      }
    });
    if (p.pair.length === 2) {
      const [a, b] = p.pair.map((i) => data.find((r) => r.id === i)?.n ?? 0);
      const start = (Math.min(a, b) * step) / axis,
        end = (Math.max(a, b) * step) / axis;
      const bracket = (v: number, d: number, V: number, D: number) =>
        line(
          c,
          h ? left + v : right + d,
          h ? top + d : bottom - v,
          h ? left + V : right + D,
          h ? top + D : bottom - V,
          "#a53f26",
          5,
        );
      bracket(start, h ? -14 : 42, end, h ? -14 : 42);
      for (const v of [start, end]) bracket(v, h ? -26 : 28, v, h ? -2 : 56);
      text(
        c,
        "Selisih  " +
          Math.max(a, b) +
          " − " +
          Math.min(a, b) +
          " = " +
          Math.abs(a - b) +
          " " +
          unit,
        960,
        1032,
        36,
        "#ae4623",
      );
    } else
      text(c, "Satu interval = " + axis + " " + unit, 960, 1033, 30, "#54697a");
  }
  return { c, bars, coins };
}
export function download(p: Props, note: string, pdf: boolean) {
  const out = canvas(2100, 1500);
  out.fillStyle = "white";
  out.fillRect(0, 0, 2100, 1500);
  out.drawImage(drawPlot(p, -1, true).c.canvas, 90, 60);
  text(out, "Temuanku", 120, 1200, 44, "#226253", "left");
  let y = 1270;
  for (const row of note
    .replace(/\s+/g, " ")
    .match(/.{1,94}(?:\s|$)|.{1,94}/g) || []) {
    text(out, row, 120, y, 34, "#233846", "left", 1850);
    y += 54;
  }
  const url = out.canvas.toDataURL();
  if (pdf) {
    const image = new Image();
    image.id = "print";
    image.onload = () => {
      window.print();
      image.remove();
    };
    image.src = url;
    document.body.append(image);
  } else {
    const a = document.createElement("a");
    a.href = url;
    a.download = "Laporan-DataLab.png";
    a.click();
  }
}
