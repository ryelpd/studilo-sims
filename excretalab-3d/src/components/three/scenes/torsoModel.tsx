import React, { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useExcreta } from '../../../store/ExcretaContext';
import { LEFT_LUNG, RIGHT_LUNG, buildParametric, lungShape } from './torsoGeometry';
import {
  ShellUniforms,
  TissueUserData,
  TorsoPickId,
  XRAY_COLOR,
  makeShellMaterial,
  makeTissueMaterial,
} from './torsoMaterials';

/*
 * Anatomical meshes: BodyParts3D, (c) The Database Center for Life Science,
 * licensed under CC Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/).
 * Converted (selected parts, decimated, Y-up metres, anterior = +z) into /assets/torso/bp3d_torso.glb.
 * The BodyParts3D release used has no lung parenchyma, so the lungs are procedural, fitted inside its ribcage.
 */
export const BP3D_URL = `${import.meta.env.BASE_URL}assets/torso/bp3d_torso.glb`;

/** metres (BodyParts3D space) -> scene units */
const S = 6.7;
/** BodyParts3D point that lands on the scene origin (mid-torso, mid-depth) */
const ORIGIN = new THREE.Vector3(0, 1.1, 0.09);

/** Target box for the procedural lungs inside the BodyParts3D ribcage (metres). */
const LUNG_BOX = new THREE.Box3(new THREE.Vector3(-0.127, 1.105, 0.018), new THREE.Vector3(0.127, 1.372, 0.186));

/** Spherical UVs around the mesh centre so the procedural tissue maps can wrap the scanned surfaces. */
export function withSphericalUV(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.clone();
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3());
  const size = g.boundingBox!.getSize(new THREE.Vector3());
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).sub(c);
    p.set(p.x / (size.x || 1), p.y / (size.y || 1), p.z / (size.z || 1));
    uv[i * 2] = 0.5 + Math.atan2(p.x, p.z) / (2 * Math.PI);
    uv[i * 2 + 1] = 0.5 + Math.asin(THREE.MathUtils.clamp(p.y / (p.length() || 1), -1, 1)) / Math.PI;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function fitToBox(geo: THREE.BufferGeometry, from: THREE.Box3, to: THREE.Box3) {
  const fs = from.getSize(new THREE.Vector3());
  const ts = to.getSize(new THREE.Vector3());
  const m = new THREE.Matrix4()
    .makeTranslation(to.min.x, to.min.y, to.min.z)
    .multiply(new THREE.Matrix4().makeScale(ts.x / fs.x, ts.y / fs.y, ts.z / fs.z))
    .multiply(new THREE.Matrix4().makeTranslation(-from.min.x, -from.min.y, -from.min.z));
  geo.applyMatrix4(m);
  geo.computeVertexNormals();
}

type Nodes = Record<string, THREE.Object3D>;

function buildTorsoAssets(nodes: Nodes) {
  const g = (name: string) => withSphericalUV((nodes[name] as THREE.Mesh).geometry);

  // Procedural lungs, fitted together into the ribcage box
  const lungR = buildParametric(lungShape(RIGHT_LUNG), 140, 120);
  const lungL = buildParametric(lungShape(LEFT_LUNG), 140, 120);
  const both = new THREE.Box3();
  lungR.computeBoundingBox();
  lungL.computeBoundingBox();
  both.union(lungR.boundingBox!).union(lungL.boundingBox!);
  fitToBox(lungR, both, LUNG_BOX);
  fitToBox(lungL, both, LUNG_BOX);

  const bladder = g('bladder');
  bladder.computeBoundingBox();
  const bc = bladder.boundingBox!.getCenter(new THREE.Vector3());
  const urine = bladder.clone();
  urine.translate(-bc.x, -bc.y, -bc.z).scale(0.84, 0.8, 0.84).translate(bc.x, bc.y - 0.002, bc.z);

  const geo = {
    lungR,
    lungL,
    trachea: g('trachea'),
    bronchi: g('bronchi'),
    liver: g('liver'),
    gallbladder: g('gallbladder'),
    bileDucts: g('bile_ducts'),
    kidneyL: g('kidney_left'),
    kidneyR: g('kidney_right'),
    adrenals: g('adrenals'),
    ureters: g('ureters'),
    bladder,
    urine,
    urethra: g('urethra'),
    aorta: g('aorta'),
    ivc: g('ivc'),
    renalArteries: g('renal_arteries'),
    shell: g('skin'),
    skeleton: (nodes.skeleton as THREE.Mesh).geometry.clone(),
  };

  const m = {
    lung: makeTissueMaterial({
      kind: 'lung',
      color: '#dc8a86',
      pick: 'paru_paru',
      tag: 'gas',
      repeat: [3, 3],
      normalScale: 0.75,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
      sheen: 0.4,
      sheenColor: '#ffd0cc',
      emissive: '#3b0c10',
      emissiveIntensity: 0.18,
    }),
    trachea: makeTissueMaterial({ kind: 'muscle', color: '#e8c9bb', pick: 'paru_paru', tag: 'gas', repeat: [2, 6], normalScale: 0.5 }),
    liver: makeTissueMaterial({
      kind: 'liver',
      color: '#7f2b22',
      pick: 'hati',
      tag: 'empedu',
      repeat: [3, 2],
      normalScale: 0.45,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      sheen: 0.25,
      sheenColor: '#ffb2a2',
      emissive: '#210403',
      emissiveIntensity: 0.4,
    }),
    gallbladder: makeTissueMaterial({
      kind: 'smooth',
      color: '#4f8f3a',
      pick: 'hati',
      tag: 'empedu',
      repeat: [2, 1],
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      emissive: '#0c2306',
      emissiveIntensity: 0.5,
    }),
    bileDuct: makeTissueMaterial({ kind: 'smooth', color: '#6e9b38', pick: 'hati', tag: 'empedu', repeat: [1, 3] }),
    kidney: makeTissueMaterial({
      kind: 'kidney',
      color: '#953a2d',
      pick: 'ginjal',
      tag: 'urine',
      repeat: [2, 1],
      normalScale: 0.5,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      emissive: '#260605',
      emissiveIntensity: 0.4,
    }),
    adrenal: makeTissueMaterial({ kind: 'liver', color: '#d79a45', pick: 'ginjal', tag: 'urine', repeat: [1, 1], normalScale: 0.5 }),
    renalArtery: makeTissueMaterial({ kind: 'smooth', color: '#c42a2c', pick: 'ginjal', tag: 'urine', repeat: [1, 2], emissive: '#300404', emissiveIntensity: 0.4 }),
    aorta: makeTissueMaterial({ kind: 'smooth', color: '#c42a2c', pick: null, tag: 'urine', repeat: [1, 6], emissive: '#300404', emissiveIntensity: 0.4 }),
    ivc: makeTissueMaterial({ kind: 'smooth', color: '#3a55a8', pick: null, tag: 'urine', repeat: [1, 6] }),
    ureter: makeTissueMaterial({ kind: 'muscle', color: '#ecd6b2', pick: 'ureter', tag: 'urine', repeat: [1, 10], normalScale: 0.5 }),
    bladder: makeTissueMaterial({
      kind: 'muscle',
      color: '#e4958c',
      pick: 'kandung_kemih',
      tag: 'urine',
      repeat: [3, 2],
      normalScale: 0.7,
      clearcoat: 0.85,
      sheen: 0.5,
      baseOpacity: 0.84,
      emissive: '#2a0806',
      emissiveIntensity: 0.3,
    }),
    urine: makeTissueMaterial({
      kind: 'smooth',
      color: '#f0cf4a',
      pick: 'kandung_kemih',
      tag: 'urine',
      repeat: [1, 1],
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      emissive: '#5a4300',
      emissiveIntensity: 0.35,
      normalScale: 0.1,
    }),
    urethra: makeTissueMaterial({ kind: 'muscle', color: '#dda193', pick: 'uretra', tag: 'urine', repeat: [1, 3] }),
  };

  const shellMat = makeShellMaterial();
  shellMat.material.side = THREE.FrontSide;
  const shellDepth = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true });
  const bone = new THREE.MeshStandardMaterial({
    color: '#eef6ff',
    emissive: '#93c5fd',
    emissiveIntensity: 0.55,
    roughness: 0.5,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  return { geo, m, shellMat, shellDepth, bone };
}

type TorsoAssets = ReturnType<typeof buildTorsoAssets>;

function disposeAssets(a: TorsoAssets) {
  Object.values(a.geo).forEach((g) => g.dispose());
  Object.values(a.m).forEach((mat) => {
    mat.map?.dispose();
    mat.normalMap?.dispose();
    mat.roughnessMap?.dispose();
    mat.dispose();
  });
  a.shellMat.material.normalMap?.dispose();
  a.shellMat.material.dispose();
  a.shellDepth.dispose();
  a.bone.dispose();
}

const noRaycast = () => undefined;
/** Breathing pivot at the lung hila (metres). */
const LUNG_PIVOT = new THREE.Vector3(0, 1.24, 0.09);
const SKIN = new THREE.Color('#f2c9b1');
const SKIN_RIM = new THREE.Color('#ffd9c4');
const XRAY_SHELL = new THREE.Color('#bfe3ff');

/** Places BodyParts3D metre-space children into the scene frame. */
const Bp3dSpace: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <group scale={S} position={[-ORIGIN.x * S, -ORIGIN.y * S, -ORIGIN.z * S]}>
    {children}
  </group>
);

/* ------------------------------------------------------------------------------------------------
 * Component
 * ---------------------------------------------------------------------------------------------- */

export const TorsoModel: React.FC = () => {
  const { layerPeel, xrayMode, wasteFilter, selectedStructureId, setSelectedStructureId, isPlaying, simSpeed } = useExcreta();
  const { nodes } = useGLTF(BP3D_URL) as unknown as { nodes: Nodes };
  const assets = useMemo(() => buildTorsoAssets(nodes), [nodes]);
  useEffect(() => () => disposeAssets(assets), [assets]);

  const respRef = useRef<THREE.Group>(null);
  const lungsRef = useRef<THREE.Group>(null);
  const liverRef = useRef<THREE.Group>(null);
  const urinaryRef = useRef<THREE.Group>(null);
  const skeletonRef = useRef<THREE.Mesh>(null);

  const stateRef = useRef({ layerPeel, xrayMode, wasteFilter, selectedStructureId, isPlaying, simSpeed });
  stateRef.current = { layerPeel, xrayMode, wasteFilter, selectedStructureId, isPlaying, simSpeed };

  const live = useRef({ peel: layerPeel, xray: xrayMode ? 1 : 0, breath: 0, shellEmph: 0, shellHl: 0, cursor: '' });
  const hoverRef = useRef<TorsoPickId | null>(null);

  const tissueMats = useMemo(() => Object.values(assets.m), [assets]);

  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    [],
  );

  const handlers = useMemo(() => {
    const make = (id: TorsoPickId) => ({
      onClick: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        setSelectedStructureId(id);
      },
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        hoverRef.current = id;
      },
      onPointerOut: () => {
        if (hoverRef.current === id) hoverRef.current = null;
      },
    });
    return {
      paru_paru: make('paru_paru'),
      hati: make('hati'),
      ginjal: make('ginjal'),
      ureter: make('ureter'),
      kandung_kemih: make('kandung_kemih'),
      uretra: make('uretra'),
    };
  }, [setSelectedStructureId]);

  const shellHandlers = useMemo(() => {
    const organBehind = (e: ThreeEvent<PointerEvent | MouseEvent>) =>
      e.intersections.some((i) => i.object.userData.torsoOrgan === true);
    return {
      onClick: (e: ThreeEvent<MouseEvent>) => {
        if (organBehind(e)) return; // let the organ behind the skin receive the click
        e.stopPropagation();
        setSelectedStructureId('kulit');
      },
      onPointerMove: (e: ThreeEvent<PointerEvent>) => {
        if (organBehind(e)) {
          if (hoverRef.current === 'kulit') hoverRef.current = null;
          return;
        }
        e.stopPropagation();
        hoverRef.current = 'kulit';
      },
      onPointerOut: () => {
        if (hoverRef.current === 'kulit') hoverRef.current = null;
      },
    };
  }, [setSelectedStructureId]);

  useFrame((state, dt) => {
    const s = stateRef.current;
    const L = live.current;
    const d = Math.min(dt, 0.1);
    L.peel = THREE.MathUtils.damp(L.peel, s.layerPeel, 5, d);
    L.xray = THREE.MathUtils.damp(L.xray, s.xrayMode ? 1 : 0, 6, d);
    const p = L.peel;
    const x = L.xray;

    // Exploded view along the anterior-posterior axis (scene units)
    respRef.current?.position.set(0, 0.24 * p, 0.86 * p);
    liverRef.current?.position.set(0, -0.03 * p, 0.42 * p);
    urinaryRef.current?.position.set(0, -0.06 * p, -0.3 * p);

    // Gentle breathing
    if (s.isPlaying) L.breath += d * s.simSpeed;
    const b = 0.5 - 0.5 * Math.cos((L.breath * Math.PI * 2) / 4.2);
    lungsRef.current?.scale.set(1 + 0.018 * b, 1 + 0.012 * b, 1 + 0.02 * b);

    // Organ materials: filter dimming, selection highlight, x-ray ghosting
    const t = state.clock.elapsedTime;
    const pulse = 0.82 + 0.18 * Math.sin(t * 3.2);
    const hovered = hoverRef.current;
    for (const mat of tissueMats) {
      const ud = mat.userData as unknown as TissueUserData;
      const match = s.wasteFilter === 'all' || s.wasteFilter === ud.tag;
      ud.opacity = THREE.MathUtils.damp(ud.opacity, match ? 1 : 0.24, 7, d);
      mat.opacity = ud.opacity * ud.baseOpacity;
      const hlTarget = ud.pick && s.selectedStructureId === ud.pick ? 1 : ud.pick && hovered === ud.pick ? 0.45 : 0;
      ud.highlight = THREE.MathUtils.damp(ud.highlight, hlTarget, 8, d);
      ud.uniforms.uRim.value = ud.highlight * (hlTarget === 1 ? pulse : 1);
      ud.uniforms.uXray.value = x;
    }

    // Skeleton (x-ray only)
    assets.bone.opacity = 0.62 * x;
    if (skeletonRef.current) skeletonRef.current.visible = x > 0.01;

    // Translucent skin shell
    const u: ShellUniforms = assets.shellMat.uniforms;
    L.shellEmph = THREE.MathUtils.damp(L.shellEmph, s.wasteFilter === 'keringat' ? 1 : 0, 6, d);
    const hlTarget = s.selectedStructureId === 'kulit' ? 1 : hovered === 'kulit' ? 0.45 : 0;
    L.shellHl = THREE.MathUtils.damp(L.shellHl, hlTarget, 8, d);
    const e = L.shellEmph;
    const core = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.1, 0.025, p), 0.03, x);
    const rim = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.62, 0.2, p), 0.9, x);
    u.uCoreAlpha.value = THREE.MathUtils.lerp(core, 0.24, e);
    u.uRimAlpha.value = THREE.MathUtils.lerp(rim, 0.88, e);
    u.uFresPow.value = THREE.MathUtils.lerp(2.3, 1.7, x);
    u.uRimMix.value = THREE.MathUtils.lerp(0.22, 0.85, x);
    u.uRimColor.value.copy(SKIN_RIM).lerp(XRAY_COLOR, x);
    u.uSpecAlpha.value = THREE.MathUtils.lerp(0.55, 0.25, x) * THREE.MathUtils.lerp(1, 0.6, p);
    u.uHighlight.value = L.shellHl * (hlTarget === 1 ? pulse : 1);
    assets.shellMat.material.color.copy(SKIN).lerp(XRAY_SHELL, x);

    // Pointer cursor
    const cursor = hovered ? 'pointer' : '';
    if (cursor !== L.cursor) {
      document.body.style.cursor = cursor;
      L.cursor = cursor;
    }
  });

  const { geo, m } = assets;
  const organ = { castShadow: true, receiveShadow: true, userData: { torsoOrgan: true } } as const;

  return (
    <group position={[0, 0.05, 0]}>
      {/* ---------------- Urinary system + great vessels (posterior) ---------------- */}
      <group ref={urinaryRef}>
        <Bp3dSpace>
          <mesh geometry={geo.aorta} material={m.aorta} renderOrder={3} castShadow raycast={noRaycast} />
          <mesh geometry={geo.ivc} material={m.ivc} renderOrder={3} castShadow raycast={noRaycast} />
          <group {...handlers.ginjal}>
            <mesh geometry={geo.renalArteries} material={m.renalArtery} renderOrder={3} {...organ} />
            <mesh geometry={geo.kidneyR} material={m.kidney} renderOrder={4} {...organ} />
            <mesh geometry={geo.kidneyL} material={m.kidney} renderOrder={4} {...organ} />
            <mesh geometry={geo.adrenals} material={m.adrenal} renderOrder={4} {...organ} />
          </group>
          <mesh geometry={geo.ureters} material={m.ureter} renderOrder={4} {...organ} {...handlers.ureter} />
          <mesh geometry={geo.urine} material={m.urine} renderOrder={1} {...organ} {...handlers.kandung_kemih} />
          <mesh geometry={geo.bladder} material={m.bladder} renderOrder={5} {...organ} {...handlers.kandung_kemih} />
          <mesh geometry={geo.urethra} material={m.urethra} renderOrder={4} {...organ} {...handlers.uretra} />
        </Bp3dSpace>
      </group>

      {/* ---------------- Liver & biliary system ---------------- */}
      <group ref={liverRef} {...handlers.hati}>
        <Bp3dSpace>
          <mesh geometry={geo.gallbladder} material={m.gallbladder} renderOrder={5} {...organ} />
          <mesh geometry={geo.bileDucts} material={m.bileDuct} renderOrder={5} {...organ} />
          <mesh geometry={geo.liver} material={m.liver} renderOrder={6} {...organ} />
        </Bp3dSpace>
      </group>

      {/* ---------------- Respiratory system (anterior) ---------------- */}
      <group ref={respRef} {...handlers.paru_paru}>
        <Bp3dSpace>
          <mesh geometry={geo.trachea} material={m.trachea} renderOrder={7} {...organ} />
          <mesh geometry={geo.bronchi} material={m.trachea} renderOrder={7} {...organ} />
          <group ref={lungsRef} position={LUNG_PIVOT}>
            <group position={[-LUNG_PIVOT.x, -LUNG_PIVOT.y, -LUNG_PIVOT.z]}>
              <mesh geometry={geo.lungR} material={m.lung} renderOrder={8} {...organ} />
              <mesh geometry={geo.lungL} material={m.lung} renderOrder={8} {...organ} />
            </group>
          </group>
        </Bp3dSpace>
      </group>

      <Bp3dSpace>
        {/* ---------------- Skeleton (x-ray only) ---------------- */}
        <mesh ref={skeletonRef} geometry={geo.skeleton} material={assets.bone} renderOrder={15} visible={false} raycast={noRaycast} />

        {/* ---------------- Translucent skin shell: depth prepass, then fresnel colour pass ---------------- */}
        <mesh geometry={geo.shell} material={assets.shellDepth} renderOrder={20} raycast={noRaycast} />
        <mesh geometry={geo.shell} material={assets.shellMat.material} renderOrder={21} {...shellHandlers} />
      </Bp3dSpace>
    </group>
  );
};

useGLTF.preload(BP3D_URL);
