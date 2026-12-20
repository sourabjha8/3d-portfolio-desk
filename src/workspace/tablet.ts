import * as T from 'three';

// Metres, in the same Z-up coordinates as the authored workspace.
export const tabletConfig = {
  width: .49, height: .29, thickness: .009, radius: .018, bezel: .013,
  dock: new T.Vector3(-.728, -.13, .938),
  incline: 1.32, dockYaw: .6122,
  landing: new T.Vector3(.159, -.51562, .744),
  yaw: -.023,
};

function outline(w: number, h: number, r: number) {
  const shape = new T.Shape();
  const x = w / 2 - r, y = h / 2 - r;
  shape.absarc(x, y, r, 0, Math.PI / 2, false);
  shape.absarc(-x, y, r, Math.PI / 2, Math.PI, false);
  shape.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI, false);
  shape.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI, false);
  shape.closePath();
  return shape;
}

function slab(w: number, h: number, d: number, r: number, material: T.Material) {
  const b = Math.min(.0016, d / 4);
  const geometry = new T.ExtrudeGeometry(outline(w - b*2, h - b*2, r - b), {
    depth: d - b*2, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 6,
  });
  geometry.translate(0, 0, b - d / 2);
  return new T.Mesh(geometry, material);
}

function panel(w: number, h: number, r: number, material: T.MeshBasicMaterial) {
  const geometry = new T.ShapeGeometry(outline(w, h, r), 8);
  const { uv, position } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, position.getX(i) / w + .5, position.getY(i) / h + .5);
  }
  return new T.Mesh(geometry, material);
}

function paintedTexture(paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 864;
  paint(canvas.getContext('2d')!);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// A low-resolution reflection probe for the warm wall, dark desk and side window.
// Three samples it using the reflected view vector as the camera and glass turn.
function roomProbe() {
  const faces = ['#bd9270','#45382e','#81664e','#5b4538','#aa9078','#392719'].map((color,i) => {
    const face = document.createElement('canvas');
    face.width = face.height = 128;
    const ctx = face.getContext('2d')!;
    const falloff = ctx.createRadialGradient(64,64,0,64,64,66);
    falloff.addColorStop(0,color);
    falloff.addColorStop(1,'#433329');
    ctx.fillStyle = falloff;
    ctx.fillRect(0,0,128,128);
    ctx.filter = 'blur(3px)';
    if (i === 0 || i === 3) {
      ctx.fillStyle = '#ffe7c7';
      for (let j = 0; j < 3; j++) ctx.fillRect(24+j*20,34,15,54);
    }
    return face;
  });
  const probe = new T.CubeTexture(faces);
  probe.colorSpace = T.SRGBColorSpace;
  probe.needsUpdate = true;
  return probe;
}

export function createTablet(config = tabletConfig, content?: T.Texture) {
  const { width: w, height: h, thickness: d, radius: r, bezel } = config;
  const body = new T.Group();
  const probe = roomProbe();
  const alloy = new T.MeshPhongMaterial({
    color: 0x686769, specular: 0x595453, shininess: 55,
    envMap: probe, combine: T.MixOperation, reflectivity: .21,
  });
  const graphite = new T.MeshStandardMaterial({color: 0x252426, metalness: .22, roughness: .63});
  const rim = slab(w, h, d, r, alloy);
  const glass = panel(w-.003, h-.003, r-.0015, new T.MeshBasicMaterial({
    color: 0x100f11, envMap: probe, combine: T.AddOperation, reflectivity: .064,
  }));
  glass.position.z = d/2 + .0001;
  const screen = panel(w-2*bezel, h-2*bezel, r*.56, new T.MeshBasicMaterial({
    color: content ? 0xffffff : 0x101012, map: content ?? null,
    envMap: probe, combine: T.AddOperation, reflectivity: .064,
  }));
  screen.position.z = glass.position.z + .0002;
  const lens = new T.Mesh(new T.CircleGeometry(.00255, 20), new T.MeshBasicMaterial({color: 0x31343c}));
  lens.position.set(0, (h-bezel)/2, screen.position.z);
  const glint = new T.Mesh(new T.CircleGeometry(.00082, 12), new T.MeshBasicMaterial({color: 0x69758a}));
  glint.position.copy(lens.position).add(new T.Vector3(-.0005,.0005,.0001));
  const button = slab(.036,.005,.002,.002,alloy);
  button.rotation.x = -Math.PI/2;
  button.position.set(-w*.32,h/2,0);
  body.add(rim, glass, screen, lens, glint, button);

  // A compact folding kickstand with a slim, padded lower lip.
  const stand = new T.Group();
  stand.position.set(-.7017,-.188,.74);
  stand.rotation.z = .6122;
  // The deck and wall repairs are blended after opaque geometry. Composite
  // the solid folds after both repairs, retaining depth tests against the
  // tablet and foreground props so the repair cannot cut off the feet.
  const fabric = new T.MeshStandardMaterial({
    color:0x343132, roughness:.85, transparent:true, depthWrite:true,
  });
  const fold = (width: number, y0: number, z0: number, y1: number, z1: number) => {
    const leaf = slab(width, Math.hypot(y1-y0,z1-z0), .004, .003, fabric);
    leaf.position.set(0,(y0+y1)/2,(z0+z1)/2);
    leaf.rotation.x = Math.atan2(z1-z0,y1-y0);
    leaf.renderOrder = 1;
    stand.add(leaf);
  };
  fold(.225,-.056,.002,-.005,.056);
  fold(.225,-.005,.056,.113,.002);
  fold(.226,-.056,.002,.113,.002);
  // Extend the existing front lip under the inclined tablet's lower edge.
  const dock = stand.worldToLocal(config.dock.clone());
  const front = -.013;
  const rear = dock.y - h/2 * Math.cos(config.incline) + d;
  const lip = slab(.235,rear-front,.006,.004,alloy);
  lip.position.set(0,(front+rear)/2,.054);
  stand.add(lip);
  const back = slab(.359,.273,.018,.01,graphite);
  back.rotation.x = 1.3614;
  back.position.set(0,.186,.177);
  stand.add(back);

  // The laptop is baked into the film. Feather a strip of matching walnut
  // over its keyboard deck independently of the much smaller physical stand.
  const grain = paintedTexture(ctx => {
    let seed = 432;
    function noise() {
      seed = (seed*16807)%2147483647;
      return seed/2147483647;
    }
    ctx.fillStyle = '#935c36';
    ctx.fillRect(0,0,1536,864);
    ctx.save();
    ctx.translate(768,432);
    ctx.scale(1,.56);
    ctx.rotate(.6122);
    ctx.translate(-768,-432);
    for (let i=0; i<5200; i++) {
      const x = noise()*2000-550, y = noise()*2200-650;
      ctx.fillStyle = noise()>.5 ? '#f1ad7109' : '#3514090b';
      ctx.fillRect(x,y,60+noise()*870,1+noise()*4);
    }
    ctx.restore();
    const shade = ctx.createLinearGradient(0,0,0,864);
    shade.addColorStop(0,'#26160ee6');
    shade.addColorStop(.46,'#26160e73');
    shade.addColorStop(.8,'#32180820');
    shade.addColorStop(1,'#32180800');
    ctx.fillStyle = shade;
    ctx.fillRect(0,0,1536,864);
    ctx.globalCompositeOperation = 'destination-in';
    for (const fade of [ctx.createLinearGradient(0,0,1536,0),ctx.createLinearGradient(0,0,0,864)]) {
      fade.addColorStop(0,'transparent');
      fade.addColorStop(.09,'black');
      fade.addColorStop(.91,'black');
      fade.addColorStop(1,'transparent');
      ctx.fillStyle = fade;
      ctx.fillRect(0,0,1536,864);
    }
  });
  const patch = new T.PlaneGeometry(.443,.449,1,32);
  const {position} = patch.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    position.setZ(i, Math.min(.036 + y*.098, Math.max(0, (y+.193)*.78)));
  }
  const desk = new T.Mesh(patch,new T.MeshBasicMaterial({map:grain,transparent:true,depthWrite:false}));
  desk.renderOrder = -1;
  stand.add(desk);
  const shadowMap = paintedTexture(ctx => {
    // Blur the silhouette itself. Canvas shadowBlur also paints an opaque source.
    ctx.filter = 'blur(30px)';
    ctx.fillStyle = '#201509';
    ctx.beginPath();
    ctx.roundRect(140,112,1256,640,46);
    ctx.fill();
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(w*1.22,h*1.35),
    new T.MeshBasicMaterial({map: shadowMap, transparent: true, depthWrite: false}));
  const contact = new T.Mesh(new T.PlaneGeometry(.37,.256),
    new T.MeshBasicMaterial({map:paintedTexture(ctx => {
      ctx.filter = 'blur(60px)';
      ctx.fillRect(260,140,1016,584);
    }), transparent:true, opacity:.54, depthWrite:false}));
  contact.position.set(-.003,.026,.0001);
  stand.add(contact);
  // The repair sits above the baked laptop. Limit it to the visible desktop
  // using the plane through the lens and the slab's straight rear edge.
  const rearEdge = new T.Vector3(0, .228, .74);
  const deskClip = new T.Plane();
  desk.material.clippingPlanes = contact.material.clippingPlanes = [deskClip];
  // At low viewing angles the far corner of the old keyboard projects above
  // the desktop. Restore the shaded wall there, behind the folding support.
  const wallClip = new T.Plane();
  const wallMap = paintedTexture(ctx => {
    const light = ctx.createLinearGradient(0,0,1536,0);
    light.addColorStop(0,'#81644e');
    light.addColorStop(.72,'#90735f');
    light.addColorStop(1,'#ac907b');
    ctx.fillStyle = light;
    ctx.fillRect(0,0,1536,864);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.filter = 'blur(26px)';
    ctx.fillRect(68,44,1400,776);
  });
  const wall = new T.Mesh(patch,new T.MeshBasicMaterial({
    map: wallMap, transparent: true, depthWrite: false, clippingPlanes: [wallClip],
  }));
  wall.renderOrder = desk.renderOrder;
  stand.add(wall);
  function alignDesktop(eye: T.Vector3, bakedLaptop = true) {
    // The pegboard continuation was rendered without the original laptop.
    back.visible = desk.visible = bakedLaptop;
    deskClip.normal.set(0, rearEdge.z - eye.z, eye.y - rearEdge.y).normalize();
    deskClip.constant = -deskClip.normal.dot(rearEdge);
    wallClip.copy(deskClip).negate();
    wall.visible = bakedLaptop && eye.z < 1.2;
  }
  const penumbra = new T.Mesh(new T.PlaneGeometry(w*1.65,h*1.8),
    new T.MeshBasicMaterial({transparent:true, depthWrite:false, map:paintedTexture(ctx => {
      ctx.filter = 'blur(80px)';
      ctx.fillRect(300,190,936,484);
    })}));
  return {body, stand, screen, shadow, penumbra, probe, glass, alignDesktop, setScreen(texture: T.Texture) {
    screen.material.color.set(0xffffff);
    screen.material.map = texture;
    screen.material.needsUpdate = true;
  }};
}
