import * as THREE from 'three';
import {
  DYNAMIC_MATERIAL_NAMES,
  INITIAL_RENDER_CONFIG,
  QUALITY_PRESETS,
  ROOM_SHADOW_OVERRIDES,
  TRANSMISSIVE_MATERIAL_SPECS,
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
  emissiveHex: string | null;
  emissiveIntensity: number | null;
  hasEmissiveMap: boolean;
  isTransmissiveSpec: boolean;
  usingLightweightGlass: boolean;
}

interface TransmissiveRuntimeRecord {
  material: THREE.MeshPhysicalMaterial;
  spec: TransmissiveMaterialSpec;
  meshes: THREE.Mesh[];
  usingLightweight: boolean;
}

export class MaterialManager {
  private readonly materialsByName = new Map<string, THREE.Material>();
  private readonly meshesByMaterialName = new Map<string, THREE.Mesh[]>();
  private readonly transmissiveRecords = new Map<string, TransmissiveRuntimeRecord>();
  private readonly allTextures = new Set<THREE.Texture>();

  private ultrawideDisplayMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  private laptopDisplayMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  private lightBarDiffuserMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  private deskLampDiffuserMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  private tapestryMat: THREE.MeshPhysicalMaterial | null = null;

  private upperWallUniforms: {
    uUpperWallMask: { value: THREE.Texture };
    uUpperWallBounds: { value: THREE.Vector4 };
    uUpperWallStrength: { value: number };
  } | null = null;

  private maxGpuAnisotropy: number;
  private forceLightweightTransmission = false;
  private qualityAllowsTransmission = true;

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

    // 2. Enable dynamic shadows on opaque scene geometry, applying room shell overrides
    this.configureMeshShadowFlags(sceneRoot);

    // 3. Configure dynamic replaceable materials (displays, light bar, lamp diffuser)
    this.configureDynamicMaterials();

    // 4. Configure all 8 documented transmissive materials
    this.configureTransmissiveMaterials();

    // 5. Configure reflective, matte cotton tapestry, foliage, and special PBR materials
    this.configureSpecialPbrMaterials();

    // 6. Apply upper-wall directional sun attenuation mask strictly to Room | Continuous main wall
    this.configureUpperWallAttenuation(sceneRoot, upperWallAttenuationTex);

    // 7. Verify tapestry _pin_weight normalized accessor values
    this.tapestryVerification = this.verifyTapestryPinWeight(sceneRoot);

    // 8. Apply initial texture filtering anisotropy
    this.applyTextureAnisotropy(QUALITY_PRESETS.high.maxAnisotropyCap);
  }

  private collectTextures(mat: THREE.Material): void {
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
    for (const key of texKeys) {
      const val = m[key];
      if (val instanceof THREE.Texture) {
        this.allTextures.add(val);
      }
    }
  }

  private configureMeshShadowFlags(sceneRoot: THREE.Object3D): void {
    const transmissiveNames = new Set(TRANSMISSIVE_MATERIAL_SPECS.map((s) => s.name));

    sceneRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;

      // Check explicit room shell shadow rules first (also check parent name for multi-material groups)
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

      // All transparent/transmissive meshes disable castShadow to match Cycles LightPath shadow bypass
      obj.castShadow = !isTransmissive;
      obj.receiveShadow = true;
    });
  }

  private configureDynamicMaterials(): void {
    const ultrawide = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.ultrawideDisplay);
    if (ultrawide instanceof THREE.MeshStandardMaterial) {
      this.ultrawideDisplayMat = ultrawide;
      // Low envMapIntensity keeps the sky & artwork vivid and glare-free per WEB02D spec
      ultrawide.envMapIntensity = 0.18;
      ultrawide.emissiveIntensity = 1.24;
      ultrawide.needsUpdate = true;
    }

    const laptop = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.laptopDisplay);
    if (laptop instanceof THREE.MeshStandardMaterial) {
      this.laptopDisplayMat = laptop;
      laptop.envMapIntensity = 0.25;
      laptop.needsUpdate = true;
    }

    const lightBar = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.monitorLightBarDiffuser);
    if (lightBar instanceof THREE.MeshStandardMaterial) {
      this.lightBarDiffuserMat = lightBar;
      // Verify resting state is strictly OFF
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
        meshes,
        usingLightweight: false,
      };
      this.transmissiveRecords.set(spec.name, record);
      this.applyTransmissiveMode(record, this.shouldUseLightweight(spec));
    }
  }

  private shouldUseLightweight(spec: TransmissiveMaterialSpec): boolean {
    if (!this.qualityAllowsTransmission || this.forceLightweightTransmission) {
      return true;
    }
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
      material.clearcoat = spec.clearcoat;
      material.clearcoatRoughness = spec.clearcoatRoughness;
      material.envMapIntensity = 0.9;
    } else {
      material.transmission = spec.transmission;
      material.thickness = spec.thickness;
      material.ior = spec.ior;
      material.roughness = spec.roughness;
      material.clearcoat = spec.clearcoat;
      material.clearcoatRoughness = spec.clearcoatRoughness;
      material.attenuationColor = new THREE.Color(spec.attenuationColor);
      material.attenuationDistance = spec.attenuationDistance;
      material.transparent = spec.opacity < 0.999;
      material.opacity = spec.opacity;
      material.depthWrite = !material.transparent;
      // Use FrontSide on thin-walled acrylic display hood so double-sided Fresnel doesn't fog the car inside
      if (spec.name.startsWith('Display case |')) {
        material.side = THREE.FrontSide;
        material.envMapIntensity = 0.55;
      } else {
        material.envMapIntensity = 0.85;
      }
    }
    material.needsUpdate = true;
  }

  private configureSpecialPbrMaterials(): void {
    // 1. Tapestry matte cotton: glTF KHR_materials_sheen exported sheenColorFactor=[1,1,1]
    //    without Blender's sheenWeight=0.17, causing Three.js default sheen=1.0 to wash out the cloth.
    const tapestry = this.materialsByName.get(DYNAMIC_MATERIAL_NAMES.tapestryCloth);
    if (tapestry instanceof THREE.MeshPhysicalMaterial) {
      this.tapestryMat = tapestry;
      tapestry.sheen = 0.17;
      tapestry.sheenRoughness = 0.71;
      tapestry.side = THREE.DoubleSide;
      tapestry.envMapIntensity = 0.78;
      tapestry.needsUpdate = true;
    }

    // 2. Metallic car paints & collectibles
    const envOverrides: Record<string, number> = {
      'Yellow supercar | Paint_Silver': 0.95,
      'Cased sports car | Paint_Racing_Blue': 0.95,
      'Vintage racer | paint': 0.95,
      'Astronaut | Polished gold visor': 1.08,
      'Shelf helmet | Smoky olive enamel': 0.88,
      'Shelf charm | Deep red lacquer': 0.88,
      'Light bar | Brushed warm aluminum': 0.95,
      'Over-ear | Brushed aluminium slider': 0.95,
      'Laptop | Bead-blasted graphite aluminum': 0.85,
      'Desk | Natural oiled oak': 0.82,
      'Desk Mat | Matte self-healing green surface': 0.72,
      'Wall | Warm neutral mineral paint': 0.78,
    };

    for (const [name, envIntensity] of Object.entries(envOverrides)) {
      const mat = this.materialsByName.get(name);
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.envMapIntensity = envIntensity;
        mat.needsUpdate = true;
      }
    }

    // 3. Keyboard plastics & keycaps: slightly lower diffuse IBL wash to keep crevice depth
    for (const [name, mat] of this.materialsByName.entries()) {
      if (name.startsWith('Keyboard |') && mat instanceof THREE.MeshStandardMaterial) {
        mat.envMapIntensity = 0.75;
        mat.needsUpdate = true;
      }
      if (name.startsWith('Goku |') && mat instanceof THREE.MeshStandardMaterial) {
        mat.envMapIntensity = 0.78;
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

  /**
   * Reproduces Cycles' 'Lighting | Upper gallery soft sun flag' on Room | Continuous main wall
   * without baking shadows into the wall's BaseColor texture.
   */
  private configureUpperWallAttenuation(
    sceneRoot: THREE.Object3D,
    attenuationTexture: THREE.Texture,
  ): void {
    const mainWallObj =
      sceneRoot.getObjectByName('Room_|_Continuous_main_wall') ??
      sceneRoot.getObjectByName('Room | Continuous main wall');

    if (!mainWallObj) return;

    const bounds = INITIAL_RENDER_CONFIG.upperWallAttenuation;
    this.upperWallUniforms = {
      uUpperWallMask: { value: attenuationTexture },
      uUpperWallBounds: {
        value: new THREE.Vector4(bounds.minX, bounds.maxX, bounds.minY, bounds.maxY),
      },
      uUpperWallStrength: { value: bounds.enabled ? bounds.strength : 0.0 },
    };

    mainWallObj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
      if (!(srcMat instanceof THREE.MeshStandardMaterial)) return;

      // Clone so Room | Right return wall and Room | Ceiling slab are NOT affected
      const wallMat = srcMat.clone();
      wallMat.name = `${srcMat.name} [MainWallAttenuated]`;

      const uniforms = this.upperWallUniforms!;
      wallMat.onBeforeCompile = (shader) => {
        shader.uniforms.uUpperWallMask = uniforms.uUpperWallMask;
        shader.uniforms.uUpperWallBounds = uniforms.uUpperWallBounds;
        shader.uniforms.uUpperWallStrength = uniforms.uUpperWallStrength;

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
uniform float uUpperWallStrength;
varying vec3 vUpperWallWorldPos;`,
          )
          .replace(
            'getDirectionalLightInfo( directionalLight, directLight );',
            `getDirectionalLightInfo( directionalLight, directLight );
#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
{
  vec2 uwUv = vec2(
    ( vUpperWallWorldPos.x - uUpperWallBounds.x ) / ( uUpperWallBounds.y - uUpperWallBounds.x ),
    ( vUpperWallWorldPos.y - uUpperWallBounds.z ) / ( uUpperWallBounds.w - uUpperWallBounds.z )
  );
  if ( uwUv.x >= 0.0 && uwUv.x <= 1.0 && uwUv.y >= 0.0 && uwUv.y <= 1.0 ) {
    float uwTrans = texture2D( uUpperWallMask, uwUv ).r;
    directLight.color *= mix( 1.0, uwTrans, uUpperWallStrength );
  }
}
#endif`,
          );
      };

      wallMat.customProgramCacheKey = () => 'main-wall-upper-attenuation-v1';
      wallMat.needsUpdate = true;
      child.material = wallMat;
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

    // BufferAttribute.getX(i) returns the properly normalized float value [0..1] when attr.normalized === true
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
    this.applyTextureAnisotropy(preset.maxAnisotropyCap);
    this.refreshTransmissiveMaterials();
  }

  public setForceLightweightTransmission(enabled: boolean): void {
    this.forceLightweightTransmission = enabled;
    this.refreshTransmissiveMaterials();
  }

  public isForcingLightweightTransmission(): boolean {
    return this.forceLightweightTransmission;
  }

  private refreshTransmissiveMaterials(): void {
    for (const record of this.transmissiveRecords.values()) {
      this.applyTransmissiveMode(record, this.shouldUseLightweight(record.spec));
    }
  }

  private applyTextureAnisotropy(cap: number): void {
    const target = Math.max(1, Math.min(cap, this.maxGpuAnisotropy));
    for (const tex of this.allTextures) {
      tex.anisotropy = target;
      tex.needsUpdate = true;
    }
  }

  public setUpperWallAttenuation(strength: number): void {
    if (this.upperWallUniforms) {
      this.upperWallUniforms.uUpperWallStrength.value = THREE.MathUtils.clamp(strength, 0, 1);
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

  /**
   * Monitor and laptop screen content are independently replaceable via emissiveMap
   * (documented in WEB02E_EXPORT_REPORT.md §4).
   */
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
      this.lightBarDiffuserMat.emissive.set(INITIAL_RENDER_CONFIG.monitorLightBar.emissiveHex);
      this.lightBarDiffuserMat.emissiveIntensity =
        emissiveIntensity ?? INITIAL_RENDER_CONFIG.monitorLightBar.activeEmissiveIntensity;
    } else {
      this.lightBarDiffuserMat.emissive.set('#000000');
      this.lightBarDiffuserMat.emissiveIntensity = 0.0;
    }
    this.lightBarDiffuserMat.needsUpdate = true;
  }

  public getInspectableMaterialNames(): string[] {
    const priority = [
      DYNAMIC_MATERIAL_NAMES.ultrawideDisplay,
      DYNAMIC_MATERIAL_NAMES.laptopDisplay,
      DYNAMIC_MATERIAL_NAMES.monitorLightBarDiffuser,
      DYNAMIC_MATERIAL_NAMES.deskLampDiffuser,
      DYNAMIC_MATERIAL_NAMES.tapestryCloth,
      'Desk | Natural oiled oak',
      'Desk Mat | Matte self-healing green surface',
      'Keyboard | Satin violet chassis',
      'Yellow supercar | Paint_Silver',
      'Astronaut | Polished gold visor',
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
      emissiveHex: std ? `#${std.emissive.getHexString()}` : null,
      emissiveIntensity: std ? Number(std.emissiveIntensity.toFixed(3)) : null,
      hasEmissiveMap: Boolean(std?.emissiveMap),
      isTransmissiveSpec: Boolean(transRecord),
      usingLightweightGlass: transRecord ? transRecord.usingLightweight : false,
    };
  }
}
