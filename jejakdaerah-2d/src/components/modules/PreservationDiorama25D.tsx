import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Columns2, GripVertical, Pause, Play, ShieldCheck } from 'lucide-react';
import { assetUrl, PRESERVATION_SCENES } from '../../data/heritagePresets';
import type {
  PreservationMode,
  PreservationResult,
  PreservationScene,
  PreservationSceneId,
} from '../../types/heritage';

interface PreservationDiorama25DProps {
  scene: PreservationScene;
  onSelectScene: (id: PreservationSceneId) => void;
  mode: PreservationMode;
  onSelectMode: (mode: PreservationMode) => void;
  simResult: PreservationResult;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onChangeYear: (year: number) => void;
  hudHidden: boolean;
}

const VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 vUv;

uniform sampler2D uTexLapuk;     // -1.0
uniform sampler2D uTexRentan;    // -0.5
uniform sampler2D uTexAwal;      //  0.0
uniform sampler2D uTexTerawat;   // +0.5
uniform sampler2D uTexLestari;   // +1.0
uniform sampler2D uTexDepth;     // Monocular metric depth map

uniform vec2 uCoverScale;        // CSS object-cover aspect preservation
uniform float uStage;            // -1.0 .. +1.0
uniform vec2 uParallax;          // -1.0 .. +1.0 camera sway + pointer
uniform float uTime;
uniform float uCompareMode;      // 0.0 = time-lapse, 1.0 = split curtain
uniform float uSplitX;           // 0.0 .. 1.0

vec4 sampleStageColor(vec2 uv, float s) {
  if (s <= -0.5) {
    float t = clamp((s + 1.0) / 0.5, 0.0, 1.0);
    return mix(texture2D(uTexLapuk, uv), texture2D(uTexRentan, uv), t);
  } else if (s <= 0.0) {
    float t = clamp((s + 0.5) / 0.5, 0.0, 1.0);
    return mix(texture2D(uTexRentan, uv), texture2D(uTexAwal, uv), t);
  } else if (s <= 0.5) {
    float t = clamp(s / 0.5, 0.0, 1.0);
    return mix(texture2D(uTexAwal, uv), texture2D(uTexTerawat, uv), t);
  } else {
    float t = clamp((s - 0.5) / 0.5, 0.0, 1.0);
    return mix(texture2D(uTexTerawat, uv), texture2D(uTexLestari, uv), t);
  }
}

void main() {
  // Aspect-preserving object-cover UV + slight inset for 2.5D parallax margin
  vec2 baseUv = (vUv - 0.5) * uCoverScale * 0.955 + 0.5;

  // Smooth 5-tap depth read
  vec2 texel = vec2(0.0025, 0.004);
  float d = texture2D(uTexDepth, baseUv).r * 0.4
          + texture2D(uTexDepth, baseUv + vec2(texel.x, 0.0)).r * 0.15
          + texture2D(uTexDepth, baseUv - vec2(texel.x, 0.0)).r * 0.15
          + texture2D(uTexDepth, baseUv + vec2(0.0, texel.y)).r * 0.15
          + texture2D(uTexDepth, baseUv - vec2(0.0, texel.y)).r * 0.15;

  vec2 offset = uParallax * (d - 0.38) * vec2(0.024, 0.016);
  vec2 uv = clamp(baseUv + offset, 0.002, 0.998);

  float targetStage = uStage;
  if (uCompareMode > 0.5) {
    targetStage = (vUv.x < uSplitX) ? 1.0 : -1.0;
  }

  vec4 col = sampleStageColor(uv, targetStage);

  if (targetStage > 0.15) {
    float beam = sin((vUv.x * 3.2 - vUv.y * 1.8) + uTime * 0.6) * 0.5 + 0.5;
    float skyMask = (1.0 - d) * (1.0 - vUv.y * 0.7);
    col.rgb += vec3(0.05, 0.035, 0.01) * targetStage * (0.45 + 0.55 * beam) * (0.4 + 0.6 * skyMask);
  } else if (targetStage < -0.15) {
    float gloom = abs(targetStage);
    float gray = dot(col.rgb, vec3(0.299, 0.587, 0.114));
    col.rgb = mix(col.rgb, vec3(gray * 0.92, gray * 0.93, gray * 0.95), gloom * 0.2);
  }

  gl_FragColor = vec4(col.rgb, 1.0);
}
`;

const SHORT_SCENE_LABELS: Record<PreservationSceneId, string> = {
  candi: 'Candi',
  sanggar: 'Tari & Musik',
  kampung: 'Kuliner & Bahasa',
};

function computeFallbackWeights(stage: number) {
  const w = { lapuk: 0, rentan: 0, awal: 0, terawat: 0, lestari: 0 };
  if (stage <= -0.5) {
    const t = Math.max(0, Math.min(1, (stage + 1) / 0.5));
    w.lapuk = 1 - t;
    w.rentan = t;
  } else if (stage <= 0) {
    const t = Math.max(0, Math.min(1, (stage + 0.5) / 0.5));
    w.rentan = 1 - t;
    w.awal = t;
  } else if (stage <= 0.5) {
    const t = Math.max(0, Math.min(1, stage / 0.5));
    w.awal = 1 - t;
    w.terawat = t;
  } else {
    const t = Math.max(0, Math.min(1, (stage - 0.5) / 0.5));
    w.terawat = 1 - t;
    w.lestari = t;
  }
  return w;
}

export function PreservationDiorama25D({
  scene,
  onSelectScene,
  mode,
  onSelectMode,
  simResult,
  isPlaying,
  onTogglePlay,
  onChangeYear,
  hudHidden,
}: PreservationDiorama25DProps) {
  const [curtainOn, setCurtainOn] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const [webglReady, setWebglReady] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const smoothStageRef = useRef(simResult.stageValue);
  const targetStageRef = useRef(simResult.stageValue);
  const curtainRef = useRef(curtainOn);
  const splitRef = useRef(splitPct);
  const draggingCurtainRef = useRef(false);

  targetStageRef.current = simResult.stageValue;
  curtainRef.current = curtainOn;
  splitRef.current = splitPct;

  // WebGL Fullscreen 2.5D Depth-Parallax & 5-Stage Morphing Pipeline
  useEffect(() => {
    const canvas = glCanvasRef.current;
    if (!canvas) return;
    const gl = (canvas.getContext('webgl', { premultipliedAlpha: false }) ||
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) {
      setWebglReady(false);
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setWebglReady(false);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setWebglReady(false);
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const createPlaceholderTex = (unit: number, gray = 128) => {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([gray, gray, gray, 255])
      );
      return tex;
    };

    const urls = [
      { unit: 0, uniform: 'uTexLapuk', src: assetUrl(scene.lapukImage), fallback: 110 },
      { unit: 1, uniform: 'uTexRentan', src: assetUrl(scene.rentan10Image), fallback: 140 },
      { unit: 2, uniform: 'uTexAwal', src: assetUrl(scene.awalImage), fallback: 180 },
      { unit: 3, uniform: 'uTexTerawat', src: assetUrl(scene.terawatImage), fallback: 200 },
      { unit: 4, uniform: 'uTexLestari', src: assetUrl(scene.lestari30Image), fallback: 220 },
      { unit: 5, uniform: 'uTexDepth', src: assetUrl(scene.depthImage), fallback: 100 },
    ];

    let cancelled = false;
    let loadedCount = 0;
    const textures = urls.map(({ unit, uniform, fallback }) => {
      const tex = createPlaceholderTex(unit, fallback);
      const loc = gl.getUniformLocation(prog, uniform);
      gl.uniform1i(loc, unit);
      return tex;
    });

    urls.forEach(({ unit, src }, idx) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, textures[idx]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        loadedCount += 1;
        if (loadedCount >= 2) setWebglReady(true);
      };
      img.src = src;
    });

    const uCoverScale = gl.getUniformLocation(prog, 'uCoverScale');
    const uStage = gl.getUniformLocation(prog, 'uStage');
    const uParallax = gl.getUniformLocation(prog, 'uParallax');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uCompareMode = gl.getUniformLocation(prog, 'uCompareMode');
    const uSplitX = gl.getUniformLocation(prog, 'uSplitX');

    const imgAspect = 16 / 9;
    let raf = 0;
    let curPx = 0;
    let curPy = 0;

    const render = (ms: number) => {
      if (cancelled) return;
      const t = ms * 0.001;
      const w = canvas.clientWidth || window.innerWidth || 1280;
      const h = canvas.clientHeight || window.innerHeight || 720;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = Math.round(w * dpr);
      const th = Math.round(h * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
        gl.viewport(0, 0, tw, th);
      }

      const canvasAspect = w / h;
      const sx = canvasAspect < imgAspect ? canvasAspect / imgAspect : 1.0;
      const sy = canvasAspect > imgAspect ? imgAspect / canvasAspect : 1.0;

      smoothStageRef.current += (targetStageRef.current - smoothStageRef.current) * 0.1;

      const autoX = Math.sin(t * 0.72) * 0.38;
      const autoY = Math.cos(t * 0.52) * 0.24;
      const goalX = Math.max(-1, Math.min(1, autoX + pointerRef.current.x * 0.65));
      const goalY = Math.max(-1, Math.min(1, autoY + pointerRef.current.y * 0.55));
      curPx += (goalX - curPx) * 0.08;
      curPy += (goalY - curPy) * 0.08;

      gl.uniform2f(uCoverScale, sx, sy);
      gl.uniform1f(uStage, smoothStageRef.current);
      gl.uniform2f(uParallax, curPx, curPy);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uCompareMode, curtainRef.current ? 1.0 : 0.0);
      gl.uniform1f(uSplitX, splitRef.current / 100);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      textures.forEach((tex) => tex && gl.deleteTexture(tex));
      if (buf) gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [
    scene.id,
    scene.lapukImage,
    scene.rentan10Image,
    scene.awalImage,
    scene.terawatImage,
    scene.lestari30Image,
    scene.depthImage,
  ]);

  // Subtle Ambient Particles (warm lantern sparkles / culinary steam vs falling dry leaves)
  useEffect(() => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const motes = Array.from({ length: 30 }, (_, i) => ({
      x: ((i * 67 + 13) % 100) / 100,
      y: ((i * 43 + 7) % 100) / 100,
      r: 1.8 + (i % 4) * 0.8,
      speed: 0.0005 + (i % 5) * 0.0002,
      phase: i * 0.85,
    }));

    const steamPuffs = Array.from({ length: 12 }, (_, i) => ({
      anchorX: i % 2 === 0 ? 0.2 + (i % 3) * 0.03 : 0.74 + (i % 3) * 0.025,
      y: (i / 12) * 0.34,
      r: 9 + (i % 4) * 5,
      phase: i * 0.9,
    }));

    const renderFx = (ms: number) => {
      const t = ms * 0.001;
      const w = (canvas.width = canvas.clientWidth || window.innerWidth || 1280);
      const h = (canvas.height = canvas.clientHeight || window.innerHeight || 720);
      ctx.clearRect(0, 0, w, h);

      const isCurtain = curtainRef.current;
      const splitXPx = (splitRef.current / 100) * w;

      for (const m of motes) {
        const localStage = isCurtain
          ? m.x * w < splitXPx
            ? 1.0
            : -1.0
          : smoothStageRef.current;

        if (localStage >= 0.12) {
          m.y -= m.speed;
          if (m.y < -0.04) m.y = 1.04;
          const px = (m.x + Math.sin(t * 1.4 + m.phase) * 0.016) * w;
          const py = m.y * h;
          const alpha = (0.2 + 0.28 * Math.sin(t * 2.5 + m.phase)) * Math.min(1, localStage + 0.25);

          const grad = ctx.createRadialGradient(px, py, 0, px, py, m.r * 3.0);
          grad.addColorStop(0, `rgba(254, 240, 138, ${alpha})`);
          grad.addColorStop(0.5, `rgba(245, 158, 11, ${alpha * 0.5})`);
          grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, m.r * 3.0, 0, Math.PI * 2);
          ctx.fill();
        } else if (localStage <= -0.2) {
          const severity = Math.min(1, Math.abs(localStage));
          m.y += m.speed * (1.3 + severity);
          m.x += 0.0003;
          if (m.y > 1.05) m.y = -0.05;
          if (m.x > 1.05) m.x = -0.05;
          const px = (m.x + Math.sin(t * 1.7 + m.phase) * 0.018) * w;
          const py = m.y * h;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 1.4 + m.phase);
          ctx.fillStyle = `rgba(110, 92, 68, ${0.2 + severity * 0.3})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, m.r * 1.6, m.r * 0.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (scene.id === 'kampung') {
        for (const sp of steamPuffs) {
          const px = (sp.anchorX + Math.sin(t * 1.3 + sp.phase) * 0.012) * w;
          const localStage = isCurtain ? (px < splitXPx ? 1.0 : -1.0) : smoothStageRef.current;
          if (localStage < 0.2) continue;
          sp.y += 0.0013;
          if (sp.y > 0.34) sp.y = 0;
          const py = (0.68 - sp.y) * h;
          const fade = Math.sin((sp.y / 0.34) * Math.PI) * 0.2 * localStage;
          ctx.fillStyle = `rgba(255, 252, 245, ${fade})`;
          ctx.beginPath();
          ctx.arc(px, py, sp.r + sp.y * 30, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(renderFx);
    };

    raf = requestAnimationFrame(renderFx);
    return () => cancelAnimationFrame(raf);
  }, [scene.id]);

  const updateCurtainFromClientX = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(5, Math.min(95, Math.round(pct))));
  };

  const weights = computeFallbackWeights(simResult.stageValue);

  return (
    <div
      ref={containerRef}
      onPointerMove={(e) => {
        if (containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          pointerRef.current = {
            x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
            y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
          };
        }
        if (draggingCurtainRef.current) {
          updateCurtainFromClientX(e.clientX);
        }
      }}
      onPointerUp={() => {
        draggingCurtainRef.current = false;
      }}
      onPointerLeave={() => {
        draggingCurtainRef.current = false;
        pointerRef.current = { x: 0, y: 0 };
      }}
      className="no-print fixed inset-0 h-screen w-screen overflow-hidden bg-[#eae3d3]"
    >
      {/* Fallback Fullscreen Multi-Keyframe Layered Stack */}
      <div className={`absolute inset-0 ${webglReady ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        {curtainOn ? (
          <>
            <img
              src={assetUrl(scene.lapukImage)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              draggable={false}
            />
            <div
              className="absolute inset-0"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <img
                src={assetUrl(scene.lestari30Image)}
                alt=""
                className="h-full w-full object-cover"
                draggable={false}
              />
            </div>
          </>
        ) : (
          <>
            {weights.lapuk > 0.01 && (
              <img
                src={assetUrl(scene.lapukImage)}
                alt=""
                style={{ opacity: weights.lapuk }}
                className="absolute inset-0 h-full w-full object-cover"
                draggable={false}
              />
            )}
            {weights.rentan > 0.01 && (
              <img
                src={assetUrl(scene.rentan10Image)}
                alt=""
                style={{ opacity: weights.rentan }}
                className="absolute inset-0 h-full w-full object-cover"
                draggable={false}
              />
            )}
            {weights.awal > 0.01 && (
              <img
                src={assetUrl(scene.awalImage)}
                alt=""
                style={{ opacity: weights.awal }}
                className="absolute inset-0 h-full w-full object-cover"
                draggable={false}
              />
            )}
            {weights.terawat > 0.01 && (
              <img
                src={assetUrl(scene.terawatImage)}
                alt=""
                style={{ opacity: weights.terawat }}
                className="absolute inset-0 h-full w-full object-cover"
                draggable={false}
              />
            )}
            {weights.lestari > 0.01 && (
              <img
                src={assetUrl(scene.lestari30Image)}
                alt=""
                style={{ opacity: weights.lestari }}
                className="absolute inset-0 h-full w-full object-cover"
                draggable={false}
              />
            )}
          </>
        )}
      </div>

      {/* True Fullscreen WebGL 2.5D Depth-Parallax & 5-Stage Morphing Canvas */}
      <canvas
        ref={glCanvasRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${
          webglReady ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Ambient Atmosphere Canvas 2D Layer */}
      <canvas
        ref={fxCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Split Curtain Handle when Tirai Mode is ON */}
      {curtainOn && (
        <>
          <div className="pointer-events-none fixed top-18 left-4 z-20 rounded-full bg-emerald-900/85 px-3 py-1 text-[11px] font-bold text-emerald-50 shadow-md backdrop-blur-xs">
            &larr; +30 Thn Dijaga
          </div>
          <div className="pointer-events-none fixed top-18 right-4 z-20 rounded-full bg-rose-900/85 px-3 py-1 text-[11px] font-bold text-rose-50 shadow-md backdrop-blur-xs">
            +30 Thn Diabaikan &rarr;
          </div>
          <div
            style={{ left: `${splitPct}%` }}
            className="absolute top-0 bottom-0 z-20 -translate-x-1/2 flex items-center justify-center"
          >
            <div className="h-full w-0.5 bg-[#fffdf9] shadow-[0_0_12px_rgba(20,20,19,0.6)]" />
            <button
              type="button"
              aria-label="Geser Tirai Perbandingan 30 Tahun"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                draggingCurtainRef.current = true;
              }}
              onPointerMove={(e) => {
                if (draggingCurtainRef.current) updateCurtainFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                draggingCurtainRef.current = false;
              }}
              className="absolute flex h-11 w-11 items-center justify-center rounded-full border-2 border-slate-900 bg-[#fffdf9] text-slate-900 shadow-xl hover:bg-amber-100 cursor-ew-resize"
            >
              <GripVertical className="h-5 w-5" />
            </button>
          </div>
        </>
      )}

      {/* Minimalist Floating Paper Control Pill (Bottom-Center, above 4A/4B dock) */}
      {!hudHidden && (
        <div className="fixed bottom-19 left-1/2 -translate-x-1/2 z-25 w-[min(94vw,680px)] frosted-hud rounded-2xl px-3.5 py-2.5 shadow-xl space-y-2">
          {/* Compact Top Row: 3 Scene Chips + Dijaga/Diabaikan/Tirai + Compact Status */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            {/* 3 Heritage Object Chips */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-100/90 p-0.5">
              {PRESERVATION_SCENES.map((sc) => {
                const active = sc.id === scene.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onSelectScene(sc.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {SHORT_SCENE_LABELS[sc.id]}
                  </button>
                );
              })}
            </div>

            {/* Scenario / Curtain Switcher */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setCurtainOn(false);
                  onSelectMode('dijaga');
                }}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                  !curtainOn && mode === 'dijaga'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'bg-white/80 text-slate-700 border border-slate-200 hover:bg-white'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Dijaga</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurtainOn(false);
                  onSelectMode('diabaikan');
                }}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                  !curtainOn && mode === 'diabaikan'
                    ? 'bg-rose-700 text-white shadow-2xs'
                    : 'bg-white/80 text-slate-700 border border-slate-200 hover:bg-white'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Diabaikan</span>
              </button>
              <button
                type="button"
                onClick={() => setCurtainOn((v) => !v)}
                title="Bandingkan Tirai +30 Tahun Dijaga vs Diabaikan"
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                  curtainOn
                    ? 'bg-amber-700 text-white shadow-2xs'
                    : 'bg-white/80 text-slate-700 border border-slate-200 hover:bg-white'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Tirai</span>
              </button>
            </div>
          </div>

          {/* Compact Bottom Row: Play + Single Timeline Slider (or Curtain Hint) */}
          {!curtainOn ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Jeda simulasi' : 'Putar 30 tahun'}
                className={`flex h-8 w-8 items-center justify-center rounded-full text-white shadow-xs transition-all cursor-pointer shrink-0 ${
                  isPlaying
                    ? 'bg-amber-600'
                    : mode === 'dijaga'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-rose-700 hover:bg-rose-800'
                }`}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
              </button>

              <span className="w-16 text-xs font-bold text-slate-800 font-mono-tech shrink-0">
                {simResult.year === 0 ? 'Hari Ini' : `+${simResult.year} Thn`}
              </span>

              <input
                type="range"
                min={0}
                max={30}
                value={simResult.year}
                onChange={(e) => onChangeYear(Number(e.target.value))}
                aria-label="Slider Garis Waktu 0 sampai 30 Tahun"
                className="flex-1 cursor-pointer"
              />

              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold font-mono-tech shrink-0 ${
                  simResult.status === 'terawat'
                    ? 'bg-emerald-100 text-emerald-900'
                    : simResult.status === 'rentan'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-rose-100 text-rose-900'
                }`}
              >
                {simResult.kelestarianIndex}%
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-slate-600 px-1">
              <span>Geser garis tirai di tengah layar untuk membandingkan +30 tahun</span>
              <span className="font-mono-tech font-bold text-slate-800">{splitPct}%</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
