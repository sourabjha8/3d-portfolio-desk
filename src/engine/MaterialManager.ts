import * as THREE from 'three';
import {
  ACTIVE_DEFAULT_MATERIAL_PRESET,
  MATERIAL_BATCHES,
  MATERIAL_PRESET_BATCHES,
  type MaterialOverrideSpec,
  type MaterialPresetId,
} from '../config/materialOverrides';
import {
  ACTIVE_DEFAULT_PRESET_ID,
  DYNAMIC_MATERIAL_NAMES,
  LIGHTING_PRESETS,
  QUALITY_PRESETS,
  ROOM_SHADOW_OVERRIDES,
  TRANSMISSIVE_MATERIAL_SPECS,
  VERIFIED_LIGHT_GEOMETRY,
  type QualityTier,
  type TransmissiveMaterialSpec,
} from '../config/sceneConfig';

export interface TapestryPinWeightVerification {
  foundTapestryMesh: boolean;
  hasPinWeightAttribute: boolean;
  isNormalizedAccessor: boolean;
  vertexCount: number;
  pinnedVertexCount: number;
  normalizedMin: number;
  normalizedMax: number;
  doubleSided: boolean;
  sheenWeightApplied: number;
}

export interface MaterialInspectionSummary {
  name: string;
  type: string;
  meshCount: number;
  roughness: number | null;
  metalness: number | null;
  transmission: number | null;
  opacity: number;
  transparent: boolean;
  envMapIntensity: number | null;
  normalScale: number | null;
  emissiveHex: string | null;
  emissiveIntensity: number | null;
  hasEmissiveMap: boolean;
  clearcoat: number | null;
  clearcoatRoughness: number | null;
  sheen: number | null;
  specularIntensity: number | null;
  isTransmissiveSpec: boolean;
  usingLightweightGlass: boolean;
  hasActiveOverride: boolean;
}

export interface MaterialPropertyEdit {
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
  normalScale?: number;
  emissiveIntensity?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  specularIntensity?: number;
}

interface MaterialBaselineSnapshot {
  color: THREE.Color | null;
  roughness: number | null;
  metalness: number | null;
  envMapIntensity: number | null;
  normalScaleX: number | null;
  normalScaleY: number | null;
  emissiveIntensity: number | null;
  clearcoat: number | null;
  clearcoatRoughness: number | null;
  sheen: number | null;
  sheenRoughness: number | null;
  sheenColor: THREE.Color | null;
  specularIntensity: number | null;
  anisotropy: number | null;
  side: THREE.Side;
}

interface TransmissiveRuntimeRecord {
  material: THREE.MeshPhysicalMaterial;
  spec: TransmissiveMaterialSpec;
  usingLightweight: boolean;
}

export class MaterialManager {
  private readonly materialsByName = new Map<string, THREE.Material>();
  private readonly meshesByMaterialName = new Map<string, THREE.Mesh[]>();
  private readonly baselinesByName = new Map<string, MaterialBaselineSnapshot>();
  private readonly activeOverrides = new Map<string, MaterialOverrideSpec>();
  private readonly transmissiveRecords = new Map<string, TransmissiveRuntimeRecord>();
  private readonly transmissionVariants: {
    record: TransmissiveRuntimeRecord;
    original: THREE.MeshPhysicalMaterial;
  }[] = [];
  private readonly allTextures = new Set<THREE.Texture>();

  private ultrawideDisplayMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  private laptopDisplayMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  private lightBarDiffuserMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  private deskLampDiffuserMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  private tapestryMat: THREE.MeshPhysicalMaterial | null = null;

  private upperWallUniforms: {
    uUpperWallMask: { value: THREE.Texture };
    uUpperWallBounds: { value: THREE.Vector4 };
    uUpperWallPlaneZ: { value: number };
    uUpperWallSunStrength: { value: number };
    uUpperWallBounceStrength: { value: number };
    uSunToLightDir: { value: THREE.Vector3 };
    uWindowBounceWorldPos: { value: THREE.Vector3 };
    uWindowBounceViewPos: { value: THREE.Vector3 };
  } | null = null;

  private maxGpuAnisotropy: number;
  private currentQualityAnisotropyCap: number = QUALITY_PRESETS.high.maxAnisotropyCap;
  private forceLightweightTransmission = false;
  private qualityAllowsTransmission = true;
  private selectiveTransmission = false;
  private activePresetId: MaterialPresetId = 'web04a-baseline';

  public readonly tapestryVerification: TapestryPinWeightVerification;
  public readonly totalUniqueMaterials: number;
  public readonly totalUniqueTextures: number;

  constructor(
    sceneRoot: THREE.Object3D,
    upperWallAttenuationTex: THREE.Texture,
    maxGpuAnisotropy: number,
  ) {
    this.maxGpuAnisotropy = maxGpuAnisotropy;

    // 1. Index all materials, meshes, and unique textures
    sceneRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        const name = mat.name || `Unnamed_${mat.uuid.slice(0, 6)}`;
        if (!this.materialsByName.has(name)) {
          this.materialsByName.set(name, mat);
        }
        const list = this.meshesByMaterialName.get(name) ?? [];
        list.push(obj);
        this.meshesByMaterialName.set(name, list);
        this.collectTextures(mat);
      }
    });

    this.totalUniqueMaterials = this.materialsByName.size;
    this.totalUniqueTextures = this.allTextures.size;

    // 2. Configure WEB04A baseline shadow flags, dynamic materials, transmissive specs, & special PBR
    this.configureMeshShadowFlags(sceneRoot);
    this.configureDynamicMaterials();
    this.configureTransmissiveMaterials();
    this.configureSpecialPbrMaterials();
    this.configureUpperWallAttenuation(sceneRoot, upperWallAttenuationTex);

    // 3. Apply initial WEB04A texture anisotropy
    this.applyTextureAnisotropy(QUALITY_PRESETS.high.maxAnisotropyCap);

    // 4. Snapshot exact WEB04A baseline for EVERY material before applying WEB04B refinements
    this.captureAllBaselines();

    // 5. Apply default WEB04B candidate preset
    this.applyMaterialPreset(ACTIVE_DEFAULT_MATERIAL_PRESET);

    // 6. Verify tapestry _pin_weight normalized accessor values
    this.tapestryVerification = this.verifyTapestryPinWeight(sceneRoot);
  }

  private getTexturesForMaterial(mat: THREE.Material): THREE.Texture[] {
    const m = mat as unknown as Record<string, unknown>;
    const texKeys = [
      'map',
      'normalMap',
      'roughnessMap',
      'metalnessMap',
      'aoMap',
      'emissiveMap',
      'clearcoatMap',
      'clearcoatNormalMap',
      'clearcoatRoughnessMap',
      'sheenColorMap',
      'sheenRoughnessMap',
      'specularColorMap',
      'specularIntensityMap',
      'anisotropyMap',
      'transmissionMap',
      'thicknessMap',
    ];
    const found: THREE.Texture[] = [];
    for (const key of texKeys) {
      const val = m[key];
      if (val instanceof THREE.Texture) {
        found.push(val);
      }
    }
    return found;
  }

  private collectTextures(mat: THREE.Material): void {
    for (const tex of this.getTexturesForMaterial(mat)) {
      this.allTextures.add(tex);
    }
  }

  private captureBaseline(mat: THREE.Material): MaterialBaselineSnapshot {
    const std = mat instanceof THREE.MeshStandardMaterial ? mat : null;
    const phys = mat instanceof THREE.MeshPhysicalMaterial ? mat : null;
    return {
      color: std ? std.color.clone() : null,
      roughness: std ? std.roughness : null,
      metalness: std ? std.metalness : null,
      envMapIntensity: std ? std.envMapIntensity : null,
      normalScaleX: std ? std.normalScale.x : null,
      normalScaleY: std ? std.normalScale.y : null,
      emissiveIntensity: std ? std.emissiveIntensity : null,
      clearcoat: phys ? phys.clearcoat : null,
      clearcoatRoughness: phys ? phys.clearcoatRoughness : null,
      sheen: phys ? phys.sheen : null,
      sheenRoughness: phys ? phys.sheenRoughness : null,
      sheenColor: phys ? phys.sheenColor.clone() : null,
      specularIntensity: phys ? phys.specularIntensity : null,
      anisotropy: phys ? phys.anisotropy : null,
      side: mat.side,
    };
  }

  private captureAllBaselines(): void {
    for (const [name, mat] of this.materialsByName.entries()) {
      this.baselinesByName.set(name, this.captureBaseline(mat));
    }
  }

  private restoreFromBaseline(name: string): boolean {
    const mat = this.materialsByName.get(name);
    const base = this.baselinesByName.get(name);
    if (!mat || !base) return false;

    const std = mat instanceof THREE.MeshStandardMaterial ? mat : null;
    const phys = mat instanceof THREE.MeshPhysicalMaterial ? mat : null;

    if (std) {
      if (base.color) std.color.copy(base.color);
      if (base.roughness !== null) std.roughness = base.roughness;
      if (base.metalness !== null) std.metalness = base.metalness;
      if (base.envMapIntensity !== null) std.envMapIntensity = base.envMapIntensity;
      if (base.normalScaleX !== null && base.normalScaleY !== null) {
        std.normalScale.set(base.normalScaleX, base.normalScaleY);
      }
      if (base.emissiveIntensity !== null && name !== DYNAMIC_MATERIAL_NAMES.monitorLightBarDiffuser) {
        std.emissiveIntensity = base.emissiveIntensity;
      }
    }
    if (phys) {
      if (base.clearcoat !== null) phys.clearcoat = base.clearcoat;
      if (base.clearcoatRoughness !== null) phys.clearcoatRoughness = base.clearcoatRoughness;
      if (base.sheen !== null) phys.sheen = base.sheen;
      if (base.sheenRoughness !== null) phys.sheenRoughness = base.sheenRoughness;
      if (base.sheenColor) phys.sheenColor.copy(base.sheenColor);
      if (base.specularIntensity !== null) phys.specularIntensity = base.specularIntensity;
      if (base.anisotropy !== null) phys.anisotropy = base.anisotropy;
    }

    mat.side = base.side;
    const defaultAniso = Math.max(1, Math.min(this.currentQualityAnisotropyCap, this.maxGpuAnisotropy));
    for (const tex of this.getTexturesForMaterial(mat)) {
      tex.anisotropy = defaultAniso;
      tex.needsUpdate = true;
    }

    mat.needsUpdate = true;
    this.activeOverrides.delete(name);
    return true;
  }

  private applyOverrideSpec(name: string, spec: MaterialOverrideSpec): boolean {
    const mat = this.materialsByName.get(name);
    const base = this.baselinesByName.get(name);
    if (!mat || !base) return false;

    const std = mat instanceof THREE.MeshStandardMaterial ? mat : null;
    const phys = mat instanceof THREE.MeshPhysicalMaterial ? mat : null;

    if (std) {
      if (spec.colorMultiplyHex && base.color) {
        std.color.copy(base.color).multiply(new THREE.Color(spec.colorMultiplyHex));
      }
      if (spec.roughness !== undefined) std.roughness = spec.roughness;
      if (spec.metalness !== undefined) std.metalness = spec.metalness;
      if (spec.envMapIntensity !== undefined) std.envMapIntensity = spec.envMapIntensity;
      if (spec.normalScale !== undefined) {
        std.normalScale.set(spec.normalScale, spec.normalScale);
      }
      if (spec.emissiveIntensity !== undefined) {
        std.emissiveIntensity = spec.emissiveIntensity;
      }
    }

    if (phys) {
      if (spec.clearcoat !== undefined) phys.clearcoat = spec.clearcoat;
      if (spec.clearcoatRoughness !== undefined) phys.clearcoatRoughness = spec.clearcoatRoughness;
      if (spec.sheen !== undefined) phys.sheen = spec.sheen;
      if (spec.sheenRoughness !== undefined) phys.sheenRoughness = spec.sheenRoughness;
      if (spec.sheenColorHex) phys.sheenColor.set(spec.sheenColorHex);
      if (spec.specularIntensity !== undefined) phys.specularIntensity = spec.specularIntensity;
      if (spec.anisotropy !== undefined) phys.anisotropy = spec.anisotropy;
    }

    if (spec.side !== undefined) {
      mat.side = spec.side;
    }

    if (spec.textureAnisotropy !== undefined) {
      const targetAniso = Math.max(1, Math.min(spec.textureAnisotropy, this.maxGpuAnisotropy));
      for (const tex of this.getTexturesForMaterial(mat)) {
        tex.anisotropy = targetAniso;
        tex.needsUpdate = true;
      }
    }

    mat.needsUpdate = true;
    const prev = this.activeOverrides.get(name) ?? {};
    this.activeOverrides.set(name, { ...prev, ...spec });
    return true;
  }

  public applyMaterialPreset(presetId: MaterialPresetId): void {
    // 1. Reset every material cleanly to exact WEB04A baseline
    for (const name of this.baselinesByName.keys()) {
      this.restoreFromBaseline(name);
    }

    // 2. Apply batches belonging to this preset in deterministic order
    const batchIds = MATERIAL_PRESET_BATCHES[presetId] ?? [];
    for (const batchId of batchIds) {
      const batch = MATERIAL_BATCHES[batchId];
      if (!batch) continue;
      for (const [matName, spec] of Object.entries(batch.overrides)) {
        this.applyOverrideSpec(matName, spec);
      }
    }

    // Re-apply transmissive mode if low-tier/forced lightweight glass is active
    this.refreshTransmissiveMaterials();
    this.activePresetId = presetId;
  }

  public getActiveMaterialPreset(): MaterialPresetId {
    return this.activePresetId;
  }

  public updateMaterialProperty(name: string, edit: MaterialPropertyEdit): boolean {
    const spec: MaterialOverrideSpec = {};
    if (edit.roughness !== undefined) spec.roughness = edit.roughness;
    if (edit.metalness !== undefined) spec.metalness = edit.metalness;
    if (edit.envMapIntensity !== undefined) spec.envMapIntensity = edit.envMapIntensity;
    if (edit.normalScale !== undefined) spec.normalScale = edit.normalScale;
    if (edit.emissiveIntensity !== undefined) spec.emissiveIntensity = edit.emissiveIntensity;
    if (edit.clearcoat !== undefined) spec.clearcoat = edit.clearcoat;
    if (edit.clearcoatRoughness !== undefined) spec.clearcoatRoughness = edit.clearcoatRoughness;
    if (edit.sheen !== undefined) spec.sheen = edit.sheen;
    if (edit.specularIntensity !== undefined) spec.specularIntensity = edit.specularIntensity;
    return this.applyOverrideSpec(name, spec);
  }

  public resetMaterialToBaseline(name: string): boolean {
    return this.restoreFromBaseline(name);
  }

  public exportMaterialOverrides(): Record<string, unknown> {
    const overridesObj: Record<string, MaterialOverrideSpec> = {};
    for (const [name, spec] of this.activeOverrides.entries()) {
      overridesObj[name] = { ...spec };
    }
    return {
      schema_version: '1.0',
      phase: 'WEB04B',
      exported_at: new Date().toISOString(),
      active_preset: this.activePresetId,
      override_count: this.activeOverrides.size,
      overrides: overridesObj,
    };
  }

  private configureMeshShadowFlags(sceneRoot: THREE.Object3D): void {
    const transmissiveNames = new Set(TRANSMISSIVE_MATERIAL_SPECS.map((s) => s.name));

    sceneRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;

      const override =
        ROOM_SHADOW_OVERRIDES[obj.name] ??
        (obj.parent ? ROOM_SHADOW_OVERRIDES[obj.parent.name] : undefined);

      if (override) {
        obj.castShadow = override.castShadow;
        obj.receiveShadow = override.receiveShadow;
        return;
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const isTransmissive = mats.some((m) => m && transmissiveNames.has(m.name));

      obj.castShadow = !isTransmissive;
      obj.receiveShadow = true;
    });
  }

  private configureDynamicMaterials(): void {
    const ultrawide = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.ultrawideDisplay);
    if (ultrawide instanceof THREE.MeshStandardMaterial) {
      this.ultrawideDisplayMat = ultrawide;
      ultrawide.envMapIntensity = 0.22;
      ultrawide.emissiveIntensity = 1.2;
      ultrawide.needsUpdate = true;
    }

    const laptop = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.laptopDisplay);
    if (laptop instanceof THREE.MeshStandardMaterial) {
      this.laptopDisplayMat = laptop;
      laptop.envMapIntensity = 0.28;
      laptop.needsUpdate = true;
    }

    const lightBar = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.monitorLightBarDiffuser);
    if (lightBar instanceof THREE.MeshStandardMaterial) {
      this.lightBarDiffuserMat = lightBar;
      lightBar.emissive.set('#000000');
      lightBar.emissiveIntensity = 0.0;
      lightBar.needsUpdate = true;
    }

    const lampDiffuser = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.deskLampDiffuser);
    if (lampDiffuser instanceof THREE.MeshStandardMaterial) {
      this.deskLampDiffuserMat = lampDiffuser;
    }
  }

  private configureTransmissiveMaterials(): void {
    for (const spec of TRANSMISSIVE_MATERIAL_SPECS) {
      const mat = this.materialsByName.get(spec.name);
      if (!(mat instanceof THREE.MeshPhysicalMaterial)) continue;
      const meshes = this.meshesByMaterialName.get(spec.name) ?? [];
      meshes.forEach((mesh) => {
        mesh.castShadow = false;
      });

      const record: TransmissiveRuntimeRecord = {
        material: mat,
        spec,
        usingLightweight: false,
      };
      this.transmissiveRecords.set(spec.name, record);
      this.applyTransmissiveMode(record, this.shouldUseLightweight(spec));

      // GLTFLoader can clone a named material for a different vertex layout.
      // One remaining transmission variant still triggers an opaque-scene redraw.
      const variants = new Set(meshes.flatMap(mesh => Array.isArray(mesh.material) ? mesh.material : [mesh.material]));
      for (const variant of variants) {
        if (variant === mat || variant.name !== spec.name || !(variant instanceof THREE.MeshPhysicalMaterial)) continue;
        this.transmissionVariants.push({
          record: { material: variant, spec, usingLightweight: false },
          original: variant.clone(),
        });
      }
    }
  }

  private shouldUseLightweight(spec: TransmissiveMaterialSpec): boolean {
    if (!this.qualityAllowsTransmission || this.forceLightweightTransmission) {
      return true;
    }
    if (this.selectiveTransmission &&
        (spec.name.startsWith('Shelf bottle |') || spec.name === 'TWS | Transparent stem polymer')) return true;
    return Boolean(spec.preferLightweightOverlay);
  }

  private applyTransmissiveMode(
    record: TransmissiveRuntimeRecord,
    useLightweight: boolean,
  ): void {
    const { material, spec } = record;
    record.usingLightweight = useLightweight;

    if (useLightweight) {
      material.transmission = 0.0;
      material.thickness = 0.0;
      material.transparent = true;
      material.opacity = spec.lightweightOpacity;
      material.depthWrite = false;
      material.roughness = spec.lightweightRoughness;
      material.ior = spec.ior;
      if (spec.preferLightweightOverlay) {
        // Anti-reflective glazing (0.005 mix factor in Blender): keep specular low in linear HDR
        // so direct sun doesn't create an un-tonemapped white reflection streak in EffectComposer
        material.clearcoat = 0.02;
        material.clearcoatRoughness = 0.25;
        material.specularIntensity = 0.08;
        material.envMapIntensity = 0.15;
      } else {
        material.clearcoat = spec.clearcoat;
        material.clearcoatRoughness = spec.clearcoatRoughness;
        material.envMapIntensity = 0.9;
      }
    } else {
      const override = this.activeOverrides.get(spec.name);
      material.transmission = spec.transmission;
      material.thickness = spec.thickness;
      material.ior = spec.ior;
      material.roughness = override?.roughness ?? spec.roughness;
      material.clearcoat = override?.clearcoat ?? spec.clearcoat;
      material.clearcoatRoughness = override?.clearcoatRoughness ?? spec.clearcoatRoughness;
      material.attenuationColor = new THREE.Color(spec.attenuationColor);
      material.attenuationDistance = spec.attenuationDistance;
      material.transparent = spec.opacity < 0.999;
      material.opacity = spec.opacity;
      material.depthWrite = !material.transparent;
      if (spec.name.startsWith('Display case |')) {
        material.side = THREE.FrontSide;
        material.envMapIntensity = override?.envMapIntensity ?? 0.72;
      } else {
        material.envMapIntensity = override?.envMapIntensity ?? 0.95;
      }
    }
    material.needsUpdate = true;
  }

  private configureSpecialPbrMaterials(): void {
    const tapestry = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.tapestryCloth);
    if (tapestry instanceof THREE.MeshPhysicalMaterial) {
      this.tapestryMat = tapestry;
      tapestry.sheen = 0.17;
      tapestry.sheenRoughness = 0.71;
      tapestry.side = THREE.DoubleSide;
      tapestry.envMapIntensity = 0.85;
      tapestry.needsUpdate = true;
    }

    const envOverrides: Record<string, number> = {
      'Yellow supercar | Paint_Silver': 1.25,
      'Cased sports car | Paint_Racing_Blue': 1.25,
      'Vintage racer | paint': 1.2,
      'Astronaut | Polished gold visor': 1.4,
      'Shelf helmet | Smoky olive enamel': 1.25,
      'Shelf charm | Deep red lacquer': 1.15,
      'Light bar | Brushed warm aluminum': 1.25,
      'Over-ear | Brushed aluminium slider': 1.2,
      'Laptop | Bead-blasted graphite aluminum': 1.15,
      'Desk | Natural oiled oak': 0.9,
      'Desk Mat | Matte self-healing green surface': 0.75,
      'Wall | Warm neutral mineral paint': 0.85,
    };

    for (const [name, envIntensity] of Object.entries(envOverrides)) {
      const mat = this.materialsByName.get(name);
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.envMapIntensity = envIntensity;
        mat.needsUpdate = true;
      }
    }

    for (const [name, mat] of this.materialsByName.entries()) {
      if (name.startsWith('Keyboard |') && mat instanceof THREE.MeshStandardMaterial) {
        mat.envMapIntensity = 0.8;
        mat.needsUpdate = true;
      }
      if (name.startsWith('Goku |') && mat instanceof THREE.MeshStandardMaterial) {
        mat.envMapIntensity = 0.85;
        mat.needsUpdate = true;
      }
      if (name.startsWith('Trailing plant |') && mat instanceof THREE.MeshPhysicalMaterial) {
        mat.sheen = 0.15;
        mat.sheenColor = new THREE.Color('#8ea85a');
        mat.sheenRoughness = 0.65;
        mat.side = THREE.DoubleSide;
        mat.needsUpdate = true;
      }
    }
  }

  private configureUpperWallAttenuation(
    sceneRoot: THREE.Object3D,
    attenuationTexture: THREE.Texture,
  ): void {
    const mainWallObj =
      sceneRoot.getObjectByName('Room_|_Continuous_main_wall') ??
      sceneRoot.getObjectByName('Room | Continuous main wall');

    if (!mainWallObj) return;

    const flag = VERIFIED_LIGHT_GEOMETRY.upperWallFlag;
    const defaultPreset = LIGHTING_PRESETS[ACTIVE_DEFAULT_PRESET_ID];
    const sunDir = new THREE.Vector3(...VERIFIED_LIGHT_GEOMETRY.sun.direction).normalize();
    const sunToLightDir = sunDir.clone().negate();

    this.upperWallUniforms = {
      uUpperWallMask: { value: attenuationTexture },
      uUpperWallBounds: {
        value: new THREE.Vector4(flag.minX, flag.maxX, flag.minY, flag.maxY),
      },
      uUpperWallPlaneZ: { value: flag.planeZ },
      uUpperWallSunStrength: { value: defaultPreset.upperWallAttenuation.sunStrength },
      uUpperWallBounceStrength: { value: defaultPreset.upperWallAttenuation.bounceStrength },
      uSunToLightDir: { value: sunToLightDir },
      uWindowBounceWorldPos: {
        value: new THREE.Vector3(...VERIFIED_LIGHT_GEOMETRY.windowBounce.position),
      },
      uWindowBounceViewPos: { value: new THREE.Vector3() },
    };

    const uniforms = this.upperWallUniforms;

    mainWallObj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
      if (!(srcMat instanceof THREE.MeshStandardMaterial)) return;

      const wallMat = srcMat.clone();
      wallMat.name = `${srcMat.name} [MainWallAttenuated]`;

      wallMat.onBeforeCompile = (shader) => {
        shader.uniforms.uUpperWallMask = uniforms.uUpperWallMask;
        shader.uniforms.uUpperWallBounds = uniforms.uUpperWallBounds;
        shader.uniforms.uUpperWallPlaneZ = uniforms.uUpperWallPlaneZ;
        shader.uniforms.uUpperWallSunStrength = uniforms.uUpperWallSunStrength;
        shader.uniforms.uUpperWallBounceStrength = uniforms.uUpperWallBounceStrength;
        shader.uniforms.uSunToLightDir = uniforms.uSunToLightDir;
        shader.uniforms.uWindowBounceWorldPos = uniforms.uWindowBounceWorldPos;
        shader.uniforms.uWindowBounceViewPos = uniforms.uWindowBounceViewPos;

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec3 vUpperWallWorldPos;`,
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
vUpperWallWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`,
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
uniform sampler2D uUpperWallMask;
uniform vec4 uUpperWallBounds;
uniform float uUpperWallPlaneZ;
uniform float uUpperWallSunStrength;
uniform float uUpperWallBounceStrength;
uniform vec3 uSunToLightDir;
uniform vec3 uWindowBounceWorldPos;
uniform vec3 uWindowBounceViewPos;
varying vec3 vUpperWallWorldPos;

float evalUpperWallFlag( vec2 hitXY, float strength ) {
  if ( strength <= 0.001 ) return 1.0;
  vec2 uv = vec2(
    ( hitXY.x - uUpperWallBounds.x ) / ( uUpperWallBounds.y - uUpperWallBounds.x ),
    ( hitXY.y - uUpperWallBounds.z ) / ( uUpperWallBounds.w - uUpperWallBounds.z )
  );
  if ( uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0 ) {
    float trans = texture2D( uUpperWallMask, uv ).r;
    return mix( 1.0, trans, strength );
  }
  return 1.0;
}`,
          )
          .replace(
            'getDirectionalLightInfo( directionalLight, directLight );',
            `getDirectionalLightInfo( directionalLight, directLight );
#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
{
  if ( uSunToLightDir.z > 0.01 && vUpperWallWorldPos.z < uUpperWallPlaneZ ) {
    float tFlag = ( uUpperWallPlaneZ - vUpperWallWorldPos.z ) / uSunToLightDir.z;
    vec2 hitXY = vUpperWallWorldPos.xy + tFlag * uSunToLightDir.xy;
    directLight.color *= evalUpperWallFlag( hitXY, uUpperWallSunStrength );
  }
}
#endif`,
          )
          .replace(
            'getSpotLightInfo( spotLight, geometryPosition, directLight );',
            `getSpotLightInfo( spotLight, geometryPosition, directLight );
{
  if ( uUpperWallBounceStrength > 0.001 && distance( spotLight.position, uWindowBounceViewPos ) < 0.08 ) {
    float dz = uWindowBounceWorldPos.z - vUpperWallWorldPos.z;
    if ( dz > 0.01 && vUpperWallWorldPos.z < uUpperWallPlaneZ ) {
      float tFlag = ( uUpperWallPlaneZ - vUpperWallWorldPos.z ) / dz;
      vec2 hitXY = mix( vUpperWallWorldPos.xy, uWindowBounceWorldPos.xy, tFlag );
      directLight.color *= evalUpperWallFlag( hitXY, uUpperWallBounceStrength );
    }
  }
}`,
          );
      };

      wallMat.customProgramCacheKey = () => 'main-wall-upper-attenuation-v2';
      wallMat.needsUpdate = true;
      child.material = wallMat;

      child.onBeforeRender = (_renderer, _scene, camera) => {
        uniforms.uWindowBounceViewPos.value
          .copy(uniforms.uWindowBounceWorldPos.value)
          .applyMatrix4(camera.matrixWorldInverse);
      };

      this.materialsByName.set(wallMat.name, wallMat);
    });
  }

  private verifyTapestryPinWeight(sceneRoot: THREE.Object3D): TapestryPinWeightVerification {
    let tapestryMesh: THREE.Mesh | null = null;
    sceneRoot.traverse((obj) => {
      if (tapestryMesh) return;
      if (obj instanceof THREE.Mesh && obj.geometry.attributes._pin_weight) {
        tapestryMesh = obj;
      }
    });

    if (!tapestryMesh) {
      return {
        foundTapestryMesh: false,
        hasPinWeightAttribute: false,
        isNormalizedAccessor: false,
        vertexCount: 0,
        pinnedVertexCount: 0,
        normalizedMin: 0,
        normalizedMax: 0,
        doubleSided: false,
        sheenWeightApplied: this.tapestryMat?.sheen ?? 0,
      };
    }

    const mesh = tapestryMesh as THREE.Mesh;
    const attr = mesh.geometry.attributes._pin_weight as THREE.BufferAttribute;
    let pinnedCount = 0;
    let minVal = Infinity;
    let maxVal = -Infinity;

    for (let i = 0; i < attr.count; i++) {
      const val = attr.getX(i);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
      if (val > 0.0001) pinnedCount += 1;
    }

    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    return {
      foundTapestryMesh: true,
      hasPinWeightAttribute: true,
      isNormalizedAccessor: Boolean(attr.normalized),
      vertexCount: attr.count,
      pinnedVertexCount: pinnedCount,
      normalizedMin: Number(minVal.toFixed(6)),
      normalizedMax: Number(maxVal.toFixed(6)),
      doubleSided: mat ? mat.side === THREE.DoubleSide : false,
      sheenWeightApplied: this.tapestryMat?.sheen ?? 0,
    };
  }

  public applyQualityTier(tier: QualityTier): void {
    const preset = QUALITY_PRESETS[tier];
    this.qualityAllowsTransmission = preset.usePhysicalTransmission;
    this.selectiveTransmission = tier === 'high';
    this.currentQualityAnisotropyCap = preset.maxAnisotropyCap;
    this.applyTextureAnisotropy(preset.maxAnisotropyCap);
    // Preserve targeted oblique-angle anisotropy on hero surfaces on High/Medium
    if (tier !== 'low') {
      for (const [name, spec] of this.activeOverrides.entries()) {
        if (spec.textureAnisotropy !== undefined) {
          const mat = this.materialsByName.get(name);
          if (mat) {
            const target = Math.max(
              1,
              Math.min(
                tier === 'ultra' || tier === 'high' ? spec.textureAnisotropy : Math.min(8, spec.textureAnisotropy),
                this.maxGpuAnisotropy,
              ),
            );
            for (const tex of this.getTexturesForMaterial(mat)) {
              if (tex.anisotropy !== target) {
                tex.anisotropy = target;
                tex.needsUpdate = true;
              }
            }
          }
        }
      }
    }
    this.refreshTransmissiveMaterials();
  }

  public setForceLightweightTransmission(enabled: boolean): void {
    this.forceLightweightTransmission = enabled;
    this.refreshTransmissiveMaterials();
  }

  public isForcingLightweightTransmission(): boolean {
    return this.forceLightweightTransmission;
  }

  public getActiveTransmissionMaterials(): string[] {
    const primary = [...this.transmissiveRecords.values()];
    return primary.concat(this.transmissionVariants.map(variant => variant.record))
      .filter(record => record.material.transmission > 0)
      .map(record => record.material.name);
  }

  private refreshTransmissiveMaterials(): void {
    for (const record of this.transmissiveRecords.values()) {
      this.applyTransmissiveMode(record, this.shouldUseLightweight(record.spec));
    }
    for (const { record, original } of this.transmissionVariants) {
      const lightweight = this.shouldUseLightweight(record.spec);
      if (lightweight === record.usingLightweight) continue;
      if (lightweight) {
        this.applyTransmissiveMode(record, true);
      } else {
        record.material.copy(original);
        record.material.needsUpdate = true;
        record.usingLightweight = false;
      }
    }
  }

  private applyTextureAnisotropy(cap: number): void {
    const target = Math.max(1, Math.min(cap, this.maxGpuAnisotropy));
    for (const tex of this.allTextures) {
      if (tex.anisotropy === target) continue;
      tex.anisotropy = target;
      tex.needsUpdate = true;
    }
  }

  public setUpperWallAttenuation(sunStrength: number, bounceStrength?: number): void {
    if (!this.upperWallUniforms) return;
    this.upperWallUniforms.uUpperWallSunStrength.value = THREE.MathUtils.clamp(
      sunStrength,
      0,
      1,
    );
    if (bounceStrength !== undefined) {
      this.upperWallUniforms.uUpperWallBounceStrength.value = THREE.MathUtils.clamp(
        bounceStrength,
        0,
        1,
      );
    }
  }

  public getDisplayMaterial(
    target: 'ultrawide' | 'laptop',
  ): THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null {
    return target === 'ultrawide' ? this.ultrawideDisplayMat : this.laptopDisplayMat;
  }

  public getDiffuserMaterial(
    target: 'monitorLightBar' | 'deskLamp',
  ): THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null {
    return target === 'monitorLightBar' ? this.lightBarDiffuserMat : this.deskLampDiffuserMat;
  }

  public setDisplayEmissiveMap(
    target: 'ultrawide' | 'laptop',
    texture: THREE.Texture,
  ): boolean {
    const mat = this.getDisplayMaterial(target);
    if (!mat) return false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    mat.emissiveMap = texture;
    mat.needsUpdate = true;
    return true;
  }

  public setMonitorLightBarDiffuser(enabled: boolean, emissiveIntensity?: number): void {
    if (!this.lightBarDiffuserMat) return;
    if (enabled) {
      this.lightBarDiffuserMat.emissive.set(VERIFIED_LIGHT_GEOMETRY.monitorLightBar.emissiveHex);
      this.lightBarDiffuserMat.emissiveIntensity =
        emissiveIntensity ?? VERIFIED_LIGHT_GEOMETRY.monitorLightBar.activeEmissiveIntensity;
    } else {
      this.lightBarDiffuserMat.emissive.set('#000000');
      this.lightBarDiffuserMat.emissiveIntensity = 0.0;
    }
    this.lightBarDiffuserMat.needsUpdate = true;
  }

  public getInspectableMaterialNames(): string[] {
    const priority = [
      'Keyboard | Warm off-white PBT',
      'Keyboard | Lavender PBT',
      'Keyboard | Deep-violet PBT',
      'Keyboard | Satin violet chassis',
      'Mouse | Matte charcoal polymer',
      'Desk | Natural oiled oak',
      'Desk Mat | Matte self-healing green surface',
      DYNAMIC_MATERIAL_NAMES.ultrawideDisplay,
      DYNAMIC_MATERIAL_NAMES.laptopDisplay,
      'Mat_0',
      'Mat_1',
      'material.001',
      'Yellow supercar | Paint_Silver',
      'Cased sports car | Paint_Racing_Blue',
      'Vintage racer | paint',
      'Pegboard | Exposed birch core',
      'Pegboard | Warm laminated birch',
      DYNAMIC_MATERIAL_NAMES.tapestryCloth,
      'Light bar | Brushed warm aluminum',
      'Desk lamp | Matte black coated aluminum',
      'Astronaut | Polished gold visor',
      'Shelf helmet | Smoky olive enamel',
      DYNAMIC_MATERIAL_NAMES.monitorLightBarDiffuser,
      DYNAMIC_MATERIAL_NAMES.deskLampDiffuser,
      ...TRANSMISSIVE_MATERIAL_SPECS.map((s) => s.name),
    ];

    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const name of priority) {
      if (this.materialsByName.has(name) && !seen.has(name)) {
        seen.add(name);
        ordered.push(name);
      }
    }
    const rest = Array.from(this.materialsByName.keys())
      .filter((n) => !seen.has(n))
      .sort((a, b) => a.localeCompare(b));
    return [...ordered, ...rest];
  }

  public inspectMaterial(name: string): MaterialInspectionSummary | null {
    const mat = this.materialsByName.get(name);
    if (!mat) return null;
    const meshes = this.meshesByMaterialName.get(name) ?? [];
    const transRecord = this.transmissiveRecords.get(name);

    const std = mat instanceof THREE.MeshStandardMaterial ? mat : null;
    const phys = mat instanceof THREE.MeshPhysicalMaterial ? mat : null;

    return {
      name: mat.name || name,
      type: mat.type,
      meshCount: meshes.length,
      roughness: std ? Number(std.roughness.toFixed(3)) : null,
      metalness: std ? Number(std.metalness.toFixed(3)) : null,
      transmission: phys ? Number(phys.transmission.toFixed(3)) : null,
      opacity: Number(mat.opacity.toFixed(3)),
      transparent: mat.transparent,
      envMapIntensity: std ? Number(std.envMapIntensity.toFixed(3)) : null,
      normalScale: std ? Number(std.normalScale.x.toFixed(3)) : null,
      emissiveHex: std ? `#${std.emissive.getHexString()}` : null,
      emissiveIntensity: std ? Number(std.emissiveIntensity.toFixed(3)) : null,
      hasEmissiveMap: Boolean(std?.emissiveMap),
      clearcoat: phys ? Number(phys.clearcoat.toFixed(3)) : null,
      clearcoatRoughness: phys ? Number(phys.clearcoatRoughness.toFixed(3)) : null,
      sheen: phys ? Number(phys.sheen.toFixed(3)) : null,
      specularIntensity: phys ? Number(phys.specularIntensity.toFixed(3)) : null,
      isTransmissiveSpec: Boolean(transRecord),
      usingLightweightGlass: transRecord ? transRecord.usingLightweight : false,
      hasActiveOverride: this.activeOverrides.has(name),
    };
  }
}
