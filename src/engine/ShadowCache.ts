import * as THREE from 'three';

interface ShadowInput {
  world: THREE.Matrix4;
  geometry: THREE.BufferGeometry;
  position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
  positionVersion: number;
  index: THREE.BufferAttribute | null;
  indexVersion: number;
  drawStart: number;
  drawCount: number;
  skeletonFrame: number;
  instanceVersion: number;
  cast: boolean;
  lastSeen: number;
}

/** Keep live shadow maps until their scene inputs or caster-layer visibility change. */
export class ShadowCache {
  private readonly inputs = new Map<THREE.Object3D, ShadowInput>();
  private readonly lights = new Map<THREE.Light, { key: string; lastSeen: number }>();
  private layers = -1;
  private frame = 0;
  private dirty = true;

  public update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    if (renderer.shadowMap.autoUpdate || !renderer.shadowMap.enabled) {
      this.dirty = true;
      return;
    }

    scene.updateMatrixWorld();
    const vsm = renderer.shadowMap.type === THREE.VSMShadowMap;
    const frame = ++this.frame;
    const mask = camera.layers.mask;
    scene.traverseVisible(object => {
      if ((object instanceof THREE.DirectionalLight || object instanceof THREE.SpotLight || object instanceof THREE.PointLight) && object.castShadow) {
        const shadow = object.shadow;
        const target = 'target' in object && object.target instanceof THREE.Object3D ? object.target : null;
        target?.updateWorldMatrix(true, false);
        const key = [
          object.castShadow, object.layers.mask, shadow.mapSize.x, shadow.mapSize.y,
          object.matrixWorld.elements, target?.matrixWorld.elements,
          shadow.camera.projectionMatrix.elements, vsm ? shadow.radius : 0,
          object instanceof THREE.SpotLight ? object.angle : 0,
          object instanceof THREE.SpotLight ? object.distance : 0,
          shadow.camera instanceof THREE.PerspectiveCamera ? shadow.camera.near : 0,
          object instanceof THREE.SpotLight ? object.shadow.focus : 0,
        ].join('|');
        const previous = this.lights.get(object);
        if (previous?.key !== key || shadow.needsUpdate) this.dirty = true;
        if (previous) {
          previous.key = key;
          previous.lastSeen = frame;
        } else {
          this.lights.set(object, { key, lastSeen: frame });
        }
      } else if (object instanceof THREE.Mesh && (object.castShadow || (vsm && object.receiveShadow))) {
        if ((object.layers.mask & mask) === 0) return;
        const geometry = object.geometry;
        const position = geometry.attributes.position;
        const positionVersion = position instanceof THREE.InterleavedBufferAttribute
          ? position.data.version : (position?.version ?? 0);
        const index = geometry.index;
        const indexVersion = index?.version ?? 0;
        const { start: drawStart, count: drawCount } = geometry.drawRange;
        const instanceVersion = object instanceof THREE.InstancedMesh ? object.instanceMatrix.version : 0;
        const skeletonFrame = object instanceof THREE.SkinnedMesh ? renderer.info.render.frame : 0;
        const input = this.inputs.get(object);
        if (!input || !input.world.equals(object.matrixWorld) || input.geometry !== geometry ||
            input.position !== position || input.positionVersion !== positionVersion ||
            input.index !== index || input.indexVersion !== indexVersion ||
            input.drawStart !== drawStart || input.drawCount !== drawCount ||
            input.skeletonFrame !== skeletonFrame || input.instanceVersion !== instanceVersion || input.cast !== object.castShadow) {
          this.dirty = true;
          if (input) {
            input.world.copy(object.matrixWorld);
            input.geometry = geometry;
            input.position = position;
            input.positionVersion = positionVersion;
            input.index = index;
            input.indexVersion = indexVersion;
            input.drawStart = drawStart;
            input.drawCount = drawCount;
            input.skeletonFrame = skeletonFrame;
            input.instanceVersion = instanceVersion;
            input.cast = object.castShadow;
          } else {
            this.inputs.set(object, {
              world: object.matrixWorld.clone(), geometry, position, positionVersion, index, indexVersion,
              drawStart, drawCount, skeletonFrame, instanceVersion, cast: object.castShadow, lastSeen: frame,
            });
          }
        }
        // Instances and morphs can animate independently of their owning transform.
        if (object.morphTargetInfluences) this.dirty = true;
        if (input) input.lastSeen = frame;
      }
    });
    for (const [object, input] of this.inputs) {
      if (input.lastSeen === frame) continue;
      this.inputs.delete(object);
      this.dirty = true;
    }
    for (const [light, input] of this.lights) {
      if (input.lastSeen === frame) continue;
      this.lights.delete(light);
      this.dirty = true;
    }
    if (mask !== this.layers) {
      this.layers = mask;
      this.dirty = true;
    }
    if (this.dirty) renderer.shadowMap.needsUpdate = true;
    this.dirty = false;
  }
}
