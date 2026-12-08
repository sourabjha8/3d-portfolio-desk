import * as THREE from 'three';
import {
  INITIAL_RENDER_CONFIG,
  QUALITY_PRESETS,
  type QualityTier,
} from '../config/sceneConfig';
import type { ObjectRegistry } from './ObjectRegistry';
import type { MaterialManager } from './MaterialManager';

export interface LightingStateSnapshot {
  environmentIntensity: number;
  sunIntensity: number;
  sunColor: string;
  ambientFillIntensity: number;
  frontFillIntensity: number;
  deskLampIntensity: number;
  monitorLightBarOn: boolean;
  monitorLightBarIntensity: number;
  shadowsEnabled: boolean;
  sunShadowBias: number;
  sunShadowNormalBias: number;
  sunShadowRadius: number;
  windowMaskEnabled: boolean;
  upperWallAttenuation: number;
}

export class LightingManager {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly ambientFillLight: THREE.HemisphereLight;
  public readonly frontLeftFillLight: THREE.SpotLight;
  public readonly deskBounceFillLight: THREE.SpotLight;
  public readonly deskLampLight: THREE.SpotLight;
  public readonly pegboardMiniLampLight: THREE.PointLight;
  public readonly monitorLightBarLight: THREE.SpotLight;

  private readonly scene: THREE.Scene;
  private readonly materialManager: MaterialManager;
  private readonly windowShadowMaskGroup: THREE.Object3D;

  private baseEnvIntensity: number = INITIAL_RENDER_CONFIG.environmentIntensity;
  private qualityEnvMultiplier = 1.0;
  private monitorLightBarOn = false;
  private monitorLightBarActiveIntensity: number =
    INITIAL_RENDER_CONFIG.monitorLightBar.activeIntensity;
  private upperWallAttenuationStrength: number =
    INITIAL_RENDER_CONFIG.upperWallAttenuation.strength;
  private currentTier: QualityTier = 'high';

  constructor(
    scene: THREE.Scene,
    envPmremTexture: THREE.Texture,
    shadowMaskScene: THREE.Object3D,
    registry: ObjectRegistry,
    materialManager: MaterialManager,
  ) {
    this.scene = scene;
    this.materialManager = materialManager;

    // 1. OpenEXR PMREM Environment (no scene.background override — room architecture encloses view)
    this.scene.environment = envPmremTexture;
    this.scene.environmentIntensity = this.baseEnvIntensity;
    this.scene.environmentRotation.set(0, 0, 0);

    // 2. Golden-hour directional sunlight positioned strictly behind window-shadow-mask.glb (z = +2.04m)
    const sunCfg = INITIAL_RENDER_CONFIG.sun;
    const sunDir = new THREE.Vector3(...sunCfg.direction).normalize();
    const sunTargetPos = new THREE.Vector3(...sunCfg.shadowTarget);
    const sunPos = sunTargetPos
      .clone()
      .addScaledVector(sunDir, -sunCfg.shadowDistanceBack);

    this.sunLight = new THREE.DirectionalLight(sunCfg.color, sunCfg.intensity);
    this.sunLight.name = 'Golden-hour sun';
    this.sunLight.position.copy(sunPos);
    this.sunLight.target.position.copy(sunTargetPos);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(
      QUALITY_PRESETS.high.sunShadowMapSize,
      QUALITY_PRESETS.high.sunShadowMapSize,
    );
    this.sunLight.shadow.camera.left = sunCfg.frustum.left;
    this.sunLight.shadow.camera.right = sunCfg.frustum.right;
    this.sunLight.shadow.camera.top = sunCfg.frustum.top;
    this.sunLight.shadow.camera.bottom = sunCfg.frustum.bottom;
    this.sunLight.shadow.camera.near = sunCfg.frustum.near;
    this.sunLight.shadow.camera.far = sunCfg.frustum.far;
    this.sunLight.shadow.bias = sunCfg.bias;
    this.sunLight.shadow.normalBias = sunCfg.normalBias;
    this.sunLight.shadow.radius = sunCfg.radius;
    this.sunLight.shadow.camera.updateProjectionMatrix();

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 3. Dynamic camera-invisible window-shadow-mask.glb casting real-time 3x3 window mullions
    this.windowShadowMaskGroup = shadowMaskScene;
    this.windowShadowMaskGroup.name = 'Window_Shadow_Mask_Group';
    this.configureWindowShadowMask(this.windowShadowMaskGroup);
    this.scene.add(this.windowShadowMaskGroup);

    // 4. Soft ambient hemisphere fill + gentle front-left neutral fill + desk-level bounce
    const ambCfg = INITIAL_RENDER_CONFIG.ambientFill;
    this.ambientFillLight = new THREE.HemisphereLight(
      ambCfg.skyColor,
      ambCfg.groundColor,
      ambCfg.intensity,
    );
    this.ambientFillLight.name = 'Soft ambient hemisphere fill';
    this.scene.add(this.ambientFillLight);

    const frontCfg = INITIAL_RENDER_CONFIG.frontLeftSoftFill;
    this.frontLeftFillLight = new THREE.SpotLight(
      frontCfg.color,
      frontCfg.intensity,
      frontCfg.distance,
      frontCfg.angleRad,
      frontCfg.penumbra,
      frontCfg.decay,
    );
    this.frontLeftFillLight.name = 'Soft front-left ambient fill';
    this.frontLeftFillLight.position.set(...frontCfg.position);
    this.frontLeftFillLight.target.position.set(...frontCfg.target);
    this.frontLeftFillLight.castShadow = false;
    this.scene.add(this.frontLeftFillLight);
    this.scene.add(this.frontLeftFillLight.target);

    const bounceCfg = INITIAL_RENDER_CONFIG.deskBounceFill;
    this.deskBounceFillLight = new THREE.SpotLight(
      bounceCfg.color,
      bounceCfg.intensity,
      bounceCfg.distance,
      bounceCfg.angleRad,
      bounceCfg.penumbra,
      bounceCfg.decay,
    );
    this.deskBounceFillLight.name = 'Desk-level reflected illumination';
    this.deskBounceFillLight.position.set(...bounceCfg.position);
    this.deskBounceFillLight.target.position.set(...bounceCfg.target);
    this.deskBounceFillLight.castShadow = false;
    this.scene.add(this.deskBounceFillLight);
    this.scene.add(this.deskBounceFillLight.target);

    // 5. Practical lights parented to their respective CTRL_* controllers using worldToLocal
    this.deskLampLight = this.createDeskLampPractical(registry);
    this.pegboardMiniLampLight = this.createPegboardMiniLampPractical(registry);
    this.monitorLightBarLight = this.createMonitorLightBarPractical(registry);

    // Guarantee monitor light bar starts OFF
    this.setMonitorLightBar(false);
  }

  private configureWindowShadowMask(maskRoot: THREE.Object3D): void {
    const shadowOnlyMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      colorWrite: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      side: THREE.DoubleSide,
    });

    maskRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.material = shadowOnlyMaterial;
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
    const cfg = INITIAL_RENDER_CONFIG.deskLamp;
    const spot = new THREE.SpotLight(
      cfg.color,
      cfg.intensity,
      cfg.distance,
      cfg.angleRad,
      cfg.penumbra,
      cfg.decay,
    );
    spot.name = 'Desk lamp practical';
    spot.castShadow = QUALITY_PRESETS.high.deskLampCastShadow;
    spot.shadow.mapSize.set(
      QUALITY_PRESETS.high.deskLampShadowMapSize,
      QUALITY_PRESETS.high.deskLampShadowMapSize,
    );
    spot.shadow.camera.near = 0.05;
    spot.shadow.camera.far = 2.6;
    spot.shadow.bias = cfg.shadowBias;
    spot.shadow.normalBias = cfg.shadowNormalBias;
    spot.shadow.radius = cfg.shadowRadius;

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

  private createPegboardMiniLampPractical(registry: ObjectRegistry): THREE.PointLight {
    const cfg = INITIAL_RENDER_CONFIG.pegboardMiniLamp;
    const point = new THREE.PointLight(cfg.color, cfg.intensity, cfg.distance, cfg.decay);
    point.name = 'Pegboard miniature lamp | Warm practical';
    point.castShadow = false;

    const parent = registry.getController(cfg.parentController);
    this.attachLightWithWorldCoords(parent, point, cfg.worldPosition);
    return point;
  }

  private createMonitorLightBarPractical(registry: ObjectRegistry): THREE.SpotLight {
    const cfg = INITIAL_RENDER_CONFIG.monitorLightBar;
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

  public setEnvironmentIntensity(value: number): void {
    this.baseEnvIntensity = value;
    this.scene.environmentIntensity = this.baseEnvIntensity * this.qualityEnvMultiplier;
  }

  public setSunIntensity(value: number): void {
    this.sunLight.intensity = value;
  }

  public setSunColor(hex: string): void {
    this.sunLight.color.set(hex);
  }

  public setAmbientFillIntensity(value: number): void {
    this.ambientFillLight.intensity = value;
  }

  public setFrontFillIntensity(value: number): void {
    this.frontLeftFillLight.intensity = value;
  }

  public setDeskLampIntensity(value: number): void {
    this.deskLampLight.intensity = value;
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.sunLight.castShadow = enabled;
    this.deskLampLight.castShadow =
      enabled && QUALITY_PRESETS[this.currentTier].deskLampCastShadow;
    this.monitorLightBarLight.castShadow =
      enabled &&
      this.monitorLightBarOn &&
      QUALITY_PRESETS[this.currentTier].lightBarCastShadow;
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

  public setUpperWallAttenuation(strength: number): void {
    this.upperWallAttenuationStrength = strength;
    this.materialManager.setUpperWallAttenuation(strength);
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
        Math.max(0.01, INITIAL_RENDER_CONFIG.monitorLightBar.activeIntensity);
      this.materialManager.setMonitorLightBarDiffuser(
        true,
        INITIAL_RENDER_CONFIG.monitorLightBar.activeEmissiveIntensity * ratio,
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
    this.qualityEnvMultiplier = preset.envIntensityMultiplier;
    this.scene.environmentIntensity = this.baseEnvIntensity * this.qualityEnvMultiplier;

    this.resizeShadowMap(this.sunLight, preset.sunShadowMapSize);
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
      environmentIntensity: this.baseEnvIntensity,
      sunIntensity: this.sunLight.intensity,
      sunColor: `#${this.sunLight.color.getHexString()}`,
      ambientFillIntensity: this.ambientFillLight.intensity,
      frontFillIntensity: this.frontLeftFillLight.intensity,
      deskLampIntensity: this.deskLampLight.intensity,
      monitorLightBarOn: this.monitorLightBarOn,
      monitorLightBarIntensity: this.monitorLightBarActiveIntensity,
      shadowsEnabled: this.sunLight.castShadow,
      sunShadowBias: this.sunLight.shadow.bias,
      sunShadowNormalBias: this.sunLight.shadow.normalBias,
      sunShadowRadius: this.sunLight.shadow.radius,
      windowMaskEnabled: this.windowShadowMaskGroup.visible,
      upperWallAttenuation: this.upperWallAttenuationStrength,
    };
  }
}
