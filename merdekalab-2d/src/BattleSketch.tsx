import { useId } from "react";

function Village() {
  return (
    <>
      <path fill="#badfdc" d="M0 0h320v160H0z" />
      <circle cx="261" cy="37" r="23" fill="#ffdc83" />
      <path
        fill="#fff9e9"
        d="M12 33q0-9 11-9a13 13 0 0125-3q12-4 15 6 12-1 13 6zM215 44q1-7 10-7 7-21 23-6 10-3 14 7 8 0 10 6z"
      />
      <path
        fill="#79ad9b"
        d="M0 73Q30 42 52 49L91 65 130 40Q153 21 181 45L225 72Q255 64 275 54T320 53V112H0Z"
      />
      <path
        fill="#508873"
        d="M0 61q40 2 78 22 37-21 93-12l42 11 69-17 38-6v55H0Z"
      />
      <path fill="#bbcd84" d="M0 92l82-7 80 3 106-4 52 6v70H0Z" />
      <path fill="#9ab577" d="M0 114q51-19 139-6t181 4v48H0Z" />
      <path
        fill="#e0b677"
        d="M192 87q-95 6-55 28t-57 45h174q-9-28-77-48t25-25Z"
      />
      <path
        fill="#f9dfa8"
        d="M191 87q-86 9-44 29t-41 44h134q-16-28-76-47t27-26Z"
      />
      <path
        stroke="#f7e5a3"
        strokeWidth="3"
        d="M19 119h23m6 0h10m193-6h33M8 143h11m49-7h16m160 5h17M146 151h34"
      />
      <path
        fill="#688e5e"
        d="M0 120q10-12 18 2 12-7 15 8l-33 5zM320 120q-23-9-30 5-15-7-22 11l52 4z"
      />
      <g transform="translate(13 54) scale(.88)">
        <House />
      </g>
      <g transform="translate(263 60) scale(.8)">
        <House />
      </g>
      <g transform="translate(65 45) scale(.88)">
        <Palm />
      </g>
      <g transform="translate(303 33) scale(-.78 .78)">
        <Palm />
      </g>
    </>
  );
}

function House() {
  return (
    <g strokeLinejoin="round">
      <path d="M0 38l54 3 6 5H-5Z" fill="#466f57" opacity=".6" />
      <path fill="#fff3ce" d="M3 20h48v22H3z" />
      <path fill="#deb47c" d="M32 20h19v22H32Z" />
      <path fill="#b64933" d="M-3 23L10 5h31l14 18z" />
      <path fill="#e8784a" d="M-3 23L10 5h31l-9 18z" />
      <path fill="#54463e" d="M8 28h9v14H8zm14 0h6v7h-6zm16 0h7v7h-7z" />
    </g>
  );
}

function Palm() {
  return (
    <g>
      <path d="M-6 57Q0 36-2 2L1 3Q4 21 1 57Z" fill="#815b3d" />
      <path
        fill="#245e50"
        d="M0 1Q-17-9-25 11Q-10 6-4 6Q-17 10-14 24L0 6Q12 10 16 22Q20 9 6 4L25 6Q17-7 2 0Q11-13 20-11Q4-21 0 1Z"
      />
      <path fill="#408065" d="M1 4Q-4-18-21-11Q-8-7 1 4Z" />
    </g>
  );
}

function Boundary() {
  return (
    <>
      <g fill="none" strokeLinecap="round">
        <path d="M-4 130Q130 102 324 119" stroke="#fff6de" strokeWidth="11" />
        <path
          className="boundaryLine"
          d="M-4 130Q130 102 324 119"
          stroke="#bd392a"
          strokeWidth="6"
          strokeDasharray="11 11"
        />
      </g>
      {[49, 258].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i ? 82 : 89})`}>
          <path d="M-6 33h13l11 6H-5" fill="#605038" opacity=".35" />
          <rect
            x="-7"
            y="0"
            width="14"
            height="36"
            rx="2"
            fill="#fff8e9"
            stroke="#774835"
            strokeWidth="2"
          />
          <path fill="#cc4030" d="M-7 2h14v10H-7zm0 20h14v10H-7z" />
        </g>
      ))}
      <g transform="rotate(-3 160 83)">
        <g className="paperObject">
          <path d="M108 75v48m105-48v48" stroke="#fffdf1" strokeWidth="19" />
          <path d="M108 75v48m105-48v48" stroke="#795132" strokeWidth="12" />
          <rect
            x="74"
            y="26"
            width="172"
            height="70"
            rx="6"
            fill="#205a4e"
            stroke="#fffefa"
            strokeWidth="6"
          />
          <rect
            x="80"
            y="32"
            width="160"
            height="58"
            rx="2"
            fill="none"
            stroke="#efdfaf"
            strokeWidth="1.5"
          />
          <text
            x="160"
            y="51"
            fill="#fce796"
            fontSize="12"
            letterSpacing="1.25"
            fontWeight="900"
          >
            FIXED BOUNDARIES
          </text>
          <text x="160" y="78" fill="white" fontWeight="900" fontSize="22">
            MEDAN AREA
          </text>
        </g>
      </g>
    </>
  );
}

function Broadcast() {
  return (
    <>
      <g strokeLinecap="round" fill="none">
        {[0, 1, 2].map((i) => (
          <g
            key={i}
            className="radioWave"
            style={{ animationDelay: i * 0.24 + "s" }}
          >
            {["#fff9e8", "#b63328"].map((color, j) => (
              <path
                key={color}
                d={`M${78 - i * 14} ${51 - i * 9}q${-18 - i * 8} ${22 + i * 9} 0 ${44 + i * 18} M${242 + i * 14} ${51 - i * 9}q${18 + i * 8} ${22 + i * 9} 0 ${44 + i * 18}`}
                stroke={color}
                strokeWidth={j ? 5 : 10}
              />
            ))}
          </g>
        ))}
      </g>
      <g className="paperObject">
        <rect
          x="130"
          y="25"
          width="60"
          height="39"
          rx="10"
          fill="none"
          stroke="white"
          strokeWidth="13"
        />
        <rect
          x="130"
          y="25"
          width="60"
          height="39"
          rx="10"
          fill="none"
          stroke="#492e23"
          strokeWidth="7"
        />
        <rect
          x="91"
          y="44"
          width="138"
          height="90"
          rx="15"
          stroke="white"
          strokeWidth="7"
          fill="#773f2e"
        />
        <rect x="97" y="49" width="126" height="76" rx="10" fill="#c87940" />
        <rect x="105" y="57" width="65" height="60" rx="6" fill="#49352a" />
        {[65, 76, 87, 98, 109].map((y) => (
          <path
            key={y}
            d={`M109 ${y}h57`}
            stroke="#ffc980"
            strokeWidth="5"
            strokeLinecap="round"
          />
        ))}
        <rect
          x="178"
          y="58"
          width="37"
          height="25"
          rx="3"
          fill="#fff1bc"
          stroke="#603e33"
          strokeWidth="3"
        />
        <path
          d="M183 61v6m6-6v9m6-9v6m6-6v9m6-9v6"
          stroke="#714331"
          strokeWidth="2"
        />
        <path d="M193 80l4-12 4 12" fill="#b82f29" />
        <circle
          cx="197"
          cy="102"
          r="14"
          fill="#59372c"
          stroke="#ffdd8a"
          strokeWidth="3"
        />
        <path d="M197 102l6-8" stroke="#fff6e1" strokeWidth="4" />
      </g>
    </>
  );
}

function Routes({ paths }: { paths: string[] }) {
  const id = useId();
  return (
    <g>
      <defs>
        <marker
          id={id}
          markerWidth="7"
          markerHeight="7"
          refX="5"
          refY="3.5"
          orient="auto"
        >
          <path
            d="M1 1L6 3.5 1 6 2 3.5Z"
            stroke="white"
            strokeWidth=".55"
            fill="#bc3728"
          />
        </marker>
      </defs>
      {paths.map((d) => (
        <g key={d} fill="none">
          <path d={d} stroke="#fffdf5" strokeWidth="12" />
          <path
            d={d}
            className="routeLine"
            stroke="#bc3728"
            strokeWidth="7"
            strokeDasharray="13 6"
            markerEnd={`url(#${id})`}
          />
        </g>
      ))}
    </g>
  );
}

function Pincer() {
  return (
    <>
      <g className="paperObject">
        <path
          d="M104 111l37-60h44l31 60z"
          fill="#ba894c"
          stroke="white"
          strokeWidth="7"
        />
        <path d="M104 111l37-60 35 60z" fill="#ffe1a3" />
        <path d="M123 111l18-42 18 42" fill="#62523c" />
        <path
          d="M135 41l8 13 9-13m-12 10l-37 61m39-61 35 61"
          fill="none"
          stroke="#765232"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <Routes
        paths={[
          "M111 142C23 122 33 43 104 45",
          "M209 142C297 122 287 43 216 45",
        ]}
      />
    </>
  );
}

function Evacuation() {
  return (
    <>
      <g className="paperObject">
        <g className="flame">
          <path
            d="M147 87Q108 76 126 35Q129 53 141 50Q152 38 148 9Q176 21 176 51Q191 44 191 30Q214 77 179 87Z"
            stroke="white"
            strokeWidth="6"
            fill="#e75026"
          />
          <path
            d="M149 81Q132 72 146 55Q150 65 156 58Q161 52 161 38Q193 73 170 83Z"
            fill="#ffda49"
          />
        </g>
        <path
          d="M105 112V76L159 54 215 76V112Z"
          fill="#ffebbf"
          stroke="white"
          strokeWidth="6"
        />
        <path fill="#8d3726" d="M96 81L159 50 224 81Z" />
        <path
          d="M119 89h15v14h-15zm31 0h20v23h-20zm34 0h15v14h-15z"
          fill="#634336"
        />
      </g>
      <Routes paths={["M122 119Q69 121 31 91", "M198 119Q251 121 289 91"]} />
    </>
  );
}

function Margarana() {
  return (
    <>
      {[85, 235].map((x) => (
        <g key={x} transform={`translate(${x} 110)`}>
          <path d="M-15 0v-64h30V0Z" fill="#9c5835" />
          <path d="M-11 0v-21h22V0Z" fill="#482f26" />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              transform={`translate(0 ${-25 - i * 19}) scale(${1 - i * 0.16} 1)`}
              d="M-34 0Q-17-3 0-21 17-3 34 0L26 4H-26Z"
              fill="#3b3d36"
              stroke="#ffcd86"
              strokeWidth="1.6"
            />
          ))}
          <path d="M-22 0h44" stroke="#542f22" strokeWidth="6" />
        </g>
      ))}
      <g className="paperObject">
        <path
          d="M139 131V23"
          stroke="white"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M139 131V23"
          stroke="#734329"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <circle cx="139" cy="22" r="6" fill="#e2a637" />
        <g className="banner">
          <path
            d="M142 30C171 11 186 51 220 30V86C187 107 172 67 142 86Z"
            fill="#fffdf4"
            stroke="white"
            strokeWidth="6"
          />
          <path
            d="M142 30C171 11 186 51 220 30V58C187 79 172 39 142 58Z"
            fill="#d23527"
          />
        </g>
      </g>
    </>
  );
}

function SixHours() {
  return (
    <>
      <Routes
        paths={[
          "M27 28L96 60",
          "M293 28L224 60",
          "M27 133L96 101",
          "M293 133L224 101",
        ]}
      />
      <g className="paperObject">
        <circle
          cx="160"
          cy="80"
          r="53"
          fill="#23564e"
          stroke="white"
          strokeWidth="6"
        />
        <circle cx="160" cy="80" r="42" fill="#fff8df" />
        <path d="M160 38a42 42 0 010 84Z" fill="#ffcf71" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d="M160 42v7"
            stroke="#2a594e"
            strokeWidth="3"
            transform={`rotate(${i * 30} 160 80)`}
          />
        ))}
        <path
          d="M160 80V53"
          stroke="#32544c"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          className="clockHand"
          d="M160 80v21"
          stroke="#b93328"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="160" cy="80" r="5" fill="#b93328" />
      </g>
    </>
  );
}

const scenes = [
  {
    art: Boundary,
    alt: "Papan batas Medan Area di tepi jalan. Garis merah putus-putus menandai batas wilayah.",
  },
  {
    art: Broadcast,
    alt: "Gelombang suara menyebar dari radio ke rumah-rumah warga.",
  },
  {
    art: Pincer,
    alt: "Dua panah melengkung dari sisi kiri dan kanan untuk mengepung posisi lawan.",
  },
  {
    art: Evacuation,
    alt: "Dua panah menunjukkan warga bergerak menjauhi bangunan yang terbakar.",
  },
  {
    art: Margarana,
    alt: "Merah Putih berkibar di antara dua bangunan khas Bali.",
  },
  {
    art: SixHours,
    alt: "Panah dari berbagai arah menuju pusat kota. Setengah lingkaran pada jam menunjukkan selang enam jam.",
  },
];

export default function BattleSketch({ index }: { index: number }) {
  const { art: Art, alt } = scenes[index];
  const grain = useId();
  return (
    <svg
      className="battleSketch"
      viewBox="0 0 320 160"
      role="img"
      aria-label={alt}
      textAnchor="middle"
      strokeLinejoin="round"
    >
      <Village />
      <Art />
      <filter id={grain}>
        <feTurbulence
          type="fractalNoise"
          baseFrequency=".48"
          numOctaves="3"
          stitchTiles="stitch"
        />
      </filter>
      <rect width="320" height="160" opacity=".14" filter={`url(#${grain})`} />
    </svg>
  );
}
