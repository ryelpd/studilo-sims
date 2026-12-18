import { Suspense, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as T from "three";
import type { Props } from "../data";
import { Effects, Lights, RenderBridge, Rig } from "./Studio";
import { HighQualityContext } from "./quality";
import { preloadPhotos } from "./pbr/photo";
import { Board } from "./scenes/Board";
import { Meter } from "./scenes/Meter";
import { Sorter } from "./scenes/Sorter";

preloadPhotos();

export function SceneRoot({ p }: { p: Props }) {
  // devices that cannot hold the frame rate fall back to the balanced tier by themselves
  const [declined, setDeclined] = useState(false);
  useEffect(() => setDeclined(false), [p.high]);
  const high = p.high && !declined;
  return (
    <Canvas
      frameloop="demand"
      shadows={{ type: T.PCFShadowMap }}
      flat
      dpr={high ? [1, 2] : [1, 1.25]}
      gl={{
        antialias: false,
        alpha: true,
        powerPreference: "high-performance",
        stencil: false,
      }}
      camera={{ position: [0, 10, 12] }}
      onCreated={({ gl }) => {
        // let the browser hand the GPU back after a context loss instead of leaving a blank stage
        gl.domElement.addEventListener("webglcontextlost", (e) =>
          e.preventDefault(),
        );
      }}
    >
      <PerformanceMonitor onDecline={() => setDeclined(true)} flipflops={2} />
      <RenderBridge />
      <Lights p={p} high={high} />
      <Rig key={[p.mod, p.ortho, p.reset].join()} p={p} />
      <HighQualityContext.Provider value={high}>
        <Suspense fallback={null}>
          {p.mod === 0 ? (
            <Sorter key={p.sc} p={p} />
          ) : p.mod === 1 ? (
            <Meter p={p} />
          ) : (
            <Board p={p} />
          )}
        </Suspense>
      </HighQualityContext.Provider>
      <Effects high={high} />
    </Canvas>
  );
}
