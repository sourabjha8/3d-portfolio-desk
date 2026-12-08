# WEB02D — Web Lighting Preparation and Environment Capture Report

- **Phase:** `WEB02D` (Web Lighting Preparation, HDR Environment Capture & Runtime Rendering Specification)
- **Date:** `2026-12-07`
- **Source Baseline:** [`blender/WEB02C_Web_Materials.blend`](../blender/WEB02C_Web_Materials.blend) (untouched — SHA-256 verified)
- **Output Checkpoint:** [`blender/WEB02D_Lighting_Prepared.blend`](../blender/WEB02D_Lighting_Prepared.blend)
- **Active Scene & Frame:** `R04A | Final Composition Refinement`, Frame `0`
- **Tooling:** Headless Blender `5.3.0` (`--background --factory-startup -noaudio`), CUDA GPU Cycles (`1920×1080`, `150` samples, OIDN)

---

## 1. Executive Summary

WEB02D audited and verified every WEB02C lighting, controller, camera, display, tapestry, and color-space invariant; resolved the `WEB02C_SCENE_MANIFEST.json` `"utility_lighting_preserved": []` metadata bug; captured a clean empty-room **`1024×512` 32-bit float Linear OpenEXR** golden-hour HDR environment probe (`public/environment/workspace-golden-hour.exr`); exported standalone window-shadow utility assets (`window-shadow-mask.glb`, `window-shadow-projection-mask.png`, `upper-wall-attenuation-mask.png`); and authored complete, clearly distinguished **verified** vs. **proposed** Three.js runtime rendering specifications.

- **Static Hero Preservation (`WEB02C` → `WEB02D`):** **`90.58 dB` PSNR (`MAE = 0.000 / 255`)** — bit-identical hero render from unchanged `Camera_R04C_A | Reference Match`.
- **Zero Baked Scene Lighting or Movable Shadows:** All props remain completely free to disperse dynamically under GSAP scroll transitions.
- **Monitor Light Bar Resting State:** Verified **OFF (`Emission Strength = 0.0`)** in `WEB02D_Lighting_Prepared.blend`; validated ON vs. OFF behavior cleanly in an unsaved temporary diagnostic scene.

---

## 2. Verification of Unresolved WEB02C Issues & Invariants

### 2.1 Root Cause & Fix of `"utility_lighting_preserved": []`

Programmatic comparison of `WEB02B_Optimized_Geometry.blend` vs. `WEB02C_Web_Materials.blend` proved that **`UTILITY_Cycles_Lighting` and all 8 of its lighting/shadow objects were 100% intact and untouched** in WEB02C:

- **Root Cause (Metadata-Generation Bug Only):** The WEB02C manifest script inspected `util_col.objects` (direct objects in the parent collection = `0`), whereas all 8 objects reside inside its two child collections:
  - `Lighting | Active Lights` (`6` lights): `Golden-hour sun`, `Warm window bounce`, `Soft ambient fill`, `Desk lamp practical`, `Desk-level reflected daylight`, `Pegboard miniature lamp | Warm practical`
  - `Lighting | Cycles Shadow Utilities` (`2` meshes): `Window shadow mask`, `Lighting | Upper gallery soft sun flag`
- **Resolution:** Updated [`docs/WEB02C_SCENE_MANIFEST.json`](WEB02C_SCENE_MANIFEST.json) so `"utility_lighting_preserved"` lists all 8 verified objects from `util_col.all_objects`. No scene restoration from WEB02B was required because nothing was missing or altered.

### 2.2 Complete WEB02B ↔ WEB02C ↔ WEB02D Invariant Audit

| Check | Status | Verified Result |
| --- | --- | --- |
| `Camera_R04C_A \| Reference Match` | **PASS** | Exact 4×4 world matrix, `26.877253 mm`, `HORIZONTAL` `36×24 mm`, shift `(0, 0)`, clip `[0.025, 30.0]`, DOF `f/4.0` on `Focus_R04C_Monitor_Left_Center` (Euclidean `1.119791 m`, optical-axis depth `1.108610 m`), `1920×1080` |
| All 6 Original Light Sources | **PASS** | 100% identical positions, rotations, linear RGB colors, energies, sizes/spreads, shadow & visibility flags |
| `Window shadow mask` & `Upper gallery soft sun flag` | **PASS** | 100% identical geometry (`80` tris / `2` tris), transforms, Cycles visibility (`camera=False, shadow=True`), and `Feathered neutral density` node graph |
| Room Shadow Visibility Overrides | **PASS** | `Right return wall` (`visible_shadow=False`), `Ceiling slab` (`visible_shadow=False`), `Continuous main wall` (`visible_shadow=True`), `Floor slab` (`visible_shadow=True`) |
| World Shader & Color Management | **PASS** | `Phase 2 \| Ambient skylight` (`[0.42, 0.462, 0.515]`, strength `0.103`), `sRGB` display, `AgX`, `AgX - Medium High Contrast`, exposure `-0.27` EV, gamma `1.0` |
| Monitor Light Bar Resting State | **PASS** | `Light bar \| Frosted warm-neutral lens` `Emission Strength = 0.0` (OFF), `Emission Color = [1.0, 0.88, 0.72]` |
| All 70 `CTRL_*` Animation Controllers | **PASS** | 100% identical names, parenting, pivots, resting transforms, and scales vs. WEB02B |
| Independently Replaceable Displays | **PASS** | `Ultrawide display panel` (`UV_Display`, `Wallpaper \| Observatory Terrace`) & `Laptop display panel` (`UV_LaptopDisplay`, `Wallpaper \| Night Transit`) untouched |
| Sukuna Tapestry | **PASS** | `Source Artwork` (`1086×1448` untouched), `Cloth Layout` (`512×512` cotton weave), `double_sided=True`, custom float attribute `_PIN_WEIGHT` (`44` pinned verts, zero `COLOR_0`) |
| Texture Color-Space Correctness | **PASS** | `0` color-space errors across all 121 active textures (`sRGB` for BaseColor/Emissive, `Non-Color` for Normal/ORM) |
| `WEB02C_MATERIAL_REPORT.md` | **PASS** | Verified present (`28,052` bytes) with accurate visual comparison (`48.36 dB` global hero PSNR) and material conversion records |

### 2.3 Source-File Preservation (SHA-256)

All five prior `.blend` checkpoints remain **100% untouched**:

| Checkpoint File | Bytes | SHA-256 Hash | Status |
| --- | ---: | --- | --- |
| `blender/MASTER_Workspace.blend` | `60,969,352` | `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D` | Untouched |
| `blender/WEB_Workspace.blend` | `60,969,352` | `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D` | Untouched |
| `blender/WEB02A_Export_Staging.blend` | `46,834,067` | `E212B81F9A3193D58C9B4599F9F001DD66CEDC12CF03575428CDFEE3F0BD1F0C` | Untouched |
| `blender/WEB02B_Optimized_Geometry.blend` | `41,442,843` | `24B7B570BD4B5BA9FB0ABB06C981966235FDF44DACBB7E48B6863D166A64BD4D` | Untouched |
| `blender/WEB02C_Web_Materials.blend` | `41,379,050` | `A6FCC1E8D7BF0D58EC32E1FE01DC50AAB35A7756E0200870867173B83FE598C7` | Untouched |
| `blender/WEB02D_Lighting_Prepared.blend` | `41,379,751` | `BDEE234D35C90C935D8903ECE929E28139BE9EC79261BF445D69306B8CD6329F` | **New WEB02D output** |

---

## 3. Original Lighting Rig & Proposed Three.js Mapping

Full Blender Z-up & Three.js Y-up matrices, quaternions, directions, sizes, and Cycles visibility flags are recorded in [`docs/WEB02D_LIGHTING_MANIFEST.json`](WEB02D_LIGHTING_MANIFEST.json).

> **Calibration Distinction:** Blender Cycles light `energy` values are **verified** source facts; Three.js `intensity` values below are **proposed initial starting values** for browser calibration under `THREE.AgXToneMapping` (`-0.27` EV) + `workspace-golden-hour.exr` IBL.

| Original Blender Light | Type / Parent | Blender Pos (Z-up) → Three.js Pos (Y-up) | Direction (Three.js Y-up) | Linear RGB / sRGB Hex | Verified Blender Energy & Spread | Proposed Three.js Equivalent & Initial Starting Value |
| --- | --- | --- | --- | --- | --- | --- |
| `Golden-hour sun` | `SUN` / None | `(2.24, -1.83, 2.80)` → `(2.24, 2.80, 1.83)` | `(-0.310, -0.420, -0.853)` | `[1.0, 0.595, 0.352]` `#ffcb9f` | `18.0 W/m²`, angle `0.33°`, shadows ON | **`THREE.DirectionalLight`**, `intensity: 3.2`, `castShadow: true` (primary key) |
| `Warm window bounce` | `AREA` (`DISK`) / None | `(1.28, -0.52, 1.66)` → `(1.28, 1.66, 0.52)` | `(-0.780, -0.548, -0.302)` | `[1.0, 0.700, 0.500]` `#ffdbb9` | `18.2 W`, `0.88 m`, spread `99°` | Represented by **`workspace-golden-hour.exr` IBL** + optional non-shadow fill (`0.45`) |
| `Soft ambient fill` | `AREA` (`DISK`) / None | `(-0.76, -1.16, 1.30)` → `(-0.76, 1.30, 1.16)` | `(0.485, -0.212, -0.848)` | `[1.0, 0.925, 0.860]` `#fff6ee` | `8.1 W`, `1.62 m`, spread `180°` | Represented by **IBL + lightweight front-left neutral fill (`HemisphereLight`/`DirectionalLight`, `0.25–0.45`, `castShadow: false`)** *(confirmed important by `diag_05`)* |
| `Desk lamp practical` | `AREA` (`DISK`) / `CTRL_DeskLamp` | `(0.603, 0.043, 1.183)` → `(0.603, 1.183, -0.043)` | `(0.0, -1.0, 0.0)` | `[1.0, 0.411, 0.125]` `#ffab62` | `7.15 W`, `0.183 m`, spread `89°`, shadows ON | **`THREE.SpotLight`** parented to `CTRL_DeskLamp`, `intensity: 5.5`, `angle: 0.7767 rad (44.5°)`, `penumbra: 0.65`, `distance: 2.4`, `castShadow: true` (High/Med) |
| `Desk-level reflected daylight` | `AREA` (`RECT`) / None | `(0.883, -0.634, 0.892)` → `(0.883, 0.892, 0.634)` | `(-0.919, -0.103, -0.382)` | `[1.0, 0.760, 0.560]` `#ffe3c4` | `3.65 W`, `0.64×0.14 m`, spread `104°` | Folded into **`workspace-golden-hour.exr` IBL** lower/side bounce (`0.0` extra light) |
| `Pegboard miniature lamp \| Warm practical` | `POINT` / `CTRL_PegboardMiniLamp` | `(-0.829, 0.140, 1.077)` → `(-0.829, 1.077, -0.140)` | Omnidirectional | `[1.0, 0.520, 0.235]` `#ffbf84` | `0.22 W`, soft radius `0.02 m` | **`THREE.PointLight`** parented to `CTRL_PegboardMiniLamp`, `intensity: 0.35`, `distance: 0.95`, `decay: 2.0`, `castShadow: false` |

---

## 4. Runtime Environment Assets (`public/environment/`)

All four runtime lighting/shadow assets were generated cleanly from the approved scene without modifying production geometry or materials:

| File (`public/environment/`) | Dimensions / Format | Purpose | Orientation / Coordinate Space | Expected Three.js Loading Method |
| --- | --- | --- | --- | --- |
| [`workspace-golden-hour.exr`](../public/environment/workspace-golden-hour.exr) | `1024×512`, 32-bit float Linear OpenEXR (`ZIP`, `5.60 MB`) | Golden-hour empty-room IBL for warm ambient fill & metallic reflections across moving props | Captured at `(0.0, -0.35, 1.12)` Blender / `(0.0, 1.12, 0.35)` Three.js with Euler `(90°, 0°, -90°)` → **exact 1:1 Three.js Y-up alignment (`environmentRotation = [0, 0, 0]`)** | `EXRLoader` (`HalfFloatType`) → `PMREMGenerator.fromEquirectangular(tex).texture`; `scene.environmentIntensity = 0.75` (initial) |
| [`window-shadow-mask.glb`](../public/environment/window-shadow-mask.glb) | `80` tris, `64` verts, binary glTF 2.0 (`2,968` bytes) | **Preferred** shadow-only utility geometry casting dynamic 3×3 window mullions onto walls and dispersing props | Three.js Y-up (`export_yup=True`), exact world placement matching Cycles | `GLTFLoader` → set `material.colorWrite = false`, `depthWrite = false`, `side = DoubleSide`, `castShadow = true`, `receiveShadow = false` |
| [`window-shadow-projection-mask.png`](../public/environment/window-shadow-projection-mask.png) | `1024×1024`, 8-bit grayscale PNG (`149,952` bytes) | Optional orthographic mullion cookie mask aligned strictly along `Golden-hour sun` (`ortho_scale = 2.6 m`, zero corner leaks) | Sun-space ortho projection centered on `(0.62, 1.32, -0.25)` Three.js | **Note:** Three.js `DirectionalLight` has **no native cookie texture**; requires custom light-space projection lookup via `material.onBeforeCompile` if used instead of `window-shadow-mask.glb` |
| [`upper-wall-attenuation-mask.png`](../public/environment/upper-wall-attenuation-mask.png) | `512×256`, 8-bit linear grayscale PNG (`12,788` bytes) | Exact mathematical export of `Lighting \| Feathered neutral density` (`transmittance ∈ [0.260, 1.000]`, `74%` peak center softening above monitor typography) | Maps onto plane centered `(0.063, 1.627, -0.104)` Three.js, `1.37 × 0.57 m` | Lightweight wall-only `onBeforeCompile` directional attenuation or shadow-softening overlay (never baked into wall BaseColor) |

### HDR Environment Probe Quality Verification

- **Capture Discipline:** Derived from an unsaved copy of the room excluding **378 movable props and movable practical lights**, retaining static architecture (`Main wall`, `Right return`, `Ceiling`, `Floor`, `Window shadow mask`) plus shadow-transparent temporary back/left enclosure walls (using `Wall | Warm neutral mineral paint`) and a diffuse-invisible warm golden specular window card along the window axis so front-facing car hoods, acrylic PMMA, and gold visor reflect a continuous room with zero dark studio cutouts. `Golden-hour sun` was scaled to `0.45×` indirect-only (`visible_glossy = False`, `visible_camera = False`) so no direct solar disc double-counts with Three.js `DirectionalLight`.
- **Linear HDR Statistics (Verified):** `has_nan_or_inf = false`, `dark_pixel_fraction (< 0.01) = 0.0%`, `luma min = 0.045`, `median = 0.275`, `mean = 0.412`, `p99 = 1.528`, `max = 2.394` (`RGB max = [3.60, 2.16, 1.29]`), zero tone mapping baked in.
- **Resolution Decision:** `1024×512` produces clean, artifact-free reflections across all glossy and metallic surfaces in `diag_02` and `diag_05`; a `2048×1024` version is **not** required, keeping download payload compact.

---

## 5. Monitor Light Bar (Interactive Future Transition — Resting OFF)

- **Verified Resting State:** `Light bar diffuser` (`Light bar | Frosted warm-neutral lens`) remains **OFF (`Emission Strength = 0.0`)** in `WEB02D_Lighting_Prepared.blend`.
- **Runtime Control Spec (`docs/WEB02D_LIGHTING_MANIFEST.json`):**
  - Parent controller: `CTRL_MonitorLightBar`
  - Diffuser material: `Light bar | Frosted warm-neutral lens` (`emissive = #ffebd2`, animated `emissiveIntensity: 0.0 → 3.5`)
  - Dynamic downward light: `THREE.SpotLight` parented to `CTRL_MonitorLightBar` at Three.js world `(0.000933, 1.240798, 0.140833)` aimed toward mechanical keyboard / central cutting mat target `(-0.097379, 0.776670, 0.606780)`, `angle = 52°`, `penumbra = 0.72`, `distance = 1.6 m`, `intensity: 0.0 → 4.5` (High tier `castShadow: true`, Medium/Low `false`), optional selective bloom (`luminanceThreshold: 1.15`, `intensity: 0.25`, High tier only).
- **Diagnostic Proof:** [`references/WEB02D-diagnostics/diag_04_monitor_lightbar_on_off.png`](../references/WEB02D-diagnostics/diag_04_monitor_lightbar_on_off.png) demonstrates the clean warm-white task wash across the mechanical keyboard, cutting mat, mouse, and miniature cars without monitor screen glare.

---

## 6. Dynamic Shadows, Reflections, Transparency & Quality Tiers

Complete machine-readable settings are in [`docs/WEB02D_RUNTIME_RENDERING_SPEC.json`](WEB02D_RUNTIME_RENDERING_SPEC.json):

- **No Baked Movable-Object Shadows:** All desk props cast/receive real-time `PCFSoftShadowMap` shadows from `Golden-hour sun` (and `Desk lamp practical` on High/Medium) plus optional dynamic `ContactShadows` / half-res `N8AO` SSAO (High tier only) that update cleanly as objects disperse on scroll.
- **All 8 glTF Transmission Materials Identified & Specified:**
  1. `Display case | Optically clear PMMA` (`transmission: 1.0`, `ior: 1.49`, `roughness: 0.016`, `opacity: 0.968`, `castShadow: false`)
  2. `Display case | Polished clear seams` (`transmission: 0.87`, `ior: 1.49`, `roughness: 0.039`, `castShadow: false`)
  3. `Forest Guardian | Anti-reflective glazing` (`transmission: 1.0`, `ior: 1.46`, `opacity: 0.005` — or lightweight transparent specular overlay `opacity: 0.15, depthWrite: false` in Three.js to avoid extra transmission pass cost, `castShadow: false`)
  4. `Shelf bottle | Honey brown glass` (`transmission: 1.0`, `ior: 1.46`, `roughness: 0.11`, `opacity: 0.65`, `attenuationColor: #884311`, `castShadow: false`)
  5. `Shelf bottle | Amber liquid tint` (`transmission: 0.28`, `ior: 1.50`, `roughness: 0.25`, `attenuationColor: #4b1f05`, `castShadow: false`)
  6. `TWS | Clear molded polycarbonate` (`transmission: 1.0`, `ior: 1.49`, `roughness: 0.095`, `castShadow: false`)
  7. `TWS | Neutral smoked cap resin` (`transmission: 1.0`, `ior: 1.49`, `roughness: 0.112`, `castShadow: false`)
  8. `TWS | Transparent stem polymer` (`transmission: 1.0`, `ior: 1.49`, `roughness: 0.082`, `castShadow: false`)
- **Key Reflective & Special Materials:** Metallic clearcoat car paints (`Yellow`, `Red`, `Vintage`), low-glare replaceable monitor/laptop displays (`envMapIntensity: 0.35–0.45`), `Astronaut | Polished gold visor` (`metallic: 0.86, roughness: 0.19`), `Shelf helmet | Smoky olive enamel` (`coat: 0.36`), `Light bar | Brushed warm aluminum` (`KHR_materials_anisotropy: 0.47`), 5 `doubleSided` foliage leaf shaders, and `Tapestry | Printed matte cotton` (`KHR_materials_sheen: 0.17`, `_PIN_WEIGHT`).
- **Quality Tiers (`High` / `Medium` / `Low`):** Defined cleanly across DPR cap (`2.0 / 1.5 / 1.0`), sun shadow map (`2048 / 1024 / 1024`), desk lamp shadow (`1024 / 512 / off`), transmission buffer vs. alpha fallback, SSAO, selective bloom, and optional subtle DOF (`f/4.0`, optical-axis focus depth `1.108610 m` / Euclidean `1.119791 m` on High tier only). *No browser FPS figures are claimed prior to real-device profiling.*

---

## 7. Visual Validation Summary

| Deliverable | Description | Result / Honest Observation |
| --- | --- | --- |
| [`references/WEB02D-validation-render.png`](../references/WEB02D-validation-render.png) | Full `1920×1080` hero render from locked camera | **`90.58 dB` PSNR (`MAE 0.000`)** vs. WEB02C — bit-identical static composition |
| [`references/WEB02D-comparison.png`](../references/WEB02D-comparison.png) | Side-by-side WEB02C vs. WEB02D hero | Zero unintended drift |
| [`references/WEB02D-diagnostics/diag_01_hdr_probe_preview.png`](../references/WEB02D-diagnostics/diag_01_hdr_probe_preview.png) | AgX preview of `workspace-golden-hour.exr` | Continuous 360° golden-hour room enclosure, zero dark voids or prop silhouettes, clean back-right window highlight |
| [`references/WEB02D-diagnostics/diag_02_reflective_materials_ibl_diagnostic.png`](../references/WEB02D-diagnostics/diag_02_reflective_materials_ibl_diagnostic.png) | Reflective cars & acrylic PMMA: Cycles 6-light (L) vs. EXR IBL + 3 dynamic lights (R) | Clean golden reflections on car paint & acrylic hood; foreground is ~0.6 stops darker & warmer without `Soft ambient fill` — confirms need for lightweight front-left neutral fill in Three.js |
| [`references/WEB02D-diagnostics/diag_03_window_shadow_diagnostic.png`](../references/WEB02D-diagnostics/diag_03_window_shadow_diagnostic.png) | Window shadow & upper-wall attenuation: Cycles (L) vs. EXR + Sun + Mask (R) | Crisp 3×3 window mullions & upper-wall darkening match geometrically; warmer ambient tint confirms `Soft ambient fill` balance role |
| [`references/WEB02D-diagnostics/diag_04_monitor_lightbar_on_off.png`](../references/WEB02D-diagnostics/diag_04_monitor_lightbar_on_off.png) | Temporary Monitor Light Bar resting OFF (L) vs. ON (R) | Clean glowing diffuser & warm-white task pool across keyboard, cutting mat, cars, and mouse with zero screen glare |
| [`references/WEB02D-diagnostics/diag_05_centered_camera_lighting.png`](../references/WEB02D-diagnostics/diag_05_centered_camera_lighting.png) | Centered intro camera (`Camera_Desk_Level_C`): Cycles (L) vs. EXR IBL + 3 lights (R) | Preserves golden-hour cinematic hierarchy, visor gleam, window mullions, and tapestry mood; confirms `environmentIntensity ~0.85` + subtle cool-neutral front fill (`~0.25–0.45`) as ideal browser starting point |

---

## 8. Deliverables Checklist (Stopping After WEB02D)

- [x] [`blender/WEB02D_Lighting_Prepared.blend`](../blender/WEB02D_Lighting_Prepared.blend)
- [x] [`docs/WEB02D_LIGHTING_REPORT.md`](WEB02D_LIGHTING_REPORT.md)
- [x] [`docs/WEB02D_LIGHTING_MANIFEST.json`](WEB02D_LIGHTING_MANIFEST.json)
- [x] [`docs/WEB02D_RUNTIME_RENDERING_SPEC.json`](WEB02D_RUNTIME_RENDERING_SPEC.json)
- [x] [`docs/WEB02C_SCENE_MANIFEST.json`](WEB02C_SCENE_MANIFEST.json) *(corrected `"utility_lighting_preserved"` to list all 8 verified objects)*
- [x] [`references/WEB02D-validation-render.png`](../references/WEB02D-validation-render.png)
- [x] [`references/WEB02D-comparison.png`](../references/WEB02D-comparison.png)
- [x] [`references/WEB02D-diagnostics/`](../references/WEB02D-diagnostics/) (`5` diagnostic images covering HDR probe preview, reflective IBL test, window shadows, monitor light bar ON vs. OFF, and centered-camera lighting)
- [x] [`public/environment/`](../public/environment/) (`workspace-golden-hour.exr`, `window-shadow-mask.glb`, `window-shadow-projection-mask.png`, `upper-wall-attenuation-mask.png`)

*Production workspace GLB export, Draco/KTX2 compression, and Three.js/GSAP website implementation are deferred to subsequent phases (`WEB02E+`).*
