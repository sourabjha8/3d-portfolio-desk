import * as THREE from 'three';
import exportedNodeRegistryJson from '../../docs/WEB02E_EXPORTED_NODE_REGISTRY.json';

interface RegistryNodeJson {
  stable_id: string;
  blender_name: string;
  exported_gltf_name: string;
  threejs_sanitized_name: string;
  classification: string;
  parent_node: string | null;
  child_nodes: string[];
  associated_materials: string[];
  intended_animation_role?: string;
}

interface ExportedRegistryFile {
  controllers_verified: {
    total: number;
    root_controllers: number;
    sub_controllers: number;
  };
  quantization_child_mesh_nodes_added_in_production: number;
  quantization_wrapper_parent_nodes: string[];
  nodes: RegistryNodeJson[];
}

export interface TransformSnapshot {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
}

export interface WorldTransformSnapshot {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
  matrixWorld: THREE.Matrix4;
}

export interface RegisteredNodeEntry {
  stableId: string;
  blenderName: string;
  threejsName: string;
  classification: string;
  isController: boolean;
  object: THREE.Object3D;
  restLocal: TransformSnapshot;
  restWorld: WorldTransformSnapshot;
  materials: THREE.Material[];
  parentName: string | null;
  childNames: string[];
}

export interface RegistryVerificationReport {
  expectedControllers: number;
  foundControllers: number;
  missingControllers: string[];
  quantizedMeshNodesDetected: number;
  quantizedNodesExcludedFromControllers: boolean;
  totalSceneNodes: number;
  registeredKeyNodes: number;
}

const REGISTRY_DATA = exportedNodeRegistryJson as unknown as ExportedRegistryFile;

export class ObjectRegistry {
  private readonly sceneRoot: THREE.Object3D;
  private readonly byBlenderName = new Map<string, RegisteredNodeEntry>();
  private readonly byThreejsName = new Map<string, RegisteredNodeEntry>();
  private readonly byStableId = new Map<string, RegisteredNodeEntry>();
  private readonly controllers = new Map<string, RegisteredNodeEntry>();
  private readonly quantizedMeshNodes: THREE.Object3D[] = [];

  public readonly verification: RegistryVerificationReport;

  constructor(sceneRoot: THREE.Object3D) {
    this.sceneRoot = sceneRoot;
    this.sceneRoot.updateMatrixWorld(true);

    // Index all actual scene nodes by name and detect the 34 [QuantizedMesh] child nodes
    const liveObjectsByName = new Map<string, THREE.Object3D>();
    let totalSceneNodes = 0;

    this.sceneRoot.traverse((obj) => {
      totalSceneNodes += 1;
      if (obj.name.includes('[QuantizedMesh]') || obj.name.includes('QuantizedMesh')) {
        this.quantizedMeshNodes.push(obj);
      }
      if (obj.name && !liveObjectsByName.has(obj.name)) {
        liveObjectsByName.set(obj.name, obj);
      }
    });

    const missingControllers: string[] = [];
    const expectedControllers = REGISTRY_DATA.controllers_verified.total;

    // Bind documented entries from WEB02E_EXPORTED_NODE_REGISTRY.json
    for (const meta of REGISTRY_DATA.nodes) {
      const obj =
        liveObjectsByName.get(meta.threejs_sanitized_name) ??
        liveObjectsByName.get(meta.blender_name) ??
        liveObjectsByName.get(meta.exported_gltf_name);

      const isCtrl = meta.blender_name.startsWith('CTRL_');
      if (!obj) {
        if (isCtrl) {
          missingControllers.push(meta.blender_name);
        }
        continue;
      }

      // Guard: never register a dequantization child mesh as a controller
      if (isCtrl && this.isQuantizedMeshNode(obj)) {
        missingControllers.push(meta.blender_name);
        continue;
      }

      const entry = this.createEntry(
        obj,
        meta.stable_id,
        meta.blender_name,
        meta.classification,
        isCtrl,
      );
      this.registerEntry(entry);
    }

    // Also ensure any live CTRL_* nodes not yet registered are captured
    this.sceneRoot.traverse((obj) => {
      if (
        obj.name.startsWith('CTRL_') &&
        !this.isQuantizedMeshNode(obj) &&
        !this.controllers.has(obj.name)
      ) {
        const entry = this.createEntry(
          obj,
          obj.name.toLowerCase(),
          obj.name,
          'controller',
          true,
        );
        this.registerEntry(entry);
      }
    });

    const quantizedExcluded = Array.from(this.controllers.values()).every(
      (c) => !this.isQuantizedMeshNode(c.object),
    );

    this.verification = {
      expectedControllers,
      foundControllers: this.controllers.size,
      missingControllers,
      quantizedMeshNodesDetected: this.quantizedMeshNodes.length,
      quantizedNodesExcludedFromControllers: quantizedExcluded,
      totalSceneNodes,
      registeredKeyNodes: this.byBlenderName.size,
    };
  }

  private isQuantizedMeshNode(obj: THREE.Object3D): boolean {
    return obj.name.includes('[QuantizedMesh]') || obj.name.includes('QuantizedMesh');
  }

  private createEntry(
    obj: THREE.Object3D,
    stableId: string,
    blenderName: string,
    classification: string,
    isController: boolean,
  ): RegisteredNodeEntry {
    const restLocal: TransformSnapshot = {
      position: obj.position.clone(),
      quaternion: obj.quaternion.clone(),
      scale: obj.scale.clone(),
    };

    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();
    obj.matrixWorld.decompose(worldPos, worldQuat, worldScale);

    const restWorld: WorldTransformSnapshot = {
      position: worldPos,
      quaternion: worldQuat,
      scale: worldScale,
      matrixWorld: obj.matrixWorld.clone(),
    };

    const matSet = new Set<THREE.Material>();
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => matSet.add(m));
        } else if (child.material) {
          matSet.add(child.material);
        }
      }
    });

    return {
      stableId,
      blenderName,
      threejsName: obj.name,
      classification,
      isController,
      object: obj,
      restLocal,
      restWorld,
      materials: Array.from(matSet),
      parentName: obj.parent?.name || null,
      childNames: obj.children.map((c) => c.name),
    };
  }

  private registerEntry(entry: RegisteredNodeEntry): void {
    this.byBlenderName.set(entry.blenderName, entry);
    this.byThreejsName.set(entry.threejsName, entry);
    this.byStableId.set(entry.stableId, entry);
    if (entry.isController) {
      this.controllers.set(entry.blenderName, entry);
    }
  }

  public getEntry(nameOrStableId: string): RegisteredNodeEntry | undefined {
    return (
      this.byBlenderName.get(nameOrStableId) ??
      this.byThreejsName.get(nameOrStableId) ??
      this.byStableId.get(nameOrStableId)
    );
  }

  public getController(name: string): THREE.Object3D | undefined {
    const entry = this.controllers.get(name) ?? this.getEntry(name);
    if (!entry || !entry.isController || this.isQuantizedMeshNode(entry.object)) {
      return undefined;
    }
    return entry.object;
  }

  public getAllControllers(): RegisteredNodeEntry[] {
    return Array.from(this.controllers.values());
  }

  public getLocalTransform(name: string): TransformSnapshot | undefined {
    const entry = this.getEntry(name);
    if (!entry) return undefined;
    return {
      position: entry.object.position.clone(),
      quaternion: entry.object.quaternion.clone(),
      scale: entry.object.scale.clone(),
    };
  }

  public getWorldTransform(name: string): WorldTransformSnapshot | undefined {
    const entry = this.getEntry(name);
    if (!entry) return undefined;
    entry.object.updateWorldMatrix(true, false);
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    entry.object.matrixWorld.decompose(position, quaternion, scale);
    return {
      position,
      quaternion,
      scale,
      matrixWorld: entry.object.matrixWorld.clone(),
    };
  }

  public getParentChildHierarchy(name: string): {
    parent: string | null;
    children: string[];
    hasQuantizedChild: boolean;
  } | null {
    const entry = this.getEntry(name);
    if (!entry) return null;
    return {
      parent: entry.object.parent?.name || null,
      children: entry.object.children.map((c) => c.name),
      hasQuantizedChild: entry.object.children.some((c) => this.isQuantizedMeshNode(c)),
    };
  }

  public getMaterials(name: string): THREE.Material[] {
    return this.getEntry(name)?.materials ?? [];
  }

  /**
   * Temporary validation helper: applies a lift (meters along world/local Y) and rotation (deg)
   * relative to the exact resting snapshot so any test movement can be undone cleanly.
   */
  public applyTestOffset(
    controllerName: string,
    liftMeters: number,
    rotationDeg: number,
    axis: 'x' | 'y' | 'z' = 'y',
  ): boolean {
    const entry = this.controllers.get(controllerName);
    if (!entry) return false;

    const obj = entry.object;
    obj.position.copy(entry.restLocal.position);
    obj.quaternion.copy(entry.restLocal.quaternion);
    obj.scale.copy(entry.restLocal.scale);

    if (liftMeters !== 0) {
      // Translate along world up converted into parent's local frame
      if (obj.parent) {
        obj.parent.updateWorldMatrix(true, false);
        const worldStart = entry.restWorld.position.clone();
        const worldTarget = worldStart.clone().add(new THREE.Vector3(0, liftMeters, 0));
        const localTarget = obj.parent.worldToLocal(worldTarget);
        obj.position.copy(localTarget);
      } else {
        obj.position.y += liftMeters;
      }
    }

    if (rotationDeg !== 0) {
      const axisVec =
        axis === 'x'
          ? new THREE.Vector3(1, 0, 0)
          : axis === 'z'
            ? new THREE.Vector3(0, 0, 1)
            : new THREE.Vector3(0, 1, 0);
      const deltaQuat = new THREE.Quaternion().setFromAxisAngle(
        axisVec,
        THREE.MathUtils.degToRad(rotationDeg),
      );
      obj.quaternion.copy(entry.restLocal.quaternion).multiply(deltaQuat);
    }

    obj.updateMatrixWorld(true);
    return true;
  }

  public restoreController(controllerName: string): {
    restored: boolean;
    positionDelta: number;
    quaternionDelta: number;
  } {
    const entry = this.controllers.get(controllerName);
    if (!entry) {
      return { restored: false, positionDelta: Infinity, quaternionDelta: Infinity };
    }
    const obj = entry.object;
    obj.position.copy(entry.restLocal.position);
    obj.quaternion.copy(entry.restLocal.quaternion);
    obj.scale.copy(entry.restLocal.scale);
    obj.updateMatrixWorld(true);

    const posDelta = obj.position.distanceTo(entry.restLocal.position);
    const quatDelta = obj.quaternion.angleTo(entry.restLocal.quaternion);
    return {
      restored: true,
      positionDelta: posDelta,
      quaternionDelta: quatDelta,
    };
  }

  public restoreAllControllers(): void {
    for (const entry of this.controllers.values()) {
      entry.object.position.copy(entry.restLocal.position);
      entry.object.quaternion.copy(entry.restLocal.quaternion);
      entry.object.scale.copy(entry.restLocal.scale);
      entry.object.updateMatrixWorld(true);
    }
  }
}
