import * as THREE from 'three';

/* ============================================================================
 * "Image world" for the mirror room. Copies of the toy, table and classroom
 * are re-drawn through the mirror's imaging map and rendered with the main
 * camera into an FBO; the mirror face samples that FBO in screen space.
 *
 * Paraxial spherical mirror (vertex at c, axis +Z, focal length F; F → ∞ for
 * a flat mirror) as one homogeneous 4×4 matrix (mirror frame):
 *     (x, y, z) → (F·x, F·y, −F·z) / (F − z)
 * i.e. lateral size × F/(F − z) and image depth −F·z/(F − z): exactly
 * mirrorImage() for every point at once. The map is applied in the vertex
 * shader (world position → image position, divided by w) so lighting stays
 * correct; image normals are reflected (upright) or point-mirrored (inverted).
 * Pieces of the world must stay on one side of the focal plane (w > 0).
 * ========================================================================== */

export interface ImageUniforms {
  uImg: { value: THREE.Matrix4 };
  uImgN: { value: THREE.Matrix3 };
}

export function makeImageUniforms(): ImageUniforms {
  return { uImg: { value: new THREE.Matrix4() }, uImgN: { value: new THREE.Matrix3() } };
}

/**
 * @param F focal length (> 0 concave, < 0 convex, Infinity flat)
 * @param sign ±1 so that w = sign·(F − z) > 0 for the pieces of this group
 */
export function setImageMap(u: ImageUniforms, c: THREE.Vector3, F: number, sign: 1 | -1, inverted: boolean) {
  const rel = new THREE.Matrix4();
  if (!Number.isFinite(F)) rel.makeScale(1, 1, -1);
  else rel.set(sign * F, 0, 0, 0, 0, sign * F, 0, 0, 0, 0, -sign * F, 0, 0, 0, -sign, sign * F);
  const to = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z);
  const from = new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z);
  u.uImg.value.copy(to).multiply(rel).multiply(from);
  if (inverted) u.uImgN.value.set(-1, 0, 0, 0, -1, 0, 0, 0, -1);
  else u.uImgN.value.set(1, 0, 0, 0, 1, 0, 0, 0, -1);
}

const PATCHED = Symbol('bayanganImage');

/** Route a material's vertices through the image map (idempotent). */
export function patchImageMaterial(m: THREE.Material, u: ImageUniforms) {
  const tagged = m as THREE.Material & { [PATCHED]?: ImageUniforms };
  if (tagged[PATCHED] === u) return;
  const first = !tagged[PATCHED];
  tagged[PATCHED] = u;
  // the map is orientation-reversing (a reflection): front faces turn around
  if (first) {
    if (m.side === THREE.FrontSide) m.side = THREE.BackSide;
    else if (m.side === THREE.BackSide) m.side = THREE.FrontSide;
  }
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uImg = u.uImg;
    shader.uniforms.uImgN = u.uImgN;
    shader.vertexShader =
      'uniform mat4 uImg;\nuniform mat3 uImgN;\n' +
      shader.vertexShader
        .replace(
          '#include <project_vertex>',
          `vec4 imgP = uImg * ( modelMatrix * vec4( transformed, 1.0 ) );
          vec4 mvPosition = viewMatrix * vec4( imgP.xyz / imgP.w, 1.0 );
          gl_Position = projectionMatrix * mvPosition;`,
        )
        .replace(
          '#include <defaultnormal_vertex>',
          `#include <defaultnormal_vertex>
          transformedNormal = normalize( mat3( viewMatrix ) * ( uImgN * ( transpose( mat3( viewMatrix ) ) * transformedNormal ) ) );`,
        );
    shader.fragmentShader = shader.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = gl_FrontFacing ? - 1.0 : 1.0;');
  };
  m.customProgramCacheKey = () => 'bayangan-image-v1';
  m.needsUpdate = true;
}

/** Patch every mesh below `root` (bounding volumes are meaningless after the map). */
export function patchImageTree(root: THREE.Object3D, u: ImageUniforms) {
  root.traverse((o) => {
    o.frustumCulled = false;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => m && patchImageMaterial(m, u));
  });
}
