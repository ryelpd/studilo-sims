import * as THREE from 'three';
import { FONT_STACK, cached } from './canvas';
import { DISPLAY_FONT, canvasTexture, hashString, paperGrain, roundRect } from './printed';

/**
 * Printed artwork of the race module: the two-lane race board (ticks per step,
 * start plates, chequered finish) and the printed base and back panel of the
 * two-dice bar chart. Positions are in world units relative to the board centre.
 */

export const BOARD_W = 11.8;
export const BOARD_D = 3.8;
/** x of progress 0 and of the finish line */
export const LANE_X0 = -4.8;
export const LANE_X1 = 4.8;
/** lanes sit at z = ∓LANE_Z from the board centre */
export const LANE_Z = 0.9;

export const BAR_X0 = -5;
export const BAR_STEP = 1;
export const BAR_Z = 0.15;
export const CHART_PANEL_H = 3.3;
export const BAR_BASE_H = 0.32;
export const BAR_MAX_H = 2.5;

const PAPER = '#f4edda';
const INK = '#3b2a22';

function mix(a: string, b: string, t: number) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
}

export interface LaneSpec {
  color: string;
  label: string;
  letter: string;
}

/** Laminated race board with the two lanes laid out for `steps` steps. */
export function getRaceBoardTexture(steps: number, a: LaneSpec, b: LaneSpec): THREE.CanvasTexture {
  const key = `race-board:${steps}:${a.color}:${a.label}:${b.color}:${b.label}`;
  const W = 2048;
  const H = Math.round((W * BOARD_D) / BOARD_W);
  return cached(key, () =>
    canvasTexture(W, H, (ctx) => {
      const ppu = W / BOARD_W;
      const X = (x: number) => W / 2 + x * ppu;
      const Z = (z: number) => H / 2 + z * ppu;

      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, hashString(key), 0.035);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.05 * ppu;
      roundRect(ctx, 0.07 * ppu, 0.07 * ppu, W - 0.14 * ppu, H - 0.14 * ppu, 0.2 * ppu);
      ctx.stroke();

      [a, b].forEach((lane, i) => {
        const zc = (i === 0 ? -1 : 1) * LANE_Z;
        const ym = Z(zc);

        // lane
        roundRect(ctx, X(-5.6), Z(zc - 0.72), 11.2 * ppu, 1.44 * ppu, 0.16 * ppu);
        ctx.fillStyle = mix(lane.color, PAPER, 0.84);
        ctx.fill();
        ctx.strokeStyle = lane.color;
        ctx.lineWidth = 0.045 * ppu;
        ctx.stroke();

        // path, ticks and step numbers
        ctx.save();
        ctx.setLineDash([0.12 * ppu, 0.1 * ppu]);
        ctx.strokeStyle = mix(lane.color, INK, 0.25);
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 0.022 * ppu;
        ctx.beginPath();
        ctx.moveTo(X(LANE_X0), ym);
        ctx.lineTo(X(LANE_X1), ym);
        ctx.stroke();
        ctx.restore();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let s = 0; s <= steps; s++) {
          const x = LANE_X0 + (s / steps) * (LANE_X1 - LANE_X0);
          const edge = s === 0 || s === steps;
          const len = edge ? 0.62 : steps > 15 ? 0.14 : 0.24;
          ctx.strokeStyle = 'rgba(59,42,34,0.62)';
          ctx.lineWidth = (edge ? 0.04 : 0.018) * ppu;
          ctx.beginPath();
          ctx.moveTo(X(x), ym - (len * ppu) / 2);
          ctx.lineTo(X(x), ym + (len * ppu) / 2);
          ctx.stroke();
          const showNumber = steps <= 15 ? s > 0 : s > 0 && s % 10 === 0;
          if (showNumber) {
            ctx.fillStyle = 'rgba(59,42,34,0.85)';
            ctx.font = `700 ${0.17 * ppu}px ${FONT_STACK}`;
            ctx.fillText(String(s), X(x), ym + 0.46 * ppu);
          }
        }

        // start plate
        ctx.fillStyle = lane.color;
        ctx.beginPath();
        ctx.arc(X(-5.2), ym - 0.08 * ppu, 0.33 * ppu, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 0.045 * ppu;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${0.42 * ppu}px ${DISPLAY_FONT}`;
        ctx.fillText(lane.letter, X(-5.2), ym - 0.04 * ppu);
        ctx.fillStyle = 'rgba(59,42,34,0.8)';
        ctx.font = `700 ${0.115 * ppu}px ${FONT_STACK}`;
        ctx.fillText('MULAI', X(-5.2), ym + 0.5 * ppu);

        // what this lane is waiting for
        ctx.textAlign = 'left';
        ctx.fillStyle = mix(lane.color, INK, 0.45);
        ctx.font = `700 ${0.2 * ppu}px ${FONT_STACK}`;
        ctx.fillText(lane.label, X(-4.62), ym - 0.5 * ppu, 5.6 * ppu);
        ctx.textAlign = 'center';

        // chequered finish
        const sq = 0.15;
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 2; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#1d1a18' : '#ffffff';
            ctx.fillRect(X(4.84 + c * sq), Z(zc - 0.6 + r * sq), sq * ppu + 1, sq * ppu + 1);
          }
        }
        ctx.save();
        ctx.translate(X(5.4), ym);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = 'rgba(59,42,34,0.8)';
        ctx.font = `700 ${0.15 * ppu}px ${FONT_STACK}`;
        ctx.fillText('FINISH', 0, 0);
        ctx.restore();
      });
    }),
  );
}

/** Printed top of the bar-chart base: a numbered plate in front of every bar (sums 2–12). */
export function getChartBaseTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = Math.round((W * BOARD_D) / BOARD_W);
  return cached('chart-base', () =>
    canvasTexture(W, H, (ctx) => {
      const ppu = W / BOARD_W;
      const X = (x: number) => W / 2 + x * ppu;
      const Z = (z: number) => H / 2 + z * ppu;
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, 4242, 0.035);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.05 * ppu;
      roundRect(ctx, 0.07 * ppu, 0.07 * ppu, W - 0.14 * ppu, H - 0.14 * ppu, 0.2 * ppu);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 11; i++) {
        const sum = i + 2;
        const x = BAR_X0 + i * BAR_STEP;
        const seven = sum === 7;
        const colour = seven ? '#d97706' : '#2e5797';
        // socket the bar stands in
        ctx.fillStyle = mix(colour, PAPER, 0.8);
        ctx.beginPath();
        ctx.arc(X(x), Z(BAR_Z), 0.4 * ppu, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = colour;
        ctx.lineWidth = 0.03 * ppu;
        ctx.stroke();
        // numeral plate
        ctx.fillStyle = colour;
        roundRect(ctx, X(x) - 0.31 * ppu, Z(1.28) - 0.25 * ppu, 0.62 * ppu, 0.5 * ppu, 0.12 * ppu);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${0.34 * ppu}px ${DISPLAY_FONT}`;
        ctx.fillText(String(sum), X(x), Z(1.28) + 0.01 * ppu);
      }
      ctx.fillStyle = 'rgba(59,42,34,0.8)';
      ctx.font = `700 ${0.15 * ppu}px ${FONT_STACK}`;
      ctx.fillText('JUMLAH MATA DUA DADU', X(0), Z(1.7));
    }),
  );
}

/** Back panel of the bar chart: faint grid at the heights the bars can reach. */
export function getChartPanelTexture(): THREE.CanvasTexture {
  const W = 2048;
  const panelW = BOARD_W - 0.6;
  const H = Math.round((W * CHART_PANEL_H) / panelW);
  return cached('chart-panel', () =>
    canvasTexture(W, H, (ctx) => {
      const ppu = W / panelW;
      const X = (x: number) => W / 2 + x * ppu;
      ctx.fillStyle = '#fbf6ea';
      ctx.fillRect(0, 0, W, H);
      paperGrain(ctx, W, H, 777, 0.03);
      // horizontal guides: a quarter of the tallest bar apart
      ctx.strokeStyle = 'rgba(46,87,151,0.28)';
      ctx.lineWidth = 0.014 * ppu;
      for (let k = 0; k <= 4; k++) {
        const y = H - (BAR_BASE_H + (k / 4) * BAR_MAX_H) * ppu;
        ctx.beginPath();
        ctx.moveTo(0.3 * ppu, y);
        ctx.lineTo(W - 0.3 * ppu, y);
        ctx.stroke();
      }
      ctx.setLineDash([0.08 * ppu, 0.08 * ppu]);
      for (let i = 0; i < 11; i++) {
        ctx.beginPath();
        ctx.moveTo(X(BAR_X0 + i * BAR_STEP), 0.2 * ppu);
        ctx.lineTo(X(BAR_X0 + i * BAR_STEP), H);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(59,42,34,0.75)';
      ctx.font = `700 ${0.2 * ppu}px ${DISPLAY_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Berapa kali muncul?', 0.35 * ppu, 0.18 * ppu);
    }),
  );
}
