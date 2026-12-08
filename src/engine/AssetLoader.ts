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
  meshoptReadyMs: number;
  workspaceFetchMs: number;
  workspaceParseAndTranscodeMs: number;
  workspaceGlbMs: number;
  environmentFetchMs: number;
  environmentPmremMs: number;
  environmentExrMs: number;
  shadowMaskGlbMs: number;
  attenuationMaskMs: number;
  firstFrameCompileMs: number;
  timeToFirstFrameMs?: number;
  timeToInteractiveMs?: number;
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
    const meshoptStart = performance.now();
    await MeshoptDecoder.ready;
    const meshoptReadyMs = performance.now() - meshoptStart;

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

    // Separate fetch vs parse/transcode for workspace.glb so load profiling is exact
    const glbStart = performance.now();
    let workspaceFetchMs = 0;
    let workspaceParseAndTranscodeMs = 0;
    let workspaceGlbMs = 0;
    const workspacePromise = this.fetchArrayBufferWithProgress(
      ASSET_URLS.workspaceGlb,
      (ratio) => {
        subProgress.workspace = ratio * 0.65;
        emitProgress(`Streaming workspace GLB (${Math.round(ratio * 100)}%)…`);
      },
    ).then(async (arrayBuffer) => {
      workspaceFetchMs = performance.now() - glbStart;
      emitProgress('Decoding Meshopt geometry & KTX2 textures…');
      const parseStart = performance.now();
      const gltf = await this.parseGLTF(arrayBuffer, '/models/');
      workspaceParseAndTranscodeMs = performance.now() - parseStart;
      subProgress.workspace = 1;
      workspaceGlbMs = performance.now() - glbStart;
      return gltf;
    });

    const exrStart = performance.now();
    let environmentFetchMs = 0;
    let environmentPmremMs = 0;
    let environmentExrMs = 0;
    const exrPromise = this.fetchArrayBufferWithProgress(
      ASSET_URLS.environmentExr,
      (ratio) => {
        subProgress.exr = ratio * 0.8;
      },
    ).then((buffer) => {
      environmentFetchMs = performance.now() - exrStart;
      const pmremStart = performance.now();
      const exrData = this.exrLoader.parse(buffer);
      const rawExr = new THREE.DataTexture(
        exrData.data,
        exrData.width,
        exrData.height,
        exrData.format,
        exrData.type,
      );
      rawExr.colorSpace = exrData.colorSpace ?? THREE.LinearSRGBColorSpace;
      rawExr.minFilter = THREE.LinearFilter;
      rawExr.magFilter = THREE.LinearFilter;
      rawExr.generateMipmaps = false;
      rawExr.mapping = THREE.EquirectangularReflectionMapping;
      rawExr.needsUpdate = true;

      const pmremRT = this.pmremGenerator.fromEquirectangular(rawExr);
      rawExr.dispose();
      environmentPmremMs = performance.now() - pmremStart;
      subProgress.exr = 1;
      environmentExrMs = performance.now() - exrStart;
      return pmremRT.texture;
    });

    const maskStart = performance.now();
    let shadowMaskGlbMs = 0;
    const shadowMaskPromise = this.loadGLTF(ASSET_URLS.windowShadowMaskGlb).then((gltf) => {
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
        meshoptReadyMs: Number(meshoptReadyMs.toFixed(1)),
        workspaceFetchMs: Number(workspaceFetchMs.toFixed(1)),
        workspaceParseAndTranscodeMs: Number(workspaceParseAndTranscodeMs.toFixed(1)),
        workspaceGlbMs: Number(workspaceGlbMs.toFixed(1)),
        environmentFetchMs: Number(environmentFetchMs.toFixed(1)),
        environmentPmremMs: Number(environmentPmremMs.toFixed(1)),
        environmentExrMs: Number(environmentExrMs.toFixed(1)),
        shadowMaskGlbMs: Number(shadowMaskGlbMs.toFixed(1)),
        attenuationMaskMs: Number(attenuationMaskMs.toFixed(1)),
        firstFrameCompileMs: 0,
        totalMs: Number(totalMs.toFixed(1)),
      },
    };
  }

  private async fetchArrayBufferWithProgress(
    url: string,
    onRatio?: (ratio: number) => void,
  ): Promise<ArrayBuffer> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while fetching "${url}"`);
    }
    const contentLengthHeader = response.headers.get('content-length');
    const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;

    if (!response.body || !totalBytes) {
      const buf = await response.arrayBuffer();
      onRatio?.(1);
      return buf;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        onRatio?.(Math.min(1, loaded / totalBytes));
      }
    }

    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return merged.buffer;
  }

  private parseGLTF(buffer: ArrayBuffer, resourcePath: string): Promise<GLTF> {
    return new Promise((resolve, reject) => {
      this.gltfLoader.parse(
        buffer,
        resourcePath,
        (gltf) => resolve(gltf),
        (error) =>
          reject(
            new Error(
              `Failed to parse glTF binary: ${error instanceof Error ? error.message : String(error)}`,
            ),
          ),
      );
    });
  }

  private loadGLTF(url: string): Promise<GLTF> {
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => resolve(gltf),
        undefined,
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
