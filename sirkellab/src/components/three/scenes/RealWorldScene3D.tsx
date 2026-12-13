import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useSirkel } from '../../../store/SirkelContext';
import {
  computeBicycleScenario,
  computeGardenPathScenario,
  computePizzaCompareScenario,
  computeWiperClockScenario,
  formatIDR,
  formatNumID,
} from '../../../math/circleEngine';
import {
  AcrylicMaterial,
  BrassMaterial,
  CastIronMaterial,
  ChromeMaterial,
  GLASS_RENDER_ORDER,
  Glass,
  OakWoodMaterial,
  PaintMaterial,
  Rod,
  RubberMaterial,
  SteelMaterial,
} from '../labMaterials';
import {
  getClockDialTexture,
  getGranularMaps,
  getPavingStoneMaps,
  getPizzaCheeseMaps,
  getPizzaCrustMaps,
  getRoadAsphaltMaps,
} from '../pbr/textures';
import { TABLE_TOP_Y } from '../Scene3DViewport';
import { LabLabel } from '../LabLabel';

/**
 * Modul 4 (3D PBR): Sandbox Masalah Nyata Lingkaran (4 Diorama Realistik).
 */
export const RealWorldScene3D: React.FC = () => {
  const {
    realWorldScenario,
    rwPlaying,
    piMode,
    bikeRadiusCm,
    bikeTurns,
    bikeTargetDistanceM,
    bikeSolveMode,
    gardenInnerRadiusM,
    gardenPathWidthM,
    gardenCostPerM2,
    pizzaDiamACm,
    pizzaDiamBCm,
    pizzaSlicesA,
    pizzaSlicesB,
    pizzaPriceA,
    pizzaPriceB,
    wiperSubMode,
    wiperOuterCm,
    wiperInnerCm,
    wiperSweepDeg,
  } = useSirkel();

  const asphaltTex = useMemo(() => getRoadAsphaltMaps(), []);
  const pavingMaps = useMemo(() => getPavingStoneMaps(), []);
  const grassMaps = useMemo(() => getGranularMaps('#4e9a3e', 0.24, [3, 3]), []);
  const pizzaCheeseMaps = useMemo(() => getPizzaCheeseMaps(), []);
  const pizzaCrustMaps = useMemo(() => getPizzaCrustMaps(), []);
  const clockDialTex = useMemo(() => getClockDialTexture(), []);

  const clockRef = useRef(0);
  const bikeWheelGroupRef = useRef<THREE.Group>(null);
  const bikeSpinGroupRef = useRef<THREE.Group>(null);
  const wiperArmRef = useRef<THREE.Group>(null);

  const bike = useMemo(
    () =>
      computeBicycleScenario({
        radiusCm: bikeRadiusCm,
        turns: bikeTurns,
        targetDistanceM: bikeTargetDistanceM,
        solveMode: bikeSolveMode,
        piMode,
      }),
    [bikeRadiusCm, bikeTurns, bikeTargetDistanceM, bikeSolveMode, piMode],
  );

  const garden = useMemo(
    () =>
      computeGardenPathScenario({
        innerRadiusM: gardenInnerRadiusM,
        pathWidthM: gardenPathWidthM,
        costPerM2: gardenCostPerM2,
        piMode,
      }),
    [gardenInnerRadiusM, gardenPathWidthM, gardenCostPerM2, piMode],
  );

  const pizza = useMemo(
    () =>
      computePizzaCompareScenario({
        diamACm: pizzaDiamACm,
        diamBCm: pizzaDiamBCm,
        slicesA: pizzaSlicesA,
        slicesB: pizzaSlicesB,
        priceA: pizzaPriceA,
        priceB: pizzaPriceB,
        piMode,
      }),
    [pizzaDiamACm, pizzaDiamBCm, pizzaSlicesA, pizzaSlicesB, pizzaPriceA, pizzaPriceB, piMode],
  );

  const wiper = useMemo(
    () =>
      computeWiperClockScenario({
        subMode: wiperSubMode,
        outerLengthCm: wiperOuterCm,
        unwipedArmCm: wiperInnerCm,
        sweepAngleDeg: wiperSweepDeg,
        piMode,
      }),
    [wiperSubMode, wiperOuterCm, wiperInnerCm, wiperSweepDeg, piMode],
  );

  // Sculptural 3D Artisan Pizza Geometries: Main Body (360° - slice) + Detached Real Hero Slice (slice)
  const pizzaGeos = useMemo(() => {
    const scaleP = 0.064;
    const makeWedge = (radius: number, startAng: number, sweepAng: number, depth: number, segs: number) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      for (let i = 0; i <= segs; i++) {
        const a = startAng + (sweepAng * i) / segs;
        s.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      }
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    };

    const buildSet = (radiusCm: number, sliceDeg: number) => {
      const r = radiusCm * scaleP;
      const sliceRad = (sliceDeg * Math.PI) / 180;
      const half = sliceRad * 0.5;
      const mainSweep = Math.PI * 2 - sliceRad;
      return {
        r,
        sliceRad,
        mainDough: makeWedge(r * 0.94, half, mainSweep, 0.055, 52),
        mainCheese: makeWedge(r * 0.86, half, mainSweep, 0.02, 52),
        heroDough: makeWedge(r * 0.94, -half, sliceRad, 0.055, 20),
        heroCheese: makeWedge(r * 0.86, -half, sliceRad, 0.02, 20),
        heroGlow: makeWedge(r * 0.99, -half, sliceRad, 0.012, 20),
      };
    };

    return {
      A: buildSet(pizza.radiusACm, pizza.sliceAngleADeg),
      B: buildSet(pizza.radiusBCm, pizza.sliceAngleBDeg),
    };
  }, [pizza.radiusACm, pizza.radiusBCm, pizza.sliceAngleADeg, pizza.sliceAngleBDeg]);

  useEffect(() => {
    return () => {
      const all = [
        pizzaGeos.A.mainDough,
        pizzaGeos.A.mainCheese,
        pizzaGeos.A.heroDough,
        pizzaGeos.A.heroCheese,
        pizzaGeos.A.heroGlow,
        pizzaGeos.B.mainDough,
        pizzaGeos.B.mainCheese,
        pizzaGeos.B.heroDough,
        pizzaGeos.B.heroCheese,
        pizzaGeos.B.heroGlow,
      ];
      all.forEach((g) => g.dispose());
    };
  }, [pizzaGeos]);

  // Wiper/Clock swept sector or annulus-sector geometry (explicit polygon contour)
  const clockHandR = Math.min(1.62, Math.max(0.95, wiper.outerRadiusCm * 0.032));
  const wiperZoneGeo = useMemo(() => {
    const sW = 0.052;
    const isClk = wiperSubMode === 'clock';
    const R = isClk ? clockHandR : wiper.outerRadiusCm * sW;
    const rIn = isClk ? 0 : wiper.innerRadiusCm * sW;
    const thetaRad = (wiper.sweepAngleDeg * Math.PI) / 180;
    // Clock sweeps CLOCKWISE from 12 o'clock (pi/2 - theta -> pi/2); Wiper sweeps symmetrically around vertical
    const startA = isClk ? Math.PI * 0.5 - thetaRad : Math.PI * 0.5 - thetaRad * 0.5;
    const endA = isClk ? Math.PI * 0.5 : Math.PI * 0.5 + thetaRad * 0.5;
    const segs = 52;

    const sh = new THREE.Shape();
    if (rIn > 0.05) {
      sh.moveTo(Math.cos(startA) * rIn, Math.sin(startA) * rIn);
      for (let i = 0; i <= segs; i++) {
        const a = startA + ((endA - startA) * i) / segs;
        sh.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      }
      for (let i = segs; i >= 0; i--) {
        const a = startA + ((endA - startA) * i) / segs;
        sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      sh.closePath();
    } else {
      sh.moveTo(0, 0);
      for (let i = 0; i <= segs; i++) {
        const a = startA + ((endA - startA) * i) / segs;
        sh.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      }
      sh.closePath();
    }
    return new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: false });
  }, [wiperSubMode, clockHandR, wiper.outerRadiusCm, wiper.innerRadiusCm, wiper.sweepAngleDeg]);

  useEffect(() => () => wiperZoneGeo.dispose(), [wiperZoneGeo]);

  useFrame((_, delta) => {
    if (rwPlaying) clockRef.current += Math.min(0.05, delta);

    // 1. Bicycle smooth forward -> gentle return loop
    if (realWorldScenario === 'roda_sepeda' && bikeWheelGroupRef.current && bikeSpinGroupRef.current) {
      const cycle = (clockRef.current * 0.24) % 1;
      const easeT =
        cycle < 0.72
          ? Math.sin((cycle / 0.72) * Math.PI * 0.5)
          : 1 - 0.5 * (1 - Math.cos(((cycle - 0.72) / 0.28) * Math.PI));
      const xPos = -4.0 + easeT * 8.0;
      const wheelRWorld = 0.5 + (bike.radiusCm / 56) * 0.85;
      bikeWheelGroupRef.current.position.x = xPos;
      bikeSpinGroupRef.current.rotation.z = -(xPos + 4.0) / Math.max(0.2, wheelRWorld);
    }

    // 4. Wiper or Clock hand smooth sweep
    if (realWorldScenario === 'wiper_jam' && wiperArmRef.current) {
      const fullSpan = (wiper.sweepAngleDeg * Math.PI) / 180;
      if (wiperSubMode === 'wiper') {
        wiperArmRef.current.rotation.z = Math.sin(clockRef.current * 2.1) * (fullSpan * 0.5);
      } else {
        // Clockwise sweep from 12 o'clock (0 rad) to -fullSpan
        const u = (clockRef.current * 0.32) % 1;
        wiperArmRef.current.rotation.z = -u * fullSpan;
      }
    }
  });

  // ==================== SKENARIO 1: RODA SEPEDA & LINTASAN ====================
  if (realWorldScenario === 'roda_sepeda') {
    const wheelR = 0.5 + (bike.radiusCm / 56) * 0.85;
    const TRACK_TOP = TABLE_TOP_Y + 0.16;

    return (
      <group>
        {/* Asphalt Track Base + Road Texture + Brass Distance Milestone Posts */}
        <group position={[0, TABLE_TOP_Y, 0]}>
          <RoundedBox args={[10.8, 0.14, 2.3]} radius={0.03} position={[0, 0.07, 0]} castShadow receiveShadow>
            <CastIronMaterial color="#334155" />
          </RoundedBox>
          <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[10.5, 1.9]} />
            <meshStandardMaterial map={asphaltTex} roughness={0.78} metalness={0.04} />
          </mesh>
          {[-4, -2, 0, 2, 4].map((mx, idx) => (
            <group key={mx} position={[mx, 0.145, -0.78]}>
              <mesh position={[0, 0.18, 0]} castShadow>
                <cylinderGeometry args={[0.035, 0.042, 0.36, 12]} />
                <BrassMaterial />
              </mesh>
              <LabLabel
                position={[0, 0.48, 0]}
                text={`${formatNumID((idx / 4) * bike.effectiveDistanceM, 1)} m`}
                color="#0f172a"
                fontSize={0.14}
              />
            </group>
          ))}
        </group>

        {/* Detailed Spoked Bicycle Wheel Rolling on Track */}
        <group ref={bikeWheelGroupRef} position={[-4.0, TRACK_TOP + wheelR, 0]}>
          <group ref={bikeSpinGroupRef}>
            <mesh castShadow receiveShadow>
              <torusGeometry args={[wheelR, 0.075, 16, 48]} />
              <RubberMaterial color="#252b34" />
            </mesh>
            <mesh castShadow>
              <torusGeometry args={[wheelR * 0.88, 0.045, 14, 48]} />
              <ChromeMaterial />
            </mesh>
            {Array.from({ length: 12 }).map((_, s) => {
              const a = (s * Math.PI * 2) / 12;
              return (
                <Rod
                  key={s}
                  a={[0, 0, 0]}
                  b={[Math.cos(a) * wheelR * 0.87, Math.sin(a) * wheelR * 0.87, 0]}
                  radius={0.012}
                >
                  <ChromeMaterial />
                </Rod>
              );
            })}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.11, 0.22, 20]} />
              <BrassMaterial />
            </mesh>
            {/* Red Valve Stem Rotation Indicator */}
            <mesh position={[0, -wheelR * 0.82, 0.04]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, 0.12, 12]} />
              <PaintMaterial color="#ef4444" />
            </mesh>
          </group>
          {/* Chrome Fork Mount Indicator */}
          <Rod a={[0, 0, 0.16]} b={[0, wheelR * 0.45, 0.16]} radius={0.025}>
            <PaintMaterial color="#0284c7" />
          </Rod>
          <Rod a={[0, 0, -0.16]} b={[0, wheelR * 0.45, -0.16]} radius={0.025}>
            <PaintMaterial color="#0284c7" />
          </Rod>
        </group>

        <LabLabel
          position={[0, TABLE_TOP_Y + 2.85, 0]}
          text={`r = ${bike.radiusCm} cm | K = ${formatNumID(bike.circumferenceM, 2)} m | ${formatNumID(bike.effectiveTurns, 1)} Putaran = ${formatNumID(bike.effectiveDistanceM, 2)} m`}
          color="#0369a1"
          fontSize={0.19}
        />
      </group>
    );
  }

  // ==================== SKENARIO 2: TAMAN MELINGKAR & JALAN SETAPAK ====================
  if (realWorldScenario === 'taman_jalan') {
    const maxR = Math.max(garden.outerRadiusM, 12);
    const scaleG = 2.65 / maxR;
    const r1W = Math.max(0.45, garden.innerRadiusM * scaleG);
    const r2W = Math.min(2.85, garden.outerRadiusM * scaleG);
    const BASE_TOP = TABLE_TOP_Y + 0.18;

    return (
      <group>
        {/* Wooden Diorama Base + Green Lawn Surround */}
        <group position={[0, TABLE_TOP_Y, 0]}>
          <RoundedBox args={[6.6, 0.16, 6.2]} radius={0.04} position={[0, 0.08, 0]} castShadow receiveShadow>
            <OakWoodMaterial repeat={[2, 2]} />
          </RoundedBox>
          <mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[6.1, 5.7]} />
            <meshStandardMaterial map={grassMaps.map} normalMap={grassMaps.normalMap} roughness={0.85} />
          </mesh>
        </group>

        {/* Cobblestone Paving Annulus Ring (r1 -> r2) */}
        <mesh position={[0, BASE_TOP + 0.04, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r2W, r2W + 0.04, 0.08, 64]} />
          <meshStandardMaterial map={pavingMaps.map} normalMap={pavingMaps.normalMap} roughness={0.78} />
        </mesh>

        {/* Inner Lush Garden Meadow / Central Fountain Pool */}
        <mesh position={[0, BASE_TOP + 0.055, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r1W, r1W, 0.075, 56]} />
          <PaintMaterial color="#38bdf8" roughness={0.14} metalness={0.05} />
        </mesh>
        {/* Brass & Stone Inner Pool Curb */}
        <mesh position={[0, BASE_TOP + 0.095, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[r1W, 0.036, 12, 56]} />
          <SteelMaterial color="#e2e8f0" roughness={0.45} />
        </mesh>
        {/* Decorative Center Brass Fountain Nozzle */}
        <mesh position={[0, BASE_TOP + 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.14, 0.18, 20]} />
          <BrassMaterial />
        </mesh>

        {/* Perimeter Wooden-and-Brass Fence Posts along Outer Circumference 2*pi*r2 */}
        {Array.from({ length: 24 }).map((_, idx) => {
          const ang = (idx * Math.PI * 2) / 24;
          const fx = Math.cos(ang) * (r2W + 0.02);
          const fz = Math.sin(ang) * (r2W + 0.02);
          return (
            <group key={idx} position={[fx, BASE_TOP + 0.08, fz]}>
              <mesh position={[0, 0.14, 0]} castShadow>
                <cylinderGeometry args={[0.026, 0.03, 0.28, 10]} />
                <OakWoodMaterial />
              </mesh>
              <mesh position={[0, 0.29, 0]}>
                <sphereGeometry args={[0.032, 10, 10]} />
                <BrassMaterial />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, BASE_TOP + 0.27, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[r2W + 0.02, 0.018, 8, 64]} />
          <BrassMaterial />
        </mesh>

        {/* Radius Dimension Callouts */}
        <Rod a={[0, BASE_TOP + 0.14, 0]} b={[r1W, BASE_TOP + 0.14, 0]} radius={0.02}>
          <PaintMaterial color="#0284c7" />
        </Rod>
        <Rod a={[r1W, BASE_TOP + 0.14, 0]} b={[r2W, BASE_TOP + 0.14, 0]} radius={0.024}>
          <PaintMaterial color="#ea580c" />
        </Rod>

        <LabLabel
          position={[r1W * 0.5, BASE_TOP + 0.36, 0]}
          text={`r1=${formatNumID(garden.innerRadiusM, 1)}m`}
          color="#0369a1"
          fontSize={0.16}
        />
        <LabLabel
          position={[(r1W + r2W) * 0.5, BASE_TOP + 0.42, 0]}
          text={`w=${formatNumID(garden.pathWidthM, 1)}m`}
          color="#c2410c"
          fontSize={0.16}
        />
        <LabLabel
          position={[0, BASE_TOP + 0.95, -r2W - 0.35]}
          text={`Luas Jalan = ${formatNumID(garden.pathAreaM2, 1)} m^2 | Biaya ${formatIDR(garden.totalCostIDR)}`}
          color="#0f766e"
          fontSize={0.18}
        />
      </group>
    );
  }

  // ==================== SKENARIO 3: KOMPARASI POTONGAN PIZZA ====================
  if (realWorldScenario === 'pizza') {
    const renderPizza = (
      xCenter: number,
      geoSet: typeof pizzaGeos.A,
      slices: number,
      diamCm: number,
      labelTop: string,
      labelSub: string,
      accentHex: string,
    ) => {
      const r = geoSet.r;
      const half = geoSet.sliceRad * 0.5;
      const mainSweep = Math.PI * 2 - geoSet.sliceRad;
      const crustTube = Math.max(0.052, Math.min(0.088, r * 0.072));
      const panR = r * 1.12;
      const PIZZA_BASE_Y = 0.145;

      // Generate balanced pepperoni, basil leaves, and olive rings per slice
      const pepR = Math.max(0.058, Math.min(0.115, r * 0.095));

      const renderSliceToppings = (sliceIdx: number, yTop: number) => {
        const centerAng = sliceIdx * geoSet.sliceRad;
        const innerDist = r * 0.36;
        const outerDist = r * 0.65;
        const spread = geoSet.sliceRad * 0.22;
        const pepPositions: [number, number][] =
          r > 0.9
            ? [
                [Math.cos(centerAng) * innerDist, -Math.sin(centerAng) * innerDist],
                [Math.cos(centerAng - spread) * outerDist, -Math.sin(centerAng - spread) * outerDist],
                [Math.cos(centerAng + spread) * outerDist, -Math.sin(centerAng + spread) * outerDist],
              ]
            : [
                [Math.cos(centerAng) * (r * 0.48), -Math.sin(centerAng) * (r * 0.48)],
              ];

        const basilAng = centerAng + (sliceIdx % 2 === 0 ? spread * 0.65 : -spread * 0.65);
        const basilDist = r * 0.52;
        const oliveAng = centerAng - (sliceIdx % 2 === 0 ? spread * 0.55 : -spread * 0.55);
        const oliveDist = r * 0.46;

        return (
          <group key={`top-${sliceIdx}`}>
            {pepPositions.map(([px, pz], pi) => (
              <group key={pi} position={[px, yTop, pz]}>
                <mesh castShadow>
                  <cylinderGeometry args={[pepR, pepR * 1.04, 0.016, 16]} />
                  <PaintMaterial color="#a61b1b" roughness={0.34} metalness={0.05} />
                </mesh>
                <mesh position={[0, 0.009, 0]}>
                  <cylinderGeometry args={[pepR * 0.78, pepR * 0.78, 0.004, 14]} />
                  <PaintMaterial color="#cf352e" roughness={0.28} metalness={0.04} />
                </mesh>
              </group>
            ))}
            {/* Fresh green basil leaf */}
            <mesh
              position={[Math.cos(basilAng) * basilDist, yTop + 0.008, -Math.sin(basilAng) * basilDist]}
              rotation={[0.08, basilAng + 0.5, 0.1]}
              scale={[1.4, 0.25, 0.85]}
              castShadow
            >
              <sphereGeometry args={[pepR * 0.58, 10, 8]} />
              <PaintMaterial color="#2f8f3d" roughness={0.42} metalness={0.02} />
            </mesh>
            {/* Sliced black olive ring on larger pizzas */}
            {r > 0.85 && (
              <mesh
                position={[Math.cos(oliveAng) * oliveDist, yTop + 0.007, -Math.sin(oliveAng) * oliveDist]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <torusGeometry args={[pepR * 0.36, pepR * 0.14, 8, 14]} />
                <RubberMaterial color="#27272a" />
              </mesh>
            )}
          </group>
        );
      };

      return (
        <group position={[xCenter, TABLE_TOP_Y, 0]}>
          {/* Dark-Slate Round Artisan Pizza Stone Tray + Brass Lip + Walnut Handle (high contrast on oak!) */}
          <mesh position={[0, 0.035, 0]} castShadow>
            <cylinderGeometry args={[panR * 0.88, panR * 0.92, 0.05, 48]} />
            <RubberMaterial color="#222831" />
          </mesh>
          <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[panR, panR + 0.03, 0.085, 56]} />
            <CastIronMaterial color="#2f3742" />
          </mesh>
          <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[panR - 0.015, 0.022, 10, 56]} />
            <BrassMaterial />
          </mesh>
          <RoundedBox args={[0.24, 0.075, 0.72]} radius={0.025} position={[0, 0.09, panR + 0.3]} castShadow>
            <CastIronMaterial color="#3c2a1e" />
          </RoundedBox>

          {/* Main Pizza Body (360° - 1 Hero Slice) */}
          <group position={[0, PIZZA_BASE_Y, 0]}>
            <mesh geometry={geoSet.mainDough} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <meshStandardMaterial
                map={pizzaCrustMaps.map}
                normalMap={pizzaCrustMaps.normalMap}
                roughness={0.74}
              />
            </mesh>
            <mesh geometry={geoSet.mainCheese} position={[0, 0.054, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <meshStandardMaterial
                map={pizzaCheeseMaps.map}
                normalMap={pizzaCheeseMaps.normalMap}
                roughness={0.38}
                metalness={0.04}
              />
            </mesh>
            {/* Plump Oven-Baked Golden Cornicione Crust Arc */}
            <mesh position={[0, 0.058, 0]} rotation={[-Math.PI / 2, 0, half]} castShadow receiveShadow>
              <torusGeometry args={[r * 0.9, crustTube, 16, 48, mainSweep]} />
              <meshStandardMaterial
                map={pizzaCrustMaps.map}
                normalMap={pizzaCrustMaps.normalMap}
                roughness={0.68}
              />
            </mesh>
            {/* Subtle Cut Crease Grooves between remaining slices */}
            {Array.from({ length: slices - 1 }).map((_, idx) => {
              const a = half + idx * geoSet.sliceRad;
              return (
                <Rod
                  key={idx}
                  a={[0, 0.076, 0]}
                  b={[Math.cos(a) * r * 0.94, 0.076, -Math.sin(a) * r * 0.94]}
                  radius={0.008}
                  castShadow={false}
                >
                  <CastIronMaterial color="#7c2d12" />
                </Rod>
              );
            })}
            {/* Rich Sculptural Toppings across all remaining slices */}
            {Array.from({ length: slices - 1 }).map((_, idx) => renderSliceToppings(idx + 1, 0.078))}
          </group>

          {/* Pulled-Out Real 3D Hero Comparison Slice (complete with crust, cheese, pepperoni, basil & subtle accent rim) */}
          <group position={[0.26, PIZZA_BASE_Y + 0.045, 0]}>
            {/* Subtle geometric highlight base plate showing exact sector footprint */}
            <mesh geometry={geoSet.heroGlow} position={[0, -0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <PaintMaterial color={accentHex} emissive={accentHex} emissiveIntensity={0.45} roughness={0.25} />
            </mesh>
            <mesh geometry={geoSet.heroDough} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <meshStandardMaterial
                map={pizzaCrustMaps.map}
                normalMap={pizzaCrustMaps.normalMap}
                roughness={0.74}
              />
            </mesh>
            <mesh geometry={geoSet.heroCheese} position={[0, 0.054, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <meshStandardMaterial
                map={pizzaCheeseMaps.map}
                normalMap={pizzaCheeseMaps.normalMap}
                roughness={0.38}
                metalness={0.04}
              />
            </mesh>
            <mesh position={[0, 0.058, 0]} rotation={[-Math.PI / 2, 0, -half]} castShadow receiveShadow>
              <torusGeometry args={[r * 0.9, crustTube, 16, 22, geoSet.sliceRad]} />
              <meshStandardMaterial
                map={pizzaCrustMaps.map}
                normalMap={pizzaCrustMaps.normalMap}
                roughness={0.68}
              />
            </mesh>
            {renderSliceToppings(0, 0.078)}
          </group>

          {/* Crisp Brass Diameter Reference Bar across bottom front of stone tray */}
          <Rod a={[-r, 0.16, panR + 0.08]} b={[r, 0.16, panR + 0.08]} radius={0.015}>
            <BrassMaterial />
          </Rod>

          <LabLabel position={[0, 0.62, -panR - 0.32]} text={labelTop} color={accentHex} fontSize={0.18} />
          <LabLabel position={[0, 0.42, panR + 0.68]} text={`d = ${diamCm} cm | ${labelSub}`} color="#334155" fontSize={0.15} />
        </group>
      );
    };

    return (
      <group position={[-0.3, 0, 0]}>
        {renderPizza(
          -2.45,
          pizzaGeos.A,
          pizzaSlicesA,
          pizza.diamACm,
          `Pizza A: ${formatNumID(pizza.totalAreaACm2, 0)} cm^2`,
          `${pizzaSlicesA} ptg = ${formatNumID(pizza.sliceAreaACm2, 1)} cm^2/ptg`,
          '#0284c7',
        )}
        {renderPizza(
          1.9,
          pizzaGeos.B,
          pizzaSlicesB,
          pizza.diamBCm,
          `Pizza B: ${formatNumID(pizza.totalAreaBCm2, 0)} cm^2 (Rasio ${formatNumID(pizza.areaRatioBtoA, 2)}x)`,
          `${pizzaSlicesB} ptg = ${formatNumID(pizza.sliceAreaBCm2, 1)} cm^2/ptg`,
          '#ea580c',
        )}
      </group>
    );
  }

  // ==================== SKENARIO 4: WIPER KACA / JAM DINDING ====================
  const sW = 0.052;
  const isClock = wiperSubMode === 'clock';
  const Rw = isClock ? clockHandR : wiper.outerRadiusCm * sW;
  const rInW = isClock ? 0 : wiper.innerRadiusCm * sW;
  const bladeLen = Math.max(0.2, Rw - rInW);
  const bladeMidY = rInW + bladeLen * 0.5;
  const clockDialR = clockHandR + 0.24;
  const clockCaseR = clockDialR + 0.14;
  const PIVOT_Y = isClock ? TABLE_TOP_Y + clockCaseR + 0.28 : TABLE_TOP_Y + 0.42;
  const fullSweepRad = (wiper.sweepAngleDeg * Math.PI) / 180;
  const halfSweepRad = fullSweepRad * 0.5;
  const arcStartRotZ = isClock ? Math.PI * 0.5 - fullSweepRad : Math.PI * 0.5 - halfSweepRad;

  // Deterministic raindrops scattered strictly OUTSIDE the swept wiper zone on the windshield
  const raindrops = useMemo(() => {
    const pts: { x: number; y: number; r: number }[] = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 65; i++) {
      const x = -2.45 + rand() * 4.9;
      const y = 0.25 + rand() * 2.5; // relative to PIVOT_Y along windshield plane
      const dist = Math.hypot(x, y);
      const angFromUp = Math.abs(Math.atan2(x, y));
      const insideSwept = dist >= rInW - 0.05 && dist <= Rw + 0.05 && angFromUp <= halfSweepRad + 0.04;
      if (!insideSwept) {
        pts.push({ x, y, r: 0.022 + rand() * 0.022 });
      }
    }
    return pts;
  }, [Rw, rInW, halfSweepRad]);

  return (
    <group position={[-0.25, 0, 0]}>
      {isClock ? (
        <group position={[0, TABLE_TOP_Y, 0]}>
          {/* Dark-Slate & Brass Horology Cradle Pedestal seated flush on LabTable (ZERO clipping!) */}
          <RoundedBox args={[2.95, 0.16, 1.08]} radius={0.035} position={[0, 0.08, 0]} castShadow receiveShadow>
            <CastIronMaterial color="#2a3441" />
          </RoundedBox>
          <RoundedBox args={[2.65, 0.08, 0.86]} radius={0.02} position={[0, 0.19, 0]} castShadow>
            <CastIronMaterial color="#374454" />
          </RoundedBox>
          {/* Twin Machined Brass Cradle Saddle Supports gripping lower clock bezel */}
          {[-0.68, 0.68].map((cx) => (
            <group key={cx} position={[cx, 0.28, -0.06]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.075, 0.095, 0.24, 18]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0, 0.13, 0]} castShadow>
                <boxGeometry args={[0.24, 0.06, 0.34]} />
                <BrassMaterial />
              </mesh>
            </group>
          ))}

          {/* Classic Machined Brass Mantel Clock Case + Enamel 1-12 Dial + Fresnel Crystal */}
          <group position={[0, clockCaseR + 0.28, 0]}>
            {/* Cylindrical Brass Drum Housing */}
            <mesh position={[0, 0, -0.18]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[clockCaseR, clockCaseR + 0.02, 0.36, 64]} />
              <BrassMaterial />
            </mesh>
            {/* Dark Recessed Rear Caseback */}
            <mesh position={[0, 0, -0.365]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[clockCaseR * 0.94, clockCaseR * 0.94, 0.02, 48]} />
              <CastIronMaterial color="#252e3a" />
            </mesh>
            {/* Stepped Front Machined Brass Bezel Torus */}
            <mesh position={[0, 0, 0.03]} castShadow>
              <torusGeometry args={[clockDialR + 0.065, 0.085, 18, 64]} />
              <BrassMaterial />
            </mesh>
            {/* Crisp Horology Ivory-Enamel Dial Face with 1-12 Numerals & 60 Minute Ticks */}
            <mesh position={[0, 0, 0.005]} receiveShadow>
              <circleGeometry args={[clockDialR, 64]} />
              <meshStandardMaterial map={clockDialTex} roughness={0.34} metalness={0.04} />
            </mesh>
            {/* Protective Clear Fresnel Watch Glass Crystal */}
            <mesh position={[0, 0, 0.115]} renderOrder={GLASS_RENDER_ORDER}>
              <circleGeometry args={[clockDialR + 0.02, 64]} />
              <Glass opacity={0.07} tint="#f8fafc" edge={0.42} />
            </mesh>
            {/* Top Brass Finial / Carry Ring */}
            <mesh position={[0, clockCaseR + 0.05, -0.14]} castShadow>
              <cylinderGeometry args={[0.06, 0.08, 0.12, 16]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, clockCaseR + 0.2, -0.14]} castShadow>
              <torusGeometry args={[0.14, 0.024, 12, 28]} />
              <BrassMaterial />
            </mesh>
          </group>
        </group>
      ) : (
        <group position={[0, TABLE_TOP_Y, 0]}>
          {/* Automotive Hood & Cowl Test Rig Base with Louver Vents & Dual Washer Nozzles */}
          <RoundedBox args={[6.0, 0.22, 1.48]} radius={0.04} position={[0, 0.11, 0.06]} castShadow receiveShadow>
            <CastIronMaterial color="#2a3441" />
          </RoundedBox>
          {/* Metallic car hood lip */}
          <RoundedBox args={[5.76, 0.1, 0.56]} radius={0.03} position={[0, 0.25, 0.44]} castShadow receiveShadow>
            <PaintMaterial color="#3b5b7a" roughness={0.28} metalness={0.48} />
          </RoundedBox>
          {/* Recessed cowl intake louver slats */}
          {[-1.8, -1.1, -0.4, 0.4, 1.1, 1.8].map((lx) => (
            <mesh key={lx} position={[lx, 0.235, 0.02]} castShadow>
              <boxGeometry args={[0.42, 0.04, 0.18]} />
              <RubberMaterial color="#1f252d" />
            </mesh>
          ))}
          {/* Dual chrome windshield washer nozzles */}
          {[-0.95, 0.95].map((nx) => (
            <mesh key={nx} position={[nx, 0.31, 0.36]} rotation={[0.4, 0, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.032, 0.06, 12]} />
              <ChromeMaterial />
            </mesh>
          ))}

          {/* Tilted Automotive Windshield Frame Assembly (Left/Right A-Pillars + Roof Header + Weatherstrip + Mirror) */}
          <group position={[0, 0.36, -0.02]} rotation={[-0.18, 0, 0]}>
            {/* Tinted Laminated Fresnel Windshield Glass */}
            <mesh position={[0, 1.52, -0.04]} renderOrder={GLASS_RENDER_ORDER}>
              <boxGeometry args={[5.42, 2.94, 0.055]} />
              <Glass opacity={0.2} tint="#bae6fd" edge={0.56} />
            </mesh>
            {/* Left & Right Metallic A-Pillars + Black Rubber Weatherstrip Seals */}
            {[-2.78, 2.78].map((px) => (
              <group key={px} position={[px, 1.52, -0.02]}>
                <RoundedBox args={[0.16, 3.12, 0.16]} radius={0.03} castShadow receiveShadow>
                  <PaintMaterial color="#3b5b7a" roughness={0.28} metalness={0.48} />
                </RoundedBox>
                <RoundedBox args={[0.06, 3.0, 0.1]} radius={0.015} position={[px > 0 ? -0.08 : 0.08, 0, 0]}>
                  <RubberMaterial color="#1f252d" />
                </RoundedBox>
              </group>
            ))}
            {/* Roof Header Rail & Rubber Seal */}
            <RoundedBox args={[5.76, 0.16, 0.16]} radius={0.03} position={[0, 3.06, -0.02]} castShadow receiveShadow>
              <PaintMaterial color="#3b5b7a" roughness={0.28} metalness={0.48} />
            </RoundedBox>
            <RoundedBox args={[5.54, 0.06, 0.1]} radius={0.015} position={[0, 2.96, -0.02]}>
              <RubberMaterial color="#1f252d" />
            </RoundedBox>
            {/* Lower Cowl Rubber Seal */}
            <RoundedBox args={[5.56, 0.08, 0.12]} radius={0.02} position={[0, 0.02, -0.02]}>
              <RubberMaterial color="#1f252d" />
            </RoundedBox>
            {/* Interior Rear-View Mirror behind top center glass */}
            <group position={[0, 2.65, -0.22]}>
              <Rod a={[0, 0.3, 0.14]} b={[0, 0.04, 0]} radius={0.022}>
                <CastIronMaterial />
              </Rod>
              <RoundedBox args={[0.88, 0.22, 0.09]} radius={0.03} castShadow>
                <CastIronMaterial color="#252e3a" />
              </RoundedBox>
            </group>
          </group>
        </group>
      )}

      {/* Swept Zone + Raindrops + Articulated Multi-Part Automotive Wiper Assembly */}
      <group position={[0, PIVOT_Y, isClock ? 0.02 : 0.03]} rotation={[isClock ? 0 : -0.18, 0, 0]}>
        {/* Translucent Swept Clean Zone (Sector or Annulus-Sector) */}
        <mesh geometry={wiperZoneGeo} position={[0, 0, 0.008]}>
          <AcrylicMaterial color="#38bdf8" opacity={0.34} />
        </mesh>

        {/* Glossy Raindrops strictly outside the swept wiper zone */}
        {!isClock &&
          raindrops.map((d, idx) => (
            <mesh key={idx} position={[d.x, d.y, 0.012]} scale={[1, 1.35, 0.45]}>
              <sphereGeometry args={[d.r, 8, 8]} />
              <meshPhysicalMaterial
                color="#e0f2fe"
                roughness={0.06}
                metalness={0.05}
                transparent
                opacity={0.72}
                clearcoat={1}
              />
            </mesh>
          ))}

        {/* Outer Tip Arc Trace (Orange) & Inner Unwiped Arc Trace (Slate) */}
        <mesh position={[0, 0, 0.03]} rotation={[0, 0, arcStartRotZ]}>
          <torusGeometry args={[Rw, 0.026, 10, 48, fullSweepRad]} />
          <PaintMaterial color="#ea580c" emissive="#f97316" emissiveIntensity={0.32} />
        </mesh>
        {!isClock && rInW > 0.06 && (
          <mesh position={[0, 0, 0.026]} rotation={[0, 0, arcStartRotZ]}>
            <torusGeometry args={[rInW, 0.014, 8, 32, fullSweepRad]} />
            <SteelMaterial color="#64748b" />
          </mesh>
        )}

        {/* Splined Drive Pivot & Weather Cap */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.04]} castShadow>
          <cylinderGeometry args={[0.1, 0.115, 0.08, 20]} />
          <CastIronMaterial color="#252d38" />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.08]} castShadow>
          <cylinderGeometry args={[0.062, 0.066, 0.05, 18]} />
          <BrassMaterial />
        </mesh>

        {/* Reference Hour Hand at 12 o'clock when in Clock Mode */}
        {isClock && (
          <group position={[0, 0, 0.055]}>
            <RoundedBox args={[0.062, clockHandR * 0.56, 0.018]} radius={0.008} position={[0, clockHandR * 0.24, 0]} castShadow>
              <CastIronMaterial color="#1e293b" />
            </RoundedBox>
            <mesh position={[0, clockHandR * 0.55, 0]} castShadow>
              <coneGeometry args={[0.042, 0.14, 4]} />
              <CastIronMaterial color="#1e293b" />
            </mesh>
          </group>
        )}

        {/* Articulated Rotating Wiper Arm / Sculpted Clock Minute Hand */}
        <group ref={wiperArmRef} position={[0, 0, 0.075]}>
          {isClock ? (
            <>
              {/* Counterweight tail below center */}
              <RoundedBox args={[0.042, 0.24, 0.016]} radius={0.008} position={[0, -0.1, 0.01]} castShadow>
                <PaintMaterial color="#dc2626" />
              </RoundedBox>
              {/* Tapered crimson minute hand */}
              <RoundedBox args={[0.044, clockHandR * 0.9, 0.016]} radius={0.008} position={[0, clockHandR * 0.45, 0.01]} castShadow>
                <PaintMaterial color="#dc2626" />
              </RoundedBox>
              {/* Sharp spade tip right at outer tip arc */}
              <mesh position={[0, clockHandR * 0.94, 0.01]} castShadow>
                <coneGeometry args={[0.036, 0.14, 4]} />
                <PaintMaterial color="#dc2626" />
              </mesh>
            </>
          ) : (
            <>
              {/* Matte-black spring-hinged pivot boot */}
              <RoundedBox args={[0.11, 0.24, 0.09]} radius={0.02} position={[0, 0.08, 0.02]} castShadow>
                <CastIronMaterial color="#1f2733" />
              </RoundedBox>
              {/* Flat forged stainless-steel wiper stalk arm up to blade center J-hook */}
              <RoundedBox args={[0.042, Math.max(0.18, bladeMidY - 0.1), 0.026]} radius={0.008} position={[0, 0.1 + Math.max(0.18, bladeMidY - 0.1) * 0.5, 0.05]} castShadow>
                <SteelMaterial color="#475569" roughness={0.32} />
              </RoundedBox>
              {/* Sculpted J-Hook Adapter Clip connecting arm to wiper blade spine */}
              <RoundedBox args={[0.075, 0.14, 0.065]} radius={0.015} position={[0, bladeMidY, 0.038]} castShadow>
                <CastIronMaterial color="#1e293b" />
              </RoundedBox>
              {/* Aerodynamic Curved Beam Wiper Blade Spine + Twin Pressure Yoke Claws */}
              <RoundedBox args={[0.048, bladeLen, 0.036]} radius={0.01} position={[0, bladeMidY, 0.022]} castShadow>
                <CastIronMaterial color="#1e293b" />
              </RoundedBox>
              {[-0.28, 0.28].map((frac) => (
                <Rod
                  key={frac}
                  a={[0, bladeMidY, 0.045]}
                  b={[0, bladeMidY + bladeLen * frac, 0.022]}
                  radius={0.014}
                >
                  <SteelMaterial color="#334155" />
                </Rod>
              ))}
              {/* Graphite Rubber Squeegee Edge pressing flush against windshield glass */}
              <mesh position={[0, bladeMidY, -0.004]} castShadow>
                <boxGeometry args={[0.016, bladeLen * 1.01, 0.038]} />
                <RubberMaterial color="#181c22" />
              </mesh>
              {/* Brass End-Caps at blade tips */}
              {[rInW, Rw].map((ty) => (
                <mesh key={ty} position={[0, ty, 0.018]} castShadow>
                  <boxGeometry args={[0.052, 0.032, 0.042]} />
                  <BrassMaterial />
                </mesh>
              ))}
            </>
          )}
        </group>

        <LabLabel
          position={[0, isClock ? clockCaseR + 0.56 : 3.32, 0.08]}
          text={
            isClock
              ? `Busur Jarum = ${formatNumID(wiper.tipArcCm, 1)} cm | Luas = ${formatNumID(wiper.sweptAreaCm2, 1)} cm^2`
              : `Sapuan Wiper ${wiper.sweepAngleDeg} deg | Busur = ${formatNumID(wiper.tipArcCm, 1)} cm | Luas = ${formatNumID(wiper.sweptAreaCm2, 1)} cm^2`
          }
          color="#0369a1"
          fontSize={0.18}
        />
      </group>
    </group>
  );
};
