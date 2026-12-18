import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from "@react-three/drei";
import {
  Bloom,
  EffectComposer,
  N8AO,
  SMAA,
  ToneMapping,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as T from "three";
import type { Props } from "../data";
import { buildStudioScene } from "./env";
import { setRenderRequest } from "./pbr/canvas";
import { reduce } from "./motion";

type V = [number, number, number];
const PI = Math.PI;

/** Lets code outside React ask this on-demand canvas for a frame (late fonts, texture repaints). */
export function RenderBridge() {
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    setRenderRequest(invalidate);
    return () => setRenderRequest(null);
  }, [invalidate]);
  return null;
}

/** Camera and orbit limits per module; the intro eases the zoom in on every (re)mount. */
export function Rig({ p }: { p: Props }) {
  const { size } = useThree();
  const intro = useRef(reduce ? 1 : 0);
  const graph = p.mod >= 2,
    measure = p.mod === 1;
  const target: V = [0, graph ? 4.5 : measure ? 2.4 : 0.53, 0];
  const height = Math.max(
    graph ? 10 : measure ? 8.2 : 10.7,
    ((graph ? 17 : measure ? 13.5 : 17.6) * size.height) / size.width,
  );
  useFrame(({ camera, invalidate }, delta) => {
    if (
      intro.current === 1 ||
      camera.type !== (p.ortho ? "OrthographicCamera" : "PerspectiveCamera")
    )
      return;
    intro.current = Math.min(1, intro.current + Math.min(0.05, delta) * 2.3);
    const zoom = 1 - 0.08 * (1 - intro.current) ** 3;
    camera.zoom = (p.ortho ? size.height / height : 1) * zoom;
    camera.updateProjectionMatrix();
    invalidate();
  });
  const d = height * 1.78;
  const angle = graph ? 0.15 : measure ? 0.26 : 1.01;
  const pos: V = [
    p.ortho ? 0 : graph ? d * 0.23 : measure ? d * 0.17 : 0,
    target[1] + d * Math.sin(p.ortho ? (graph || measure ? 0 : 1.565) : angle),
    d * Math.cos(p.ortho ? (graph || measure ? 0 : 1.565) : angle),
  ];
  return (
    <>
      {p.ortho ? (
        <OrthographicCamera
          makeDefault
          position={pos}
          zoom={size.height / height}
          near={0.01}
          far={240}
          onUpdate={(c) => c.lookAt(...target)}
        />
      ) : (
        <PerspectiveCamera
          makeDefault
          position={pos}
          fov={34}
          near={0.1}
          far={240}
          onUpdate={(c) => c.lookAt(...target)}
        />
      )}
      <OrbitControls
        target={target}
        enablePan={false}
        enableRotate={!p.ortho}
        minDistance={d * 0.48}
        maxDistance={d * 1.42}
        minZoom={(size.height / height) * 0.8}
        maxZoom={(size.height / height) * 2.2}
        minPolarAngle={p.ortho ? 0 : PI / 12}
        maxPolarAngle={graph || measure ? PI / 2 : (PI * 5) / 12}
        minAzimuthAngle={-1}
        maxAzimuthAngle={1}
        enableDamping
      />
    </>
  );
}

/** Image-based studio light, one soft key that casts the shadows, and cool rim/fill lights. */
export function Lights({ p, high }: { p: Props; high: boolean }) {
  const { gl, scene, invalidate } = useThree();
  useLayoutEffect(() => {
    const gen = new T.PMREMGenerator(gl);
    const studio = buildStudioScene();
    const env = gen.fromScene(studio, 0.035);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.75;
    gen.dispose();
    studio.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        (o.material as T.Material).dispose();
      }
    });
    invalidate();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene, invalidate]);

  const key = useRef<T.DirectionalLight>(null!);
  const graph = p.mod >= 2;
  const ty = graph ? 4.5 : 0.6;
  useLayoutEffect(() => {
    const l = key.current;
    scene.add(l.target);
    l.target.position.set(0, ty, 0);
    l.target.updateMatrixWorld();
    return () => {
      scene.remove(l.target);
    };
  }, [scene, ty]);

  return (
    <>
      <hemisphereLight intensity={0.3} color="#fffaf1" groundColor="#d9d0bd" />
      <directionalLight
        key={String(high)}
        ref={key}
        castShadow
        position={[-7, ty + 10, 5]}
        intensity={2.1}
        color="#fff2de"
        shadow-mapSize-width={high ? 2048 : 1024}
        shadow-mapSize-height={high ? 2048 : 1024}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-normalBias={0.025}
        shadow-bias={-0.0003}
        shadow-radius={5}
      />
      <directionalLight position={[8, 6, -4]} intensity={0.7} color="#e8f2ff" />
    </>
  );
}

/** Ambient occlusion (high tier), a hint of bloom on specular glints, neutral tone mapping, SMAA. */
export function Effects({ high }: { high: boolean }) {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {high ? (
        <N8AO
          aoRadius={0.9}
          distanceFalloff={0.8}
          intensity={3}
          quality="medium"
          halfRes
        />
      ) : (
        <></>
      )}
      <Bloom
        mipmapBlur
        luminanceThreshold={1.5}
        luminanceSmoothing={0.3}
        intensity={0.5}
        radius={0.6}
      />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  );
}
