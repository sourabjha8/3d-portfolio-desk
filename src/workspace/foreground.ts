import * as T from 'three';

export const foregroundFrames = 225;

// Frontmost depth spans in the 1920 x 1080 plate. One mesh masks every
// tablet layer (including the desk repair) without sampling the video on CPU.
export async function loadForeground(signal: AbortSignal, file = 'foreground.bin', count = foregroundFrames) {
  const response = await fetch(`${import.meta.env.BASE_URL}workspace/${file}`, { signal });
  if (!response.ok || !response.body) throw new Error('Missing workspace foreground track');
  const decoded = response.body.pipeThrough(new DecompressionStream('gzip'));
  const spans = new Uint16Array(await new Response(decoded).arrayBuffer());
  for (let i = 3; i < spans.length; i++) spans[i] += spans[i-3];
  const offsets: number[] = [];
  let capacity = 0;
  for (let i = 0; i < spans.length; i += 1 + spans[i] * 3) {
    offsets.push(i);
    capacity = Math.max(capacity, spans[i]);
  }
  if (offsets.length !== count) throw new Error('Unexpected foreground track length');

  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(capacity * 4 * 3), 3);
  position.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const indices = [];
  for (let i = 0; i < capacity * 4; i += 4) {
    indices.push(i,i+1,i+2, i+2,i+1,i+3);
  }
  geometry.setIndex(indices);
  const mesh = new T.Mesh(geometry, new T.ShaderMaterial({
    colorWrite: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, -0.99, 1.0); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  mesh.visible = false;

  let last = -1;
  function seek(frame: number) {
    if (frame === last) return;
    last = frame;
    const start = offsets[frame];
    const count = start === undefined ? 0 : spans[start];
    mesh.visible = count > 0;
    if (!count) return;
    let cursor = start + 1;
    for (let i = 0; i < count * 4; i += 4) {
      const top = 1 - spans[cursor++] / 540;
      const bottom = top - 1/540;
      const left = spans[cursor++] / 960 - 1;
      const right = spans[cursor++] / 960 - 1;
      position.setXYZ(i, left, top, 0);
      position.setXYZ(i+1, left, bottom, 0);
      position.setXYZ(i+2, right, top, 0);
      position.setXYZ(i+3, right, bottom, 0);
    }
    geometry.setDrawRange(0, count * 6);
    position.addUpdateRange(0, count * 12);
    position.needsUpdate = true;
  }
  return { mesh, seek };
}
