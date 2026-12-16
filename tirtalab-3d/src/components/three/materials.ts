import * as THREE from 'three';

/* ============================================================================
 * Shared shader patches (onBeforeCompile) for the TirtaLab diorama:
 *  - water: two-layer scrolling normal maps + sun glints
 *  - soil: splat blending (sand / rock) on top faces and a wet, saturated
 *    groundwater zone (darker, glossy, blue pores, twinkling glints) on cut faces
 * All animated materials share one time uniform updated once per frame.
 * ========================================================================== */

export const SHARED_UNIFORMS = {
  uTime: { value: 0 },
  /** World-space direction TOWARDS the key light (sun). */
  uSunDir: { value: new THREE.Vector3(-7.5, 13, 8.5).normalize() },
};

/* ------------------------------------------------------------------ water */

export interface WaterUniforms {
  uFlow: { value: THREE.Vector2 };
  uGlint: { value: number };
  uRipple2: { value: number };
}

export function makeWaterUniforms(): WaterUniforms {
  return {
    uFlow: { value: new THREE.Vector2(0.06, 0.02) },
    uGlint: { value: 2.2 },
    uRipple2: { value: 1 },
  };
}

export function patchWaterMaterial(mat: THREE.MeshStandardMaterial, u: WaterUniforms, key: string) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = SHARED_UNIFORMS.uTime;
    sh.uniforms.uSunDir = SHARED_UNIFORMS.uSunDir;
    sh.uniforms.uFlow = u.uFlow;
    sh.uniforms.uGlint = u.uGlint;
    sh.uniforms.uRipple2 = u.uRipple2;
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime; uniform vec2 uFlow; uniform float uGlint; uniform float uRipple2; uniform vec3 uSunDir;`
      )
      .replace(
        'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        `vec3 wn1 = texture2D( normalMap, vNormalMapUv + uFlow * uTime ).xyz * 2.0 - 1.0;
	vec3 wn2 = texture2D( normalMap, vNormalMapUv * 1.71 + vec2( 0.37, 0.61 ) + vec2( -uFlow.y * 0.8 + 0.011, uFlow.x * 0.9 - 0.017 ) * uTime ).xyz * 2.0 - 1.0;
	vec3 mapN = normalize( vec3( wn1.xy + wn2.xy * uRipple2, wn1.z ) );`
      )
      .replace(
        '#include <opaque_fragment>',
        `{
		vec3 sunV = normalize( ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz );
		vec3 rv = reflect( -normalize( vViewPosition ), normal );
		float gl = pow( max( dot( rv, sunV ), 0.0 ), 700.0 );
		outgoingLight += vec3( 1.0, 0.96, 0.86 ) * gl * uGlint;
	}
	#include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => `tl-water-${key}`;
}

/* ------------------------------------------------------------------- soil */

export interface SoilLayer {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  color: THREE.Color;
}

export interface SoilUniforms {
  uWetY: { value: number };
  uWetTint: { value: THREE.Color };
  uSandY: { value: number };
  uRockSlope: { value: number };
  uRockY: { value: number };
  uBColor: { value: THREE.Color };
  uCColor: { value: THREE.Color };
  uBScale: { value: number };
  uCScale: { value: number };
  tBMap: { value: THREE.Texture | null };
  tBNrm: { value: THREE.Texture | null };
  tBRgh: { value: THREE.Texture | null };
  tCMap: { value: THREE.Texture | null };
  tCNrm: { value: THREE.Texture | null };
  tCRgh: { value: THREE.Texture | null };
}

export function makeSoilUniforms(): SoilUniforms {
  return {
    uWetY: { value: -100 },
    uWetTint: { value: new THREE.Color('#2f7fb8') },
    uSandY: { value: -100 },
    uRockSlope: { value: -2 },
    uRockY: { value: 100 },
    uBColor: { value: new THREE.Color('#ffffff') },
    uCColor: { value: new THREE.Color('#ffffff') },
    uBScale: { value: 1 },
    uCScale: { value: 1 },
    tBMap: { value: null },
    tBNrm: { value: null },
    tBRgh: { value: null },
    tCMap: { value: null },
    tCNrm: { value: null },
    tCRgh: { value: null },
  };
}

export interface SoilFeatures {
  sand?: boolean;
  rock?: boolean;
  wet?: boolean;
}

export function patchSoilMaterial(mat: THREE.MeshStandardMaterial, u: SoilUniforms, f: SoilFeatures) {
  const defs = [f.sand ? '#define SOIL_SAND' : '', f.rock ? '#define SOIL_ROCK' : '', f.wet ? '#define SOIL_WET' : '']
    .filter(Boolean)
    .join('\n');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.uniforms.uTime = SHARED_UNIFORMS.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSoilW;\nvarying vec3 vSoilN;`)
      .replace(
        '#include <fog_vertex>',
        `#include <fog_vertex>
	vSoilW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
	vSoilN = normalize( mat3( modelMatrix ) * objectNormal );`
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${defs}
varying vec3 vSoilW;
varying vec3 vSoilN;
uniform float uTime;
uniform float uWetY; uniform vec3 uWetTint;
uniform float uSandY; uniform float uRockSlope; uniform float uRockY;
uniform vec3 uBColor; uniform vec3 uCColor; uniform float uBScale; uniform float uCScale;
uniform sampler2D tBMap; uniform sampler2D tBNrm; uniform sampler2D tBRgh;
uniform sampler2D tCMap; uniform sampler2D tCNrm; uniform sampler2D tCRgh;
float soilWB; float soilWC; float soilWet; float soilLine;
float soilHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float soilNoise( vec2 p ) {
	vec2 i = floor( p ); vec2 fr = fract( p ); fr = fr * fr * ( 3.0 - 2.0 * fr );
	return mix( mix( soilHash( i ), soilHash( i + vec2( 1.0, 0.0 ) ), fr.x ), mix( soilHash( i + vec2( 0.0, 1.0 ) ), soilHash( i + vec2( 1.0, 1.0 ) ), fr.x ), fr.y );
}
void soilWeights() {
	float n = soilNoise( vSoilW.xz * 3.1 ) * 0.6 + soilNoise( vSoilW.xz * 9.7 ) * 0.4;
	soilWB = 0.0; soilWC = 0.0; soilWet = 0.0; soilLine = 0.0;
#ifdef SOIL_SAND
	soilWB = 1.0 - smoothstep( uSandY - 0.05, uSandY + 0.07, vSoilW.y + ( n - 0.5 ) * 0.12 );
#endif
#ifdef SOIL_ROCK
	float slope = smoothstep( uRockSlope + 0.1, uRockSlope - 0.12, vSoilN.y + ( n - 0.5 ) * 0.16 );
	float alt = smoothstep( uRockY - 0.2, uRockY + 0.25, vSoilW.y + ( n - 0.5 ) * 0.5 );
	soilWC = clamp( max( slope, alt ), 0.0, 1.0 ) * ( 1.0 - soilWB );
#endif
#ifdef SOIL_WET
	float wy = uWetY + sin( vSoilW.x * 5.0 + uTime * 1.3 ) * 0.008 + sin( vSoilW.z * 4.0 - uTime ) * 0.006;
	soilWet = 1.0 - smoothstep( wy - 0.03, wy + 0.01, vSoilW.y );
	soilLine = 1.0 - smoothstep( 0.0, 0.016, abs( vSoilW.y - wy ) );
#endif
}`
      )
      .replace('void main() {', 'void main() {\n\tsoilWeights();')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
#ifdef SOIL_SAND
	diffuseColor.rgb = mix( diffuseColor.rgb, texture2D( tBMap, vMapUv * uBScale ).rgb * uBColor, soilWB );
#endif
#ifdef SOIL_ROCK
	diffuseColor.rgb = mix( diffuseColor.rgb, texture2D( tCMap, vMapUv * uCScale ).rgb * uCColor, soilWC );
#endif
#ifdef SOIL_WET
	{
		float lum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
		float pore = 1.0 - smoothstep( 0.04, 0.28, lum );
		vec3 wetC = diffuseColor.rgb * 0.52 + uWetTint * 0.06;
		wetC = mix( wetC, uWetTint * 0.5, pore * 0.4 );
		diffuseColor.rgb = mix( diffuseColor.rgb, wetC, soilWet );
	}
#endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
#ifdef SOIL_SAND
	roughnessFactor = mix( roughnessFactor, texture2D( tBRgh, vMapUv * uBScale ).g * 0.95, soilWB );
#endif
#ifdef SOIL_ROCK
	roughnessFactor = mix( roughnessFactor, texture2D( tCRgh, vMapUv * uCScale ).g * 0.9, soilWC );
#endif
#ifdef SOIL_WET
	roughnessFactor = mix( roughnessFactor, 0.22, soilWet * 0.9 );
#endif`
      )
      .replace(
        'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        `vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
#ifdef SOIL_SAND
	mapN = mix( mapN, texture2D( tBNrm, vMapUv * uBScale ).xyz * 2.0 - 1.0, soilWB );
#endif
#ifdef SOIL_ROCK
	mapN = mix( mapN, texture2D( tCNrm, vMapUv * uCScale ).xyz * 2.0 - 1.0, soilWC );
#endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
#ifdef SOIL_WET
	{
		vec2 cell = floor( vec2( vSoilW.x + vSoilW.z, vSoilW.y ) * 30.0 );
		float tw = soilHash( cell + floor( uTime * 1.7 + soilHash( cell ) * 5.0 ) );
		float glint = step( 0.994, tw ) * soilWet;
		totalEmissiveRadiance += vec3( 0.55, 0.85, 1.0 ) * glint * 0.6;
		totalEmissiveRadiance += vec3( 0.35, 0.7, 1.0 ) * soilLine * 0.55;
		totalEmissiveRadiance += uWetTint * soilWet * 0.035;
	}
#endif`
      );
  };
  mat.customProgramCacheKey = () => `tl-soil-${f.sand ? 's' : ''}${f.rock ? 'r' : ''}${f.wet ? 'w' : ''}`;
}
