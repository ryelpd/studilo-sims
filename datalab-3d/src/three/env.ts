import * as T from "three";

/**
 * A softbox studio built from emissive panels, baked once into an image-based light:
 * what glass, lacquer, steel and glossy plastic reflect, plus soft fill from every side.
 */
export function buildStudioScene() {
  const scene = new T.Scene();
  const room = new T.Mesh(
    new T.SphereGeometry(1, 32, 16),
    new T.MeshBasicMaterial({
      color: new T.Color("#bdb6a8").multiplyScalar(0.4),
      side: T.BackSide,
      toneMapped: false,
    }),
  );
  room.scale.setScalar(60);
  scene.add(room);
  const panel = (
    w: number,
    h: number,
    at: [number, number, number],
    color: string,
    intensity: number,
    target: [number, number, number] = [0, 1, 0],
  ) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(intensity),
        side: T.DoubleSide,
        toneMapped: false,
      }),
    );
    m.position.set(...at);
    m.lookAt(...target);
    scene.add(m);
  };
  // large overhead softbox, set back so it does not mirror in the front faces
  panel(26, 9, [0, 13, -3], "#ffffff", 3);
  // tall strips: cool left, warm right
  panel(3.2, 15, [-13, 5, 4], "#eef6ff", 9);
  panel(3.2, 15, [13, 5, -2], "#fff1de", 6);
  // back strips give glass and metal their outline
  panel(4, 10, [-6, 5, -14], "#ffffff", 5);
  panel(4, 10, [7, 5, -14], "#ffffff", 5);
  // soft front fill
  panel(24, 7, [0, 4, 17], "#ffffff", 2.2);
  // paper-white floor bounce
  panel(44, 44, [0, -7, 0], "#f6ecd6", 0.9, [0, 10, 0]);
  return scene;
}
