import * as THREE from 'three';

interface Source {
  mesh: THREE.Mesh;
  layers: number;
}

interface Batch {
  mesh: THREE.InstancedMesh;
  sources: Source[];
}

const RIGID_PART = /^(Puzzle_cube_\|_|Trailing_(plant|vine)_\|_.*[Ll]eaf|OptMesh_Pegboard(Display|Plant)Shelf.*Bracket|(?:Cased_sports_car|Yellow_supercar)_\|_Wheel_)/;

/** Source nodes stay in their original hierarchy and drive the draw-only instance slots. */
export class RigidMeshInstances {
  private readonly batches: Batch[] = [];
  private readonly root = new THREE.Group();
  private readonly previousMatrix = new THREE.Matrix4();
  private enabled = false;

  constructor(scene: THREE.Scene, workspace: THREE.Object3D) {
    const groups = new Map<string, Source[]>();
    workspace.updateWorldMatrix(true, true);
    workspace.traverse(object => {
      if (!(object instanceof THREE.Mesh) || !RIGID_PART.test(object.name) ||
          object instanceof THREE.SkinnedMesh || object.morphTargetInfluences ||
          Array.isArray(object.material) || object.material.transparent ||
          (object.material instanceof THREE.MeshPhysicalMaterial && object.material.transmission > 0) ||
          object.matrixWorld.determinant() <= 0) return;
      const key = [object.geometry.id, object.material.id, object.castShadow,
        object.receiveShadow, object.layers.mask, object.renderOrder].join(':');
      const sources = groups.get(key) ?? [];
      sources.push({ mesh: object, layers: object.layers.mask });
      groups.set(key, sources);
    });
    for (const sources of groups.values()) {
      if (sources.length < 2) continue;
      const source = sources[0].mesh;
      const mesh = new THREE.InstancedMesh(source.geometry, source.material, sources.length);
      mesh.name = `Instance batch · ${source.name}`;
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.layers.mask = source.layers.mask;
      mesh.renderOrder = source.renderOrder;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.root.add(mesh);
      this.batches.push({ mesh, sources });
    }
    this.root.name = 'Workspace rigid mesh instances';
    this.root.visible = false;
    scene.add(this.root);
  }

  public setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    this.root.visible = enabled;
    for (const { sources } of this.batches) {
      for (const { mesh, layers } of sources) mesh.layers.mask = enabled ? 0 : layers;
    }
  }

  public update(): void {
    if (!this.enabled) return;
    for (const { mesh, sources } of this.batches) {
      let index = 0;
      let changed = false;
      for (const { mesh: source, layers } of sources) {
        let visible = source.visible;
        for (let parent = source.parent; parent && visible; parent = parent.parent) visible = parent.visible;
        if (!visible) continue;
        source.updateWorldMatrix(true, false);
        // A runtime mirror cannot share the instanced shader's face winding.
        if (source.matrixWorld.determinant() <= 0) {
          source.layers.mask = layers;
          continue;
        }
        source.layers.mask = 0;
        mesh.getMatrixAt(index, this.previousMatrix);
        const elements = source.matrixWorld.elements;
        if (elements.some((value, component) => Math.fround(value) !== this.previousMatrix.elements[component])) {
          mesh.setMatrixAt(index, source.matrixWorld);
          changed = true;
        }
        index++;
      }
      if (changed || mesh.count !== index || !mesh.boundingSphere) {
        mesh.count = index;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    }
  }

  public getStats() {
    return {
      enabled: this.enabled,
      batches: this.batches.length,
      sources: this.batches.reduce((count, batch) => count + batch.sources.length, 0),
    };
  }

  public dispose(): void {
    this.setEnabled(false);
    this.root.removeFromParent();
    for (const { mesh } of this.batches) mesh.dispose();
  }
}
