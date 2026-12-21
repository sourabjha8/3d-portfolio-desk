import { Vector3, type PerspectiveCamera } from 'three';

// Back-project the measured glass edges from the head-on Blender frame.
// The 796 mm panel tilts slightly, so each edge has its own depth.
const focal = 26.87725258 / 36;
const half = .3986;
function edge(y: number, x: number) {
  const depth = half * focal / (.5 - x);
  return new Vector3(.00091986 - half, -.87907511 + depth,
    1.05630362 + (.5 - y) * (9 / 16) * depth / focal);
}
const top = edge(.201584, .101483);
const bottom = edge(.803557, .093809);
const right = top.clone().add(new Vector3(2 * half, 0, 0));

export function monitorProjection(screen: HTMLElement) {
  return planeProjection(screen, top, right, bottom);
}

export function planeProjection(screen: HTMLElement, top: Vector3, right: Vector3, bottom: Vector3,
  fixedWidth?: number, fixedHeight?: number) {
  let width = 0;
  let height = 0;
  const origin = new Vector3(), horizontal = new Vector3(), vertical = new Vector3();
  function project(out: Vector3, point: Vector3, camera: PerspectiveCamera) {
    out.copy(point).applyMatrix4(camera.matrixWorldInverse);
    // Keep homogeneous depth until CSS performs perspective division.
    out.set(width * (focal * out.x - .5 * out.z),
      -width * focal * out.y - .5 * height * out.z, -out.z);
  }
  function present(camera: PerspectiveCamera) {
    if (!width) return;
    project(origin, top, camera);
    project(horizontal, right, camera);
    project(vertical, bottom, camera);
    const w = fixedWidth ?? width * .811982, h = fixedHeight ?? height * .601973;
    horizontal.sub(origin).divideScalar(w);
    vertical.sub(origin).divideScalar(h);
    const a = horizontal, b = vertical, c = origin;
    screen.style.transform = `matrix3d(${a.x},${a.y},0,${a.z},${b.x},${b.y},0,${b.z},0,0,1,0,${c.x},${c.y},0,${c.z})`;
  }
  return {
    resize(w: number, h: number) { width = w; height = h; },
    present,
  };
}
