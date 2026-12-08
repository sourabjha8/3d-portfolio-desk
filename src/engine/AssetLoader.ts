import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ASSET_URLS } from '../config/sceneConfig';

export interface LoadProgressEvent {
  progress: number; // 0..1
  stage: string;
}

export interface AssetLoadTimings {
  workspaceGlbMs: number;
  environmentExrMs: number;
  shadowMaskGlbMs: number;
  attenuationMaskMs: number;
  totalMs: number;
}

export interface LoadedWorkspaceAssets {
  workspaceGltf: GLTF;
  environmentPmremTexture: THREE.Texture;
  shadowMaskGltf: GLTF;
  upperWallAttenuationTexture: THREE.Texture;
  timings: AssetLoadTimings;
}

export class AssetLoader {
  private readonly gltfLoader: GLTFLoader;
  private readonly ktx2Loader: KTX2Loader;
  private readonly exrLoader: EXRLoader;
  private readonly textureLoader: THREE.TextureLoader;
  private readonly pmremGenerator: THREE.PMREMGenerator;

  constructor(renderer: THREE.WebGLRenderer) {
    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath(ASSET_URLS.basisDecoderPath);
    this.ktx2Loader.detectSupport(renderer);

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    this.exrLoader = new EXRLoader();
    this.exrLoader.setDataType(THREE.HalfFloatType);

    this.textureLoader = new THREE.TextureLoader();

    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();
  }

  public async loadAll(
    onProgress?: (event: LoadProgressEvent) => void,
  ): Promise<LoadedWorkspaceAssets> {
    const totalStart = performance.now();
    await MeshoptDecoder.ready;

    // Approximate byte weights from verified WEB02E asset sizes:
    // workspace.glb (15.82 MB), workspace-golden-hour.exr (5.60 MB),
    // window-shadow-mask.glb (0.003 MB), upper-wall-attenuation-mask.png (0.013 MB)
    const weights = {
      workspace: 0.72,
      exr: 0.25,
      shadowMask: 0.015,
      attenuation: 0.015,
    };
    const subProgress = {
      workspace: 0,
      exr: 0,
      shadowMask: 0,
      attenuation: 0,
    };

    const emitProgress = (stage: string) => {
      if (!onProgress) return;
      const weighted =
        subProgress.workspace * weights.workspace +
        subProgress.exr * weights.exr +
        subProgress.shadowMask * weights.shadowMask +
        subProgress.attenuation * weights.attenuation;
      onProgress({
        progress: Math.min(0.99, Math.max(0, weighted)),
        stage,
      });
    };

    emitProgress('Loading 3D workspace & HDR environment…');

    const glbStart = performance.now();
    let workspaceGlbMs = 0;
    const workspacePromise = this.loadGLTF(ASSET_URLS.workspaceGlb, (ratio) => {
      subProgress.workspace = ratio;
      emitProgress(
        ratio < 1
          ? `Streaming workspace geometry & textures (${Math.round(ratio * 100)}%)…`
          : 'Decoding KTX2 textures & Meshopt geometry…',
      );
    }).then((gltf) => {
      subProgress.workspace = 1;
      workspaceGlbMs = performance.now() - glbStart;
      return gltf;
    });

    const exrStart = performance.now();
    let environmentExrMs = 0;
    const exrPromise = this.loadEXR(ASSET_URLS.environmentExr, (ratio) => {
      subProgress.exr = ratio;
      emitProgress('Loading golden-hour OpenEXR environment…');
    }).then((rawExr) => {
      subProgress.exr = 1;
      rawExr.mapping = THREE.EquirectangularReflectionMapping;
      const pmremRT = this.pmremGenerator.fromEquirectangular(rawExr);
      rawExr.dispose();
      environmentExrMs = performance.now() - exrStart;
      return pmremRT.texture;
    });

    const maskStart = performance.now();
    let shadowMaskGlbMs = 0;
    const shadowMaskPromise = this.loadGLTF(ASSET_URLS.windowShadowMaskGlb, (ratio) => {
      subProgress.shadowMask = ratio;
    }).then((gltf) => {
      subProgress.shadowMask = 1;
      shadowMaskGlbMs = performance.now() - maskStart;
      return gltf;
    });

    const attenStart = performance.now();
    let attenuationMaskMs = 0;
    const attenuationPromise = this.loadTexture(ASSET_URLS.upperWallAttenuationMask).then(
      (tex) => {
        subProgress.attenuation = 1;
        tex.colorSpace = THREE.NoColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        attenuationMaskMs = performance.now() - attenStart;
        return tex;
      },
    );

    const [
      workspaceGltf,
      environmentPmremTexture,
      shadowMaskGltf,
      upperWallAttenuationTexture,
    ] = await Promise.all([
      workspacePromise,
      exrPromise,
      shadowMaskPromise,
      attenuationPromise,
    ]);

    const totalMs = performance.now() - totalStart;
    onProgress?.({ progress: 1, stage: 'Workspace ready' });

    return {
      workspaceGltf,
      environmentPmremTexture,
      shadowMaskGltf,
      upperWallAttenuationTexture,
      timings: {
        workspaceGlbMs,
        environmentExrMs,
        shadowMaskGlbMs,
        attenuationMaskMs,
        totalMs,
      },
    };
  }

  private loadGLTF(url: string, onRatio?: (ratio: number) => void): Promise<GLTF> {
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => resolve(gltf),
        (event) => {
          if (event.lengthComputable && event.total > 0) {
            onRatio?.(Math.min(1, event.loaded / event.total));
          }
        },
        (error) => {
          reject(
            new Error(
              `Failed to load glTF asset "${url}": ${error instanceof Error ? error.message : String(error)}`,
            ),
          );
        },
      );
    });
  }

  private loadEXR(
    url: string,
    onRatio?: (ratio: number) => void,
  ): Promise<THREE.DataTexture> {
    return new Promise((resolve, reject) => {
      this.exrLoader.load(
        url,
        (texture) => resolve(texture),
        (event) => {
          if (event.lengthComputable && event.total > 0) {
            onRatio?.(Math.min(1, event.loaded / event.total));
          }
        },
        (error) => {
          reject(
            new Error(
              `Failed to load EXR environment "${url}": ${error instanceof Error ? error.message : String(error)}`,
            ),
          );
        },
      );
    });
  }

  private loadTexture(url: string): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
      this.textureLoader.load(
        url,
        (tex) => resolve(tex),
        undefined,
        (error) => {
          reject(
            new Error(
              `Failed to load texture "${url}": ${error instanceof Error ? error.message : String(error)}`,
            ),
          );
        },
      );
    });
  }

  public dispose(): void {
    this.ktx2Loader.dispose();
    this.pmremGenerator.dispose();
  }
}
