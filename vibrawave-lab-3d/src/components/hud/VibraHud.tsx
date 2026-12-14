import React, { useMemo, useState } from 'react';
import {
  Activity,
  AudioLines,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  SkipForward,
  Sparkles,
  Table2,
  Timer,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { useVibra, SlowMoFactor } from '../../store/VibraContext';
import {
  AcousticsLabType,
  classifySoundSpectrum,
  computeAirColumnResonance,
  computeEcho,
  computeOscillationMetrics,
  computePendulum,
  computeRuler,
  computeSonar,
  computeSpring,
  computeTuningForkResonance,
  computeWaveKinematics,
  EchoLabType,
  MEDIUM_DESCRIPTORS,
  MediumType,
  ModuleId,
  ROOM_MATERIALS,
  RoomMaterialType,
  VibrationObjectType,
  WaveModeType,
} from '../../physics/waveEngine';
import { soundEngine } from '../../audio/soundEngine';
import { LiveWaveformCanvas } from './LiveWaveformCanvas';

const MODULES: { id: ModuleId; label: string; short: string }[] = [
  { id: 'getaran', label: '1. Getaran', short: 'Getaran' },
  { id: 'gelombang', label: '2. Gelombang', short: 'Gelombang' },
  { id: 'akustik', label: '3. Akustik & Resonansi', short: 'Akustik' },
  { id: 'pemantulan', label: '4. Pemantulan & SONAR', short: 'Pemantulan' },
];

const SliderRow: React.FC<{
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}> = ({ label, valueText, min, max, step, value, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium text-slate-700">{label}</span>
      <span className="font-mono-tech font-semibold text-sky-700">{valueText}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-sky-600"
    />
  </div>
);

export const VibraHud: React.FC = () => {
  const ctx = useVibra();
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [loggedToast, setLoggedToast] = useState(false);

  const vibPhys = useMemo(() => {
    if (ctx.vibrationObject === 'bandul') return computePendulum(ctx.pendulumLength);
    if (ctx.vibrationObject === 'pegas') return computeSpring(ctx.pendulumMass, ctx.springK);
    return computeRuler(ctx.rulerLengthCm);
  }, [ctx.vibrationObject, ctx.pendulumLength, ctx.pendulumMass, ctx.springK, ctx.rulerLengthCm]);

  const stopwatchMetrics = useMemo(
    () => computeOscillationMetrics(ctx.cycleCount, ctx.stopwatchSec),
    [ctx.cycleCount, ctx.stopwatchSec],
  );

  const wavePhys = useMemo(
    () => computeWaveKinematics(ctx.waveFreq, ctx.waveSpeed),
    [ctx.waveFreq, ctx.waveSpeed],
  );

  const specInfo = useMemo(() => classifySoundSpectrum(ctx.spectrumFreq), [ctx.spectrumFreq]);
  const forkRes = useMemo(
    () => computeTuningForkResonance(ctx.forkFreqA, ctx.forkFreqB),
    [ctx.forkFreqA, ctx.forkFreqB],
  );
  const colRes = useMemo(
    () => computeAirColumnResonance(ctx.columnFreqHz, ctx.airColumnCm),
    [ctx.columnFreqHz, ctx.airColumnCm],
  );
  const echoInfo = useMemo(
    () => computeEcho(ctx.cliffDistanceM, ctx.airTempC),
    [ctx.cliffDistanceM, ctx.airTempC],
  );
  const sonarInfo = useMemo(() => computeSonar(ctx.sonarDepthM), [ctx.sonarDepthM]);
  const roomInfo = ROOM_MATERIALS[ctx.roomMaterial];

  const handleToggleAudio = () => {
    const next = !ctx.audioEnabled;
    if (next) soundEngine.unlock();
    else soundEngine.stopAll();
    ctx.setAudioEnabled(next);
  };

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const handleLogObservation = () => {
    if (ctx.activeModule === 'getaran') {
      const subName =
        ctx.vibrationObject === 'bandul'
          ? 'Bandul Sederhana'
          : ctx.vibrationObject === 'pegas'
            ? 'Pegas Bermassa'
            : 'Penggaris di Tepi Meja';
      const paramStr =
        ctx.vibrationObject === 'bandul'
          ? `l = ${ctx.pendulumLength.toFixed(2)} m, m = ${ctx.pendulumMass.toFixed(1)} kg`
          : ctx.vibrationObject === 'pegas'
            ? `m = ${ctx.pendulumMass.toFixed(2)} kg, k = ${ctx.springK} N/m`
            : `L_bebas = ${ctx.rulerLengthCm} cm`;
      ctx.addLog({
        module: '1. Getaran',
        subLab: subName,
        parameters: paramStr,
        measurement: `T = ${vibPhys.period.toFixed(2)} s, f = ${vibPhys.frequency.toFixed(2)} Hz`,
        formulaSummary:
          ctx.cycleCount > 0
            ? `Stopwatch: n=${ctx.cycleCount}, t=${ctx.stopwatchSec.toFixed(2)}s (T=t/n)`
            : 'T = 1/f dan f = n/t',
      });
    } else if (ctx.activeModule === 'gelombang') {
      const modeName =
        ctx.waveMode === 'transversal'
          ? 'Gelombang Transversal'
          : ctx.waveMode === 'longitudinal'
            ? 'Gelombang Longitudinal'
            : 'Komparasi Split-View';
      ctx.addLog({
        module: '2. Gelombang',
        subLab: modeName,
        parameters: `f = ${ctx.waveFreq.toFixed(2)} Hz, v = ${ctx.waveSpeed.toFixed(1)} m/s, A = ${ctx.waveAmp.toFixed(2)}`,
        measurement: `lambda = ${wavePhys.wavelength.toFixed(2)} m, T = ${wavePhys.period.toFixed(2)} s`,
        formulaSummary: `v = lambda * f (${wavePhys.wavelength.toFixed(2)} x ${ctx.waveFreq.toFixed(2)} = ${ctx.waveSpeed.toFixed(1)} m/s)`,
      });
    } else if (ctx.activeModule === 'akustik') {
      if (ctx.acousticsLab === 'vakum') {
        ctx.addLog({
          module: '3. Akustik',
          subLab: 'Tabung Vakum',
          parameters: `Pompa Vakum: ${ctx.vacuumOn ? 'Aktif (Hampa)' : 'Mati (Udara 1 atm)'}`,
          measurement: `Kerapatan Udara = ${Math.round(ctx.airDensity * 100)}%`,
          formulaSummary: 'Bunyi adalah gelombang mekanik: butuh medium untuk merambat.',
        });
      } else if (ctx.acousticsLab === 'medium') {
        const md = MEDIUM_DESCRIPTORS[ctx.mediumType];
        ctx.addLog({
          module: '3. Akustik',
          subLab: 'Uji Medium Rambat',
          parameters: `Medium = ${md.name}`,
          measurement: `v = ${md.speedMs} m/s`,
          formulaSummary: 'v_besi (5100) > v_air (1500) > v_udara (340) m/s',
        });
      } else if (ctx.acousticsLab === 'spektrum') {
        ctx.addLog({
          module: '3. Akustik',
          subLab: 'Spektrum Bunyi',
          parameters: `f = ${Math.round(ctx.spectrumFreq)} Hz, A = ${ctx.spectrumAmp.toFixed(2)}`,
          measurement: `Zona: ${specInfo.label} (${specInfo.rangeLabel})`,
          formulaSummary: specInfo.hearableByHuman ? 'Terdengar telinga manusia' : 'Di luar pendengaran manusia',
        });
      } else if (ctx.acousticsLab === 'garpu') {
        ctx.addLog({
          module: '3. Akustik',
          subLab: 'Garpu Tala Kembar',
          parameters: `fA = ${ctx.forkFreqA} Hz, fB = ${ctx.forkFreqB} Hz`,
          measurement: forkRes.isResonant ? 'Resonansi Simpatis (100%)' : 'Tidak Resonansi',
          formulaSummary: 'Resonansi terjadi saat frekuensi alami sama (fA = fB)',
        });
      } else {
        ctx.addLog({
          module: '3. Akustik',
          subLab: 'Tabung Resonansi',
          parameters: `f = ${ctx.columnFreqHz} Hz, L_udara = ${ctx.airColumnCm} cm`,
          measurement: colRes.activeHarmonic
            ? `Resonansi ke-${colRes.activeHarmonic}`
            : `Intensitas ${(colRes.resonanceIntensity * 100).toFixed(0)}%`,
          formulaSummary: `L_n = (2n-1)*lambda/4 (L1 = ${colRes.harmonicsCm[0].toFixed(1)} cm)`,
        });
      }
    } else {
      if (ctx.echoLab === 'tebing') {
        ctx.addLog({
          module: '4. Pemantulan',
          subLab: 'Dinding Pantul',
          parameters: `s = ${ctx.cliffDistanceM} m, Suhu = ${ctx.airTempC} C`,
          measurement: `v = ${echoInfo.speedMs.toFixed(1)} m/s, t_pp = ${echoInfo.roundTripSec.toFixed(2)} s`,
          formulaSummary: 'v = 331 + 0.6*T dan s = (v * t)/2',
        });
      } else if (ctx.echoLab === 'sonar') {
        ctx.addLog({
          module: '4. Pemantulan',
          subLab: 'SONAR Kapal',
          parameters: `v_air = 1500 m/s, d_set = ${ctx.sonarDepthM} m`,
          measurement: `t_pantul = ${sonarInfo.roundTripSec.toFixed(2)} s, d = ${sonarInfo.computedDepthM.toFixed(0)} m`,
          formulaSummary: 'd = (v * t) / 2',
        });
      } else {
        ctx.addLog({
          module: '4. Pemantulan',
          subLab: 'Studio Akustik',
          parameters: `Dinding = ${roomInfo.label}`,
          measurement: `${roomInfo.acousticEffect} (Pantulan ${Math.round(roomInfo.reflectionCoeff * 100)}%)`,
          formulaSummary: 'Busa/karpet meredam bunyi sehingga gaung hilang',
        });
      }
    }
    setLoggedToast(true);
    window.setTimeout(() => setLoggedToast(false), 1600);
  };

  if (!ctx.showHud) {
    return (
      <div className="no-print pointer-events-none fixed inset-0 z-30 flex items-start justify-end p-4">
        <button
          type="button"
          onClick={() => ctx.setShowHud(true)}
          className="frosted-hud pointer-events-auto flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-white"
        >
          <Eye className="h-4 w-4 text-sky-600" />
          Tampilkan HUD
        </button>
      </div>
    );
  }

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-4">
      {/* === TOP BAR (LEFT MODULES + RIGHT TOOLS) === */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        {/* Top-Left Module & Sub-Lab Selector */}
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5">
            <div className="mr-1 flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold tracking-tight text-slate-900">
              <Waves className="h-4 w-4 text-sky-600" />
              <span>Simulasi Getaran, Gelombang & Resonansi Bunyi</span>
            </div>
            {MODULES.map((m) => {
              const active = ctx.activeModule === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => ctx.setActiveModule(m.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Sub-Lab Pill Row */}
          <div className="frosted-hud flex w-fit flex-wrap items-center gap-1 rounded-xl p-1">
            {ctx.activeModule === 'getaran' &&
              (
                [
                  { id: 'bandul', label: 'Bandul Sederhana' },
                  { id: 'pegas', label: 'Pegas Bermassa' },
                  { id: 'penggaris', label: 'Penggaris Tepi Meja' },
                ] as { id: VibrationObjectType; label: string }[]
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => ctx.setVibrationObject(sub.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.vibrationObject === sub.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {sub.label}
                </button>
              ))}

            {ctx.activeModule === 'gelombang' &&
              (
                [
                  { id: 'transversal', label: 'Transversal' },
                  { id: 'longitudinal', label: 'Longitudinal' },
                  { id: 'split', label: 'Split-View (Bandingkan)' },
                ] as { id: WaveModeType; label: string }[]
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => ctx.setWaveMode(sub.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.waveMode === sub.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {sub.label}
                </button>
              ))}

            {ctx.activeModule === 'akustik' &&
              (
                [
                  { id: 'vakum', label: 'Tabung Vakum' },
                  { id: 'medium', label: 'Uji Medium' },
                  { id: 'spektrum', label: 'Spektrum Bunyi' },
                  { id: 'garpu', label: 'Garpu Tala Kembar' },
                  { id: 'kolom', label: 'Kolom Udara' },
                ] as { id: AcousticsLabType; label: string }[]
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => ctx.setAcousticsLab(sub.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.acousticsLab === sub.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {sub.label}
                </button>
              ))}

            {ctx.activeModule === 'pemantulan' &&
              (
                [
                  { id: 'tebing', label: 'Tebing & Jarak' },
                  { id: 'sonar', label: 'SONAR Kapal' },
                  { id: 'studio', label: 'Studio Akustik' },
                ] as { id: EchoLabType; label: string }[]
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => ctx.setEchoLab(sub.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    ctx.echoLab === sub.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
          </div>
        </div>

        {/* Top-Right Compact Toolbar */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="frosted-hud flex items-center gap-0.5 rounded-xl p-1 text-xs font-semibold">
            <Compass className="mx-1.5 h-3.5 w-3.5 text-slate-500" />
            {(
              [
                { id: 'iso', label: 'Isometrik' },
                { id: 'front', label: 'Depan' },
                { id: 'top', label: 'Atas' },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => ctx.setCameraPreset(cam.id)}
                className={`rounded-lg px-2 py-1 transition ${
                  ctx.cameraPreset === cam.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          <div className="frosted-hud flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => ctx.setShowTools(!ctx.showTools)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ctx.showTools ? 'bg-amber-500 text-white' : 'text-slate-700 hover:bg-slate-200/60'
              }`}
              title="Tampilkan / Sembunyikan Alat Ukur & Label"
            >
              <Ruler className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Alat Ukur</span>
            </button>

            <button
              type="button"
              onClick={() => ctx.setShowLogModal(true)}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200/60"
            >
              <Table2 className="h-3.5 w-3.5 text-sky-600" />
              <span className="hidden sm:inline">Tabel Data</span>
              <span className="rounded-full bg-sky-100 px-1.5 py-0.2 font-mono-tech text-[10px] font-bold text-sky-800">
                {ctx.logs.length}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleAudio}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ctx.audioEnabled ? 'bg-emerald-600 text-white' : 'text-slate-700 hover:bg-slate-200/60'
              }`}
              title="Aktifkan / Matikan Audio Laboratorium"
            >
              {ctx.audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{ctx.audioEnabled ? 'Audio On' : 'Audio Off'}</span>
            </button>

            <button
              type="button"
              onClick={ctx.resetCurrentModule}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
              title="Reset Parameter Modul"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
              title="Layar Penuh"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => ctx.setShowHud(false)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
              title="Sembunyikan HUD"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* === MIDDLE ROW: RIGHT COLLAPSIBLE INSPECTOR === */}
      <div className="my-auto flex justify-end">
        <div className="pointer-events-auto flex items-start gap-1.5">
          <button
            type="button"
            onClick={() => setInspectorOpen(!inspectorOpen)}
            className="frosted-hud mt-2 rounded-xl p-2 text-slate-700 hover:bg-white"
            title={inspectorOpen ? 'Tutup Inspector' : 'Buka Inspector'}
          >
            {inspectorOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>

          {inspectorOpen && (
            <aside className="frosted-hud lab-scroll max-h-[68vh] w-[308px] space-y-3.5 overflow-y-auto rounded-2xl p-4">
              {/* MODUL 1 INSPECTOR */}
              {ctx.activeModule === 'getaran' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Parameter Getaran (TP 1–2)
                    </h3>
                    <Activity className="h-4 w-4 text-sky-600" />
                  </div>

                  {ctx.vibrationObject === 'bandul' && (
                    <>
                      <SliderRow
                        label="Panjang Tali (l)"
                        valueText={`${ctx.pendulumLength.toFixed(2)} m`}
                        min={0.4}
                        max={2.0}
                        step={0.05}
                        value={ctx.pendulumLength}
                        onChange={ctx.setPendulumLength}
                      />
                      <SliderRow
                        label="Massa Bandul (m)"
                        valueText={`${ctx.pendulumMass.toFixed(1)} kg`}
                        min={0.2}
                        max={2.0}
                        step={0.1}
                        value={ctx.pendulumMass}
                        onChange={ctx.setPendulumMass}
                      />
                    </>
                  )}

                  {ctx.vibrationObject === 'pegas' && (
                    <>
                      <SliderRow
                        label="Massa Beban (m)"
                        valueText={`${ctx.pendulumMass.toFixed(2)} kg`}
                        min={0.2}
                        max={2.0}
                        step={0.05}
                        value={ctx.pendulumMass}
                        onChange={ctx.setPendulumMass}
                      />
                      <SliderRow
                        label="Konstanta Pegas (k)"
                        valueText={`${ctx.springK} N/m`}
                        min={10}
                        max={80}
                        step={2}
                        value={ctx.springK}
                        onChange={ctx.setSpringK}
                      />
                    </>
                  )}

                  {ctx.vibrationObject === 'penggaris' && (
                    <SliderRow
                      label="Panjang Menjulur (L)"
                      valueText={`${ctx.rulerLengthCm} cm`}
                      min={10}
                      max={30}
                      step={1}
                      value={ctx.rulerLengthCm}
                      onChange={ctx.setRulerLengthCm}
                    />
                  )}

                  <SliderRow
                    label="Amplitudo (A)"
                    valueText={`${Math.round(ctx.vibAmplitude * 100)}%`}
                    min={0.2}
                    max={1.0}
                    step={0.05}
                    value={ctx.vibAmplitude}
                    onChange={ctx.setVibAmplitude}
                  />

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100/80 p-2.5 text-xs">
                    <div>
                      <span className="text-[10px] font-semibold uppercase text-slate-500">Periode (T)</span>
                      <p className="font-mono-tech font-bold text-slate-900">{vibPhys.period.toFixed(2)} s</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase text-slate-500">Frekuensi (f)</span>
                      <p className="font-mono-tech font-bold text-sky-700">{vibPhys.frequency.toFixed(2)} Hz</p>
                    </div>
                  </div>

                  {/* Virtual Stopwatch */}
                  <div className="rounded-xl border border-slate-200 bg-white/80 p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
                        <Timer className="h-3.5 w-3.5 text-amber-600" />
                        Stopwatch Praktikum
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => ctx.setStopwatchRunning(!ctx.stopwatchRunning)}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold text-white ${
                            ctx.stopwatchRunning ? 'bg-amber-600' : 'bg-emerald-600'
                          }`}
                        >
                          {ctx.stopwatchRunning ? 'Stop' : 'Mulai'}
                        </button>
                        <button
                          type="button"
                          onClick={ctx.resetStopwatch}
                          className="rounded-md bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                        >
                          Nol
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 font-mono-tech text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500">Waktu (t)</span>
                        <p className="font-bold text-slate-900">{ctx.stopwatchSec.toFixed(2)} s</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500">Getaran (n)</span>
                        <p className="font-bold text-sky-700">{ctx.cycleCount} kali</p>
                      </div>
                    </div>
                    {ctx.cycleCount > 0 && (
                      <p className="mt-1.5 border-t border-slate-100 pt-1 font-mono-tech text-[11px] text-slate-600">
                        t/n = {stopwatchMetrics.period.toFixed(2)} s | n/t = {stopwatchMetrics.frequency.toFixed(2)} Hz
                      </p>
                    )}
                  </div>

                  <LiveWaveformCanvas mode="vibration" />
                </>
              )}

              {/* MODUL 2 INSPECTOR */}
              {ctx.activeModule === 'gelombang' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Kinematika Gelombang (TP 3–5)
                    </h3>
                    <Waves className="h-4 w-4 text-sky-600" />
                  </div>

                  <SliderRow
                    label="Frekuensi (f)"
                    valueText={`${ctx.waveFreq.toFixed(2)} Hz`}
                    min={0.5}
                    max={4.0}
                    step={0.1}
                    value={ctx.waveFreq}
                    onChange={ctx.setWaveFreq}
                  />
                  <SliderRow
                    label="Amplitudo (A)"
                    valueText={`${Math.round(ctx.waveAmp * 100)}%`}
                    min={0.2}
                    max={1.0}
                    step={0.05}
                    value={ctx.waveAmp}
                    onChange={ctx.setWaveAmp}
                  />
                  <SliderRow
                    label="Cepat Rambat (v)"
                    valueText={`${ctx.waveSpeed.toFixed(1)} m/s`}
                    min={2.0}
                    max={10.0}
                    step={0.2}
                    value={ctx.waveSpeed}
                    onChange={ctx.setWaveSpeed}
                  />
                  {ctx.showTools && (
                    <SliderRow
                      label="Geser Mistar Panjang Gelombang"
                      valueText={`${ctx.rulerOffsetX.toFixed(1)} m`}
                      min={-2.5}
                      max={2.5}
                      step={0.1}
                      value={ctx.rulerOffsetX}
                      onChange={ctx.setRulerOffsetX}
                    />
                  )}

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100/80 p-2.5 text-xs">
                    <div>
                      <span className="text-[10px] font-semibold uppercase text-slate-500">Panjang Gelombang</span>
                      <p className="font-mono-tech font-bold text-amber-700">{wavePhys.wavelength.toFixed(2)} m</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase text-slate-500">Periode (T)</span>
                      <p className="font-mono-tech font-bold text-slate-900">{wavePhys.period.toFixed(2)} s</p>
                    </div>
                  </div>

                  <p className="rounded-xl bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-900">
                    Amati <strong>bola merah</strong>: pada gelombang transversal ia bergerak tegak lurus arah rambat,
                    sedangkan pada longitudinal sejajar arah rambat.
                  </p>

                  <button
                    type="button"
                    onClick={() => ctx.setShowWaveBenefitsModal(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    Etalase Manfaat Gelombang (TP 5)
                  </button>
                </>
              )}

              {/* MODUL 3 INSPECTOR */}
              {ctx.activeModule === 'akustik' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Akustik & Resonansi (TP 6–8)
                    </h3>
                    <AudioLines className="h-4 w-4 text-sky-600" />
                  </div>

                  {ctx.acousticsLab === 'vakum' && (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => ctx.setVacuumOn(!ctx.vacuumOn)}
                        className={`w-full rounded-xl px-3 py-2.5 text-xs font-bold text-white transition ${
                          ctx.vacuumOn ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-600 hover:bg-sky-700'
                        }`}
                      >
                        {ctx.vacuumOn ? 'Pompa Vakum AKTIF (Isi Udara Kembali)' : 'Nyalakan Pompa Vakum (Sedot Udara)'}
                      </button>
                      <div className="rounded-xl bg-slate-100 p-3 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-600">Kerapatan Udara</span>
                          <span className="font-mono-tech font-bold text-slate-900">
                            {Math.round(ctx.airDensity * 100)}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full bg-sky-600 transition-all"
                            style={{ width: `${Math.round(ctx.airDensity * 100)}%` }}
                          />
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600">
                        Pemukul bel listrik terus bergetar, namun saat udara disedot menjadi hampa, bunyi menghilang
                        karena bunyi membutuhkan medium rambat.
                      </p>
                    </div>
                  )}

                  {ctx.acousticsLab === 'medium' && (
                    <div className="space-y-2.5">
                      {(['udara', 'air', 'besi'] as MediumType[]).map((m) => {
                        const info = MEDIUM_DESCRIPTORS[m];
                        const active = ctx.mediumType === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => ctx.setMediumType(m)}
                            className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                              active ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold text-slate-900">
                              <span>{info.name}</span>
                              <span className="font-mono-tech text-sky-700">{info.speedMs} m/s</span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-600">{info.explanation}</p>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {ctx.acousticsLab === 'spektrum' && (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">Frekuensi Logaritmik</span>
                          <span className="font-mono-tech font-bold text-sky-700">
                            {ctx.spectrumFreq >= 1000
                              ? `${(ctx.spectrumFreq / 1000).toFixed(2)} kHz`
                              : `${Math.round(ctx.spectrumFreq)} Hz`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={5}
                          step={0.01}
                          value={Math.log10(Math.max(1, ctx.spectrumFreq))}
                          onChange={(e) => ctx.setSpectrumFreq(Math.pow(10, parseFloat(e.target.value)))}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-sky-600"
                        />
                      </div>

                      <SliderRow
                        label="Amplitudo (Kenyaringan)"
                        valueText={`${Math.round(ctx.spectrumAmp * 100)}%`}
                        min={0.2}
                        max={1.0}
                        step={0.05}
                        value={ctx.spectrumAmp}
                        onChange={ctx.setSpectrumAmp}
                      />

                      <div className="rounded-xl bg-slate-100 p-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{specInfo.label}</span>
                          <span className="font-mono-tech text-[11px] font-semibold text-slate-600">
                            {specInfo.rangeLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">{specInfo.description}</p>
                        <p className="mt-1.5 text-[11px] font-semibold text-sky-800">
                          Contoh: {specInfo.examples.join(', ')}
                        </p>
                      </div>

                      <LiveWaveformCanvas mode="oscilloscope" />
                    </div>
                  )}

                  {ctx.acousticsLab === 'garpu' && (
                    <div className="space-y-3">
                      {(['A', 'B'] as const).map((which) => {
                        const val = which === 'A' ? ctx.forkFreqA : ctx.forkFreqB;
                        const setter = which === 'A' ? ctx.setForkFreqA : ctx.setForkFreqB;
                        return (
                          <div key={which} className="space-y-1">
                            <span className="text-xs font-semibold text-slate-700">Frekuensi Garpu Tala {which}</span>
                            <div className="grid grid-cols-5 gap-1">
                              {[256, 320, 384, 440, 512].map((hz) => (
                                <button
                                  key={hz}
                                  type="button"
                                  onClick={() => setter(hz)}
                                  className={`rounded-lg py-1 font-mono-tech text-[11px] font-bold ${
                                    val === hz
                                      ? 'bg-sky-600 text-white'
                                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  }`}
                                >
                                  {hz}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      <div
                        className={`rounded-xl p-2.5 text-xs ${
                          forkRes.isResonant ? 'bg-emerald-50 text-emerald-900' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <p className="font-bold">
                          {forkRes.isResonant ? 'Resonansi Simpatis Aktif!' : 'Belum Resonansi'}
                        </p>
                        <p className="mt-0.5 text-[11px]">
                          {forkRes.isResonant
                            ? 'Frekuensi alami sama (fA = fB), Garpu B ikut bergetar kuat dan memantulkan bola.'
                            : 'Samakan frekuensi Garpu B dengan Garpu A lalu klik Pukul Garpu Tala A.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {ctx.acousticsLab === 'kolom' && (
                    <div className="space-y-3">
                      <SliderRow
                        label="Tinggi Kolom Udara (L)"
                        valueText={`${ctx.airColumnCm} cm`}
                        min={10}
                        max={90}
                        step={0.5}
                        value={ctx.airColumnCm}
                        onChange={ctx.setAirColumnCm}
                      />
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Frekuensi Sumber (Hz)</span>
                        <div className="grid grid-cols-4 gap-1">
                          {[340, 440, 512, 680].map((hz) => (
                            <button
                              key={hz}
                              type="button"
                              onClick={() => ctx.setColumnFreqHz(hz)}
                              className={`rounded-lg py-1 font-mono-tech text-[11px] font-bold ${
                                ctx.columnFreqHz === hz
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                            >
                              {hz} Hz
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-100 p-2.5 text-xs">
                        <div className="flex justify-between font-mono-tech text-[11px]">
                          <span>Resonansi ke-1 (L1):</span>
                          <span className="font-bold text-sky-700">{colRes.harmonicsCm[0].toFixed(1)} cm</span>
                        </div>
                        <div className="mt-1 flex justify-between font-mono-tech text-[11px]">
                          <span>Resonansi ke-2 (L2):</span>
                          <span className="font-bold text-sky-700">{colRes.harmonicsCm[1].toFixed(1)} cm</span>
                        </div>
                        <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                          {colRes.activeHarmonic
                            ? `Puncak Resonansi Harmonik ke-${colRes.activeHarmonic}!`
                            : `Intensitas kolom: ${Math.round(colRes.resonanceIntensity * 100)}%`}
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* MODUL 4 INSPECTOR */}
              {ctx.activeModule === 'pemantulan' && (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Pemantulan & Kelajuan (TP 9–10)
                    </h3>
                    <Compass className="h-4 w-4 text-sky-600" />
                  </div>

                  {ctx.echoLab === 'tebing' && (
                    <div className="space-y-3">
                      <SliderRow
                        label="Jarak Dinding Pantul (s)"
                        valueText={`${ctx.cliffDistanceM} m`}
                        min={50}
                        max={500}
                        step={5}
                        value={ctx.cliffDistanceM}
                        onChange={ctx.setCliffDistanceM}
                      />
                      <SliderRow
                        label="Suhu Udara (T)"
                        valueText={`${ctx.airTempC} °C`}
                        min={0}
                        max={45}
                        step={1}
                        value={ctx.airTempC}
                        onChange={ctx.setAirTempC}
                      />
                      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-2.5 text-xs">
                        <div>
                          <span className="text-[10px] font-semibold uppercase text-slate-500">Cepat Rambat (v)</span>
                          <p className="font-mono-tech font-bold text-slate-900">{echoInfo.speedMs.toFixed(1)} m/s</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-semibold uppercase text-slate-500">Waktu Bolak-Balik</span>
                          <p className="font-mono-tech font-bold text-amber-700">
                            {echoInfo.roundTripSec.toFixed(2)} s
                          </p>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Rumus: <span className="font-mono-tech font-semibold">v = 331 + 0,6T</span> dan{' '}
                        <span className="font-mono-tech font-semibold">s = (v × t) / 2</span>.
                      </p>
                    </div>
                  )}

                  {ctx.echoLab === 'sonar' && (
                    <div className="space-y-3">
                      <SliderRow
                        label="Kedalaman Dasar Laut (d)"
                        valueText={`${ctx.sonarDepthM} m`}
                        min={100}
                        max={2500}
                        step={25}
                        value={ctx.sonarDepthM}
                        onChange={ctx.setSonarDepthM}
                      />
                      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-2.5 text-xs">
                        <div>
                          <span className="text-[10px] font-semibold uppercase text-slate-500">v di Air Laut</span>
                          <p className="font-mono-tech font-bold text-slate-900">1500 m/s</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-semibold uppercase text-slate-500">Waktu Gema (t)</span>
                          <p className="font-mono-tech font-bold text-sky-700">{sonarInfo.roundTripSec.toFixed(2)} s</p>
                        </div>
                      </div>
                      <p className="rounded-xl bg-sky-50 px-3 py-2 font-mono-tech text-[11px] text-sky-900">
                        d = (v × t) / 2 = (1500 × {sonarInfo.roundTripSec.toFixed(2)}) / 2 ={' '}
                        <strong>{sonarInfo.computedDepthM.toFixed(0)} m</strong>
                      </p>
                    </div>
                  )}

                  {ctx.echoLab === 'studio' && (
                    <div className="space-y-2.5">
                      {(['beton', 'kayu', 'busa'] as RoomMaterialType[]).map((mat) => {
                        const info = ROOM_MATERIALS[mat];
                        const active = ctx.roomMaterial === mat;
                        return (
                          <button
                            key={mat}
                            type="button"
                            onClick={() => ctx.setRoomMaterial(mat)}
                            className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                              active ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold text-slate-900">
                              <span>{info.label}</span>
                              <span className="font-mono-tech text-[11px] text-sky-700">
                                Pantul {Math.round(info.reflectionCoeff * 100)}%
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-600">{info.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </aside>
          )}
        </div>
      </div>

      {/* === BOTTOM-CENTER FLOATING DOCK === */}
      <div className="flex justify-center">
        <div className="pointer-events-auto frosted-hud flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3 py-2">
          <button
            type="button"
            onClick={() => ctx.setIsPlaying(!ctx.isPlaying)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition ${
              ctx.isPlaying ? 'bg-slate-900 hover:bg-slate-800' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {ctx.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {ctx.isPlaying ? 'Jeda' : 'Putar'}
          </button>

          <button
            type="button"
            onClick={ctx.triggerStepFrame}
            className="flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            title="Maju 1 Frame"
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Step</span>
          </button>

          <div className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5">
            {([1, 0.5, 0.25] as SlowMoFactor[]).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => ctx.setSlowMo(rate)}
                className={`rounded-lg px-2 py-1 font-mono-tech text-[11px] font-bold transition ${
                  ctx.slowMo === rate ? 'bg-sky-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>

          {/* Contextual Trigger Action Buttons */}
          {ctx.activeModule === 'akustik' && ctx.acousticsLab === 'medium' && (
            <button
              type="button"
              onClick={ctx.triggerMediumPulse}
              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              Kirim Pulsa Medium
            </button>
          )}

          {ctx.activeModule === 'akustik' && ctx.acousticsLab === 'garpu' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                ctx.triggerForkStrike();
              }}
              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              Pukul Garpu Tala A
            </button>
          )}

          {ctx.activeModule === 'pemantulan' && ctx.echoLab === 'tebing' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                ctx.triggerEchoPulse();
              }}
              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              Kirim Pulsa Bunyi
            </button>
          )}

          {ctx.activeModule === 'pemantulan' && ctx.echoLab === 'sonar' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                ctx.triggerSonarPulse();
              }}
              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              Tembak Pulsa SONAR
            </button>
          )}

          {ctx.activeModule === 'pemantulan' && ctx.echoLab === 'studio' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                ctx.triggerStudioClap();
              }}
              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              Uji Tepuk / Suara
            </button>
          )}

          <button
            type="button"
            onClick={handleLogObservation}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {loggedToast ? 'Tercatat!' : 'Catat ke Tabel'}
          </button>
        </div>
      </div>
    </div>
  );
};
