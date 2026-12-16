import React, { useMemo, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  ClipboardPlus,
  Compass,
  Eye,
  EyeOff,
  Focus,
  Maximize,
  Microscope,
  Minimize,
  RotateCcw,
  Ruler,
  ScanEye,
  Sparkles,
  Sun,
  Table2,
  Telescope,
} from 'lucide-react';
import {
  computeEyeOptics,
  computeMagnifier,
  computeMirrorOrLens,
  LUP_FOCAL_CM,
  magnifierMaxAccommodationObjectCm,
  NEAR_POINT_CM,
  computePeriscopeStatus,
  computeRefraction,
  MEDIUM_PRESETS,
  type EyeCondition,
  type InstrumentId,
  type ModuleId,
  type OpticsComponentType,
} from '../../physics/opticsEngine';
import { useOptics, type CameraPreset } from '../../store/OpticsContext';
import { EyeCorrectionPanel } from './EyeCorrectionPanel';
import { FreeBenchPanel } from './FreeBenchPanel';
import { ScreenPanel } from './ScreenPanel';
import { useBench, useSingleOptic } from '../three/rayLabDerived';

const MODULE_TABS: { id: ModuleId; label: string; icon: React.ReactNode }[] = [
  { id: 'bench', label: 'Sifat & Bias', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'raylab', label: 'Cermin & Lensa', icon: <Focus className="w-3.5 h-3.5" /> },
  { id: 'eye', label: 'Mata', icon: <ScanEye className="w-3.5 h-3.5" /> },
  { id: 'instruments', label: 'Alat Optik', icon: <Telescope className="w-3.5 h-3.5" /> },
];

const OPTIC_LABELS: Record<OpticsComponentType, string> = {
  plane_mirror: 'Cermin Datar',
  concave_mirror: 'Cermin Cekung',
  convex_mirror: 'Cermin Cembung',
  convex_lens: 'Lensa Cembung',
  concave_lens: 'Lensa Cekung',
};

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'iso', label: 'Isometrik 3D' },
  { id: 'front', label: 'Depan' },
  { id: 'top', label: 'Atas' },
];

export const OpticsHud: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    cameraPreset,
    setCameraPreset,
    resetCamera,
    showTools,
    setShowTools,
    hudHidden,
    setHudHidden,
    inspectorOpen,
    setInspectorOpen,
    setDataTableOpen,
    logs,
    addLog,
    // Module 1
    benchSubLab,
    setBenchSubLab,
    propertyStation,
    setPropertyStation,
    cardboardShift,
    setCardboardShift,
    barrierType,
    setBarrierType,
    reflectionAngleDeg,
    setReflectionAngleDeg,
    diffuseSurface,
    setDiffuseSurface,
    refractionAngleDeg,
    setRefractionAngleDeg,
    mediumTopId,
    setMediumTopId,
    mediumBottomId,
    setMediumBottomId,
    // Module 2
    opticsType,
    setOpticsType,
    focalLengthCm,
    setFocalLengthCm,
    objectDistanceCm,
    setObjectDistanceCm,
    objectHeightCm,
    setObjectHeightCm,
    showPrincipalRays,
    setShowPrincipalRays,
    showVirtualExtensions,
    setShowVirtualExtensions,
    rayLabMode,
    setRayLabMode,
    screenEnabled,
    screenDistanceCm,
    setScreenDistanceCm,
    benchObjectXCm,
    benchScreenXCm,
    // Module 3
    eyeCondition,
    setEyeCondition,
    eyeObjectMode,
    setEyeObjectMode,
    eyeLightIntensity,
    setEyeLightIntensity,
    eyeCorrectionType,
    eyeCorrectionDiopter,
    eyePatient,
    // Module 4
    instrumentId,
    setInstrumentId,
    cameraFocusPos,
    setCameraFocusPos,
    cameraAperture,
    setCameraAperture,
    lupObjectCm,
    setLupObjectCm,
    microscopeShift,
    setMicroscopeShift,
    telescopeTubeDelta,
    setTelescopeTubeDelta,
    periscopeAngle1,
    setPeriscopeAngle1,
    periscopeAngle2,
    setPeriscopeAngle2,
  } = useOptics();

  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore
    }
  };

  // Live physics calculations for Inspector
  const medTop = MEDIUM_PRESETS.find((m) => m.id === mediumTopId) ?? MEDIUM_PRESETS[0];
  const medBot = MEDIUM_PRESETS.find((m) => m.id === mediumBottomId) ?? MEDIUM_PRESETS[1];
  const refractionRes = useMemo(
    () => computeRefraction(refractionAngleDeg, medTop.n, medBot.n),
    [refractionAngleDeg, medTop.n, medBot.n]
  );

  const mirrorLensRes = useMemo(
    () =>
      computeMirrorOrLens({
        type: opticsType,
        focalLengthCm,
        objectDistanceCm,
        objectHeightCm,
      }),
    [opticsType, focalLengthCm, objectDistanceCm, objectHeightCm]
  );

  const eyeRes = useMemo(
    () =>
      computeEyeOptics({
        condition: eyeCondition,
        objectDistanceMode: eyeObjectMode,
        lightIntensity: eyeLightIntensity,
        correctionDiopter: eyeCorrectionDiopter,
        correctionType: eyeCorrectionType,
        patient: eyePatient,
      }),
    [eyeCondition, eyeObjectMode, eyeLightIntensity, eyeCorrectionDiopter, eyeCorrectionType, eyePatient]
  );

  const single = useSingleOptic();
  const bench = useBench();

  const periscopeRes = useMemo(
    () => computePeriscopeStatus(periscopeAngle1, periscopeAngle2),
    [periscopeAngle1, periscopeAngle2]
  );

  const handleLogCurrentObservation = () => {
    if (activeModule === 'bench') {
      if (benchSubLab === 'reflection') {
        addLog(
          'Modul 1 — Pemantulan',
          diffuseSurface ? 'Pemantulan Baur (Kayu Kasar)' : 'Pemantulan Teratur (Cermin Datar)',
          `θᵢ = ${reflectionAngleDeg}° → θᵣ = ${reflectionAngleDeg}°`
        );
      } else if (benchSubLab === 'refraction') {
        addLog(
          'Modul 1 — Pembiasan',
          `${medTop.name} (n=${medTop.n}) → ${medBot.name} (n=${medBot.n})`,
          refractionRes.isTIR
            ? `θᵢ = ${refractionAngleDeg}° → Pemantulan Sempurna (TIR, θc=${refractionRes.criticalAngleDeg}°)`
            : `θᵢ = ${refractionAngleDeg}° → θᵣ = ${refractionRes.thetaRDeg}°`
        );
      } else {
        addLog('Modul 1 — Sifat Cahaya', `Stasiun: ${propertyStation.toUpperCase()}`, 'Pengamatan selesai');
      }
      return;
    }

    if (activeModule === 'raylab' && rayLabMode === 'bench') {
      const sys = bench.system;
      const fin = sys.finalImage;
      const lensText = sys.activeLenses
        .map((l) => `${l.kind === 'convex' ? '+' : '−'}${l.focalCm} cm @${l.xCm} cm`)
        .join('; ');
      const onScreen = screenEnabled && bench.capture.status === 'tajam';
      const last = sys.activeLenses[sys.activeLenses.length - 1];
      // A single lens gives a (s, s') point for the 1/s–1/s' graph.
      const data =
        sys.activeLenses.length === 1 && last
          ? {
              optic: last.kind === 'convex' ? 'Lensa Cembung' : 'Lensa Cekung',
              focalCm: last.focalCm,
              sCm: last.xCm - benchObjectXCm,
              sPrimeCm: onScreen ? benchScreenXCm - last.xCm : fin && !fin.isInfinity ? Number((fin.xCm - last.xCm).toFixed(2)) : null,
              fromScreen: onScreen,
            }
          : undefined;
      addLog(
        'Modul 2 — Bangku Optik Bebas',
        `Benda @${benchObjectXCm} cm; lensa: ${lensText || '—'}`,
        !fin
          ? 'Tidak ada lensa yang dilalui cahaya'
          : fin.isInfinity
            ? 'Bayangan akhir di tak terhingga'
            : `Bayangan akhir @${fin.xCm.toFixed(1)} cm, M = ${bench.system.magnification.toFixed(2)}× (${fin.isReal ? 'nyata' : 'maya'})${onScreen ? ' — tajam di layar' : ''}`,
        data
      );
      return;
    }

    if (activeModule === 'raylab') {
      const onScreen = screenEnabled && single.capture.status === 'tajam';
      const opticLabel = OPTIC_LABELS[opticsType];
      addLog(
        'Modul 2 — Cermin & Lensa',
        `${opticLabel} (f=${focalLengthCm}cm, s=${objectDistanceCm}cm)`,
        (mirrorLensRes.isInfinity
          ? 'Bayangan di Tak Terhingga'
          : `s' = ${mirrorLensRes.imageDistanceCm}cm, M = ${mirrorLensRes.magnification}× (${mirrorLensRes.properties.join(', ')})`) +
          (onScreen ? ` — layar tajam di ${screenDistanceCm} cm` : ''),
        opticsType === 'plane_mirror'
          ? undefined
          : {
              optic: opticLabel,
              focalCm: focalLengthCm,
              sCm: objectDistanceCm,
              sPrimeCm: onScreen ? screenDistanceCm : mirrorLensRes.imageDistanceCm,
              fromScreen: onScreen,
            }
      );
      return;
    }

    if (activeModule === 'eye') {
      addLog(
        'Modul 3 — Lab Mata',
        `Kondisi: ${eyeCondition} (${eyeObjectMode}), PP=${eyePatient.nearPointCm} cm, PR=${Number.isFinite(eyePatient.farPointCm) ? `${eyePatient.farPointCm} cm` : '∞'}`,
        `Lensa: ${eyeCorrectionType} (${eyeCorrectionDiopter} D) → ${eyeRes.isSharp ? 'Tajam di Retina' : eyeRes.statusText}`
      );
      return;
    }

    addLog(
      'Modul 4 — Alat Optik',
      `Alat: ${instrumentId.toUpperCase()}`,
      instrumentId === 'periskop'
        ? `Cermin 1: ${periscopeAngle1}°, Cermin 2: ${periscopeAngle2}° (${periscopeRes.hitsEye ? 'Tepat ke mata' : 'Meleset'})`
        : 'Eksplorasi lintasan sinar dicatat'
    );
  };

  if (hudHidden) {
    return (
      <div className="no-print fixed top-4 right-4 sm:top-5 sm:right-5 z-40">
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="frosted-hud rounded-full px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          <span>Tampilkan HUD</span>
        </button>
      </div>
    );
  }

  return (
    <div className="no-print fixed inset-0 pointer-events-none z-30">
      {/* TOP-LEFT FLOATING PILL: 4 Modules + Sub-mode options */}
      <div className="pointer-events-auto fixed top-4 left-4 sm:top-5 sm:left-5 flex flex-col items-start gap-2 max-w-[calc(100vw-32px)]">
        <nav className="frosted-hud rounded-full p-1 flex flex-wrap items-center gap-0.5">
          {MODULE_TABS.map((tab) => {
            const active = activeModule === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveModule(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/5'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sub-selection pill per active module */}
        {activeModule === 'bench' && (
          <div className="frosted-hud rounded-full p-1 flex items-center gap-0.5">
            {(
              [
                ['properties', 'Sifat Cahaya (1A)'],
                ['reflection', 'Pemantulan (1B)'],
                ['refraction', 'Pembiasan (1C)'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBenchSubLab(id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  benchSubLab === id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:bg-slate-900/5'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {activeModule === 'raylab' && (
          <div className="frosted-hud rounded-full p-1 flex items-center gap-0.5">
            {(
              [
                ['single', 'Satu Komponen'],
                ['bench', 'Bangku Optik Bebas'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRayLabMode(id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  rayLabMode === id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-900/5'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {activeModule === 'raylab' && rayLabMode === 'single' && (
          <div className="frosted-hud rounded-full p-1 flex flex-wrap items-center gap-0.5">
            {(
              [
                ['plane_mirror', 'Cermin Datar'],
                ['concave_mirror', 'Cermin Cekung'],
                ['convex_mirror', 'Cermin Cembung'],
                ['convex_lens', 'Lensa Cembung'],
                ['concave_lens', 'Lensa Cekung'],
              ] as [OpticsComponentType, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setOpticsType(id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  opticsType === id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:bg-slate-900/5'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {activeModule === 'eye' && (
          <div className="frosted-hud rounded-full p-1 flex flex-wrap items-center gap-0.5">
            {(
              [
                ['normal', 'Normal'],
                ['miopi', 'Miopi (Jauh)'],
                ['hipermetropi', 'Hipermetropi (Dekat)'],
                ['presbiopi', 'Presbiopi'],
                ['astigmatisma', 'Astigmatisma'],
              ] as [EyeCondition, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setEyeCondition(id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                  eyeCondition === id
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 hover:bg-slate-900/5'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TOP-RIGHT FLOATING CLUSTER: 3D View Switcher, Tools, Data Table, Reset, Fullscreen, Hide HUD */}
      <div className="pointer-events-auto fixed top-4 right-4 sm:top-5 sm:right-5 flex flex-wrap items-center justify-end gap-1.5">
        {/* 3D Isometric / Depan / Atas View Switcher */}
        <div className="frosted-hud rounded-full p-1 hidden md:flex items-center gap-0.5">
          <Compass className="w-3.5 h-3.5 text-sky-600 ml-2 mr-1" />
          {CAMERA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setCameraPreset(p.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                cameraPreset === p.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowTools(!showTools)}
          title="Tampilkan/Sembunyikan Busur & Penggaris 3D"
          className={`frosted-hud rounded-full px-3 py-1.5 flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
            showTools ? 'text-sky-700 ring-1 ring-sky-300' : 'text-slate-600'
          }`}
        >
          <Ruler className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Alat Ukur</span>
        </button>

        <button
          type="button"
          onClick={() => setDataTableOpen(true)}
          className="frosted-hud rounded-full px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
        >
          <Table2 className="w-3.5 h-3.5 text-amber-600" />
          <span className="hidden sm:inline">Tabel Data</span>
          <span className="font-mono-tech px-1.5 py-0.2 rounded-full bg-slate-900 text-white text-[10px]">
            {logs.length}
          </span>
        </button>

        <div className="frosted-hud rounded-full p-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={resetCamera}
            title="Reset Kamera Isometrik 3D"
            className="p-1.5 rounded-full text-slate-700 hover:bg-slate-900/5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Layar Penuh"
            className="p-1.5 rounded-full text-slate-700 hover:bg-slate-900/5 cursor-pointer"
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setHudHidden(true)}
            title="Sembunyikan HUD"
            className="p-1.5 rounded-full text-slate-700 hover:bg-slate-900/5 cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* RIGHT FLOATING INSPECTOR CARD (Collapsible, max 320px) */}
      <aside className="pointer-events-auto fixed bottom-16 right-4 sm:bottom-auto sm:top-20 sm:right-5 w-[calc(100vw-32px)] sm:w-[320px] z-30">
        <div className="paper-tape" />
        <div className="frosted-hud rounded-2xl overflow-hidden flex flex-col max-h-[62vh] sm:max-h-[calc(100vh-175px)]">
          <div className="px-4 pt-3 pb-2 border-b border-dashed border-slate-900/20 flex items-center justify-between">
            <span className="font-hand text-[17px] font-bold text-slate-800 leading-none">
              Panel Variabel & Data
            </span>
            <button
              type="button"
              onClick={() => setInspectorOpen(!inspectorOpen)}
              className="p-1 rounded-lg hover:bg-slate-900/5 text-slate-500 cursor-pointer"
            >
              {inspectorOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {inspectorOpen && (
            <div className="p-4 overflow-y-auto lab-scroll space-y-3.5 text-xs">
              {/* MODULE 1 CONTROLS */}
              {activeModule === 'bench' && benchSubLab === 'properties' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['lurus', 'Merambat Lurus'],
                        ['medium', 'Menembus Benda'],
                        ['pantul', 'Dapat Dipantulkan'],
                        ['dispersi', 'Diuraikan (Prisma)'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPropertyStation(id)}
                        className={`px-2 py-1.5 rounded-xl font-semibold border text-[11px] cursor-pointer ${
                          propertyStation === id
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {propertyStation === 'lurus' && (
                    <label className="block space-y-1">
                      <div className="flex justify-between font-semibold text-slate-700">
                        <span>Geser Karton Tengah</span>
                        <span className="font-mono-tech">{cardboardShift.toFixed(2)} m</span>
                      </div>
                      <input
                        type="range"
                        min={-1.4}
                        max={1.4}
                        step={0.05}
                        value={cardboardShift}
                        onChange={(e) => setCardboardShift(Number(e.target.value))}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                      <p className="text-[11px] text-slate-500">
                        {Math.abs(cardboardShift) <= 0.22
                          ? '✓ Lubang sejajar — sinar merambat lurus ke layar.'
                          : '✗ Lubang tidak sejajar — sinar terhalang karton tengah.'}
                      </p>
                    </label>
                  )}

                  {propertyStation === 'medium' && (
                    <div className="space-y-1.5">
                      <div className="font-semibold text-slate-700">Pilih Bahan Penghalang</div>
                      {(
                        [
                          ['kaca_bening', 'Kaca Bening (Transparan)'],
                          ['kertas_buram', 'Kertas Buram (Translusen)'],
                          ['kayu', 'Balok Kayu (Opak / Gelap)'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setBarrierType(id)}
                          className={`w-full px-3 py-1.5 rounded-xl text-left font-semibold border cursor-pointer ${
                            barrierType === id
                              ? 'bg-sky-50 border-sky-400 text-sky-900'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}

                  {propertyStation === 'dispersi' && (
                    <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5 text-[11px] text-sky-900">
                      Cahaya putih polikromatik diuraikan oleh prisma kaca menjadi spektrum 7 warna
                      (Me-Ji-Ku-Hi-Bi-Ni-U) karena tiap panjang gelombang memiliki sudut bias berbeda.
                    </div>
                  )}
                </div>
              )}

              {activeModule === 'bench' && benchSubLab === 'reflection' && (
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Sudut Datang (θᵢ)</span>
                      <span className="font-mono-tech font-bold text-red-600">{reflectionAngleDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={82}
                      value={reflectionAngleDeg}
                      onChange={(e) => setReflectionAngleDeg(Number(e.target.value))}
                      className="w-full accent-red-600 cursor-pointer"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDiffuseSurface(false)}
                      className={`py-1.5 rounded-xl font-bold border cursor-pointer ${
                        !diffuseSurface
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      Teratur (Cermin)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiffuseSurface(true)}
                      className={`py-1.5 rounded-xl font-bold border cursor-pointer ${
                        diffuseSurface
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      Baur (Kayu Kasar)
                    </button>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1">
                    <div className="flex justify-between font-mono-tech">
                      <span>θᵢ (Datang):</span>
                      <span className="font-bold text-red-600">{reflectionAngleDeg}°</span>
                    </div>
                    <div className="flex justify-between font-mono-tech">
                      <span>θᵣ (Pantul):</span>
                      <span className="font-bold text-blue-600">
                        {diffuseSurface ? 'Menyebar acak' : `${reflectionAngleDeg}°`}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 pt-1">
                      Hukum Pemantulan: θᵢ = θᵣ pada permukaan rata.
                    </div>
                  </div>
                </div>
              )}

              {activeModule === 'bench' && benchSubLab === 'refraction' && (
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Sudut Datang (θᵢ)</span>
                      <span className="font-mono-tech font-bold text-red-600">{refractionAngleDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      value={refractionAngleDeg}
                      onChange={(e) => setRefractionAngleDeg(Number(e.target.value))}
                      className="w-full accent-sky-600 cursor-pointer"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-500">Medium Atas (n₁)</span>
                      <select
                        value={mediumTopId}
                        onChange={(e) => setMediumTopId(e.target.value as typeof mediumTopId)}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                      >
                        {MEDIUM_PRESETS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.n.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-500">Medium Bawah (n₂)</span>
                      <select
                        value={mediumBottomId}
                        onChange={(e) => setMediumBottomId(e.target.value as typeof mediumBottomId)}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                      >
                        {MEDIUM_PRESETS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.n.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div
                    className={`rounded-xl border p-2.5 space-y-1 ${
                      refractionRes.isTIR
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between font-mono-tech">
                      <span>Sudut Bias (θᵣ):</span>
                      <span className="font-bold text-emerald-700">
                        {refractionRes.isTIR ? 'TIR (Terpantul)' : `${refractionRes.thetaRDeg}°`}
                      </span>
                    </div>
                    {refractionRes.criticalAngleDeg !== null && (
                      <div className="flex justify-between font-mono-tech text-[11px]">
                        <span>Sudut Kritis (θc):</span>
                        <span className="font-bold">{refractionRes.criticalAngleDeg}°</span>
                      </div>
                    )}
                    <p className="text-[11px] font-semibold pt-1">{refractionRes.behaviorLabel}</p>
                  </div>
                </div>
              )}

              {/* MODULE 2 CONTROLS */}
              {activeModule === 'raylab' && rayLabMode === 'bench' && <FreeBenchPanel />}

              {activeModule === 'raylab' && rayLabMode === 'single' && (
                <div className="space-y-3">
                  <p className="text-[11px] text-slate-500">
                    Geser slider di bawah atau <strong>seret langsung lilin 3D</strong> di meja optik!
                  </p>

                  {opticsType !== 'plane_mirror' && (
                    <label className="block space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>Jarak Fokus (f)</span>
                        <span className="font-mono-tech font-bold">{focalLengthCm} cm</span>
                      </div>
                      <input
                        type="range"
                        min={6}
                        max={22}
                        value={focalLengthCm}
                        onChange={(e) => setFocalLengthCm(Number(e.target.value))}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                    </label>
                  )}

                  <label className="block space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Jarak Benda (s)</span>
                      <span className="font-mono-tech font-bold">{objectDistanceCm} cm</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={40}
                      value={objectDistanceCm}
                      onChange={(e) => setObjectDistanceCm(Number(e.target.value))}
                      className="w-full accent-orange-500 cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Tinggi Benda (h)</span>
                      <span className="font-mono-tech font-bold">{objectHeightCm} cm</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={10}
                      value={objectHeightCm}
                      onChange={(e) => setObjectHeightCm(Number(e.target.value))}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </label>

                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500">Posisi Benda:</span>
                      <span className="font-bold text-slate-800">{mirrorLensRes.objectRoom}</span>
                    </div>
                    <div className="flex justify-between font-mono-tech">
                      <span>Jarak Bayangan (s'):</span>
                      <span className="font-bold text-sky-700">
                        {mirrorLensRes.isInfinity ? '∞' : `${mirrorLensRes.imageDistanceCm} cm`}
                      </span>
                    </div>
                    <div className="flex justify-between font-mono-tech">
                      <span>Perbesaran (M):</span>
                      <span className="font-bold">
                        {mirrorLensRes.magnification !== null
                          ? `${mirrorLensRes.magnification}×`
                          : '∞'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {mirrorLensRes.properties.map((prop) => (
                        <span
                          key={prop}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            prop === 'Nyata'
                              ? 'bg-emerald-100 text-emerald-800'
                              : prop === 'Maya'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {prop}
                        </span>
                      ))}
                    </div>
                  </div>

                  <ScreenPanel
                    capture={single.capture}
                    picture={single.picture}
                    shape={single.shape}
                    value={screenDistanceCm}
                    min={2}
                    max={45}
                    onChange={setScreenDistanceCm}
                    valueLabel={`Jarak layar dari ${mirrorLensRes.isMirror ? 'cermin' : 'lensa'}`}
                    measuredSPrimeCm={screenDistanceCm}
                    opticName={mirrorLensRes.isMirror ? 'cermin' : 'lensa'}
                  />
                </div>
              )}

              {/* MODULE 3 CONTROLS + LIVE EYE VIEW */}
              {activeModule === 'eye' && (
                <div className="space-y-3">
                  {/* Live Eye View Window */}
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 relative">
                    <div className="px-2.5 py-1 bg-slate-900/90 text-white text-[10px] font-bold flex items-center justify-between">
                      <span>Preview Penglihatan (Eye View)</span>
                      <span className={eyeRes.isSharp ? 'text-emerald-400' : 'text-amber-400'}>
                        {eyeRes.isSharp ? 'Tajam' : `Blur ${eyeRes.blurPx}px`}
                      </span>
                    </div>
                    <div className="relative h-28 overflow-hidden bg-slate-800">
                      <img
                        src={`${import.meta.env.BASE_URL}textures/eye-view-scene.webp`}
                        alt="Preview penglihatan mata"
                        style={{ filter: `blur(${eyeRes.blurPx}px)` }}
                        className="w-full h-full object-cover transition-all duration-150"
                      />
                      {eyeRes.ghostOffsetPx > 1 && (
                        <img
                          src={`${import.meta.env.BASE_URL}textures/eye-view-scene.webp`}
                          alt=""
                          style={{
                            filter: `blur(${eyeRes.blurPx * 0.8}px)`,
                            transform: `translate(${eyeRes.ghostOffsetPx}px, ${eyeRes.ghostOffsetPx * 0.4}px)`,
                            opacity: 0.42,
                          }}
                          className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {(['dekat', 'jauh'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setEyeObjectMode(mode)}
                        className={`py-1.5 rounded-xl font-bold border capitalize cursor-pointer ${
                          eyeObjectMode === mode
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        Objek {mode}
                      </button>
                    ))}
                  </div>

                  <label className="block space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>Intensitas Cahaya (Pupil)</span>
                      <span className="font-mono-tech">{eyeLightIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={eyeLightIntensity}
                      onChange={(e) => setEyeLightIntensity(Number(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </label>

                  <EyeCorrectionPanel eyeRes={eyeRes} />
                </div>
              )}

              {/* MODULE 4 CONTROLS */}
              {activeModule === 'instruments' && (
                <div className="space-y-3">
                  {instrumentId === 'kamera' && (
                    <>
                      <label className="block space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Focusing (Jarak Lensa)</span>
                          <span className="font-mono-tech">{cameraFocusPos.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.05}
                          value={cameraFocusPos}
                          onChange={(e) => setCameraFocusPos(Number(e.target.value))}
                          className="w-full accent-sky-600 cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Bukaan Diafragma</span>
                          <span className="font-mono-tech">{Math.round(cameraAperture * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={1}
                          step={0.05}
                          value={cameraAperture}
                          onChange={(e) => setCameraAperture(Number(e.target.value))}
                          className="w-full accent-emerald-600 cursor-pointer"
                        />
                      </label>
                      <p className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        {Math.abs(cameraFocusPos) < 0.14
                          ? '✓ Fokus tepat di sensor! Sifat bayangan: Nyata, Terbalik, Diperkecil.'
                          : 'Geser posisi lensa hingga 0.00 agar bayangan tajam tepat di sensor CMOS.'}
                      </p>
                    </>
                  )}

                  {instrumentId === 'lup' && (
                    <>
                      {(() => {
                        const lup = computeMagnifier(lupObjectCm);
                        const sMax = magnifierMaxAccommodationObjectCm();
                        const modeBtn = (active: boolean) =>
                          `py-1.5 rounded-xl font-bold border text-[11px] cursor-pointer ${
                            active ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-700 border-slate-200'
                          }`;
                        const modeText: Record<typeof lup.mode, string> = {
                          'akomodasi-maks': `Akomodasi maksimum: bayangan tepat di titik dekat (${NEAR_POINT_CM} cm).`,
                          'tak-berakomodasi': 'Tak berakomodasi: benda di titik fokus, bayangan di tak hingga.',
                          berakomodasi: `Berakomodasi sebagian: bayangan di antara titik dekat dan tak hingga.`,
                          'terlalu-dekat': `Bayangan lebih dekat dari titik dekat (${NEAR_POINT_CM} cm), mata tidak dapat melihatnya dengan jelas.`,
                        };
                        return (
                          <>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => setLupObjectCm(sMax)}
                                className={modeBtn(lup.mode === 'akomodasi-maks')}
                              >
                                Akomodasi Maks
                              </button>
                              <button
                                type="button"
                                onClick={() => setLupObjectCm(LUP_FOCAL_CM)}
                                className={modeBtn(lup.mode === 'tak-berakomodasi')}
                              >
                                Tak Berakomodasi
                              </button>
                            </div>
                            <label className="block space-y-1">
                              <div className="flex justify-between font-semibold">
                                <span>Jarak Benda (s ≤ f = {LUP_FOCAL_CM} cm)</span>
                                <span className="font-mono-tech">{lupObjectCm.toFixed(1)} cm</span>
                              </div>
                              <input
                                type="range"
                                min={3}
                                max={LUP_FOCAL_CM}
                                step={0.1}
                                value={lupObjectCm}
                                onChange={(e) => setLupObjectCm(Number(e.target.value))}
                                className="w-full accent-sky-600 cursor-pointer"
                              />
                            </label>
                            <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5 font-mono-tech text-[11px] text-sky-900 space-y-1">
                              <div>
                                {lup.mode === 'tak-berakomodasi'
                                  ? `M = Sn/f = ${NEAR_POINT_CM}/${LUP_FOCAL_CM}`
                                  : lup.mode === 'akomodasi-maks'
                                    ? `M = Sn/f + 1 = ${NEAR_POINT_CM}/${LUP_FOCAL_CM} + 1`
                                    : `M = Sn/s = ${NEAR_POINT_CM}/${lupObjectCm.toFixed(1)}`}{' '}
                                = {lup.angularMagnification.toFixed(2)}×
                              </div>
                              <div>
                                s&apos; ={' '}
                                {Number.isFinite(lup.imageDistanceCm) ? `${lup.imageDistanceCm.toFixed(1)} cm` : '−∞'}{' '}
                                (Maya, Tegak, Diperbesar)
                              </div>
                              <div className="font-sans text-[10.5px] text-sky-800">{modeText[lup.mode]}</div>
                            </div>
                          </>
                        );
                      })()}
                    </>
                  )}

                  {instrumentId === 'mikroskop' && (
                    <>
                      <label className="block space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Geser Jarak Preparat</span>
                          <span className="font-mono-tech">{microscopeShift.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={-0.5}
                          max={0.5}
                          step={0.05}
                          value={microscopeShift}
                          onChange={(e) => setMicroscopeShift(Number(e.target.value))}
                          className="w-full accent-sky-600 cursor-pointer"
                        />
                      </label>
                      <p className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        Objektif membentuk bayangan antara <strong>Nyata, Terbalik, Diperbesar</strong>,
                        lalu diperbesar ulang oleh okuler menjadi <strong>Maya, Terbalik, Sangat Diperbesar</strong>.
                      </p>
                    </>
                  )}

                  {instrumentId === 'teleskop' && (
                    <>
                      <label className="block space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Panjang Tabung (d = f_ob + f_ok)</span>
                          <span className="font-mono-tech">{telescopeTubeDelta.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.05}
                          value={telescopeTubeDelta}
                          onChange={(e) => setTelescopeTubeDelta(Number(e.target.value))}
                          className="w-full accent-sky-600 cursor-pointer"
                        />
                      </label>
                      <p className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        {Math.abs(telescopeTubeDelta) < 0.14
                          ? '✓ Sinar bintang keluar sejajar ke mata (pengamatan tanpa akomodasi tajam)!'
                          : 'Atur panjang tabung hingga d = 0.00 agar titik fokus objektif berimpit dengan fokus okuler.'}
                      </p>
                    </>
                  )}

                  {instrumentId === 'periskop' && (
                    <>
                      <label className="block space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Sudut Cermin 1 (Atas)</span>
                          <span className="font-mono-tech">{periscopeAngle1}°</span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={70}
                          value={periscopeAngle1}
                          onChange={(e) => setPeriscopeAngle1(Number(e.target.value))}
                          className="w-full accent-sky-600 cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Sudut Cermin 2 (Bawah)</span>
                          <span className="font-mono-tech">{periscopeAngle2}°</span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={70}
                          value={periscopeAngle2}
                          onChange={(e) => setPeriscopeAngle2(Number(e.target.value))}
                          className="w-full accent-sky-600 cursor-pointer"
                        />
                      </label>
                      <div
                        className={`rounded-xl p-2.5 border text-[11px] font-semibold ${
                          periscopeRes.hitsEye
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-amber-50 border-amber-300 text-amber-900'
                        }`}
                      >
                        {periscopeRes.message}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* BOTTOM-CENTER FLOATING DOCK */}
      <div className="pointer-events-auto fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 frosted-hud rounded-full px-3 py-1.5 flex flex-wrap items-center justify-center gap-1.5 max-w-[95vw]">
        {activeModule === 'raylab' && (
          <>
            <button
              type="button"
              onClick={() => setShowPrincipalRays(!showPrincipalRays)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                showPrincipalRays ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>3 Sinar Istimewa</span>
            </button>
            <button
              type="button"
              onClick={() => setShowVirtualExtensions(!showVirtualExtensions)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                showVirtualExtensions ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Perpanjangan Maya
            </button>
          </>
        )}

        {activeModule === 'instruments' && (
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['kamera', 'Kamera', <Camera className="w-3.5 h-3.5" />],
                ['lup', 'Lup', <Focus className="w-3.5 h-3.5" />],
                ['mikroskop', 'Mikroskop', <Microscope className="w-3.5 h-3.5" />],
                ['teleskop', 'Teleskop', <Telescope className="w-3.5 h-3.5" />],
                ['periskop', 'Periskop', <Eye className="w-3.5 h-3.5" />],
              ] as [InstrumentId, string, React.ReactNode][]
            ).map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setInstrumentId(id)}
                className={`px-2.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  instrumentId === id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {icon}
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={handleLogCurrentObservation}
          className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-[1px_2px_0_rgba(39,34,28,0.35)] active:translate-y-px active:shadow-none"
        >
          <ClipboardPlus className="w-3.5 h-3.5" />
          <span>Catat ke Tabel</span>
        </button>
      </div>
    </div>
  );
};
