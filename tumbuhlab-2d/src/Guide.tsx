import { steps } from "./data";
export function Guide({
  plan,
  names,
  ready,
}: {
  plan: string[];
  names: string[];
  ready: boolean;
}) {
  function exportCard(print: boolean) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1600;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#fffcf2";
    c.fillRect(0, 0, 1200, 1600);
    c.fillStyle = "#235f47";
    c.fillRect(0, 0, 1200, 170);
    c.fillStyle = "white";
    c.font = "bold 68px Kalam";
    c.fillText("Panduan diriku", 80, 110);
    function list(title: string, items: string[], y: number) {
      c.fillStyle = "#235f47";
      c.font = "bold 48px Kalam";
      c.fillText(title, 80, y);
      c.fillStyle = "#292823";
      c.font = "bold 36px Nunito";
      items.forEach((item, i) =>
        c.fillText(i + 1 + ".   " + item, 90, y + 64 * (i + 1), 1020),
      );
    }
    list("Kebiasaan harianku", plan, 260);
    list("Orang yang bisa kuhubungi", names, 750);
    list("Ingat 3B", steps, 1180);
    c.font = "bold 30px Nunito";
    c.fillText(
      "Jika belum dibantu, ceritakan lagi kepada orang dewasa lain.",
      80,
      1500,
    );
    const url = canvas.toDataURL();
    if (print) {
      const img = new Image();
      img.id = "print";
      img.onload = () => {
        window.print();
        img.remove();
      };
      img.src = url;
      document.body.append(img);
    } else {
      const link = document.createElement("a");
      link.download = "Panduan-diriku.png";
      link.href = url;
      link.click();
    }
  }
  return (
    <>
      {!ready && (
        <p>
          Lengkapi 4–6 kebiasaan dan 3–5 orang berbeda untuk mencetak kartu.
        </p>
      )}
      <div className="choices">
        <button disabled={!ready} onClick={() => exportCard(false)}>
          Unduh PNG
        </button>
        <button disabled={!ready} onClick={() => exportCard(true)}>
          Cetak / PDF
        </button>
      </div>
    </>
  );
}
