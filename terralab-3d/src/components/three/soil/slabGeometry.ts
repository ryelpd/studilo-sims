import * as THREE from 'three';
import { TILE } from '../textures';

/**
 * A box whose top and bottom faces follow height functions — one soil
 * horizon between two wavy interfaces. UVs are world-space (one tile per
 * TILE units) so neighbouring layers share texel density, cut faces map
 * x/y (front & back) or z/y (sides), top & bottom map x/z.
 */
export function slabGeometry(
  w: number,
  d: number,
  top: (x: number, z: number) => number,
  bottom: (x: number, z: number) => number,
  segX = 48,
  segZ = 18,
  tile = TILE,
) {
  const g = new THREE.BoxGeometry(w, 1, d, segX, 1, segZ);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nrm = g.attributes.normal as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = pos.getY(i) > 0 ? top(x, z) : bottom(x, z);
    pos.setY(i, y);
    const nx = Math.abs(nrm.getX(i));
    const nz = Math.abs(nrm.getZ(i));
    if (nz > 0.5) uv.setXY(i, (x * Math.sign(nrm.getZ(i)) + 100) / tile, y / tile);
    else if (nx > 0.5) uv.setXY(i, (-z * Math.sign(nrm.getX(i)) + 100) / tile, y / tile);
    else uv.setXY(i, (x + 100) / tile, (z + 100) / tile);
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
