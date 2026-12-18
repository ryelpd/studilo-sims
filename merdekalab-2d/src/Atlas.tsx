import { ArrowRight, Flag, Handshake, Landmark, Compass } from "lucide-react";
import { Tactic } from "./Tactic";
import land from "./islands.json";
import { battles, treaties, portraits } from "./history";
export const avatar = (n: number) =>
  n < 0 ? (
    <Landmark />
  ) : (
    <img src={"./hero" + n + ".webp"} alt={portraits[n]} />
  );
function BattleAtlas({
  battle,
  select,
  legend,
}: {
  battle: number;
  select: (n: number) => void;
  legend: boolean;
}) {
  return (
    <div className="atlas">
      <div className="mapArea">
        <Compass className="compass" />
        <svg
          viewBox="0 0 1000 415"
          className="coast"
          aria-label="Peta Indonesia"
          role="img"
        >
          <g
            stroke="#668075"
            strokeWidth="0.85"
            strokeLinejoin="round"
            fillRule="evenodd"
          >
            {Object.entries(land).map(([key, d]) => (
              <path key={key} d={d} fill="#98b5a1" />
            ))}
          </g>
          {[
            [125, 146, "Sumatra"],
            [449, 143, "Kalimantan"],
            [583, 171, "Sulawesi"],
            [876, 221, "Papua"],
            [704, 146, "Maluku"],
            [327, 310, "Jawa"],
          ].map(([x, y, title]) => (
            <text key={title} x={x} y={y} className="island">
              {title}
            </text>
          ))}
          {battles.map(({ geo: [lon, lat], label: [a, b] }, i) => {
            const x = (lon - 93) * 20,
              y = (7 - lat) * 20;
            return (
              <g
                key={i}
                stroke={i === battle ? "#b63124" : "#483c2b"}
                strokeWidth={i === battle ? 3 : 1.7}
              >
                <path
                  d={"M" + x + " " + y + "L" + a + " " + b}
                  strokeDasharray={i === battle ? "" : "5 4"}
                />
                <circle
                  cx={x}
                  cy={y}
                  r={i === battle ? 7 : 4}
                  fill={i === battle ? "#c42f23" : "white"}
                />
              </g>
            );
          })}
        </svg>
        {battles.map((b, i) => (
          <button
            className="pin"
            key={b.city}
            style={{
              left: b.label[0] / 10 + "%",
              top: b.label[1] / 4.15 + "%",
            }}
            onClick={() => select(i)}
            aria-pressed={battle === i}
            aria-label={b.city}
          >
            <span>{i + 1}</span>
            <b>{b.city}</b>
          </button>
        ))}
      </div>
      {legend && (
        <div className="legend">
          <span>● Lokasi peristiwa</span> Pilih nomor di peta
        </div>
      )}
    </div>
  );
}

export function BattleBoard({
  index,
  select,
  legend,
  link,
  go,
  zoom,
}: {
  index: number;
  select: (i: number) => void;
  legend: boolean;
  link: boolean;
  go: () => void;
  zoom: () => void;
}) {
  const event = battles[index];
  return (
    <div className="mapSheet sheet">
      <div className="mapTitle">
        <div>
          <small>Indonesia · 1945 – 1949</small>
          <h1>Jejak perjuangan di daerah</h1>
        </div>
        <img src="./st10.webp" alt="" />
      </div>
      <BattleAtlas battle={index} select={select} legend={legend} />
      <Tactic key={index} index={index} zoom={zoom} />
      {link && (
        <button className="bridge" onClick={go}>
          <Flag />
          {event.city}
          <i />
          <Handshake />
          {treaties[event.treaty].name}
          <ArrowRight />
        </button>
      )}
    </div>
  );
}
export function Conference({
  index,
  pick,
  chosen,
}: {
  index: number;
  pick: (i: number) => void;
  chosen: number;
}) {
  const v = treaties[index];
  return (
    <div
      className="conference"
      style={{
        backgroundImage:
          "linear-gradient(#38210f33,#38210f99),url(./" + v.bg + ".webp)",
      }}
    >
      {v.delegates.map((s, i) => (
        <div key={s}>
          <button
            className="delegate"
            aria-pressed={chosen === i}
            onClick={() => pick(i)}
          >
            {avatar(v.heroes[i])}
            <span>
              <small>{["Indonesia", "Belanda", "Penengah", "BFO"][i]}</small>
              {s}
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}
