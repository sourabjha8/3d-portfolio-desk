import * as THREE from 'three';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { GTAOShader } from 'three/examples/jsm/shaders/GTAOShader.js';
import type { PerformanceMonitor } from './PerformanceMonitor';

/**
 * Custom linear-HDR luminance-aware + emissive-screen-safe AO composite shader.
 * Prevents AO from darkening emissive monitor/laptop wallpapers or washing out
 * strong direct golden-hour sunlight while delivering crisp indirect & contact grounding.
 */
const WORKSPACE_AO_COMPOSITE_SHADER = {
  uniforms: {
    tScene: { value: null as THREE.Texture | null },
    tAo: { value: null as THREE.Texture | null },
    tContact: { value: null as THREE.Texture | null },
    tScreenMask: { value: null as THREE.Texture | null },
    uAoIntensity: { value: 0.58 },
    uContactStrength: { value: 0.46 },
    uContactEnabled: { value: 1.0 },
    uDirectLightProtection: { value: 0.56 },
    uAoOnlyMode: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene;
    uniform sampler2D tAo;
    uniform sampler2D tContact;
    uniform sampler2D tScreenMask;
    uniform float uAoIntensity;
    uniform float uContactStrength;
    uniform float uContactEnabled;
    uniform float uDirectLightProtection;
    uniform float uAoOnlyMode;

    void main() {
      vec4 sceneColor = texelFetch( tScene, ivec2( gl_FragCoord.xy ), 0 );
      float macroAo = clamp( texture2D( tAo, vUv ).r, 0.0, 1.0 );
      float contactAo = uContactEnabled > 0.5 ? clamp( texture2D( tContact, vUv ).r, 0.0, 1.0 ) : 1.0;

      // Screen mask = 0.0 on emissive monitor/laptop display panels, 1.0 everywhere else
      float nonScreenMask = texture2D( tScreenMask, vUv ).r;

      // Apply macro GTAO intensity and optional tight-radius dynamic contact grounding
      float macroFactor = mix( 1.0, macroAo, clamp( uAoIntensity, 0.0, 1.5 ) );
      float contactFactor = mix( 1.0, contactAo, clamp( uContactStrength * uContactEnabled, 0.0, 1.0 ) );
      float combinedAo = clamp( macroFactor * contactFactor, 0.14, 1.0 );

      // Protect emissive screens (exact 0% darkening) & strong direct sunlight highlights
      float linearLuma = dot( max( sceneColor.rgb, vec3( 0.0 ) ), vec3( 0.2126, 0.7152, 0.0722 ) );
      float highlightProtect = smoothstep( 0.72, 2.35, linearLuma ) * uDirectLightProtection;
      float finalAo = mix( 1.0, mix( combinedAo, 1.0, highlightProtect ), nonScreenMask );

      if ( uAoOnlyMode > 0.5 ) {
        // Show pure grayscale occlusion map (linear value mapped cleanly for AgX OutputPass)
        gl_FragColor = vec4( vec3( finalAo ), 1.0 );
        return;
      }

      gl_FragColor = vec4( sceneColor.rgb * finalAo, sceneColor.a );
    }
  `,
};

/**
 * Extended GTAOPass tailored for the Portfolio Workspace:
 * 1. Disables redundant shadowMap auto-updates during the G-buffer pass (saves ~1,200 draw calls/frame).
 * 2. Excludes camera-invisible shadow utilities (window-shadow-mask.glb) & transparent/transmissive glass
 *    from G-buffer depth/normal rendering so acrylic cases and window blockers never corrupt AO.
 * 3. Renders a 2-mesh emissive display mask (Ultrawide & Laptop panels) so screen wallpapers get 0% darkening.
 * 4. Computes an optional tight-radius dynamic micro-contact AO pass reusing the exact same G-buffer
 *    (0 extra scene geometry draw calls) for grounded keycaps, tires, Goku base, and pegboard holes.
 * 5. Supports half-resolution AO/denoise independently from the full-resolution MSAA HDR scene target.
 */
export class WorkspaceGTAOPass extends GTAOPass {
  private readonly excludedObjects: THREE.Object3D[] = [];
  private readonly excludedVisibility: boolean[] = [];
  private readonly clearColor = new THREE.Color();
  private readonly cameraWorld = new THREE.Matrix4();
  private readonly cameraProjection = new THREE.Matrix4();
  private readonly depthInputs = new Map<THREE.Mesh, {
    world: THREE.Matrix4;
    geometry: number;
    position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
    positionVersion: number;
    index: THREE.BufferAttribute | null;
    indexVersion: number;
    drawStart: number;
    drawCount: number;
    instanceVersion: number;
    visibleMaterials: number;
    seen: number;
  }>();
  private readonly displayPanelMeshes: { source: THREE.Mesh; proxy: THREE.Mesh }[] = [];
  private readonly displayMaskScene = new THREE.Scene();
  private readonly displayMaskMaterial: THREE.MeshBasicMaterial;
  private readonly screenMaskTarget: THREE.WebGLRenderTarget;
  private readonly contactRenderTarget: THREE.WebGLRenderTarget;
  private readonly contactMaterial: THREE.ShaderMaterial;
  private readonly compositeMaterial: THREE.ShaderMaterial;

  private fullWidth: number;
  private fullHeight: number;
  private halfResolution = false;
  private fullResolutionDepth = false;
  private reuseDepth = false;
  private depthValid = false;
  private occlusionValid = false;
  private depthFrame = 0;
  private cameraLayers = -1;
  private contactShadowsEnabled = true;

  constructor(
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
  ) {
    super(scene, camera, width, height);

    this.fullWidth = width;
    this.fullHeight = height;
    this.normalMaterial.side = THREE.DoubleSide;

    // 1-byte screen mask target sharing the G-buffer depth texture so foreground occluders win depth test
    this.screenMaskTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      depthTexture: this.depthTexture ?? undefined,
    });

    this.displayMaskMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      side: THREE.DoubleSide,
      depthTest: true,
      depthFunc: THREE.LessEqualDepth,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.collectSpecialSceneObjects(scene);

    // Tight-radius dynamic contact shadow AO pass reusing the exact same depth/normal G-buffer
    this.contactRenderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    this.contactMaterial = new THREE.ShaderMaterial({
      defines: {
        ...GTAOShader.defines,
        PERSPECTIVE_CAMERA: 1,
        SAMPLES: 8,
        NORMAL_VECTOR_TYPE: 1,
        SCREEN_SPACE_RADIUS: 0,
      },
      uniforms: THREE.UniformsUtils.clone(GTAOShader.uniforms),
      vertexShader: GTAOShader.vertexShader,
      fragmentShader: GTAOShader.fragmentShader,
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.contactMaterial.uniforms.tNoise.value = this.gtaoNoiseTexture;
    this.contactMaterial.uniforms.tNormal.value = this.normalTexture;
    this.contactMaterial.uniforms.tDepth.value = this.depthTexture;
    this.contactMaterial.uniforms.resolution.value.set(width, height);
    this.contactMaterial.uniforms.radius.value = 0.034;
    this.contactMaterial.uniforms.distanceExponent.value = 1.65;
    this.contactMaterial.uniforms.thickness.value = 0.048;
    this.contactMaterial.uniforms.distanceFallOff.value = 1.0;
    this.contactMaterial.uniforms.scale.value = 1.0;

    // Final linear HDR composite material
    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(WORKSPACE_AO_COMPOSITE_SHADER.uniforms),
      vertexShader: WORKSPACE_AO_COMPOSITE_SHADER.vertexShader,
      fragmentShader: WORKSPACE_AO_COMPOSITE_SHADER.fragmentShader,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });

    // Sync G-buffer textures onto contact material
    this.contactMaterial.uniforms.tNormal.value = this.normalTexture;
    this.contactMaterial.uniforms.tDepth.value = this.depthTexture;
  }

  private collectSpecialSceneObjects(scene: THREE.Scene): void {
    const transmissiveMatNames = new Set([
      'Display case | Optically clear PMMA',
      'Display case | Polished clear seams',
      'Forest Guardian | Anti-reflective glazing',
      'Shelf bottle | Honey brown glass',
      'Shelf bottle | Amber liquid tint',
      'TWS | Clear molded polycarbonate',
      'TWS | Neutral smoked cap resin',
      'TWS | Transparent stem polymer',
    ]);
    const displayMatNames = new Set([
      'Display | Ultrawide Monitor Content',
      'Display | Laptop Content',
    ]);

    scene.traverse((obj) => {
      if (obj.name === 'Window_Shadow_Mask_Group') {
        this.excludedObjects.push(obj);
        return;
      }
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const isGlassOrInvisible = mats.some(
          (m) =>
            m &&
            (transmissiveMatNames.has(m.name) ||
              m.colorWrite === false ||
              (m instanceof THREE.MeshPhysicalMaterial && m.transmission > 0.1)),
        );
        if (isGlassOrInvisible) {
          this.excludedObjects.push(obj);
        }
        const isDisplay = mats.some((m) => m && displayMatNames.has(m.name));
        if (isDisplay) {
          const proxy = new THREE.Mesh(obj.geometry, this.displayMaskMaterial);
          proxy.matrixAutoUpdate = false;
          this.displayMaskScene.add(proxy);
          this.displayPanelMeshes.push({ source: obj, proxy });
        }
      }
    });
  }

  public setHalfResolution(halfRes: boolean): void {
    if (this.halfResolution === halfRes) return;
    this.halfResolution = halfRes;
    this.setSize(this.fullWidth, this.fullHeight);
  }

  public setFullResolutionDepth(enabled: boolean): void {
    if (this.fullResolutionDepth === enabled) return;
    this.fullResolutionDepth = enabled;
    this.setSize(this.fullWidth, this.fullHeight);
  }

  public setDepthReuse(enabled: boolean): void {
    if (this.reuseDepth === enabled) return;
    this.reuseDepth = enabled;
    this.depthValid = this.occlusionValid = false;
    if (!enabled) this.depthInputs.clear();
  }

  public invalidateOcclusion(): void {
    this.occlusionValid = false;
  }

  public getBufferSizes() {
    const depth = this.getSceneDepthTexture()?.image;
    return {
      depth: depth?.width && depth.height ? [depth.width, depth.height] : null,
      occlusion: [this.gtaoRenderTarget.width, this.gtaoRenderTarget.height],
      denoisedOcclusion: [this.pdRenderTarget.width, this.pdRenderTarget.height],
      contactOcclusion: [this.contactRenderTarget.width, this.contactRenderTarget.height],
      displayMask: [this.screenMaskTarget.width, this.screenMaskTarget.height],
      reuseDepth: this.reuseDepth,
    };
  }

  public setContactParams(
    enabled: boolean,
    strength: number,
    radius: number,
    thickness: number,
  ): void {
    this.contactShadowsEnabled = enabled;
    this.compositeMaterial.uniforms.uContactEnabled.value = enabled ? 1.0 : 0.0;
    this.compositeMaterial.uniforms.uContactStrength.value = strength;
    this.contactMaterial.uniforms.radius.value = radius;
    this.contactMaterial.uniforms.thickness.value = thickness;
  }

  public setCompositeParams(
    intensity: number,
    directLightProtection: number,
    aoOnlyMode: boolean,
  ): void {
    this.blendIntensity = intensity;
    this.compositeMaterial.uniforms.uAoIntensity.value = intensity;
    this.compositeMaterial.uniforms.uDirectLightProtection.value = directLightProtection;
    this.compositeMaterial.uniforms.uAoOnlyMode.value = aoOnlyMode ? 1.0 : 0.0;
  }

  public getSceneDepthTexture(): THREE.DepthTexture | null {
    return (this.depthTexture as THREE.DepthTexture | null) ?? null;
  }

  /**
   * Renders ONLY the excluded-object-aware depth+normal G-buffer (with shadowMap.autoUpdate=false)
   * when AO is disabled but Depth of Field still needs live scene depth.
   */
  public renderDepthOnly(renderer: THREE.WebGLRenderer, monitor?: PerformanceMonitor): void {
    monitor?.beginStage('Depth validation');
    const dirty = this.updateDepthInputs();
    monitor?.endStage('Depth validation');
    if (this.depthValid && !dirty) return;
    monitor?.beginStage('Depth');
    const prevShadowAutoUpdate = renderer.shadowMap.autoUpdate;
    const prevShadowNeedsUpdate = renderer.shadowMap.needsUpdate;
    for (const [index, obj] of this.excludedObjects.entries()) {
      this.excludedVisibility[index] = obj.visible;
      obj.visible = false;
    }

    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    try {
      const normalRt = (this as unknown as { normalRenderTarget: THREE.WebGLRenderTarget })
        .normalRenderTarget;
      this._renderGBufferPass(renderer, normalRt);
    } finally {
      for (const [index, obj] of this.excludedObjects.entries()) {
        obj.visible = this.excludedVisibility[index];
      }
      renderer.shadowMap.autoUpdate = prevShadowAutoUpdate;
      renderer.shadowMap.needsUpdate = prevShadowNeedsUpdate;
      monitor?.endStage('Depth');
    }
    this.depthValid = true;
    this.occlusionValid = false;
  }

  private updateDepthInputs(): boolean {
    if (!this.reuseDepth) return true;
    const { camera } = this;
    const frame = ++this.depthFrame;
    let dirty = !this.cameraWorld.equals(camera.matrixWorld) ||
      !this.cameraProjection.equals(camera.projectionMatrix) || this.cameraLayers !== camera.layers.mask;
    this.cameraWorld.copy(camera.matrixWorld);
    this.cameraProjection.copy(camera.projectionMatrix);
    this.cameraLayers = camera.layers.mask;
    this.scene.traverseVisible(object => {
      if (!(object instanceof THREE.Mesh) || !object.layers.test(camera.layers)) return;
      const geometry = object.geometry;
      const position = geometry.attributes.position;
      const positionVersion = position instanceof THREE.InterleavedBufferAttribute
        ? position.data.version : (position?.version ?? 0);
      const index = geometry.index;
      const indexVersion = index?.version ?? 0;
      const { start: drawStart, count: drawCount } = geometry.drawRange;
      const instanceVersion = object instanceof THREE.InstancedMesh ? object.instanceMatrix.version : 0;
      const visibleMaterials = Array.isArray(object.material)
        ? object.material.reduce((mask, material) => (mask * 2 + Number(material.visible)), 0)
        : Number(object.material.visible);
      const input = this.depthInputs.get(object);
      if (!input || !input.world.equals(object.matrixWorld) || input.geometry !== geometry.id ||
          input.position !== position || input.positionVersion !== positionVersion || input.index !== index ||
          input.indexVersion !== indexVersion || input.drawStart !== drawStart || input.drawCount !== drawCount ||
          input.instanceVersion !== instanceVersion ||
          input.visibleMaterials !== visibleMaterials) {
        dirty = true;
        if (input) {
          input.world.copy(object.matrixWorld);
          Object.assign(input, { geometry: geometry.id, position, positionVersion, index, indexVersion,
            drawStart, drawCount, instanceVersion, visibleMaterials });
        } else {
          this.depthInputs.set(object, { world: object.matrixWorld.clone(), geometry: geometry.id,
            position, positionVersion, index, indexVersion, drawStart, drawCount, instanceVersion, visibleMaterials, seen: frame });
        }
      }
      if (input) input.seen = frame;
      if (object instanceof THREE.SkinnedMesh || object.morphTargetInfluences) dirty = true;
    });
    for (const [object, input] of this.depthInputs) {
      if (input.seen === frame) continue;
      this.depthInputs.delete(object);
      dirty = true;
    }
    return dirty;
  }

  public override setSize(width: number, height: number): void {
    this.fullWidth = Math.max(1, Math.round(width));
    this.fullHeight = Math.max(1, Math.round(height));

    const scale = this.halfResolution ? 0.5 : 1.0;
    const aoW = Math.max(2, Math.round(this.fullWidth * scale));
    const aoH = Math.max(2, Math.round(this.fullHeight * scale));

    const depthW = this.fullResolutionDepth ? this.fullWidth : aoW;
    const depthH = this.fullResolutionDepth ? this.fullHeight : aoH;
    if (this.gtaoRenderTarget.width !== aoW || this.gtaoRenderTarget.height !== aoH) {
      super.setSize(aoW, aoH);
      this.depthValid = this.occlusionValid = false;
    }

    if (this.contactRenderTarget) {
      this.contactRenderTarget.setSize(aoW, aoH);
      this.contactMaterial.uniforms.resolution.value.set(aoW, aoH);
    }
    if (this.screenMaskTarget) {
      const normalTarget = (this as unknown as { normalRenderTarget: THREE.WebGLRenderTarget }).normalRenderTarget;
      if (normalTarget.width !== depthW || normalTarget.height !== depthH ||
          this.screenMaskTarget.width !== depthW || this.screenMaskTarget.height !== depthH) {
        normalTarget.setSize(depthW, depthH);
        this.screenMaskTarget.setSize(depthW, depthH);
        this.depthValid = this.occlusionValid = false;
      }
    }
  }

  public override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    _deltaTime: number,
    _maskActive: boolean,
    monitor?: PerformanceMonitor,
  ): void {
    this.renderDepthOnly(renderer, monitor);
    if (!this.occlusionValid) {
      this.updateOcclusion(renderer, monitor);
      this.occlusionValid = true;
    }

    // Composite every frame so light, emissive and material changes use the live HDR color.
    this.compositeMaterial.uniforms.tScene.value = readBuffer.texture;
    this.compositeMaterial.uniforms.tAo.value = this.pdRenderTarget.texture;
    this.compositeMaterial.uniforms.tContact.value = this.contactShadowsEnabled
      ? this.contactRenderTarget.texture
      : this.pdRenderTarget.texture;
    this.compositeMaterial.uniforms.tScreenMask.value = this.screenMaskTarget.texture;
    monitor?.beginStage('AO composite');
    this._renderQuadPass(renderer, this.compositeMaterial, writeBuffer);
    monitor?.endStage('AO composite');
  }

  private updateOcclusion(renderer: THREE.WebGLRenderer, monitor?: PerformanceMonitor): void {
    const cam = this.camera as THREE.PerspectiveCamera;
    monitor?.beginStage('Depth');
    this._renderDisplayScreenMask(renderer);
    monitor?.endStage('Depth');

    monitor?.beginStage('AO');
    // 2. Main medium-scale GTAO pass
    this.gtaoMaterial.uniforms.cameraNear.value = cam.near;
    this.gtaoMaterial.uniforms.cameraFar.value = cam.far;
    this.gtaoMaterial.uniforms.cameraProjectionMatrix.value.copy(cam.projectionMatrix);
    this.gtaoMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(
      cam.projectionMatrixInverse,
    );
    this.gtaoMaterial.uniforms.cameraWorldMatrix.value.copy(cam.matrixWorld);
    this._renderQuadPass(renderer, this.gtaoMaterial, this.gtaoRenderTarget, 0xffffff, 1.0);

    // 3. Poisson bilateral denoise on main GTAO
    this.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(
      cam.projectionMatrixInverse,
    );
    this._renderQuadPass(renderer, this.pdMaterial, this.pdRenderTarget, 0xffffff, 1.0);
    monitor?.endStage('AO');

    // 4. Optional tight-radius Dynamic Micro-Contact AO pass (reuses exact G-buffer, 0 extra mesh draws)
    if (this.contactShadowsEnabled) {
      monitor?.beginStage('Contact');
      this.contactMaterial.uniforms.cameraNear.value = cam.near;
      this.contactMaterial.uniforms.cameraFar.value = cam.far;
      this.contactMaterial.uniforms.cameraProjectionMatrix.value.copy(cam.projectionMatrix);
      this.contactMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(
        cam.projectionMatrixInverse,
      );
      this.contactMaterial.uniforms.cameraWorldMatrix.value.copy(cam.matrixWorld);
      this._renderQuadPass(
        renderer,
        this.contactMaterial,
        this.contactRenderTarget,
        0xffffff,
        1.0,
      );
      monitor?.endStage('Contact');
    }

  }

  private _renderGBufferPass(
    renderer: THREE.WebGLRenderer,
    target: THREE.WebGLRenderTarget,
  ): void {
    const clearColor = this.clearColor;
    renderer.getClearColor(clearColor);
    const clearAlpha = renderer.getClearAlpha();
    const autoClear = renderer.autoClear;

    renderer.setRenderTarget(target);
    renderer.autoClear = false;
    renderer.setClearColor(0x7777ff, 1.0);
    renderer.clear();

    this.scene.overrideMaterial = this.normalMaterial;
    renderer.render(this.scene, this.camera);
    this.scene.overrideMaterial = null;

    renderer.autoClear = autoClear;
    renderer.setClearColor(clearColor, clearAlpha);
  }

  /**
   * Renders a lightweight mask (1.0 everywhere, 0.0 on Ultrawide & Laptop display panels)
   * using depth-tested rendering so objects in front of the monitor (like Goku or keyboard)
   * still receive full AO while the display artwork itself receives strictly 0% darkening.
   */
  private _renderDisplayScreenMask(renderer: THREE.WebGLRenderer): void {
    const clearColor = this.clearColor;
    renderer.getClearColor(clearColor);
    const clearAlpha = renderer.getClearAlpha();
    const autoClear = renderer.autoClear;

    renderer.setRenderTarget(this.screenMaskTarget);
    renderer.autoClear = false;
    renderer.setClearColor(0xffffff, 1.0);
    // Clear ONLY color (keep the G-buffer depth intact so foreground occluders win depth test!)
    renderer.clear(true, false, false);

    for (const { source, proxy } of this.displayPanelMeshes) {
      source.updateWorldMatrix(true, false);
      proxy.matrix.copy(source.matrixWorld);
      proxy.matrixWorldNeedsUpdate = true;
      proxy.visible = source.visible;
      for (let parent = source.parent; parent && proxy.visible; parent = parent.parent) proxy.visible = parent.visible;
    }

    renderer.render(this.displayMaskScene, this.camera);

    renderer.autoClear = autoClear;
    renderer.setClearColor(clearColor, clearAlpha);
  }

  private _renderQuadPass(
    renderer: THREE.WebGLRenderer,
    material: THREE.Material,
    target: THREE.WebGLRenderTarget | null,
    clearHex?: number,
    clearAlphaVal?: number,
  ): void {
    const clearColor = this.clearColor;
    renderer.getClearColor(clearColor);
    const prevAlpha = renderer.getClearAlpha();
    const prevAutoClear = renderer.autoClear;

    renderer.setRenderTarget(target);
    renderer.autoClear = false;
    if (clearHex !== undefined) {
      renderer.setClearColor(clearHex, clearAlphaVal ?? 1.0);
      renderer.clear();
    }

    const quad = (this as unknown as { _fsQuad: { material: THREE.Material; render: (r: THREE.WebGLRenderer) => void } })
      ._fsQuad;
    quad.material = material;
    quad.render(renderer);

    renderer.autoClear = prevAutoClear;
    renderer.setClearColor(clearColor, prevAlpha);
  }

  public override dispose(): void {
    super.dispose();
    this.screenMaskTarget.depthTexture = null;
    this.screenMaskTarget.dispose();
    this.contactRenderTarget.dispose();
    this.displayMaskMaterial.dispose();
    this.contactMaterial.dispose();
    this.compositeMaterial.dispose();
  }
}
