# WEB02E — Production GLB Export, Compression and Validation Report

- **Phase:** `WEB02E` (Production glTF 2.0 Binary Export, Meshopt + KTX2 Compression, Khronos Validation & Three.js WebGL Verification)
- **Date:** `2026-12-08`
- **Authoritative Source Checkpoint:** [`blender/WEB02D_Lighting_Prepared.blend`](../blender/WEB02D_Lighting_Prepared.blend) (untouched — SHA-256 verified)
- **Uncompressed Reference GLB (gitignored):** `blender/_exports/workspace-reference.glb` (`38.74 MB` / `40,619,076` bytes)
- **Optimized Production GLB (deployable):** [`public/models/workspace.glb`](../public/models/workspace.glb) (`15.82 MB` / `16,587,256` bytes)
- **Toolchain Versions:** Blender `5.3.0`, Node `v24.18.0`, `@gltf-transform/{core,extensions,functions,cli}` `4.5.1`, `meshoptimizer` `1.3.0`, `ktx2-encoder` `0.6.0` (Basis Universal v2.5 WASM), `gltf-validator` `2.0.0-dev.3.10`, `sharp` `0.35.6`, `three` `0.187.0`, Google Chrome Headless WebGL

---

## 1. Executive Summary & Size / Compression Metrics

| Metric | Reference GLB (`workspace-reference.glb`) | **Production GLB (`public/models/workspace.glb`)** | Notes / Delta |
| --- | ---: | ---: | --- |
| **File Size** | `40,619,076` B (`38.74 MB`) | **`16,587,256` B (`15.82 MB`)** | **`2.45×` compression (`-59.2%`)** |
| Exported Nodes | `463` | **`497`** | `+34` named `[QuantizedMesh]` child nodes under mesh parents; all 70 `CTRL_*` untouched |
| Unique Meshes (`gltf.meshes`) | `366` | **`366`** | `0` meshes lost (`7` curves + `2` fonts cleanly converted) |
| Unique Primitives / Scene Primitives | `397` / `414` | **`397` / `414`** | `0` primitives lost (`100%` match) |
| Unique Triangles / Scene Triangles | `284,657` / `296,265` | **`284,657` / `296,265`** | `0` triangles lost (`0.0%`) |
| Materials | `213` | **`213`** | `100%` exportable materials preserved (`1` Cycles light flag excluded) |
| Textures | `121` | **`121`** | `77` KTX2-UASTC+Zstd, `40` KTX2-ETC1S, `4` exact-pixel WebP |
| Cameras | `1` (`Camera_R04C_A \| Reference Match`) | **`1`** | Locked hero camera preserved identically |
| Lights / Animations | `0` / `0` | **`0` / `0`** | Zero leaked Blender lights or production keyframes |
| Khronos `gltf-validator` Errors | **`0`** (`0` warnings) | **`0`** (`117` expected KTX2 mimeType warnings) | `window-shadow-mask.glb`: `0` errors, `0` warnings |
| Chrome + Three.js `0.187.0` Load Time | `1,453 ms` (`0` errors) | **`664 ms` (`0` errors)** | **`2.19×` faster** browser load |
| Chrome WebGL Visual Fidelity (Ref vs. Prod) | Baseline | **`47.99 dB` PSNR (`MAE 0.353 / 255`)** | Visually indistinguishable |

### Total Initial Runtime Asset Payload

| Asset | File Size | Classification | Purpose |
| --- | ---: | --- | --- |
| [`public/models/workspace.glb`](../public/models/workspace.glb) | `16,587,256` B (`15.82 MB`) | **Required initial** | Primary workspace geometry, materials, camera & 70 animation controllers |
| [`public/environment/workspace-golden-hour.exr`](../public/environment/workspace-golden-hour.exr) | `5,876,704` B (`5.60 MB`) | **Required initial** | `1024×512` 32-bit linear OpenEXR golden-hour IBL (no baked tone mapping) |
| [`public/environment/window-shadow-mask.glb`](../public/environment/window-shadow-mask.glb) | `2,968` B (`0.003 MB`) | **Required initial** | Camera-invisible `80`-tri shadow-only window mullion blocker |
| **Total Required Initial Payload** | **`22,466,928` B (`21.43 MB`)** | **Required** | Before HTTP Brotli/Gzip transport compression |
| [`public/environment/window-shadow-projection-mask.png`](../public/environment/window-shadow-projection-mask.png) | `149,952` B (`0.14 MB`) | Optional alternative | `1024×1024` sun-space ortho cookie (only if using custom shader instead of mask GLB) |
| [`public/environment/upper-wall-attenuation-mask.png`](../public/environment/upper-wall-attenuation-mask.png) | `12,788` B (`0.01 MB`) | Optional enhancement | `512×256` linear grayscale upper-wall typography softening mask |
| **Total Payload (Incl. Optional)** | **`22,629,668` B (`21.58 MB`)** | Optional included | — |

---

## 2. Section 3 Metadata Reconciliation & Source Preservation

### 2.1 Camera Focus Distance Reconciled (No Camera Modifications)

Calculated directly from `blender/WEB02D_Lighting_Prepared.blend` (`R04A | Final Composition Refinement`, Frame `0`):
- **Hero Camera World Position (Blender Z-up):** `(-0.525422, -1.200410, 0.835136)` | **Three.js Y-up:** `(-0.525422, 0.835136, 1.200410)`
- **Focus Target (`Focus_R04C_Monitor_Left_Center`) Position (Blender):** `(-0.120000, -0.174000, 1.025000)` | **Three.js Y-up:** `(-0.120000, 1.025000, 0.174000)`
- **Euclidean Distance (`||P_focus - P_cam||`):** **`1.119791 m`**
- **Optical-Axis Projected Focus Depth (`(P_focus - P_cam) · D_cam`):** **`1.108610 m`** *(matches Blender's `cam.data.dof.focus_distance = 1.10861 m` identically)*
- **Origin of `1.41 m` discrepancy:** Prose transcription error in earlier `WEB02D_LIGHTING_REPORT.md`; now reconciled across `WEB02D_LIGHTING_REPORT.md` and `WEB02D_RUNTIME_RENDERING_SPEC.json`.
- **Three.js Postprocessing Guidance:** Use **`1.108610 m`** (optical-axis view-space Z depth) with `f/4.0` for Three.js `DepthOfFieldEffect` on High tier, updating dynamically from camera-to-focus-target projection during intro pan.

### 2.2 Monitor Light Bar Runtime Aim Reconciled (Resting OFF)

- **Diffuser Center:** Blender `(0.000933, -0.128833, 1.255798)` → Three.js `(0.000933, 1.255798, 0.128833)`
- **Unified Spotlight Emitter Position (1.5 cm below, 1.2 cm forward under `CTRL_MonitorLightBar`):** Three.js **`(0.000933, 1.240798, 0.140833)`**
- **Unified Spotlight Aim Target (centered on mechanical keyboard / green cutting mat):** Three.js **`(-0.097379, 0.776670, 0.606780)`** (`angle = 52°`, `penumbra = 0.72`, `distance = 1.6 m`, `intensity: 0.0 → 4.5`)
- **Resting State:** Verified **OFF** (`emissive = #000000` in exported glTF / Three.js, `Emission Strength = 0.0` in Blender). Reconciled across `WEB02D_LIGHTING_REPORT.md`, `WEB02D_LIGHTING_MANIFEST.json`, and `WEB02D_RUNTIME_RENDERING_SPEC.json`.

### 2.3 Lighting Utilities & Source-File SHA-256 Integrity

Confirmed all **8** `UTILITY_Cycles_Lighting` objects remain present in `WEB02D_Lighting_Prepared.blend` (`6` lights + `Window shadow mask` + `Lighting | Upper gallery soft sun flag`) and are **intentionally excluded** (`0` leaked into either GLB). All 6 Blender checkpoints remain bit-identical:

| Checkpoint File | Bytes | SHA-256 Hash | Status |
| --- | ---: | --- | --- |
| `blender/MASTER_Workspace.blend` | `60,969,352` | `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D` | Untouched |
| `blender/WEB_Workspace.blend` | `60,969,352` | `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D` | Untouched |
| `blender/WEB02A_Export_Staging.blend` | `46,834,067` | `E212B81F9A3193D58C9B4599F9F001DD66CEDC12CF03575428CDFEE3F0BD1F0C` | Untouched |
| `blender/WEB02B_Optimized_Geometry.blend` | `41,442,843` | `24B7B570BD4B5BA9FB0ABB06C981966235FDF44DACBB7E48B6863D166A64BD4D` | Untouched |
| `blender/WEB02C_Web_Materials.blend` | `41,379,050` | `A6FCC1E8D7BF0D58EC32E1FE01DC50AAB35A7756E0200870867173B83FE598C7` | Untouched |
| `blender/WEB02D_Lighting_Prepared.blend` | `41,379,751` | `BDEE234D35C90C935D8903ECE929E28139BE9EC79261BF445D69306B8CD6329F` | Untouched |

---

## 3. Compression Pipeline, Settings & Required Decoders

### 3.1 Geometry Compression (`EXT_meshopt_compression` + `KHR_mesh_quantization`)

- **Settings:** High-precision non-deforming quantization (`quantizePosition: 16`, `quantizeNormal: 10`, `quantizeTexcoord: 14`, `quantizeColor: 8`, `quantizeGeneric: 12`) + `meshopt({ level: 'medium' })`. No Draco applied (avoids double-compression overhead).
- **Hierarchy Protection:** Explicitly avoided `flatten`, `join`, `prune`, `simplify`, and `instance`. All **70 `CTRL_*` nodes** retain exact names, exact parent-child hierarchy, and **`0.0` world-matrix delta** (`max_controller_world_matrix_delta = 0`).
- **Quantization Accuracy (Measured):** Maximum world-space bounding-box deviation across all 366 meshes is **`0.000088 m` (`0.088 mm`)** on `Room | Right return wall` — completely imperceptible even on thin car spokes, pegboard holes, keyboard bevels, and stationery.
- **Node Count Difference Documented:** During `quantize()`, `@gltf-transform` inserted **34** child mesh nodes (cleanly named `<Parent> [QuantizedMesh]`) under mesh nodes that themselves have children (e.g., `Cased sports car | Body`, `Yellow supercar | Body`, `Laptop base`, `Laptop lid`, `Desk lamp`, `Puzzle cube` cubies, `Light bar`) so dequantization scale does not affect child transforms (`463 → 497` nodes; all parent names & pivots preserved). Full list is recorded in [`docs/WEB02E_EXPORTED_NODE_REGISTRY.json`](WEB02E_EXPORTED_NODE_REGISTRY.json).

### 3.2 Texture Compression (`KHR_texture_basisu` + `EXT_texture_webp`)

| Codec Profile | Texture Count | Target Maps | Settings |
| --- | ---: | --- | --- |
| **KTX2 `UASTC` + Zstd** | **77** | All Normal maps, all packed ORM maps, desktop oak, cutting mat, walls, pegboard birch/honey oak, Note02, `Wallpaper \| Night Transit` (`1428×992`), car body opaque atlases, `Mesh_Hex`, lamp diffuser, Goku hair, notebook cover, headphone scrims, carbon | Effort L1, `needSupercompression: true`, `enableRDO: true` (`0.8` normals / `1.0` color/ORM), `isNormalMap: true` on normals, exact Linear/sRGB transfer flags, full mipmap chains |
| **KTX2 `ETC1S`** | **40** | Secondary diffuse color maps (car tires/steering/wheel metal palettes, trailing plant leaves, shelf walnut/steel/helmet, headphone leather/plastic/ports, Goku flat outfit maps, `96×96` blank note) | `qualityLevel: 210`, `compressionLevel: 1`, `sRGB` perceptual, full mipmap chains |
| **Exact-Pixel `WebP` (`EXT_texture_webp`)** | **4** | Non-multiple-of-4 original hero artworks: `Wallpaper \| Observatory Terrace` (`1933×813`), `Sukuna · The King` (`1086×1448`), `Personal drawing \| Sketch 01` (`1220×881`), `forest_guardian_print_graded` (`537×718`) | `quality: 92`, `effort: 5`, **zero resizing and zero cropping** — avoids Basis Universal mod-4 padding distortion |

### 3.3 Exported glTF Extensions & Required Three.js Decoders

- **Extensions Used (`11`):** `EXT_meshopt_compression`, `EXT_texture_webp`, `KHR_materials_anisotropy`, `KHR_materials_clearcoat`, `KHR_materials_emissive_strength`, `KHR_materials_ior`, `KHR_materials_sheen`, `KHR_materials_specular`, `KHR_materials_transmission`, `KHR_mesh_quantization`, `KHR_texture_basisu`.
- **Extensions Required (`4`):** `EXT_meshopt_compression`, `EXT_texture_webp`, `KHR_mesh_quantization`, `KHR_texture_basisu`.
- **Required Three.js Loaders / Decoders (WEB03):**
  1. `MeshoptDecoder` (`three/examples/jsm/libs/meshopt_decoder.module.js`) attached via `gltfLoader.setMeshoptDecoder(MeshoptDecoder)`
  2. `KTX2Loader` configured with self-hosted `basis_transcoder.js` + `basis_transcoder.wasm` (copied from `node_modules/three/examples/jsm/libs/basis/` into `public/decoders/basis/` in WEB03) via `gltfLoader.setKTX2Loader(ktx2Loader)`
  3. `EXRLoader` (`three/examples/jsm/loaders/EXRLoader.js`) + `PMREMGenerator` for `/environment/workspace-golden-hour.exr`
  4. Native browser WebP support for `EXT_texture_webp` (built into `GLTFLoader`)

---

## 4. Material, Camera, Controller & Tapestry Verification

- **All 70 `CTRL_*` Animation Controllers:** Verified present in both `workspace-reference.glb` and `public/models/workspace.glb` (`20` root + `50` sub-controllers), all 70 names unique after Three.js `GLTFLoader` sanitization, exact hierarchy preserved (`max_controller_world_matrix_delta = 0`).
- **Approved Hero Camera:** Exported cleanly as `Camera_R04C_A | Reference Match` (Three.js sanitized: `Camera_R04C_A_|_Reference_Match`), `yfov = 41.284046°` (`26.877253 mm` on `36×24 mm` HORIZONTAL @ `16:9`), `znear = 0.025`, `zfar = 30.0`, world position `(-0.52542, 0.83514, 1.20041)` Three.js Y-up, with `Focus_R04C_Monitor_Left_Center` exported in scene.
- **Dynamic Displays & Light Bar:**
  - `Display | Ultrawide Monitor Content` (`emissiveMap` `1933×813`, `UV_Display`) and `Display | Laptop Content` (`emissiveMap` `1428×992`, `UV_LaptopDisplay`) verified separate and independently swappable in Three.js (`material.emissiveMap`).
  - `Light bar | Frosted warm-neutral lens` verified resting OFF (`emissive = #000000`, `emissiveIntensity = 1`).
- **Tapestry `_PIN_WEIGHT` Custom Attribute:** Verified in both GLBs and directly in Three.js `GLTFLoader` (`geometry.attributes._pin_weight`, alongside `position`, `normal`, `uv`, `uv1`, `tangent`; **zero `COLOR_0`**). Contains `44` pinned vertices (`[0.0, 1.0]`, stored as normalized `Uint16` in production GLB and auto-normalized back to `[0..1]` by Three.js `BufferAttribute.getX(i)`). `doubleSided: true`, `KHR_materials_sheen`, and `Source Artwork` (`TEXCOORD_0`) vs. `Cloth Layout` (`TEXCOORD_1`) UV separation all verified intact.

---

## 5. Khronos glTF Validator Results

| Asset | Validation Report | Errors | Warnings | Infos | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| `blender/_exports/workspace-reference.glb` | [`WEB02E_REFERENCE_VALIDATION.json`](WEB02E_REFERENCE_VALIDATION.json) | **`0`** | **`0`** | `175` | Sanitized 3 degenerate zero-length `TANGENT` vectors from Blender export; `175` benign `UNUSED_MESH_TANGENT`/`UNUSED_OBJECT` infos |
| `public/models/workspace.glb` | [`WEB02E_PRODUCTION_VALIDATION.json`](WEB02E_PRODUCTION_VALIDATION.json) | **`0`** | `117` | `83` | All `117` warnings are expected `VALUE_NOT_IN_LIST` (`image/ktx2`) because `gltf-validator 2.0.0-dev.3.10` marks `KHR_texture_basisu` as `UNSUPPORTED_EXTENSION` (cannot inspect Basis payloads); `0` structural, accessor, or schema errors |
| `public/environment/window-shadow-mask.glb` | [`WEB02E_SHADOW_MASK_VALIDATION.json`](WEB02E_SHADOW_MASK_VALIDATION.json) | **`0`** | **`0`** | **`0`** | Clean 80-tri shadow utility |

---

## 6. Chrome + Three.js `0.187.0` Browser Diagnostic Load Test

Both GLBs were loaded in headless Google Chrome (NVIDIA RTX 3050 D3D11 ANGLE WebGL) using Three.js `0.187.0` with `GLTFLoader`, `KTX2Loader` (Basis Universal WASM), `MeshoptDecoder`, `EXRLoader` (`workspace-golden-hour.exr`), `window-shadow-mask.glb`, `AgXToneMapping` (`-0.27` EV), and matching diagnostic lights:

- **Reference GLB (`workspace-reference.glb`):** Loaded in `1,453 ms`, **`0` console errors**, `70` `CTRL_*` controllers, `414` meshes, `213` materials, `121` GPU textures, `1` camera, `0` leaked lights, `_pin_weight` verified. Preview: [`references/WEB02E-reference-glb-preview.png`](../references/WEB02E-reference-glb-preview.png).
- **Production GLB (`public/models/workspace.glb`):** Loaded in **`664 ms` (`2.19×` faster)**, **`0` console errors**, identical `70` controllers / `414` meshes / `213` materials / `121` GPU textures / `1` camera / `0` leaked lights, `_pin_weight` verified. Preview: [`references/WEB02E-production-glb-preview.png`](../references/WEB02E-production-glb-preview.png).
- **Side-by-Side Comparison ([`references/WEB02E-glb-comparison.png`](../references/WEB02E-glb-comparison.png)):** **`47.99 dB` PSNR (`MAE = 0.353 / 255`)** — Meshopt + KTX2 + WebP compression introduces virtually zero perceptible difference in real-time Three.js WebGL.

---

## 7. Git, Deployment Readiness & Exact WEB03 Implementation Requirements

### 7.1 `.gitignore` & Asset Hosting Verification

- Verified via `git check-ignore -v`:
  - `blender/*.blend` and `blender/_exports/` (including `workspace-reference.glb` & baked intermediate PNGs) are **excluded** from Git and production deployment.
  - `public/models/workspace.glb` (`15.82 MB`) and `public/environment/*` (`5.76 MB` total) are **tracked and deployable**.
- **Git LFS / Hosting Assessment:** At `15.82 MB` (and `21.43 MB` combined required payload), every file is well under GitHub's `100 MB` file limit and Vercel's `100 MB` static file limit, so standard Git tracking or Vercel static hosting works immediately; Git LFS or CDN object storage remains an optional future choice if additional heavy scenes are added. *(No commits, pushes, or deployments were performed in WEB02E.)*

### 7.2 Remaining Technical Notes & Exact WEB03 Requirements

1. **Decoder Self-Hosting:** Copy `basis_transcoder.js` and `basis_transcoder.wasm` from `three/examples/jsm/libs/basis/` into `public/decoders/basis/` and load `MeshoptDecoder` locally in WEB03 so zero third-party CDN calls are required.
2. **Draw-Call Reduction in WEB03 / WEB05:** In the unoptimized diagnostic viewer, `renderer.info.render.calls` measured `1,135` (`414` meshes × shadow pass + transmission background pass). In WEB03/WEB04:
   - Convert `Forest Guardian | Anti-reflective glazing` to lightweight `transparent: true, opacity: 0.15, depthWrite: false` (avoids an expensive transmission pass for nearly invisible glass) and fall back to alpha-blended specular glass on Low tier.
   - Instance `CTRL_PuzzleCube` (`81 → ~2` primitives when idle) and `Trailing vine | Crown leaf 01..09` (`10 → 1` `InstancedMesh`) in WEB03/WEB05.
3. **Display Swapping & Light Bar Activation:** Swap monitor/laptop screen content via `material.emissiveMap` (not `material.map`). Animate `Light bar | Frosted warm-neutral lens` by setting `material.emissive.set('#ffebd2')` and animating `emissiveIntensity` (`0.0 → 3.5`) alongside the downward `SpotLight` parented to `CTRL_MonitorLightBar`.
4. **Node Name Lookup in Three.js:** Use [`docs/WEB02E_EXPORTED_NODE_REGISTRY.json`](WEB02E_EXPORTED_NODE_REGISTRY.json)'s `threejs_sanitized_name` field (e.g., `Camera_R04C_A_|_Reference_Match`, `CTRL_YellowSportsCar`) and remember multi-material meshes like `Tapestry | Sukuna — The King` become a `THREE.Group` with child `THREE.Mesh`es carrying `geometry.attributes._pin_weight`.
5. **Runtime Lighting Calibration:** Follow [`docs/WEB02D_RUNTIME_RENDERING_SPEC.json`](WEB02D_RUNTIME_RENDERING_SPEC.json) (including `workspace-golden-hour.exr`, camera-invisible `window-shadow-mask.glb`, `Room | Right return wall` & `Room | Ceiling slab` `castShadow = false`, and lightweight front-left neutral fill alongside the EXR IBL).

---

## 8. Deliverables Checklist (Stopping After WEB02E)

- [x] `blender/_exports/workspace-reference.glb` (`38.74 MB`, gitignored reference baseline)
- [x] [`public/models/workspace.glb`](../public/models/workspace.glb) (`15.82 MB`, Meshopt + KTX2 + WebP production GLB)
- [x] [`docs/WEB02E_EXPORT_REPORT.md`](WEB02E_EXPORT_REPORT.md)
- [x] [`docs/WEB02E_EXPORTED_NODE_REGISTRY.json`](WEB02E_EXPORTED_NODE_REGISTRY.json)
- [x] [`docs/WEB02E_EXPORT_MANIFEST.json`](WEB02E_EXPORT_MANIFEST.json)
- [x] [`docs/WEB02E_REFERENCE_VALIDATION.json`](WEB02E_REFERENCE_VALIDATION.json)
- [x] [`docs/WEB02E_PRODUCTION_VALIDATION.json`](WEB02E_PRODUCTION_VALIDATION.json)
- [x] [`docs/WEB02E_SHADOW_MASK_VALIDATION.json`](WEB02E_SHADOW_MASK_VALIDATION.json)
- [x] [`references/WEB02E-reference-glb-preview.png`](../references/WEB02E-reference-glb-preview.png)
- [x] [`references/WEB02E-production-glb-preview.png`](../references/WEB02E-production-glb-preview.png)
- [x] [`references/WEB02E-glb-comparison.png`](../references/WEB02E-glb-comparison.png)

*Stopping after WEB02E as instructed. Ready for review before proceeding to WEB03.*
