import { useEffect, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Droplets,
  Sparkles,
  Sun,
  Moon,
  Heart,
  Music,
  CalendarDays,
  Ruler,
  Leaf,
  ShieldCheck,
  BookHeart,
  LockKeyhole,
} from "lucide-react";
import { moods, steps, food, ages } from "./data";

const portrait = (boy: number, pose: number) => 12 + boy * 8 + pose;
const action = (boy: number, pose: number) => 28 + boy * 3 + pose;

function Runner({ boy, room = false }: { boy: number; room?: boolean }) {
  return (
    <div
      role="img"
      aria-label="Berlari"
      className={room ? "visitor jog" : "dash"}
    >
      <div
        className="run-cycle"
        style={{ backgroundPositionY: boy ? "100%" : "0%" }}
      />
    </div>
  );
}

function useSequence(length: number, ms: number, auto = true) {
  const [frame, set] = useState(0);
  const [playing, run] = useState(
    () => auto && !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const end = frame === length - 1;
  useEffect(() => {
    if (!playing || end) return;
    const timer = setTimeout(() => set(frame + 1), ms);
    return () => clearTimeout(timer);
  }, [playing, frame, end, ms]);
  function jump(i: number) {
    set(i);
    run(false);
  }
  const label = end ? "Putar ulang" : playing ? "Jeda" : "Putar";
  const Icon = end ? RotateCcw : playing ? Pause : Play;
  const button = (
    <button
      className="play"
      aria-label={label}
      title={label}
      onClick={() => {
        if (end) set(0);
        run(end || !playing);
      }}
    >
      <Icon />
      {label}
    </button>
  );
  return { frame, jump, button, playing: playing && !end };
}
export function Movie({
  boy,
  kind,
  index,
}: {
  boy: number;
  kind: "social" | "protect" | "calm";
  index: number;
}) {
  const social = kind === "social",
    protect = kind === "protect",
    breathing = kind === "calm" && index === 0;
  const lines = social
    ? [
        ["Mau bermain bersama?", "Aku mau! Kita ajak yang lain juga, ya."],
        ["Aku malu karena jerawatku.", "Aku tetap senang berteman denganmu."],
        ["Aku tidak mau ikut mengejek.", "Iya, ayo kita ajak dia bermain."],
      ][index]
    : protect
      ? [
          "Tidak! Aku tidak mau.",
          "Aku cari tempat aman.",
          "Bu, aku butuh bantuan.",
        ]
      : [
          [
            "Tarik napas perlahan…",
            "Hembuskan perlahan…",
            "Aku bisa mengulanginya.",
          ],
          ["Hari ini aku merasa…", "Aku butuh…", "Aku lebih paham perasaanku."],
          [
            "Boleh dengarkan aku?",
            "Aku ingin bercerita.",
            "Aku tidak sendirian.",
          ],
        ][index];
  const { frame, jump, button, playing } = useSequence(
    lines.length,
    breathing ? 3400 : 2700,
  );
  const pose = protect
    ? action(boy, frame)
    : breathing
      ? portrait(boy, frame === 2 ? 5 : 3)
      : index === 1
        ? portrait(boy, frame === 2 ? 1 : 4)
        : frame === 0
          ? portrait(boy, 5)
          : action(boy, 2);
  const current = social ? portrait(boy, [5, 2, 1][index]) : pose;
  return (
    <div className="movie">
      <div
        className={
          "strip " + (social ? "duo " : "") + (playing ? "running" : "")
        }
      >
        {breathing && <div key={frame} className={"halo phase" + frame} />}
        {protect && frame === 1 ? (
          <Runner boy={boy} />
        ) : (
          <img
            key={current}
            className="actor"
            src={"./" + current + ".webp"}
            alt={protect ? steps[frame] : "Tokoh utama"}
          />
        )}
        <div
          key={frame}
          className={"speech " + (social && frame ? "reply" : "")}
          aria-live="polite"
        >
          {lines[frame]}
        </div>
        {social && (
          <img
            className="partner"
            key={"friend" + frame}
            src={
              "./" + portrait(1 - boy, frame ? [6, 5, 6][index] : 3) + ".webp"
            }
            alt="Teman"
          />
        )}
      </div>
      <div className="timeline">
        {button}
        {lines.map((_, i) => (
          <button key={i} aria-pressed={frame === i} onClick={() => jump(i)}>
            {protect ? ["Berani", "Berlari", "Bercerita"][i] : i + 1}
          </button>
        ))}
      </div>
      {protect && <p className="caption">{steps[frame]}</p>}
    </div>
  );
}
export function Feeling({
  boy,
  mood,
  mode,
}: {
  boy: number;
  mood: number;
  mode: number;
}) {
  return (
    <div className="feeling">
      <div className="tube" aria-label="Termometer emosi">
        <div style={{ height: (mode < 0 ? [85, 52, 68][mood] : 30) + "%" }} />
      </div>
      {mode < 0 ? (
        <div className="strip" key={mood}>
          <img
            className="actor"
            src={"./" + portrait(boy, mood) + ".webp"}
            alt={moods[mood][0]}
          />
          <div className="speech">{moods[mood][1]}</div>
        </div>
      ) : (
        <Movie key={mode} kind="calm" boy={boy} index={mode} />
      )}
    </div>
  );
}
export function Growth({
  boy,
  age,
  pin,
  grow,
}: {
  boy: number;
  age: number;
  pin: number;
  grow: (i: number) => void;
}) {
  const [playing, run] = useState(false);
  const [paused, pause] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (age < 2) grow(age + 1);
      if (age >= 1) run(false);
    }, 2100);
    return () => clearTimeout(timer);
  }, [age, playing, grow]);
  const Icon = [
    Ruler,
    Droplets,
    Leaf,
    boy ? Music : Heart,
    boy ? Moon : CalendarDays,
  ][pin];
  return (
    <>
      <div className="ruler" aria-hidden="true">
        <i style={{ bottom: [78, 90, 97][age] + "%" }} />
      </div>
      <img
        className="kid"
        key={boy * 3 + age}
        src={"./" + (boy * 3 + age) + ".webp"}
        alt={(boy ? "Anak laki-laki" : "Anak perempuan") + ", " + ages[age]}
      />
      <div className={"clue clue" + pin} key={pin + "-" + age}>
        <Icon />
      </div>
      <button
        className="growth-play"
        title={playing ? "Jeda" : "Putar pertumbuhan"}
        aria-label={playing ? "Jeda" : "Putar pertumbuhan"}
        onClick={() => {
          if (!playing && !paused) grow(0);
          pause(playing);
          run(!playing);
        }}
      >
        {playing ? <Pause /> : <Play />}
        <span>{playing ? "Jeda" : paused ? "Lanjut" : "Putar"}</span>
      </button>
    </>
  );
}
export function Room({
  boy,
  tab,
  regular,
  meal,
  hours,
  move,
}: {
  boy: number;
  tab: number;
  regular: boolean;
  meal: number[];
  hours: number;
  move: number;
}) {
  const tired = hours < 9;
  const pose =
    tab === 0
      ? portrait(boy, regular ? 6 : 2)
      : tab === 1
        ? portrait(boy, meal.length ? 5 : 1)
        : tired
          ? portrait(boy, 7)
          : move
            ? action(boy, 1)
            : portrait(boy, 3);
  const Icon =
    tab === 0
      ? regular
        ? Sparkles
        : Droplets
      : tab === 1
        ? Heart
        : tired
          ? Moon
          : Sun;
  return (
    <div className="room">
      <img className="backdrop" src={"./" + (tab + 6) + ".webp"} alt="" />
      {tab === 2 && move && !tired ? (
        <Runner boy={boy} room />
      ) : (
        <img
          key={pose}
          className="visitor"
          src={"./" + pose + ".webp"}
          alt={tab === 2 && tired ? "Mengantuk" : "Karakter di ruangan"}
        />
      )}
      <div key={"icon" + pose} className="reaction">
        <Icon />
      </div>
      {tab === 1 && (
        <div className="tray">
          {meal.map((i) => (
            <span key={i} role="img" aria-label={food[i]}>
              {["🍚", "🐟", "🥬", "🍊", "💧", "🍩", "🍟"][i]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
export function Boundary({ boy, layer }: { boy: number; layer: number }) {
  const Icon = [ShieldCheck, BookHeart, LockKeyhole][layer];
  return (
    <div className="strip boundary" key={layer}>
      <img
        className="actor"
        src={"./" + action(boy, 0) + ".webp"}
        alt="Menunjukkan batas diri"
      />
      <div className="speech">
        {["Tubuhku milikku.", "Ketuk dulu, ya!", "Dataku rahasia."][layer]}
      </div>
      <img
        className="object"
        src={"./" + (9 + layer) + ".webp"}
        alt={
          ["Pakaian renang", "Pintu kamar dan buku harian", "Ponsel dan gim"][
            layer
          ]
        }
      />
      <Icon />
    </div>
  );
}
