import { lazy, Suspense } from "react";
import { ZoomIn } from "lucide-react";
import { battles } from "./history";
import "./tactic.css";

const BattleSketch = lazy(() => import("./BattleSketch"));

function Sketch({ index }: { index: number }) {
  return (
    <Suspense fallback={<span className="battleSketch sketchLoading" />}>
      <BattleSketch index={index} />
    </Suspense>
  );
}

export function Tactic({ index, zoom }: { index: number; zoom: () => void }) {
  const { tacticTitle: title } = battles[index];
  return (
    <div className="tactic">
      <button
        className="sketchPreview"
        onClick={zoom}
        aria-label={"Perbesar ilustrasi " + title}
        aria-haspopup="dialog"
        title="Perbesar ilustrasi"
      >
        <Sketch index={index} />
        <ZoomIn aria-hidden="true" />
      </button>
      <div>
        <small>{title}</small>
        <p>{battles[index].tactic}</p>
      </div>
    </div>
  );
}

export function TacticDetail({ index }: { index: number }) {
  const { tacticTitle: title } = battles[index];
  const event = battles[index];
  return (
    <div className="sketchDetail">
      <small>
        {event.city} · {event.date}
      </small>
      <h2>{title}</h2>
      <Sketch index={index} />
      <p>{event.tactic}</p>
    </div>
  );
}
