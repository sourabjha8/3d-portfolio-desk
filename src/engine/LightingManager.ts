import * as THREE from 'three';
import {
  ACTIVE_DEFAULT_PRESET_ID,
  LIGHTING_PRESETS,
  QUALITY_PRESETS,
  VERIFIED_LIGHT_GEOMETRY,
  type LightingPresetId,
  type QualityTier,
  type ShadowFilterMode,
} from '../config/sceneConfig';
import type { MaterialManager } from './MaterialManager';
import type { ObjectRegistry } from './ObjectRegistry';
import type { RendererManager } from './RendererManager';

export interface LightingStateSnapshot {
  presetId: LightingPresetId;
  exposure: number;
  environmentIntensity: number;
  shadowFilterMode: ShadowFilterMode;
  sunIntensity: number;
  sunColor: string;
  windowBounceEnabled: boolean;
  windowBounceIntensity: number;
  windowBounceColor: string;
  windowBounceShadowRadius: number;
  ambientFillIntensity: number;
  frontFillIntensity: number;
  deskBounceIntensity: number;
  deskLampIntensity: number;
  deskLampShadowRadius: number;
  pegboardLampIntensity: number;
  monitorLightBarOn: boolean;
  monitorLightBarIntensity: number;
  shadowsEnabled: boolean;
  sunShadowBias: number;
  sunShadowNormalBias: number;
  sunShadowRadius: number;
  windowMaskEnabled: boolean;
  windowMaskDiagnosticVisible: boolean;
  upperWallSunAttenuation: number;
  upperWallBounceAttenuation: number;
}

export class LightingManager {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly windowBounceLight: THREE.SpotLight;
  public readonly ambientFillLight: THREE.HemisphereLight;
  public readonly frontLeftFillLight: THREE.SpotLight;
  public readonly deskBounceFillLight: THREE.SpotLight;
  public readonly deskLampLight: THREE.SpotLight;
  public readonly pegboardMiniLampLight: THREE.PointLight;
  public readonly monitorLightBarLight: THREE.SpotLight;

  private readonly scene: THREE.Scene;
  private readonly rendererManager: RendererManager;
  private readonly materialManager: MaterialManager;
  private readonly environmentTexture: THREE.Texture;
  private readonly windowShadowMaskGroup: THREE.Object3D;
  private readonly shadowOnlyMaskMaterial: THREE.MeshBasicMaterial;
  private readonly diagnosticMaskMaterial: THREE.MeshBasicMaterial;

  private activePresetId: LightingPresetId = ACTIVE_DEFAULT_PRESET_ID;
  private baseEnvIntensity: number = LIGHTING_PRESETS[ACTIVE_DEFAULT_PRESET_ID].environmentIntensity;
  private qualityEnvMultiplier = 1.0;
  private presetWindowBounceCastShadow = true;
  private monitorLightBarOn = false;
  private monitorLightBarActiveIntensity: number =
    VERIFIED_LIGHT_GEOMETRY.monitorLightBar.activeIntensity;
  private windowMaskDiagnosticVisible = false;
  private upperWallSunAttenuation = 1.0;
  private upperWallBounceAttenuation = 0.88;
  private currentTier: QualityTier = 'ultra';

  constructor(
    scene: THREE.Scene,
    rendererManager: RendererManager,
    envPmremTexture: THREE.Texture,
    shadowMaskScene: THREE.Object3D,
    registry: ObjectRegistry,
    materialManager: MaterialManager,
  ) {
    this.scene = scene;
    this.rendererManager = rendererManager;
    this.materialManager = materialManager;
    this.environmentTexture = envPmremTexture;

    // 1. OpenEXR PMREM Environment (exact 1:1 orientation alignment per WEB02D)
    this.scene.environment = envPmremTexture;
    this.scene.environmentIntensity = this.baseEnvIntensity;
    this.scene.environmentRotation.set(0, 0, 0);

    // 2. Primary Golden-hour directional sunlight positioned behind window-shadow-mask.glb (z = +2.04m)
    const sunGeom = VERIFIED_LIGHT_GEOMETRY.sun;
    const sunDir = new THREE.Vector3(...sunGeom.direction).normalize();
    const sunTargetPos = new THREE.Vector3(...sunGeom.shadowTarget);
    const sunPos = sunTargetPos
      .clone()
      .addScaledVector(sunDir, -sunGeom.shadowDistanceBack);

    this.sunLight = new THREE.DirectionalLight('#ffd6b0', 8.6);
    this.sunLight.name = 'Golden-hour sun';
    this.sunLight.position.copy(sunPos);
    this.sunLight.target.position.copy(sunTargetPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(
      QUALITY_PRESETS.ultra.sunShadowMapSize,
      QUALITY_PRESETS.ultra.sunShadowMapSize,
    );
    this.sunLight.shadow.camera.near = sunGeom.near;
    this.sunLight.shadow.camera.far = sunGeom.far;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 3. Camera-invisible window-shadow-mask.glb + optional diagnostic wireframe material
    this.shadowOnlyMaskMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      colorWrite: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.diagnosticMaskMaterial = new THREE.MeshBasicMaterial({
      color: 0xffa44d,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });

    this.windowShadowMaskGroup = shadowMaskScene;
    this.windowShadowMaskGroup.name = 'Window_Shadow_Mask_Group';
    this.configureWindowShadowMask(this.windowShadowMaskGroup);
    this.scene.add(this.windowShadowMaskGroup);

    // 4. Warm window bounce (Blender 18.2W shadow-casting DISK at (1.28, 1.66, 0.52))
    const wbGeom = VERIFIED_LIGHT_GEOMETRY.windowBounce;
    this.windowBounceLight = new THREE.SpotLight('#ffe0be', 6.4, 4.9, 0.96, 0.9, 1.62);
    this.windowBounceLight.name = 'Warm window bounce';
    this.windowBounceLight.position.set(...wbGeom.position);
    this.windowBounceLight.target.position.set(...wbGeom.target);
    this.windowBounceLight.castShadow = true;
    this.windowBounceLight.shadow.mapSize.set(
      QUALITY_PRESETS.ultra.windowBounceShadowMapSize,
      QUALITY_PRESETS.ultra.windowBounceShadowMapSize,
    );
    this.windowBounceLight.shadow.camera.near = 0.2;
    this.windowBounceLight.shadow.camera.far = 5.0;
    this.scene.add(this.windowBounceLight);
    this.scene.add(this.windowBounceLight.target);

    // 5. Subtle ambient hemisphere fill + localized front-left fill + desk-level bounce
    this.ambientFillLight = new THREE.HemisphereLight('#c5d4e6', '#5e3d26', 0.045);
    this.ambientFillLight.name = 'Soft ambient hemisphere fill';
    this.scene.add(this.ambientFillLight);

    const frontGeom = VERIFIED_LIGHT_GEOMETRY.frontLeftSoftFill;
    this.frontLeftFillLight = new THREE.SpotLight('#f5f4f2', 0.65, 3.0, 1.2, 0.96, 1.95);
    this.frontLeftFillLight.name = 'Soft front-left ambient fill';
    this.frontLeftFillLight.position.set(...frontGeom.position);
    this.frontLeftFillLight.target.position.set(...frontGeom.target);
    this.frontLeftFillLight.castShadow = false;
    this.scene.add(this.frontLeftFillLight);
    this.scene.add(this.frontLeftFillLight.target);

    const bounceGeom = VERIFIED_LIGHT_GEOMETRY.deskBounceFill;
    this.deskBounceFillLight = new THREE.SpotLight('#ffe2c2', 0.85, 2.2, 1.12, 0.94, 1.85);
    this.deskBounceFillLight.name = 'Desk-level reflected illumination';
    this.deskBounceFillLight.position.set(...bounceGeom.position);
    this.deskBounceFillLight.target.position.set(...bounceGeom.target);
    this.deskBounceFillLight.castShadow = false;
    this.scene.add(this.deskBounceFillLight);
    this.scene.add(this.deskBounceFillLight.target);

    // 6. Practical lights parented to their CTRL_* controllers via worldToLocal
    this.deskLampLight = this.createDeskLampPractical(registry);
    this.pegboardMiniLampLight = this.createPegboardMiniLampPractical(registry);
    this.monitorLightBarLight = this.createMonitorLightBarPractical(registry);

    // Apply default WEB04A candidate preset cleanly and ensure monitor light bar is OFF
    this.applyPreset(ACTIVE_DEFAULT_PRESET_ID);
    this.setMonitorLightBar(false);
  }

  private configureWindowShadowMask(maskRoot: THREE.Object3D): void {
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      side: THREE.DoubleSide,
    });

    maskRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.material = this.shadowOnlyMaskMaterial;
        obj.customDepthMaterial = depthMat;
        obj.castShadow = true;
        obj.receiveShadow = false;
        obj.renderOrder = -1;
        obj.frustumCulled = false;
      }
    });
  }

  private attachLightWithWorldCoords(
    parent: THREE.Object3D | undefined,
    light: THREE.Light,
    worldPos: readonly [number, number, number],
    target?: THREE.Object3D,
    targetWorldPos?: readonly [number, number, number],
  ): void {
    const pos = new THREE.Vector3(...worldPos);
    if (parent) {
      parent.updateMatrixWorld(true);
      light.position.copy(parent.worldToLocal(pos.clone()));
      parent.add(light);

      if (target && targetWorldPos) {
        const tgt = new THREE.Vector3(...targetWorldPos);
        target.position.copy(parent.worldToLocal(tgt.clone()));
        parent.add(target);
      }
    } else {
      light.position.copy(pos);
      this.scene.add(light);
      if (target && targetWorldPos) {
        target.position.set(...targetWorldPos);
        this.scene.add(target);
      }
    }
  }

  private createDeskLampPractical(registry: ObjectRegistry): THREE.SpotLight {
    const geom = VERIFIED_LIGHT_GEOMETRY.deskLamp;
    const spot = new THREE.SpotLight('#ffa959', 7.2, 2.25, 0.92, 0.92, 2.0);
    spot.name = 'Desk lamp practical';
    spot.castShadow = QUALITY_PRESETS.ultra.deskLampCastShadow;
    spot.shadow.mapSize.set(
      QUALITY_PRESETS.ultra.deskLampShadowMapSize,
      QUALITY_PRESETS.ultra.deskLampShadowMapSize,
    );
    spot.shadow.camera.near = 0.05;
    spot.shadow.camera.far = 2.6;

    const parent = registry.getController(geom.parentController);
    this.attachLightWithWorldCoords(
      parent,
      spot,
      geom.worldPosition,
      spot.target,
      geom.targetWorldPosition,
    );
    return spot;
  }

  private createPegboardMiniLampPractical(registry: ObjectRegistry): THREE.PointLight {
    const geom = VERIFIED_LIGHT_GEOMETRY.pegboardMiniLamp;
    const point = new THREE.PointLight('#ffbf85', 0.28, 0.9, 2.0);
    point.name = 'Pegboard miniature lamp | Warm practical';
    point.castShadow = false;

    const parent = registry.getController(geom.parentController);
    this.attachLightWithWorldCoords(parent, point, geom.worldPosition);
    return point;
  }

  private createMonitorLightBarPractical(registry: ObjectRegistry): THREE.SpotLight {
    const cfg = VERIFIED_LIGHT_GEOMETRY.monitorLightBar;
    const spot = new THREE.SpotLight(
      cfg.color,
      cfg.restingIntensity,
      cfg.distance,
      cfg.angleRad,
      cfg.penumbra,
      cfg.decay,
    );
    spot.name = 'Monitor light bar practical';
    spot.visible = false;
    spot.castShadow = false;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.camera.near = 0.05;
    spot.shadow.camera.far = 2.0;
    spot.shadow.bias = -0.0004;
    spot.shadow.normalBias = 0.014;
    spot.shadow.radius = 2.5;

    const parent = registry.getController(cfg.parentController);
    this.attachLightWithWorldCoords(
      parent,
      spot,
      cfg.worldPosition,
      spot.target,
      cfg.targetWorldPosition,
    );
    return spot;
  }

  public applyPreset(presetId: LightingPresetId): void {
    const p = LIGHTING_PRESETS[presetId];
    if (!p) return;

    this.activePresetId = presetId;

    // Renderer exposure & shadow filter mode
    this.rendererManager.setExposure(p.exposure);
    this.rendererManager.setShadowFilterMode(p.shadowFilter, this.scene);

    // Environment IBL
    this.setEnvironmentIntensity(p.environmentIntensity);

    // Golden-hour sun
    this.sunLight.color.set(p.sun.color);
    this.sunLight.intensity = p.sun.intensity;
    this.sunLight.shadow.camera.left = -p.sun.frustumHalfWidth;
    this.sunLight.shadow.camera.right = p.sun.frustumHalfWidth;
    this.sunLight.shadow.camera.top = p.sun.frustumTop;
    this.sunLight.shadow.camera.bottom = p.sun.frustumBottom;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.bias = p.sun.bias;
    this.sunLight.shadow.normalBias = p.sun.normalBias;
    this.sunLight.shadow.radius = p.sun.radius;
    this.sunLight.shadow.needsUpdate = true;

    // Warm window bounce (shadow-casting primary room bounce)
    this.presetWindowBounceCastShadow = p.windowBounce.castShadow;
    this.windowBounceLight.visible = p.windowBounce.enabled;
    this.windowBounceLight.color.set(p.windowBounce.color);
    this.windowBounceLight.intensity = p.windowBounce.enabled ? p.windowBounce.intensity : 0;
    this.windowBounceLight.angle = p.windowBounce.angleRad;
    this.windowBounceLight.penumbra = p.windowBounce.penumbra;
    this.windowBounceLight.distance = p.windowBounce.distance;
    this.windowBounceLight.decay = p.windowBounce.decay;
    this.windowBounceLight.shadow.intensity = p.windowBounce.shadowIntensity;
    this.windowBounceLight.shadow.bias = p.windowBounce.shadowBias;
    this.windowBounceLight.shadow.normalBias = p.windowBounce.shadowNormalBias;
    this.windowBounceLight.shadow.radius = p.windowBounce.shadowRadius;
    this.windowBounceLight.castShadow =
      p.windowBounce.enabled &&
      p.windowBounce.castShadow &&
      this.sunLight.castShadow &&
      QUALITY_PRESETS[this.currentTier].windowBounceCastShadow;
    this.windowBounceLight.shadow.needsUpdate = true;

    // Ambient hemisphere fill
    this.ambientFillLight.color.set(p.ambientFill.skyColor);
    this.ambientFillLight.groundColor.set(p.ambientFill.groundColor);
    this.ambientFillLight.intensity = p.ambientFill.intensity;

    // Soft front-left fill
    this.frontLeftFillLight.color.set(p.frontLeftSoftFill.color);
    this.frontLeftFillLight.intensity = p.frontLeftSoftFill.intensity;
    this.frontLeftFillLight.angle = p.frontLeftSoftFill.angleRad;
    this.frontLeftFillLight.penumbra = p.frontLeftSoftFill.penumbra;
    this.frontLeftFillLight.distance = p.frontLeftSoftFill.distance;
    this.frontLeftFillLight.decay = p.frontLeftSoftFill.decay;

    // Localized desk-level reflected bounce
    this.deskBounceFillLight.color.set(p.deskBounceFill.color);
    this.deskBounceFillLight.intensity = p.deskBounceFill.intensity;
    this.deskBounceFillLight.angle = p.deskBounceFill.angleRad;
    this.deskBounceFillLight.penumbra = p.deskBounceFill.penumbra;
    this.deskBounceFillLight.distance = p.deskBounceFill.distance;
    this.deskBounceFillLight.decay = p.deskBounceFill.decay;

    // Desk lamp practical
    this.deskLampLight.color.set(p.deskLamp.color);
    this.deskLampLight.intensity = p.deskLamp.intensity;
    this.deskLampLight.angle = p.deskLamp.angleRad;
    this.deskLampLight.penumbra = p.deskLamp.penumbra;
    this.deskLampLight.distance = p.deskLamp.distance;
    this.deskLampLight.decay = p.deskLamp.decay;
    this.deskLampLight.shadow.bias = p.deskLamp.shadowBias;
    this.deskLampLight.shadow.normalBias = p.deskLamp.shadowNormalBias;
    this.deskLampLight.shadow.radius = p.deskLamp.shadowRadius;
    this.deskLampLight.shadow.intensity = p.deskLamp.shadowIntensity;
    this.deskLampLight.shadow.needsUpdate = true;

    // Pegboard miniature lamp
    this.pegboardMiniLampLight.color.set(p.pegboardMiniLamp.color);
    this.pegboardMiniLampLight.intensity = p.pegboardMiniLamp.intensity;
    this.pegboardMiniLampLight.distance = p.pegboardMiniLamp.distance;
    this.pegboardMiniLampLight.decay = p.pegboardMiniLamp.decay;

    // Upper-wall feathered attenuation flag
    this.upperWallSunAttenuation = p.upperWallAttenuation.sunStrength;
    this.upperWallBounceAttenuation = p.upperWallAttenuation.bounceStrength;
    this.materialManager.setUpperWallAttenuation(
      this.upperWallSunAttenuation,
      this.upperWallBounceAttenuation,
    );
  }

  public setEnvironmentIntensity(value: number): void {
    this.baseEnvIntensity = value;
    this.scene.environmentIntensity = this.baseEnvIntensity * this.qualityEnvMultiplier;
  }

  public setEnvironmentEnabled(enabled: boolean): void {
    this.scene.environment = enabled ? this.environmentTexture : null;
  }

  public setSunIntensity(value: number): void {
    this.sunLight.intensity = value;
  }

  public setSunColor(hex: string): void {
    this.sunLight.color.set(hex);
  }

  public setWindowBounceIntensity(value: number): void {
    this.windowBounceLight.visible = value > 0.001;
    this.windowBounceLight.intensity = value;
    this.windowBounceLight.castShadow =
      value > 0.001 &&
      this.presetWindowBounceCastShadow &&
      this.sunLight.castShadow &&
      QUALITY_PRESETS[this.currentTier].windowBounceCastShadow;
  }

  public setWindowBounceColor(hex: string): void {
    this.windowBounceLight.color.set(hex);
  }

  public setWindowBounceShadowRadius(radius: number): void {
    this.windowBounceLight.shadow.radius = radius;
  }

  public setAmbientFillIntensity(value: number): void {
    this.ambientFillLight.intensity = value;
  }

  public setFrontFillIntensity(value: number): void {
    this.frontLeftFillLight.intensity = value;
  }

  public setDeskBounceIntensity(value: number): void {
    this.deskBounceFillLight.intensity = value;
  }

  public setDeskLampIntensity(value: number): void {
    this.deskLampLight.intensity = value;
  }

  public setDeskLampShadowRadius(radius: number): void {
    this.deskLampLight.shadow.radius = radius;
  }

  public setPegboardLampIntensity(value: number): void {
    this.pegboardMiniLampLight.intensity = value;
  }

  public setShadowFilterMode(mode: ShadowFilterMode): void {
    this.rendererManager.setShadowFilterMode(mode, this.scene);
  }

  public setShadowsEnabled(enabled: boolean): void {
    const tierCfg = QUALITY_PRESETS[this.currentTier];
    this.sunLight.castShadow = enabled;
    this.windowBounceLight.castShadow =
      enabled &&
      this.windowBounceLight.visible &&
      this.presetWindowBounceCastShadow &&
      tierCfg.windowBounceCastShadow;
    this.deskLampLight.castShadow = enabled && tierCfg.deskLampCastShadow;
    this.monitorLightBarLight.castShadow =
      enabled && this.monitorLightBarOn && tierCfg.lightBarCastShadow;
  }

  public setSunShadowBias(bias: number): void {
    this.sunLight.shadow.bias = bias;
  }

  public setSunShadowNormalBias(normalBias: number): void {
    this.sunLight.shadow.normalBias = normalBias;
  }

  public setSunShadowRadius(radius: number): void {
    this.sunLight.shadow.radius = radius;
  }

  public setWindowMaskEnabled(enabled: boolean): void {
    this.windowShadowMaskGroup.visible = enabled;
  }

  public setWindowMaskDiagnosticVisible(visible: boolean): void {
    this.windowMaskDiagnosticVisible = visible;
    this.windowShadowMaskGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.material = visible ? this.diagnosticMaskMaterial : this.shadowOnlyMaskMaterial;
      }
    });
  }

  public setUpperWallAttenuation(sunStrength: number, bounceStrength?: number): void {
    this.upperWallSunAttenuation = sunStrength;
    if (bounceStrength !== undefined) {
      this.upperWallBounceAttenuation = bounceStrength;
    }
    this.materialManager.setUpperWallAttenuation(
      this.upperWallSunAttenuation,
      this.upperWallBounceAttenuation,
    );
  }

  public setMonitorLightBar(enabled: boolean, activeIntensity?: number): void {
    this.monitorLightBarOn = enabled;
    if (activeIntensity !== undefined) {
      this.monitorLightBarActiveIntensity = activeIntensity;
    }

    if (enabled) {
      this.monitorLightBarLight.visible = true;
      this.monitorLightBarLight.intensity = this.monitorLightBarActiveIntensity;
      this.monitorLightBarLight.castShadow =
        this.sunLight.castShadow && QUALITY_PRESETS[this.currentTier].lightBarCastShadow;
      const ratio =
        this.monitorLightBarActiveIntensity /
        Math.max(0.01, VERIFIED_LIGHT_GEOMETRY.monitorLightBar.activeIntensity);
      this.materialManager.setMonitorLightBarDiffuser(
        true,
        VERIFIED_LIGHT_GEOMETRY.monitorLightBar.activeEmissiveIntensity * ratio,
      );
    } else {
      this.monitorLightBarLight.intensity = 0.0;
      this.monitorLightBarLight.castShadow = false;
      this.monitorLightBarLight.visible = false;
      this.materialManager.setMonitorLightBarDiffuser(false, 0.0);
    }
  }

  public applyQualityTier(tier: QualityTier): void {
    this.currentTier = tier;
    const preset = QUALITY_PRESETS[tier];
    const shadowMap = this.rendererManager.renderer.shadowMap;
    shadowMap.autoUpdate = !preset.cacheShadows;
    shadowMap.needsUpdate = true;
    this.qualityEnvMultiplier = preset.envIntensityMultiplier;
    this.scene.environmentIntensity = this.baseEnvIntensity * this.qualityEnvMultiplier;

    this.resizeShadowMap(this.sunLight, preset.sunShadowMapSize);

    this.windowBounceLight.castShadow =
      this.sunLight.castShadow &&
      this.windowBounceLight.visible &&
      this.presetWindowBounceCastShadow &&
      preset.windowBounceCastShadow;
    if (preset.windowBounceCastShadow) {
      this.resizeShadowMap(this.windowBounceLight, preset.windowBounceShadowMapSize);
    }

    this.deskLampLight.castShadow = this.sunLight.castShadow && preset.deskLampCastShadow;
    if (preset.deskLampCastShadow) {
      this.resizeShadowMap(this.deskLampLight, preset.deskLampShadowMapSize);
    }

    this.monitorLightBarLight.castShadow =
      this.sunLight.castShadow && this.monitorLightBarOn && preset.lightBarCastShadow;
  }

  private resizeShadowMap(
    light: THREE.DirectionalLight | THREE.SpotLight,
    size: number,
  ): void {
    if (light.shadow.mapSize.x === size && light.shadow.mapSize.y === size) return;
    light.shadow.mapSize.set(size, size);
    if (light.shadow.map) {
      light.shadow.map.dispose();
      light.shadow.map = null;
    }
    light.shadow.needsUpdate = true;
  }

  public getState(): LightingStateSnapshot {
    return {
      presetId: this.activePresetId,
      exposure: this.rendererManager.getExposure(),
      environmentIntensity: this.baseEnvIntensity,
      shadowFilterMode: this.rendererManager.getShadowFilterMode(),
      sunIntensity: this.sunLight.intensity,
      sunColor: `#${this.sunLight.color.getHexString()}`,
      windowBounceEnabled: this.windowBounceLight.visible,
      windowBounceIntensity: this.windowBounceLight.intensity,
      windowBounceColor: `#${this.windowBounceLight.color.getHexString()}`,
      windowBounceShadowRadius: this.windowBounceLight.shadow.radius,
      ambientFillIntensity: this.ambientFillLight.intensity,
      frontFillIntensity: this.frontLeftFillLight.intensity,
      deskBounceIntensity: this.deskBounceFillLight.intensity,
      deskLampIntensity: this.deskLampLight.intensity,
      deskLampShadowRadius: this.deskLampLight.shadow.radius,
      pegboardLampIntensity: this.pegboardMiniLampLight.intensity,
      monitorLightBarOn: this.monitorLightBarOn,
      monitorLightBarIntensity: this.monitorLightBarActiveIntensity,
      shadowsEnabled: this.sunLight.castShadow,
      sunShadowBias: this.sunLight.shadow.bias,
      sunShadowNormalBias: this.sunLight.shadow.normalBias,
      sunShadowRadius: this.sunLight.shadow.radius,
      windowMaskEnabled: this.windowShadowMaskGroup.visible,
      windowMaskDiagnosticVisible: this.windowMaskDiagnosticVisible,
      upperWallSunAttenuation: this.upperWallSunAttenuation,
      upperWallBounceAttenuation: this.upperWallBounceAttenuation,
    };
  }

  public exportConfig(): Record<string, unknown> {
    const s = this.getState();
    return {
      schema_version: '1.0',
      phase: 'WEB04A',
      exported_at: new Date().toISOString(),
      active_preset: s.presetId,
      renderer: {
        toneMapping: 'THREE.AgXToneMapping',
        outputColorSpace: 'THREE.SRGBColorSpace',
        exposure: Number(s.exposure.toFixed(4)),
        shadowFilterMode: s.shadowFilterMode,
      },
      environment: {
        asset: '/environment/workspace-golden-hour.exr',
        environmentIntensity: Number(s.environmentIntensity.toFixed(4)),
      },
      lights: {
        goldenHourSun: {
          type: 'DirectionalLight',
          color: s.sunColor,
          intensity: Number(s.sunIntensity.toFixed(3)),
          direction: [...VERIFIED_LIGHT_GEOMETRY.sun.direction],
          castShadow: this.sunLight.castShadow,
          shadow: {
            mapSize: [this.sunLight.shadow.mapSize.x, this.sunLight.shadow.mapSize.y],
            frustum: {
              left: this.sunLight.shadow.camera.left,
              right: this.sunLight.shadow.camera.right,
              top: this.sunLight.shadow.camera.top,
              bottom: this.sunLight.shadow.camera.bottom,
              near: this.sunLight.shadow.camera.near,
              far: this.sunLight.shadow.camera.far,
            },
            bias: s.sunShadowBias,
            normalBias: s.sunShadowNormalBias,
            radius: s.sunShadowRadius,
          },
        },
        warmWindowBounce: {
          type: 'SpotLight',
          enabled: s.windowBounceEnabled,
          color: s.windowBounceColor,
          intensity: Number(s.windowBounceIntensity.toFixed(3)),
          position: [...VERIFIED_LIGHT_GEOMETRY.windowBounce.position],
          target: [...VERIFIED_LIGHT_GEOMETRY.windowBounce.target],
          angleRad: Number(this.windowBounceLight.angle.toFixed(3)),
          penumbra: Number(this.windowBounceLight.penumbra.toFixed(3)),
          distance: this.windowBounceLight.distance,
          decay: this.windowBounceLight.decay,
          castShadow: this.windowBounceLight.castShadow,
          shadow: {
            mapSize: [
              this.windowBounceLight.shadow.mapSize.x,
              this.windowBounceLight.shadow.mapSize.y,
            ],
            bias: this.windowBounceLight.shadow.bias,
            normalBias: this.windowBounceLight.shadow.normalBias,
            radius: s.windowBounceShadowRadius,
            intensity: this.windowBounceLight.shadow.intensity,
          },
        },
        ambientHemisphereFill: {
          type: 'HemisphereLight',
          skyColor: `#${this.ambientFillLight.color.getHexString()}`,
          groundColor: `#${this.ambientFillLight.groundColor.getHexString()}`,
          intensity: Number(s.ambientFillIntensity.toFixed(4)),
        },
        frontLeftSoftFill: {
          type: 'SpotLight',
          color: `#${this.frontLeftFillLight.color.getHexString()}`,
          intensity: Number(s.frontFillIntensity.toFixed(3)),
          position: [...VERIFIED_LIGHT_GEOMETRY.frontLeftSoftFill.position],
          target: [...VERIFIED_LIGHT_GEOMETRY.frontLeftSoftFill.target],
          castShadow: false,
        },
        deskBounceFill: {
          type: 'SpotLight',
          color: `#${this.deskBounceFillLight.color.getHexString()}`,
          intensity: Number(s.deskBounceIntensity.toFixed(3)),
          position: [...VERIFIED_LIGHT_GEOMETRY.deskBounceFill.position],
          target: [...VERIFIED_LIGHT_GEOMETRY.deskBounceFill.target],
          castShadow: false,
        },
        deskLampPractical: {
          type: 'SpotLight',
          parentController: VERIFIED_LIGHT_GEOMETRY.deskLamp.parentController,
          color: `#${this.deskLampLight.color.getHexString()}`,
          intensity: Number(s.deskLampIntensity.toFixed(3)),
          angleRad: Number(this.deskLampLight.angle.toFixed(3)),
          penumbra: Number(this.deskLampLight.penumbra.toFixed(3)),
          distance: this.deskLampLight.distance,
          decay: this.deskLampLight.decay,
          castShadow: this.deskLampLight.castShadow,
          shadowRadius: s.deskLampShadowRadius,
        },
        pegboardMiniLamp: {
          type: 'PointLight',
          parentController: VERIFIED_LIGHT_GEOMETRY.pegboardMiniLamp.parentController,
          color: `#${this.pegboardMiniLampLight.color.getHexString()}`,
          intensity: Number(s.pegboardLampIntensity.toFixed(3)),
          distance: this.pegboardMiniLampLight.distance,
          decay: this.pegboardMiniLampLight.decay,
        },
        monitorLightBar: {
          type: 'SpotLight',
          parentController: VERIFIED_LIGHT_GEOMETRY.monitorLightBar.parentController,
          restingStateOn: s.monitorLightBarOn,
          activeIntensity: s.monitorLightBarIntensity,
        },
      },
      shadowUtilities: {
        windowMaskEnabled: s.windowMaskEnabled,
        upperWallSunAttenuation: s.upperWallSunAttenuation,
        upperWallBounceAttenuation: s.upperWallBounceAttenuation,
      },
    };
  }
}
