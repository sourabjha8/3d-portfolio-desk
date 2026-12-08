import * as THREE from 'three';
import {
  AssetLoader,
  type AssetLoadTimings,
  type LoadProgressEvent,
} from './AssetLoader';
import { CameraManager } from './CameraManager';
import { LightingManager } from './LightingManager';
import { MaterialManager } from './MaterialManager';
import { ObjectRegistry } from './ObjectRegistry';
import type { RendererManager } from './RendererManager';

export interface LoadedWorkspaceRuntime {
  scene: THREE.Scene;
  workspaceRoot: THREE.Object3D;
  cameraManager: CameraManager;
  objectRegistry: ObjectRegistry;
  materialManager: MaterialManager;
  lightingManager: LightingManager;
  timings: AssetLoadTimings;
}

export class SceneLoader {
  private readonly assetLoader: AssetLoader;

  constructor(renderer: THREE.WebGLRenderer) {
    this.assetLoader = new AssetLoader(renderer);
  }

  public async loadWorkspace(
    rendererManager: RendererManager,
    onProgress?: (event: LoadProgressEvent) => void,
  ): Promise<LoadedWorkspaceRuntime> {
    const assets = await this.assetLoader.loadAll(onProgress);

    const scene = new THREE.Scene();
    scene.name = 'Portfolio_Workspace_Scene';
    scene.background = new THREE.Color('#0e0c0a');

    const workspaceRoot = assets.workspaceGltf.scene;
    workspaceRoot.name = 'Workspace_GLB_Root';
    scene.add(workspaceRoot);
    scene.updateMatrixWorld(true);

    // 1. Build animation-ready object registry (verifies all 70 CTRL_* controllers + 34 QuantizedMesh nodes)
    const objectRegistry = new ObjectRegistry(workspaceRoot);

    // 2. Preserve the exact approved hero camera + separate OrbitControls inspection camera
    const { aspect } = rendererManager.resize();
    const cameraManager = new CameraManager(
      assets.workspaceGltf.cameras,
      workspaceRoot,
      rendererManager.canvas,
      aspect,
    );

    // 3. Configure materials, displays, transmissive specs, tapestry _pin_weight & upper-wall attenuation
    const maxGpuAnisotropy = rendererManager.renderer.capabilities.getMaxAnisotropy();
    const materialManager = new MaterialManager(
      workspaceRoot,
      assets.upperWallAttenuationTexture,
      maxGpuAnisotropy,
    );

    // 4. Recreate runtime golden-hour lighting rig & dynamic window shadow mask
    const lightingManager = new LightingManager(
      scene,
      rendererManager,
      assets.environmentPmremTexture,
      assets.shadowMaskGltf.scene,
      objectRegistry,
      materialManager,
    );

    return {
      scene,
      workspaceRoot,
      cameraManager,
      objectRegistry,
      materialManager,
      lightingManager,
      timings: assets.timings,
    };
  }

  public dispose(): void {
    this.assetLoader.dispose();
  }
}
