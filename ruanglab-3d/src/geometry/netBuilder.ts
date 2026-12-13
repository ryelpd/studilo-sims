import * as THREE from 'three';
import {
  BaseSides,
  SolidDims,
  SolidType,
  formatNumID,
  polyApothem,
  polyArea,
} from '../math/solidEngine';
import { FaceRole, WORLD_PER_CM } from './solidGeometry';

export interface NetFace {
  id: string;
  role: FaceRole;
  label: string;
  color: string;
  poly: THREE.Vector2[]; // global flat XZ coordinates (world units)
  parentId: string | null;
  hingeA?: THREE.Vector3;
  axis?: THREE.Vector3;
  signedFold: number; // angle in radians at folded u=0 state
  areaCm2: number;
  formula: string;
  overlap?: boolean;
}

export interface NetPattern {
  id: string;
  name: string;
  valid: boolean;
  warning?: string;
  faces: NetFace[];
  flatCenterOffset: THREE.Vector2;
}

const ROLE_COLORS = {
  alas: '#93c5fd',
  tutup: '#86efac',
  overlap: '#f87171',
  tegak: ['#fcd34d', '#fda4af', '#c4b5fd', '#5eead4', '#fdba74', '#a5b4fc'],
};

function centroid2(poly: THREE.Vector2[]): THREE.Vector2 {
  const c = new THREE.Vector2();
  for (const p of poly) c.add(p);
  return c.divideScalar(Math.max(1, poly.length));
}

function rectLocal(L: number, D: number): THREE.Vector2[] {
  return [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(L, 0),
    new THREE.Vector2(L, D),
    new THREE.Vector2(0, D),
  ];
}

function isoTriLocal(a: number, h: number): THREE.Vector2[] {
  return [new THREE.Vector2(0, 0), new THREE.Vector2(a, 0), new THREE.Vector2(a * 0.5, h)];
}

function ngonLocalOnEdge(n: number, a: number): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
  let ang = 0;
  let cur = new THREE.Vector2(0, 0);
  const step = (Math.PI * 2) / n;
  for (let i = 0; i < n - 1; i++) {
    cur = new THREE.Vector2(cur.x + a * Math.cos(ang), cur.y + a * Math.sin(ang));
    pts.push(cur);
    ang += step;
  }
  return pts;
}

function addChildFace(
  faces: NetFace[],
  parentId: string,
  edgeIndex: number,
  localPoly: THREE.Vector2[],
  foldAngle: number,
  meta: {
    id: string;
    role: FaceRole;
    label: string;
    color: string;
    areaCm2: number;
    formula: string;
    overlap?: boolean;
  },
): NetFace {
  const parent = faces.find((f) => f.id === parentId);
  if (!parent) throw new Error(`Missing parent face ${parentId}`);

  const P = parent.poly;
  const A = P[edgeIndex];
  const B = P[(edgeIndex + 1) % P.length];
  const edgeVec = B.clone().sub(A);
  const L = edgeVec.length();
  const ex = edgeVec.clone().divideScalar(Math.max(1e-6, L));
  const ey = new THREE.Vector2(-ex.y, ex.x);

  const edgeMid = A.clone().add(B).multiplyScalar(0.5);
  const pCentroid = centroid2(P);
  if (ey.dot(edgeMid.clone().sub(pCentroid)) < 0) {
    ey.negate();
  }

  const globalPoly = localPoly.map((lp) => A.clone().addScaledVector(ex, lp.x).addScaledVector(ey, lp.y));
  const childCentroid = centroid2(globalPoly);

  const hingeA = new THREE.Vector3(A.x, 0, A.y);
  const B3 = new THREE.Vector3(B.x, 0, B.y);
  const axis = B3.clone().sub(hingeA).normalize();

  const testVec = new THREE.Vector3(childCentroid.x, 0, childCentroid.y).sub(hingeA);
  testVec.applyAxisAngle(axis, 0.3);
  const sign = testVec.y > 0 ? 1 : -1;

  const face: NetFace = {
    id: meta.id,
    role: meta.role,
    label: meta.label,
    color: meta.overlap ? ROLE_COLORS.overlap : meta.color,
    poly: globalPoly,
    parentId,
    hingeA,
    axis,
    signedFold: sign * foldAngle,
    areaCm2: meta.areaCm2,
    formula: meta.formula,
    overlap: meta.overlap,
  };
  faces.push(face);
  return face;
}

function computeFlatCenterOffset(faces: NetFace[]): THREE.Vector2 {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const f of faces) {
    for (const v of f.poly) {
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
    }
  }
  return new THREE.Vector2((minX + maxX) * 0.5, (minY + maxY) * 0.5);
}

/**
 * Evaluates a face's folded 3D world centroid at u=0 (used for visual verification & unit tests).
 */
export function evaluateFaceWorldTransform(face: NetFace, allFaces: NetFace[], unfold01: number): THREE.Matrix4 {
  const mat = new THREE.Matrix4().identity();
  if (face.parentId && face.hingeA && face.axis) {
    const parent = allFaces.find((f) => f.id === face.parentId);
    if (parent) {
      mat.multiply(evaluateFaceWorldTransform(parent, allFaces, unfold01));
    }
    const angle = face.signedFold * (1 - unfold01);
    const tPos = new THREE.Matrix4().makeTranslation(face.hingeA.x, face.hingeA.y, face.hingeA.z);
    const rot = new THREE.Matrix4().makeRotationAxis(face.axis, angle);
    const tNeg = new THREE.Matrix4().makeTranslation(-face.hingeA.x, -face.hingeA.y, -face.hingeA.z);
    mat.multiply(tPos).multiply(rot).multiply(tNeg);
  }
  return mat;
}

export function getNets(
  solid: Extract<SolidType, 'kubus' | 'balok' | 'prisma' | 'limas'>,
  dims: SolidDims,
  n: BaseSides,
  scale = WORLD_PER_CM,
): NetPattern[] {
  if (solid === 'kubus' || solid === 'balok') {
    const pCm = solid === 'kubus' ? dims.s : dims.p;
    const lCm = solid === 'kubus' ? dims.s : dims.l;
    const tCm = solid === 'kubus' ? dims.s : dims.t;
    const p = pCm * scale;
    const l = lCm * scale;
    const t = tCm * scale;
    const fold = Math.PI * 0.5;

    const areaPL = pCm * lCm;
    const areaPT = pCm * tCm;
    const areaLT = lCm * tCm;
    const fPL = `${formatNumID(pCm, 1)} x ${formatNumID(lCm, 1)} = ${formatNumID(areaPL, 1)} cm^2`;
    const fPT = `${formatNumID(pCm, 1)} x ${formatNumID(tCm, 1)} = ${formatNumID(areaPT, 1)} cm^2`;
    const fLT = `${formatNumID(lCm, 1)} x ${formatNumID(tCm, 1)} = ${formatNumID(areaLT, 1)} cm^2`;

    const makeBottom = (): NetFace => ({
      id: 'alas',
      role: 'alas',
      label: 'Alas',
      color: ROLE_COLORS.alas,
      poly: [
        new THREE.Vector2(-p / 2, -l / 2), // e0: north -> +X (len p)
        new THREE.Vector2(p / 2, -l / 2), // e1: east -> +Z (len l)
        new THREE.Vector2(p / 2, l / 2), // e2: south -> -X (len p)
        new THREE.Vector2(-p / 2, l / 2), // e3: west -> -Z (len l)
      ],
      parentId: null,
      signedFold: 0,
      areaCm2: areaPL,
      formula: fPL,
    });

    // Pattern 1: Salib 1-4-1
    const salibFaces: NetFace[] = [makeBottom()];
    addChildFace(salibFaces, 'alas', 0, rectLocal(p, t), fold, {
      id: 'belakang',
      role: 'tegak',
      label: 'Belakang',
      color: ROLE_COLORS.tegak[0],
      areaCm2: areaPT,
      formula: fPT,
    });
    addChildFace(salibFaces, 'alas', 2, rectLocal(p, t), fold, {
      id: 'depan',
      role: 'tegak',
      label: 'Depan',
      color: ROLE_COLORS.tegak[1],
      areaCm2: areaPT,
      formula: fPT,
    });
    addChildFace(salibFaces, 'depan', 2, rectLocal(p, l), fold, {
      id: 'tutup',
      role: 'tutup',
      label: 'Tutup',
      color: ROLE_COLORS.tutup,
      areaCm2: areaPL,
      formula: fPL,
    });
    addChildFace(salibFaces, 'alas', 3, rectLocal(l, t), fold, {
      id: 'kiri',
      role: 'tegak',
      label: 'Kiri',
      color: ROLE_COLORS.tegak[2],
      areaCm2: areaLT,
      formula: fLT,
    });
    addChildFace(salibFaces, 'alas', 1, rectLocal(l, t), fold, {
      id: 'kanan',
      role: 'tegak',
      label: 'Kanan',
      color: ROLE_COLORS.tegak[3],
      areaCm2: areaLT,
      formula: fLT,
    });

    // Pattern 2: Pola T (tutup & sayap kiri-kanan menempel di sisi belakang)
    const tFaces: NetFace[] = [makeBottom()];
    addChildFace(tFaces, 'alas', 0, rectLocal(p, t), fold, {
      id: 'belakang',
      role: 'tegak',
      label: 'Belakang',
      color: ROLE_COLORS.tegak[0],
      areaCm2: areaPT,
      formula: fPT,
    });
    addChildFace(tFaces, 'belakang', 2, rectLocal(p, l), fold, {
      id: 'tutup',
      role: 'tutup',
      label: 'Tutup',
      color: ROLE_COLORS.tutup,
      areaCm2: areaPL,
      formula: fPL,
    });
    addChildFace(tFaces, 'tutup', 3, rectLocal(l, t), fold, {
      id: 'kiri',
      role: 'tegak',
      label: 'Kiri',
      color: ROLE_COLORS.tegak[2],
      areaCm2: areaLT,
      formula: fLT,
    });
    addChildFace(tFaces, 'tutup', 1, rectLocal(l, t), fold, {
      id: 'kanan',
      role: 'tegak',
      label: 'Kanan',
      color: ROLE_COLORS.tegak[3],
      areaCm2: areaLT,
      formula: fLT,
    });
    addChildFace(tFaces, 'alas', 2, rectLocal(p, t), fold, {
      id: 'depan',
      role: 'tegak',
      label: 'Depan',
      color: ROLE_COLORS.tegak[1],
      areaCm2: areaPT,
      formula: fPT,
    });

    // Pattern 3: Zig-zag 1-4-1 (sayap bergeser berlawanan arah)
    const zigFaces: NetFace[] = [makeBottom()];
    addChildFace(zigFaces, 'alas', 3, rectLocal(l, t), fold, {
      id: 'kiri',
      role: 'tegak',
      label: 'Kiri',
      color: ROLE_COLORS.tegak[2],
      areaCm2: areaLT,
      formula: fLT,
    });
    // kiri.e1 is its north edge (length t) -> fold belakang with depth p!
    addChildFace(zigFaces, 'kiri', 1, rectLocal(t, p), fold, {
      id: 'belakang',
      role: 'tegak',
      label: 'Belakang',
      color: ROLE_COLORS.tegak[0],
      areaCm2: areaPT,
      formula: fPT,
    });
    addChildFace(zigFaces, 'alas', 2, rectLocal(p, t), fold, {
      id: 'depan',
      role: 'tegak',
      label: 'Depan',
      color: ROLE_COLORS.tegak[1],
      areaCm2: areaPT,
      formula: fPT,
    });
    addChildFace(zigFaces, 'alas', 1, rectLocal(l, t), fold, {
      id: 'kanan',
      role: 'tegak',
      label: 'Kanan',
      color: ROLE_COLORS.tegak[3],
      areaCm2: areaLT,
      formula: fLT,
    });
    addChildFace(zigFaces, 'kanan', 2, rectLocal(l, p), fold, {
      id: 'tutup',
      role: 'tutup',
      label: 'Tutup',
      color: ROLE_COLORS.tutup,
      areaCm2: areaPL,
      formula: fPL,
    });

    // Pattern 4: Pola Tidak Valid 2x3 (saat dilipat kembali, backL menumpuk tepat di atas kiri & backR di atas kanan!)
    const invFaces: NetFace[] = [makeBottom()];
    addChildFace(invFaces, 'alas', 3, rectLocal(l, t), fold, {
      id: 'kiri',
      role: 'tegak',
      label: 'Kiri',
      color: ROLE_COLORS.tegak[2],
      areaCm2: areaLT,
      formula: fLT,
    });
    addChildFace(invFaces, 'alas', 1, rectLocal(l, t), fold, {
      id: 'kanan',
      role: 'tegak',
      label: 'Kanan',
      color: ROLE_COLORS.tegak[3],
      areaCm2: areaLT,
      formula: fLT,
    });
    addChildFace(invFaces, 'alas', 0, rectLocal(p, t), fold, {
      id: 'belakang',
      role: 'tegak',
      label: 'Belakang',
      color: ROLE_COLORS.tegak[0],
      areaCm2: areaPT,
      formula: fPT,
    });
    addChildFace(invFaces, 'belakang', 3, rectLocal(t, l), fold, {
      id: 'tumpuk_kiri',
      role: 'tegak',
      label: 'Tumpuk Kiri!',
      color: ROLE_COLORS.overlap,
      areaCm2: areaLT,
      formula: fLT,
      overlap: true,
    });
    addChildFace(invFaces, 'belakang', 1, rectLocal(t, l), fold, {
      id: 'tumpuk_kanan',
      role: 'tegak',
      label: 'Tumpuk Kanan!',
      color: ROLE_COLORS.overlap,
      areaCm2: areaLT,
      formula: fLT,
      overlap: true,
    });

    return [
      { id: 'salib', name: 'Salib 1-4-1', valid: true, faces: salibFaces, flatCenterOffset: computeFlatCenterOffset(salibFaces) },
      { id: 'pola_t', name: 'Pola T', valid: true, faces: tFaces, flatCenterOffset: computeFlatCenterOffset(tFaces) },
      { id: 'zigzag', name: '1-4-1 Zig-zag', valid: true, faces: zigFaces, flatCenterOffset: computeFlatCenterOffset(zigFaces) },
      {
        id: 'invalid_2x3',
        name: 'Pola Tidak Valid (2x3)',
        valid: false,
        warning: 'Pola Tidak Valid: Sisi merah saling bertumpuk saat dilipat & tidak ada tutup!',
        faces: invFaces,
        flatCenterOffset: computeFlatCenterOffset(invFaces),
      },
    ];
  }

  // PRISMA SEGI-n
  const aCm = dims.a;
  const tCm = dims.t;
  const a = aCm * scale;
  const t = tCm * scale;
  const baseAreaCm2 = polyArea(n, aCm);
  const latAreaCm2 = aCm * tCm;
  const baseFormula = `L_alas = ${formatNumID(baseAreaCm2, 1)} cm^2`;
  const latFormula = `${formatNumID(aCm, 1)} x ${formatNumID(tCm, 1)} = ${formatNumID(latAreaCm2, 1)} cm^2`;

  // Construct centered regular n-gon on XZ floor with e0 at front (+z)
  const makeCenteredNgon = (): THREE.Vector2[] => {
    const R = a / (2 * Math.sin(Math.PI / n));
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < n; i++) {
      // Match buildPolyhedron: edge 0->1 at +Z (in flat 2D Vector2, y corresponds to world z)
      const theta = -Math.PI / 2 - Math.PI / n + (i * Math.PI * 2) / n;
      pts.push(new THREE.Vector2(R * Math.cos(theta), -R * Math.sin(theta)));
    }
    return pts;
  };

  if (solid === 'prisma') {
    const fold90 = Math.PI * 0.5;
    const extAngle = (Math.PI * 2) / n;

    // Pattern 1: Alas di Tengah ("Bunga")
    const bungaFaces: NetFace[] = [
      {
        id: 'alas',
        role: 'alas',
        label: 'Alas',
        color: ROLE_COLORS.alas,
        poly: makeCenteredNgon(),
        parentId: null,
        signedFold: 0,
        areaCm2: baseAreaCm2,
        formula: baseFormula,
      },
    ];
    for (let i = 0; i < n; i++) {
      addChildFace(bungaFaces, 'alas', i, rectLocal(a, t), fold90, {
        id: `tegak_${i}`,
        role: 'tegak',
        label: `Tegak ${i + 1}`,
        color: ROLE_COLORS.tegak[i % ROLE_COLORS.tegak.length],
        areaCm2: latAreaCm2,
        formula: latFormula,
      });
    }
    addChildFace(bungaFaces, 'tegak_0', 2, ngonLocalOnEdge(n, a), fold90, {
      id: 'tutup',
      role: 'tutup',
      label: 'Tutup',
      color: ROLE_COLORS.tutup,
      areaCm2: baseAreaCm2,
      formula: baseFormula,
    });

    // Pattern 2: Selimut Memanjang ("Pita")
    const pitaFaces: NetFace[] = [
      {
        id: 'alas',
        role: 'alas',
        label: 'Alas',
        color: ROLE_COLORS.alas,
        poly: makeCenteredNgon(),
        parentId: null,
        signedFold: 0,
        areaCm2: baseAreaCm2,
        formula: baseFormula,
      },
    ];
    addChildFace(pitaFaces, 'alas', 0, rectLocal(a, t), fold90, {
      id: 'tegak_0',
      role: 'tegak',
      label: 'Tegak 1',
      color: ROLE_COLORS.tegak[0],
      areaCm2: latAreaCm2,
      formula: latFormula,
    });
    addChildFace(pitaFaces, 'tegak_0', 2, ngonLocalOnEdge(n, a), fold90, {
      id: 'tutup',
      role: 'tutup',
      label: 'Tutup',
      color: ROLE_COLORS.tutup,
      areaCm2: baseAreaCm2,
      formula: baseFormula,
    });
    for (let k = 1; k < n; k++) {
      const prevId = `tegak_${k - 1}`;
      const edgeIdx = k === 1 ? 1 : 2;
      addChildFace(pitaFaces, prevId, edgeIdx, rectLocal(t, a), extAngle, {
        id: `tegak_${k}`,
        role: 'tegak',
        label: `Tegak ${k + 1}`,
        color: ROLE_COLORS.tegak[k % ROLE_COLORS.tegak.length],
        areaCm2: latAreaCm2,
        formula: latFormula,
      });
    }

    return [
      { id: 'bunga', name: 'Alas di Tengah', valid: true, faces: bungaFaces, flatCenterOffset: computeFlatCenterOffset(bungaFaces) },
      { id: 'pita', name: 'Selimut Memanjang', valid: true, faces: pitaFaces, flatCenterOffset: computeFlatCenterOffset(pitaFaces) },
    ];
  }

  // LIMAS SEGI-n ("Bintang")
  const apothemCm = polyApothem(n, aCm);
  const tsCm = Math.hypot(tCm, apothemCm);
  const tsWorld = tsCm * scale;
  const foldLimas = Math.PI - Math.atan2(tCm, apothemCm);
  const triAreaCm2 = 0.5 * aCm * tsCm;
  const triFormula = `1/2 x ${formatNumID(aCm, 1)} x ${formatNumID(tsCm, 1)} = ${formatNumID(triAreaCm2, 1)} cm^2`;

  const bintangFaces: NetFace[] = [
    {
      id: 'alas',
      role: 'alas',
      label: 'Alas',
      color: ROLE_COLORS.alas,
      poly: makeCenteredNgon(),
      parentId: null,
      signedFold: 0,
      areaCm2: baseAreaCm2,
      formula: baseFormula,
    },
  ];
  for (let i = 0; i < n; i++) {
    addChildFace(bintangFaces, 'alas', i, isoTriLocal(a, tsWorld), foldLimas, {
      id: `tegak_${i}`,
      role: 'tegak',
      label: `Tegak ${i + 1}`,
      color: ROLE_COLORS.tegak[i % ROLE_COLORS.tegak.length],
      areaCm2: triAreaCm2,
      formula: triFormula,
    });
  }

  return [
    { id: 'bintang', name: 'Pola Bintang', valid: true, faces: bintangFaces, flatCenterOffset: computeFlatCenterOffset(bintangFaces) },
  ];
}
