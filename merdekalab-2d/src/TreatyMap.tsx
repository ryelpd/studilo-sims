import { useId, useState } from "react";
import { Compass, MoveRight, RotateCcw } from "lucide-react";
import { treaties } from "./history";
import land from "./islands.json";
import "./diplomacy.css";

// Schematic boundaries. Roem–Royen changes the seat of government, not this outline.
const boundary =
  "M37 30 L90 51 91 104 141 140 163 204 245 245 255 209 213 163 200 114 149 96 133 50 79 42 Z M298 245 L318 273 326 300 369 312 381 281 364 250Z M393 296 L425 290 440 321 392 320 Z";
const divided = (index: number) => index === 1 || index === 2;
const focus = [
  "Sumatra, Jawa, dan Madura berwarna hijau.",
  "Wilayah RI menyempit di Sumatra dan Jawa. Panah menunjukkan arah hijrah pasukan.",
  "Batas wilayah tetap. Pemerintahan RI kembali ke Yogyakarta.",
  "Wilayah RIS berwarna hijau. Daerah bergaris miring menandai Irian Barat yang statusnya belum disepakati.",
];

function Geography({ id }: { id: string }) {
  return (
    <defs>
      <g id={id + "land"} fillRule="evenodd">
        <g id={id + "west"}>
          <path d={land.sumatra} />
          <path d={land.java} />
          <path d={land.madura} />
        </g>
        <path id={id + "rest"} d={land.rest} />
        <path id={id + "papua"} d={land.papua} />
      </g>
      <clipPath id={id + "islands"}>
        <path d={land.sumatra + land.java} />
      </clipPath>
      <clipPath id={id + "outside"}>
        <path clipRule="evenodd" d={"M0 0H500V415H0Z" + boundary} />
      </clipPath>
      <pattern
        id={id + "pending"}
        width="13"
        height="13"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(36)"
      >
        <rect width="13" height="13" fill="#f4d398" />
        <path d="M2 0V13" stroke="#be8139" strokeWidth="4" />
      </pattern>
      <marker
        id={id + "arrow"}
        markerWidth="6"
        markerHeight="6"
        refX="4.5"
        refY="3"
        orient="auto"
      >
        <path
          d="M.5 .5L5.5 3 .5 5.5 1.5 3Z"
          fill="#234f86"
          stroke="#fffdf4"
          strokeWidth=".48"
        />
      </marker>
    </defs>
  );
}

function Area({ id, index }: { id: string; index: number }) {
  return (
    <>
      <use href={"#" + id + "land"} fill="var(--outside)" />
      <g fill="var(--republic)">
        {divided(index) ? (
          <path d={boundary} clipPath={"url(#" + id + "islands)"} />
        ) : (
          index >= 0 && <use href={"#" + id + "west"} />
        )}
        {index === 3 && (
          <>
            <use href={"#" + id + "rest"} />
            <use href={"#" + id + "papua"} fill={"url(#" + id + "pending)"} />
          </>
        )}
      </g>
    </>
  );
}

// Keep the coastline fixed. Only the strips of land changing colour get a highlighter pass.
function MapChange({ id, from, to }: { id: string; from: number; to: number }) {
  const across = from === 3 || to === 3;
  const west = from === -1 || divided(from) !== divided(to);
  if (!across && !west) return null;
  return (
    <g className={across ? "beforeMap fullWidth" : "beforeMap"}>
      <defs>
        <clipPath id={id + "sweep"}>
          <path
            className="pencilSweep"
            d="M-18 -5L-12 40 -23 80 -15 128 -19 170 -8 205 -17 267 -9 306 -18 361 -13 420 H1100V-5Z"
          />
        </clipPath>
      </defs>
      <g clipPath={"url(#" + id + "sweep)"}>
        <Area id={id} index={from} />
        <g className="changingLand" fill="#ffcd59">
          {west && (
            <use
              href={"#" + id + "west"}
              clipPath={from < 0 ? undefined : "url(#" + id + "outside)"}
            />
          )}
          {across && <use href={"#" + id + "rest"} />}
        </g>
      </g>
    </g>
  );
}

type TagProps = {
  text: string;
  at: [number, number];
  anchor: [number, number];
  width: number;
  color?: string;
  order?: number;
};
function Tag({
  text,
  at: [x, y],
  anchor: [a, b],
  width,
  color = "#21604e",
  order = 0,
}: TagProps) {
  const delay = order * 0.45 + "s";
  return (
    <g className="paperTag" style={{ animationDelay: delay }} fill={color}>
      <path
        stroke={color}
        strokeWidth="3"
        strokeDasharray="6 4"
        d={`M${x} ${y}L${a} ${b}`}
      />
      <circle cx={a} cy={b} r="7" stroke="#fffdfa" strokeWidth="3" />
      <g transform={`translate(${x} ${y})`}>
        <rect
          x={-width / 2}
          y="-21"
          width={width}
          height="42"
          rx="9"
          stroke="#fffefa"
          strokeWidth="5"
        />
        <text
          y="8"
          textAnchor="middle"
          fill="white"
          fontSize="24"
          fontWeight="800"
        >
          {text}
        </text>
      </g>
    </g>
  );
}

function Migration({ id }: { id: string }) {
  return (
    <g className="migration" fill="none" strokeLinecap="round">
      {["M256 274 Q289 211 332 277", "M426 303 Q403 368 361 298"].map((d) => (
        <g key={d}>
          <path d={d} stroke="#fffdf6" strokeWidth="12" />
          <path
            d={d}
            stroke="#234f86"
            strokeWidth="6"
            strokeDasharray="9 11"
            markerEnd={"url(#" + id + "arrow)"}
          />
        </g>
      ))}
    </g>
  );
}

function Government() {
  return (
    <>
      <g transform="translate(347 296)">
        <circle
          className="cityPulse"
          r="27"
          stroke="#ba3926"
          strokeWidth="5"
          fill="none"
        />
        <g className="capitalFlag">
          <path
            d="M0 0V-79"
            stroke="white"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d="M0 0V-79"
            stroke="#704830"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M2-74C24-89 38-58 66-73V-32C38-17 24-48 2-33Z"
            fill="#fffefa"
            stroke="white"
            strokeWidth="6"
          />
          <path
            d="M2-74C24-89 38-58 66-73V-53C38-38 24-69 2-54Z"
            fill="#cd3629"
          />
        </g>
        <circle r="15" fill="#ffc946" stroke="white" strokeWidth="4" />
      </g>
      <Tag
        text="Yogyakarta"
        at={[360, 370]}
        anchor={[347, 296]}
        width={165}
        color="#a63125"
      />
    </>
  );
}

function Details({ index, id }: { index: number; id: string }) {
  return (
    <>
      {index === 0 && (
        <>
          <Tag text="Sumatra" at={[91, 203]} anchor={[152, 129]} width={136} />
          <Tag
            text="Jawa"
            at={[285, 365]}
            anchor={[318, 284]}
            width={94}
            order={1}
          />
          <Tag
            text="Madura"
            at={[479, 244]}
            anchor={[408, 281]}
            width={126}
            order={2}
          />
        </>
      )}
      {index === 1 && (
        <>
          <Tag
            text="Garis van Mook"
            at={[278, 47]}
            anchor={[144, 94]}
            width={215}
            color="#9a382c"
          />
          <Migration id={id} />
        </>
      )}
      {index === 2 && <Government />}
      {index === 3 && (
        <Tag
          text="Irian Barat"
          at={[821, 362]}
          anchor={[906, 242]}
          width={172}
          color="#91501b"
        />
      )}
    </>
  );
}

function Legend({ index }: { index: number }) {
  return (
    <div className="treatyLegend">
      <span>
        <i className="riSwatch" />
        {index === 3 ? "Wilayah RIS" : "Wilayah RI"}
      </span>
      <span>
        <i className={index === 3 ? "pendingSwatch" : "outsideSwatch"} />
        {index === 3 ? "Belum disepakati" : "Di luar wilayah RI"}
      </span>
      {index === 1 && (
        <span>
          <MoveRight aria-hidden="true" /> Hijrah pasukan
        </span>
      )}
      {index === 2 && (
        <span>
          <i className="citySwatch" />
          Pusat pemerintahan
        </span>
      )}
    </div>
  );
}

function TreatyMap({
  index,
  from,
  play,
  legend,
}: {
  index: number;
  from: number;
  play: boolean;
  legend: boolean;
}) {
  const id = "treaty" + useId().replace(/[^a-z0-9]/gi, "");
  const sameBorder = divided(from) && divided(index);
  return (
    <div className="atlas treatyMap">
      <div className="mapArea">
        <Compass className="compass" aria-hidden="true" />
        <svg
          className={
            "coast" +
            (play ? " playChange" : "") +
            (sameBorder ? " sameBorder" : "")
          }
          viewBox="0 0 1000 415"
          strokeLinejoin="round"
          role="img"
          aria-label={"Peta " + treaties[index].name + ". " + focus[index]}
        >
          <Geography id={id} />
          <use
            href={"#" + id + "land"}
            stroke="#7f8974"
            fill="#7f8974"
            strokeWidth="8"
            opacity=".28"
            y="4"
          />
          <use
            href={"#" + id + "land"}
            stroke="#fffef7"
            strokeWidth="8"
            fill="#fffef7"
          />
          <Area id={id} index={index} />
          {play && <MapChange id={id} from={from} to={index} />}
          <use
            href={"#" + id + "land"}
            fill="none"
            stroke="#486451"
            strokeOpacity=".82"
            strokeWidth="1.25"
          />
          {divided(index) && (
            <g clipPath={"url(#" + id + "islands)"} fill="none">
              <path d={boundary} stroke="#fff4d9" strokeWidth="8" />
              <path
                className="vanMook"
                d={boundary}
                stroke="#ac3426"
                strokeWidth="5"
                strokeDasharray="10 6"
              />
            </g>
          )}
          <g className="geoNames" textAnchor="middle">
            {index !== 0 && (
              <text x="95" y="177">
                Sumatra
              </text>
            )}
            {index !== 0 && (
              <text x="284" y="331">
                Jawa
              </text>
            )}
            <text x="412" y="143">
              Kalimantan
            </text>
            <text x="594" y="181">
              Sulawesi
            </text>
            <text x="724" y="135">
              Maluku
            </text>
            {index !== 3 && (
              <text x="884" y="230">
                Papua
              </text>
            )}
          </g>
          <Details index={index} id={id} />
        </svg>
      </div>
      {legend && <Legend index={index} />}
    </div>
  );
}

export default function MapCard({
  index,
  legend,
  comparison = false,
}: {
  index: number;
  legend: boolean;
  comparison?: boolean;
}) {
  // Store the source per card, so jumping backwards, swapping maps and replaying
  // all use the actual previous selection. Unrelated renders must not restart it.
  const [step, setStep] = useState({
    from: index - 1,
    to: index,
    play: !comparison,
    run: 0,
  });
  if (step.to !== index)
    setStep({ from: step.to, to: index, play: true, run: step.run + 1 });
  const v = treaties[index];
  return (
    <div className="sheet mapCard">
      <div className="mapTitle">
        <div>
          <h2>{v.name}</h2>
          <small>{v.date}</small>
        </div>
        <button
          className="replayMap"
          title="Ulangi animasi"
          aria-label={"Ulangi animasi " + v.name}
          onClick={() => setStep({ ...step, play: true, run: step.run + 1 })}
        >
          <RotateCcw aria-hidden="true" />
          <span>Ulangi animasi</span>
        </button>
      </div>
      <TreatyMap
        key={step.run}
        index={index}
        from={step.from}
        play={step.play}
        legend={legend}
      />
      <div className="mapKey" aria-live="polite" aria-atomic="true">
        <span>{v.key}</span>
      </div>
    </div>
  );
}
