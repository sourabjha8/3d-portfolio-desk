import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Metres, Z up. The grid is turned toward the arrival camera on the wooden desk.
export const printDimensions = { width: .094, height: .126, gap: .011, thickness: .0016 };
const { width, height, gap, thickness } = printDimensions;
const cell = 512;

// Static ink studies stand in for the six future motion pieces.
function print(ctx: CanvasRenderingContext2D, index: number) {
  const dark = index === 1 || index === 5;
  const ink = dark ? '#F5F2EB' : '#364734';
  const paper = ctx.createLinearGradient(0, 0, 380, cell);
  paper.addColorStop(0, dark ? '#435B40' : '#F9F7F3');
  paper.addColorStop(1, dark ? '#2D3B2C' : '#E2D9C6');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, cell, cell);
  ctx.scale(1, width / height);
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.font = '500 38px "DM Sans", sans-serif';
  ctx.fillText('0' + (index + 1), 32, 63);
  ctx.fillRect(448, 48, 30, 3);
  ctx.fillRect(462, 34, 3, 30);
  ctx.translate(cell / 2, cell * height / width / 2);
  ctx.lineWidth = 6;
  const tau = Math.PI * 2;
  switch (index) {
    case 0:
      for (let i = 0; i < 12; i++) {
        ctx.rotate(tau / 12);
        ctx.fillRect(-16, 46, 32, 122);
      }
      break;
    case 1:
      for (let i = -5; i <= 5; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 21, 0, 68, 151, -.32, 0, tau);
        ctx.stroke();
      }
      break;
    case 2:
      for (let i = 0; i < 4; i++) {
        ctx.rotate(tau / 4);
        ctx.beginPath();
        ctx.arc(78, 0, 84, Math.PI, tau);
        ctx.fill();
      }
      break;
    case 3:
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-166, i * 25 + 46);
        ctx.bezierCurveTo(-40, i * 25 + 46, 40, i * 25 - 46, 166, i * 25 - 46);
        ctx.stroke();
      }
      break;
    case 4:
      for (let i = -2; i <= 2; i++) {
        for (let j = -2; j <= 2; j++) {
          ctx.beginPath();
          ctx.arc(i * 69, j * 69, 31 - 6 * Math.abs(i + j), 0, tau);
          ctx.fill();
        }
      }
      break;
    case 5:
      for (let i = 0; i < 10; i++) {
        const r = 136 - i * 12;
        ctx.strokeRect(-r, -r, r * 2, r * 2);
        ctx.rotate(.135);
      }
  }
}

function texture(columns: number, rows: number) {
  const canvas = document.createElement('canvas');
  canvas.width = columns * cell;
  canvas.height = rows * cell;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, ctx: canvas.getContext('2d')! };
}

export function createMotionPrints() {
  const group = new T.Group();
  group.position.set(.669, -.264, .74);
  group.rotation.z = -.423;
  const atlas = texture(3, 2);
  const cards = [];
  const shadows = [];
  const positions: T.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    const x = (col - 1) * (width + gap), y = (.5 - row) * (height + gap);
    atlas.ctx.save();
    atlas.ctx.translate(col * cell, row * cell);
    print(atlas.ctx, i);
    atlas.ctx.restore();
    const card = new T.BoxGeometry(width, height, thickness);
    const { uv, normal } = card.attributes;
    for (let v = 0; v < uv.count; v++) {
      // Sample the unprinted margin on the cut edges.
      const face = normal.getZ(v) > 0;
      const u = face ? .01 + .98 * uv.getX(v) : .5;
      const t = face ? .01 + .98 * uv.getY(v) : .02;
      uv.setXY(v, (col + u) / 3, (1 - row + t) / 2);
    }
    positions.push(new T.Vector3(x, y, thickness / 2));
    cards.push(card);
    shadows.push(new T.PlaneGeometry(width * 1.25, height * 1.25));
  }

  // One shared soft shadow stamp with a tight contact core and a lamp-side offset.
  const shade = texture(1, 1);
  const ctx = shade.ctx;
  ctx.fillStyle = ctx.shadowColor = '#341e12';
  for (const blur of [16, 5]) {
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = blur / 3;
    ctx.shadowOffsetY = blur / 2;
    ctx.fillRect(51, 51, 410, 410);
  }
  const ink = new T.MeshLambertMaterial({ map: atlas.map });
  const shadowMaterial = new T.MeshBasicMaterial({
    map: shade.map, transparent: true, opacity: .68, depthWrite: false,
  });
  // Keep the prototype card independently addressable. The other five still
  // share their original merged geometry and materials.
  const card = new T.Mesh(cards[0], ink);
  card.position.copy(positions[0]);
  const shadow = new T.Mesh(shadows[0], shadowMaterial.clone());
  shadow.position.set(positions[0].x, positions[0].y, 0);
  for (let i = 1; i < cards.length; i++) {
    cards[i].translate(positions[i].x, positions[i].y, positions[i].z);
    shadows[i].translate(positions[i].x, positions[i].y, 0);
  }
  group.add(card, shadow,
    new T.Mesh(mergeGeometries(cards.slice(1)), ink),
    new T.Mesh(mergeGeometries(shadows.slice(1)), shadowMaterial));
  for (const geometry of [...cards.slice(1), ...shadows.slice(1)]) geometry.dispose();
  return { group, card, shadow };
}
