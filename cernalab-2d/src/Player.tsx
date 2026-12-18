import { useEffect, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Repeat2,
} from "lucide-react";
import { names } from "./data";
import "./player.css";

export const chapter = 6;
const duration = chapter * 6;
const samples = ["Nasi", "Ikan", "Menu lengkap"];
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
const clock = (t: number) => "0:" + String(Math.floor(t)).padStart(2, "0");
const stage = (time: number) => Math.min(5, Math.floor(time / chapter));
export function usePlayback(enabled: boolean) {
  const [time, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1),
    [loop, repeat] = useState(false);
  const step = stage(time);
  function toggle() {
    if (time >= duration) seek(0);
    play(!playing);
  }
  function jump(i: number) {
    seek(Math.min(5, Math.max(0, i)) * chapter);
  }
  function stop() {
    play(false);
    seek(0);
  }
  useEffect(() => {
    if (!enabled || !playing) return;
    let prev = performance.now(),
      frame = 0;
    function tick(now: number) {
      const elapsed = (Math.max(0, now - prev) * speed) / 1000;
      prev = now;
      seek((t) =>
        loop ? (t + elapsed) % duration : Math.min(duration, t + elapsed),
      );
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [enabled, playing, speed, loop]);
  useEffect(() => {
    if (time >= duration) play(false);
  }, [time]);
  useEffect(() => {
    if (!enabled) return;
    function key(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target as Element).closest("input,button,summary,select,textarea")
      )
        return;
      if (e.code === "Space") toggle();
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft")
        seek((t) =>
          Math.min(
            duration,
            Math.max(0, t + (e.key === "ArrowRight" ? 1 : -1)),
          ),
        );
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [enabled, playing, time >= duration]);
  return {
    time,
    step,
    playing,
    speed,
    loop,
    seek,
    jump,
    stop,
    toggle,
    rate,
    repeat,
    play,
  };
}
type Playback = ReturnType<typeof usePlayback>;
export function Player({
  player: p,
  sample,
  select,
}: {
  player: Playback;
  sample: number;
  select: (i: number) => void;
}) {
  const [preview, setPreview] = useState<number | null>(null);
  const action = p.playing
    ? "Jeda"
    : p.time === duration
      ? "Putar ulang"
      : "Putar";
  return (
    <div className="cinema" role="group" aria-label="Pemutar alur pencernaan">
      <div className="controls">
        <div className="meals">
          {samples.map((s, i) => (
            <button
              key={s}
              aria-pressed={i === sample}
              onClick={() => {
                p.stop();
                select(i);
              }}
            >
              <img src={"./f" + [0, 5, 7][i] + ".webp"} alt="" />
              {s}
            </button>
          ))}
        </div>
        <div className="transport">
          <button
            title="Tahap sebelumnya"
            disabled={!p.step}
            onClick={() => p.jump(p.step - 1)}
          >
            <SkipBack />
          </button>
          <button
            className="start"
            aria-label={action}
            title={action + " (Spasi)"}
            onClick={p.toggle}
          >
            {p.playing ? (
              <Pause />
            ) : p.time === duration ? (
              <RotateCcw />
            ) : (
              <Play />
            )}
          </button>
          <button
            title="Tahap berikutnya"
            disabled={p.step === 5}
            onClick={() => p.jump(p.step + 1)}
          >
            <SkipForward />
          </button>
        </div>
        <div className="settings">
          <time>
            {clock(p.time)} <span>/ {clock(duration)}</span>
          </time>
          <button
            title="Kecepatan putar"
            onClick={() =>
              p.rate(speeds[(speeds.indexOf(p.speed) + 1) % speeds.length])
            }
          >
            {p.speed}×
          </button>
          <button
            aria-pressed={p.loop}
            title="Ulangi otomatis"
            onClick={() => p.repeat(!p.loop)}
          >
            <Repeat2 />
          </button>
        </div>
      </div>
      <div className="timeline">
        {names.slice(0, 6).map((s, i) => (
          <button
            key={s}
            aria-current={i === p.step ? "step" : undefined}
            onClick={() => p.jump(i)}
          >
            <span
              style={{
                background:
                  "linear-gradient(to right,#24734f " +
                  Math.max(0, Math.min(100, (p.time / chapter - i) * 100)) +
                  "%,#deded7 0)",
              }}
            />
            {s}
          </button>
        ))}
        <i style={{ left: (p.time / duration) * 100 + "%" }} />
        <input
          aria-label="Posisi pemutaran"
          aria-valuetext={clock(p.time) + " · " + names[p.step]}
          type="range"
          min="0"
          max={duration}
          step=".01"
          value={p.time}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              p.seek(
                Math.max(
                  0,
                  Math.min(
                    duration,
                    p.time + (e.key === "ArrowRight" ? 1 : -1),
                  ),
                ),
              );
            }
          }}
          onChange={(e) => p.seek(+e.target.value)}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPreview(
              Math.max(
                0,
                Math.min(duration, ((e.clientX - r.left) / r.width) * duration),
              ),
            );
          }}
          onPointerLeave={() => setPreview(null)}
          onPointerUp={() => setPreview(null)}
        />
        {preview !== null && (
          <output
            style={{
              left:
                "clamp(78px," + (preview / duration) * 100 + "%,100% - 78px)",
            }}
          >
            {clock(preview)} · {names[stage(preview)]}
          </output>
        )}
      </div>
    </div>
  );
}
export function travel(time: number, path: number[][], stops: number[]) {
  const step = stage(time);
  const delay = [0.73, 0.08, 0.62, 0.12, 0.06, 1][step];
  const t =
    step === 5
      ? 0
      : Math.min(1, Math.max(0, (time / chapter - step - delay) / (1 - delay)));
  const pos =
    stops[step] + ((stops[step + 1] ?? stops[step]) - stops[step]) * t;
  const i = Math.floor(pos),
    f = pos - i;
  const point = (j: number) => path[Math.min(path.length - 1, Math.max(0, j))];
  return [0, 1].map((k) => {
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((j) => point(j)[k]);
    return (
      b +
      0.5 *
        f *
        (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    );
  });
}
