# WEB02C — Web-Compatible Material Baking and Optimization Report

- **Phase:** `WEB02C` (Material Conversion, Atlasing & Web Texture Preparation)
- **Date:** `2026-12-07`
- **Source Baseline:** [`blender/WEB02B_Optimized_Geometry.blend`](../blender/WEB02B_Optimized_Geometry.blend) (untouched — SHA-256 verified)
- **Output Checkpoint:** [`blender/WEB02C_Web_Materials.blend`](../blender/WEB02C_Web_Materials.blend) (`39.46 MB` / `41,379,050` bytes)
- **Active Scene & Frame:** `R04A | Final Composition Refinement`, Frame `0`
- **Tooling:** Headless Blender `5.3.0` (`--background --factory-startup -noaudio`), CPU Cycles pure shader-only baking (`EMIT` + OpenGL tangent-space `NORMAL`, zero scene lighting), CUDA GPU Cycles validation rendering (`1920×1080`, `150` samples, OIDN)
- **Intermediate Baked Textures Directory (gitignored):** `blender/_exports/web02c_baked_textures/` (`100` lossless baked/resized PNGs; all actively packed into `WEB02C_Web_Materials.blend`)

---

## 1. Executive Summary

WEB02C converted every procedural Cycles shader, procedural bump graph, Cycles `HUE_SAT`/`MIX_RGB` color-grade node, translucent foliage shader, and Cycles `LIGHT_PATH` glass shader in the exportable workspace into **100% glTF-2.0-compatible `Principled BSDF` PBR materials**, consolidated both miniature sports cars via material atlasing, and prepared all textures for KTX2/WebP browser delivery in WEB02D — **without baking any scene lighting, window shadows, or movable-object shadows**.

| Metric | WEB02A Staging | WEB02B Geometry | **WEB02C Materials** | Delta (WEB02B → WEB02C) |
| --- | ---: | ---: | ---: | ---: |
| Evaluated Triangles | 688,473 | 296,437 | **296,437** | `0` (`0.0%`) |
| Evaluated Vertices | 497,359 | 218,598 | **218,598** | `0` (`0.0%`) |
| Total Scene Objects | 999 | 502 | **471** | `-31` (`-6.2%`) |
| Unique Mesh Datablocks | 722 | 326 | **295** | `-31` (`-9.5%`) |
| Estimated Material Primitives | 1,285 | 574 | **416** | **`-158` (`-27.5%`)** |
| Active Materials | 310 | 310 | **214** | **`-96` (`-31.0%`)** |
| Exportable glTF-2.0-Ready Materials | — | 237 / 309 | **213 / 213 (`100%`)** | `0` unsupported exportable |
| Active Textures (Images) | 57 | 57 | **121** (`100` baked/resized + `21` original) | `+64` |
| Packed Texture Size in `.blend` | 25.62 MB | 25.62 MB | **24.04 MB** | **`-1.58 MB` (`-6.2%`)** |
| Uncompressed RGBA8 VRAM (no mips) | 135.06 MB | 135.06 MB | **159.28 MB** | `+24.22 MB` |
| Estimated KTX2 GPU VRAM (no mips / with mips)* | — | — | **32.42 MB / 43.23 MB*** | *Estimate for WEB02D* |
| `.blend` File Size | 44.66 MB | 39.52 MB | **39.46 MB** | `-0.06 MB` |
| `CTRL_*` Animation Controllers | 70 (20 root + 50 sub) | 70 (20 root + 50 sub) | **70 (20 root + 50 sub)** | `0` (100% preserved) |
| Non-Unit Scale Objects Remaining | 24 | 24 | **11** | `-13` (`Young blade 01..13` normalized) |
| Hero Validation PSNR vs. WEB02B (`1920×1080`) | — | Baseline | **`48.36 dB`** (`MAE 0.532/255`) | Visually indistinguishable |

*\*KTX2 GPU VRAM figures are engineering estimates (`UASTC` ~1 B/px for Normal/ORM/hero artwork; `ETC1S` ~0.5 B/px for standard color maps). Actual delivery sizes will be measured in WEB02D after `gltf-transform` compression.*

---

## 2. Source Preservation & Strict Camera / Lighting Lock Verification

### 2.1 Untouched Checkpoint SHA-256 Hashes

All four prior Blender checkpoints remain **100% bit-identical**:

| Checkpoint File | Size (Bytes) | SHA-256 Hash | Status |
| --- | ---: | --- | --- |
| `blender/MASTER_Workspace.blend` | `60,969,352` | `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D` | Untouched |
| `blender/WEB_Workspace.blend` | `60,969,352` | `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D` | Untouched |
| `blender/WEB02A_Export_Staging.blend` | `46,834,067` | `E212B81F9A3193D58C9B4599F9F001DD66CEDC12CF03575428CDFEE3F0BD1F0C` | Untouched |
| `blender/WEB02B_Optimized_Geometry.blend` | `41,442,843` | `24B7B570BD4B5BA9FB0ABB06C981966235FDF44DACBB7E48B6863D166A64BD4D` | Untouched |
| `blender/WEB02C_Web_Materials.blend` | `41,379,050` | `A6FCC1E8D7BF0D58EC32E1FE01DC50AAB35A7756E0200870867173B83FE598C7` | **New WEB02C output** |

### 2.2 Strict Camera & Lighting Lock

- **Approved Hero Camera (`Camera_R04C_A | Reference Match`):** Verified programmatically before and after every batch (`A`–`E`) against [`docs/CAMERA_SETTINGS.json`](CAMERA_SETTINGS.json):
  - `lens = 26.877253 mm`, `sensor_fit = HORIZONTAL`, `sensor = 36.0 × 24.0 mm`, `shift = (0.0, 0.0)`, `clip = [0.025, 30.0] m`
  - `DOF = True`, `f/4.0`, `focus_object = Focus_R04C_Monitor_Left_Center`
  - `resolution = 1920 × 1080` (`16:9`)
  - Exact 4×4 `matrix_world` verified within `< 1e-6`.
- **Lighting & Color Management (`UTILITY_Cycles_Lighting`):** Untouched — all 6 lights, `Window shadow mask`, `Lighting | Upper gallery soft sun flag` (`Lighting | Feathered neutral density`), and `AgX - Medium High Contrast` (`-0.27` EV) preserved identically.
- **Zero Baked Scene Lighting:** Every baked BaseColor, ORM, Emissive, and Normal texture was produced via pure shader-only `EMIT` and `NORMAL` (`TANGENT`, OpenGL `+X, +Y, +Z`) evaluation with **zero direct/indirect scene lights, zero window shadow masks, and zero movable-object contact shadows**.
- **Embedded Documentation Preserved:** `03F | Wallpaper source and replacement` and `R02 | Asset sources and licence` protected with `use_fake_user = True`.

---

## 3. Material Conversion Summary by Batch

Full per-material node compatibility, texture links, and glTF extension usage are recorded in [`docs/WEB02C_MATERIAL_MANIFEST.json`](WEB02C_MATERIAL_MANIFEST.json).

### 3.1 glTF 2.0 Compatibility Breakdown

| Compatibility Class | Count | Notes |
| --- | ---: | --- |
| `gltf_2_0_ready` | **205** | Pure `Principled BSDF` + `TEX_IMAGE` + `NORMAL_MAP` + `SEPARATE_COLOR` (ORM) + `UVMAP` (plus verified `TANGENT(UV_MAP)` on light bar brushed aluminum exporting `KHR_materials_anisotropy`) |
| `gltf_transmission_threejs_physical_recommended` | **8** | Converted to pure `Principled BSDF` (`KHR_materials_transmission` + `KHR_materials_ior`) with full Three.js `MeshPhysicalMaterial` recreation specs |
| `cycles_utility_excluded_from_gltf` | **1** | `Lighting | Feathered neutral density` on `Lighting | Upper gallery soft sun flag` inside `UTILITY_Cycles_Lighting` (excluded at WEB02D export) |
| `unsupported_nodes_remaining` | **0** | **Zero** unsupported Cycles nodes remain in exportable materials |

### 3.2 Batch A — Architectural Surfaces & Hero Furniture

- **`Desk | Natural oiled oak` (`Desktop slab`):** Consolidated 2 duplicate material slots to `1`, created clean non-overlapping `UV_Desktop`, baked `2048×1024` `BaseColor` + `1024×512` `ORM` (`G=Roughness`) + `1024×512` OpenGL `Normal`, preserved `Coat Weight = 0.09`.
- **`Wall | Warm neutral mineral paint` (`Main wall`, `Right return wall`, `Ceiling slab`):** Baked `1024×1024` seamless `BaseColor` + `512×512` `ORM` + `512×512` `Normal` (zero lighting/shadows baked) mapped via world-scale `1.2 m` box UV.
- **`Desk Mat | Matte self-healing green surface` (`Cutting mat`):** Replaced `3072×1024` NPOT texture + procedural noise bump with crisp `2048×1024` `BaseColor` (preserving 10 mm metric grid ticks) + `512×256` `Normal` on existing `UV_CuttingMat`.
- **`Pegboard | Warm laminated birch` & `Exposed birch core`:** Baked `1024×1024` `BaseColor` + `512×512` `ORM`/`Normal` (`256×256` core normal) on `0.6 m` box UV; all **527 physical drilled holes** preserved untouched.
- **`Riser | Honey oak, satin oil` (`Pegboard upper/lower shelves`):** Baked `1024×512` `BaseColor` + `ORM` + `Normal` on existing `UV_Wood` (`Coat Weight = 0.135`).
- **`Desk frame | Matte black powder-coated steel` & `Right shelf | Black powder-coated steel`:** Baked seamless `512×512` `ORM` + `Normal` (plus `BaseColor` on right shelf).
- **`Right shelf | Smoked walnut veneer` & `Forest Guardian | Blackened walnut`:** Baked seamless `512×512` walnut `BaseColor` + `ORM`/`Normal` on `0.35 m` box UVs.

### 3.3 Batch B — Electronics, Displays, Lighting Props & Artwork

- **Displays Preserved Untouched:** `Display | Ultrawide Monitor Content` (`Wallpaper | Observatory Terrace`, `1933×813`, `UV_Display`) and `Display | Laptop Content` (`Wallpaper | Night Transit`, `1428×992`, `UV_LaptopDisplay`) kept 100% independent and unmodified for future runtime texture/video/iframe swapping.
- **Monitor Light Bar:**
  - `Light bar | Brushed warm aluminum`: Baked `512×256` `ORM` (`G=Roughness`) on `UV_Brush`; preserved `Anisotropic = 0.47`, `Coat Weight = 0.09`, and `ShaderNodeTangent(direction_type='UV_MAP', uv_map='UV_Brush')` (dry-run verified to export cleanly to `KHR_materials_anisotropy` + `KHR_materials_clearcoat` in Blender 5.3 glTF).
  - `Light bar | Frosted warm-neutral lens`: Configured `Emission Color = (1.0, 0.88, 0.72)` with resting **`Emission Strength = 0.0`** (OFF at rest, ready for interactive Three.js toggle).
- **Desk Lamp Diffuser (`Phase 2 | Lamp diffuser glow`):** Created planar circular `UV_LampDiffuser`, baked `256×256` radial `Emissive` map with calibrated scalar `Emission Strength = 2.54921`.
- **Reusable Tileable Micro-Grain Normals (`4 × 256×256`):** Baked 4 lightweight shared normal maps (`micrograin_pbt`, `micrograin_beadblast`, `micrograin_paper`, `micrograin_vine`) replacing procedural `TEX_NOISE → BUMP` across **18 materials** (Mechanical keyboard 3 PBT keycap shaders, Laptop aluminum & keycaps, Mouse, Desk lamp, Desk pen, TWS graphite & soft-touch earbuds, Diary pages & unprinted cover, Shelf bottle cap & kraft label, Shelf helmet foam liner, Trailing plant vines, and Pegboard `Sketch01`/`Note03` paper bump while leaving original sketches untouched).
- **`Monitor | Matte black polycarbonate`:** Replaced subtle `MAP_RANGE(TEX_NOISE)` roughness with calibrated scalar `Roughness = 0.4275` (zero texture overhead).
- **`Notebook | Printed cream paperboard` & `Shelf helmet | Smoky olive enamel`:** Baked `512×512` `BaseColor` + `ORM`/`Normal` (`Coat Weight = 0.36` preserved on helmet).
- **`Pegboard paper | PegboardNote02 artwork`:** Composed cream sticky-note top margin + `Sketch 02` into crisp `1024×1024` `BaseColor` + shared paper normal.
- **`Forest Guardian | Replaceable printed image`:** Baked `HUE_SAT + MIX_RGB` color grade at exact native `537×718` resolution on `Print UV` (preserving framing and aspect ratio 1:1).

### 3.4 Batch C — Miniature Car Material Atlasing (`158 → 32` Primitives, `-126` Draw Calls)

Both detailed miniature cars were consolidated using padded non-overlapping `UV_Atlas` (`island_margin = 0.008–0.015`, keeping at most `2` UV sets per mesh: `TEXCOORD_0` + `TEXCOORD_1`) while preserving exterior clearcoat paint, woven carbon fiber, racing `#28` decal (`YellowSportsCar | Side race number 28`), separate glass/headlight/taillight transparency, independent wheel articulation, and shared `Wheel_FL/FR` and `Wheel_RL/RR` mesh datablocks:

| Miniature Car (`Controller`) | Primitives Before | Primitives After | Reduction | Retained Standalone Slots on `Body` | Atlased Slots |
| --- | ---: | ---: | ---: | --- | --- |
| **Yellow supercar** (`CTRL_YellowSportsCar`)* | `77` (+`1` `#28` = `78`) | **`16`** (+`1` `#28` = `17`) | **`-61` (`-79.2%`)** | `Paint_Silver` (clearcoat `0.54`), `Carbon` (coat `1.0`), `Glass`, `Lens`, `Lens_Red`, `Mesh_Hex` | 45 body slots → `Opaque_Atlas` (`1024²` BC/ORM/NRM + `512²` Emissive); 2 steering slots → `Steering_Atlas` (`256²`); 7 wheel metallic slots → shared `256×64` palette; 3 tire slots → `512²` per shared wheel mesh (`FR`, `RR`) |
| **Cased sports car** (`CTRL_CasedSportsCar`) | `81` | **`16`** | **`-65` (`-80.2%`)** | `Paint_Racing_Blue` (Ferrari red, clearcoat `0.46`), `Carbon` (coat `1.0`), `Glass`, `Lens`, `Lens_Red`, `Mesh_Hex` | Identical clean architecture (`Opaque_Atlas`, `Steering_Atlas`, shared `256×64` `Wheel_Metal_Atlas`, `512²` `Wheel_FR/RR_Tire_Atlas`) |
| **Combined Miniature Cars** | **`158`** (+`1` `#28`) | **`32`** (+`1` `#28`) | **`-126` (`-79.7%`)** | All hero paint, carbon, decals, glass/lenses intact | `Wheel_FL == Wheel_FR` and `Wheel_RL == Wheel_RR` sharing preserved (`u=2`) |

*\*`CTRL_YellowSportsCar` also parents 1 additional helper mesh (`18` total controller primitives including `#28`).*
- **`Mesh_Hex` Honeycomb Grilles:** Removed Cycles `MATH(LESS_THAN) + MATH(SUBTRACT)` nodes by pre-baking the exact binary alpha threshold (`Alpha >= 0.5`, mean alpha `0.403`) from `hex.Alpha` into a clean RGBA texture `car_mesh_hex_rgba.png` shared by both cars.

### 3.5 Batch D — Trailing Plant, Sukuna Tapestry, Goku Hair & Headphones

- **Trailing Plant (`CTRL_TrailingPlant` & `CTRL_TrailingPlantVine1..5`):**
  - Baked all 5 procedural/translucent leaf shaders (`Dark waxy green`, `Deep mature green`, `Pale golden-green`, `Tender lime growth`, `Warm olive`) into `256×256` `BaseColor` + `ORM` + `Normal` (`Coat Weight = 0.10`, `use_backface_culling = False` → glTF `doubleSided: true`). Original Cycles `BSDF_TRANSLUCENT` mix factors are recorded in `WEB02C_MATERIAL_MANIFEST.json` for optional Three.js backlight translucency.
  - Normalized all **13 non-uniform `Young blade 01..13` scales** cleanly into mesh geometry (`scale = (1, 1, 1)`), reducing total non-unit-scale objects from `24 → 11` (leaving only the 9 uniformly-scaled instanced `Crown leaf 01..09` and 2 uniformly-scaled vine controllers `CTRL_TrailingPlantVine1`/`4`).
  - Batched **45 non-instanced leaves strictly within their respective `CTRL_TrailingPlantVine1..5` controllers** into `14` per-material `OptMesh_TrailingPlantVine*` meshes (`-31` primitives!), preserving all 5 independent vine animation controllers and all 10 shared `Crown leaf` instances (`du = 10`, ready for Three.js `InstancedMesh`).
- **Sukuna Tapestry (`Tapestry | Sukuna — The King`):**
  - Preserved original `Sukuna · The King | Original supplied artwork` (`1086×1448`) **100% untouched** on `Source Artwork` (`TEXCOORD_0`).
  - Baked the 33-node procedural cotton thread weave & hem stitch relief into separate `512×512` `tapestry_cotton_weave_orm.png` + `tapestry_cotton_weave_normal.png` on `Cloth Layout` (`TEXCOORD_1`).
  - Preserved `Sheen Weight = 0.17`, `Sheen Roughness = 0.71`, `Specular IOR Level = 0.27`, and enabled `doubleSided: true` (`use_backface_culling = False`).
  - Transferred `Top corner pins` (`44` vertices) to dedicated float point attribute **`_PIN_WEIGHT`** (never `COLOR_0`). Verified via temporary Blender 5.3 glTF dry-run export (`primitives[0].attributes = ['_PIN_WEIGHT', 'POSITION', 'NORMAL', 'TEXCOORD_0', 'TEXCOORD_1']`, zero `COLOR_0` color multiplication; dry-run files immediately deleted).
- **Goku Hair (`material.001`):** Detected out-of-range tiled UVs (`V ∈ [-1.99, -1.01]`), so applied the exact linear HSV color grade (`H=0.5, S=0.94, V=0.90`) pixel-for-pixel directly to `Image_0` (`512×512`, zero resampling) and removed `HUE_SAT`.
- **Over-Ear Headphones (`Over-ear`):**
  - Baked all 3 `MIX_RGB(MULTIPLY)` tint nodes into `512×512` BaseColor maps (`hp_el101_metal_tinted_512.png`, `hp_el101_plastic_tinted_512.png`, `hp_el101_leather_tinted_512.png`).
  - Downscaled the 6 remaining `1024×1024` `el101_*` scrim & normal maps to `512×512` (with exact unit-vector renormalization on all 4 normal maps) and the 4 oversized `1024×1024` solid/port maps (`164339f8...`, `2ff4255c...`, `36272c6c...`, `feb90263...`) to `128×128`.
  - Cut headphone uncompressed texture VRAM from **`~54.5 MB → ~9.7 MB` (`-44.8 MB`)** with zero visible loss at close-up (`diag_04_tapestry_foliage_headphones.png`: `46.69 dB`).

### 3.6 Batch E — Transparent / Transmissive Materials (`8` Materials)

All 7 Cycles `LIGHT_PATH + BSDF_TRANSPARENT + MIX_SHADER` materials were converted to pure glTF-2.0 `Principled BSDF` (`KHR_materials_transmission` + `KHR_materials_ior`), preserving their exact original `Mix Shader` opacity factor in `Alpha` (`0.005` for anti-reflective frame glazing, `0.65` for amber bottle glass, `0.968` for PMMA hood) and setting Blender object ray flag `visible_shadow = False` (1:1 equivalent to Three.js `mesh.castShadow = false`, using zero Cycles shader nodes!). Full original Cycles parameters and Three.js `MeshPhysicalMaterial` recreation specs are stored in [`docs/WEB02C_MATERIAL_MANIFEST.json`](WEB02C_MATERIAL_MANIFEST.json):

| Material | `transmission` | `ior` | `roughness` | `opacity` (`Alpha`) | Recommended Three.js `thickness` | `clearcoat` | `attenuationColor` / `Distance` | `castShadow` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| `Display case \| Optically clear PMMA` | `1.00` | `1.49` | `0.016` | `0.968` | `0.004` | `0.25` | `#f8feff` / `0.50` | `false` |
| `Display case \| Polished clear seams` | `0.87` | `1.49` | `0.039` | `1.000` | `0.006` | `0.35` | `#ddf0f5` / `0.20` | `false` |
| `Forest Guardian \| Anti-reflective glazing` | `1.00` | `1.46` | `0.310` | `0.005`* | `0.002` | `0.15` | `#e5e7e0` / `0.40` | `false` |
| `Shelf bottle \| Honey brown glass` | `1.00` | `1.46` | `0.110` | `0.650` | `0.008` | `0.40` | `#884311` / `0.04` | `false` |
| `Shelf bottle \| Amber liquid tint` | `0.28` | `1.50` | `0.250` | `1.000` | `0.025` | `0.00` | `#4b1f05` / `0.03` | `false` |
| `TWS \| Clear molded polycarbonate` | `1.00` | `1.49` | `0.095` | `1.000` | `0.003` | `0.30` | `#f2f8ff` / `0.25` | `false` |
| `TWS \| Neutral smoked cap resin` | `1.00` | `1.49` | `0.112` | `1.000` | `0.003` | `0.30` | `#c6dae2` / `0.12` | `false` |
| `TWS \| Transparent stem polymer` | `1.00` | `1.49` | `0.082` | `1.000` | `0.002` | `0.25` | `#e0ebf0` / `0.18` | `false` |

*\*Note on `Forest Guardian | Anti-reflective glazing`: In Three.js, either use a lightweight `opacity: 0.12–0.18, transparent: true, depthWrite: false, roughness: 0.15` specular overlay or `MeshPhysicalMaterial(transmission: 0.95, roughness: 0.18, ior: 1.46, thickness: 0.002)` to avoid an extra full-scene transmission render pass over a nearly invisible picture glass.*

---

## 4. Texture & Memory Budget Analysis

Detailed per-texture records (dimensions, color space, packed size, uncompressed RGBA8 VRAM, and estimated KTX2 profile) are in [`docs/WEB02C_TEXTURE_MANIFEST.json`](WEB02C_TEXTURE_MANIFEST.json).

- **Total Active Textures:** `121` (`0` unused orphans; `21` original preserved textures + `100` WEB02C baked/resized lossless PNGs).
- **Color Spaces Verified:** `sRGB` strictly for all BaseColor and Emissive textures; `Non-Color` (linear) strictly for all ORM (`R=AO, G=Roughness, B=Metallic`) and OpenGL (`+X, +Y, +Z`) tangent-space Normal maps.
- **Secondary Map Right-Sizing:** All hero BaseColor textures remain at full resolution (`2048×1024` for Desktop oak & Cutting mat; `1086×1448` Sukuna artwork; `1933×813` & `1428×992` wallpapers; `1024×1024` car body opaque atlases, wall paint, birch pegboard, Note02), while secondary micro-relief normal/ORM/emissive maps (`desk_cutting_mat_normal`, `desk_oiled_oak_orm/normal`, `wall_mineral_paint_orm/normal`, `pegboard_laminated_birch_orm/normal`, car emissive masks) were cleanly right-sized (`1024×512` / `512×512` / `512×256`), saving **`37.5 MB`** uncompressed VRAM (`196.78 MB → 159.28 MB`) and bringing packed `.blend` texture payload down to **`24.04 MB`** (smaller than WEB02B's `25.62 MB`).
- **Estimated KTX2 GPU VRAM (for WEB02D):** **`32.42 MB`** (no mipmaps) / **`43.23 MB`** (with mipmaps) — well within desktop and mobile WebGL budgets.

---

## 5. Draw-Call & Runtime Instancing Assessment

- **Scene Primitive Reduction:** **`574 → 416` estimated material primitives (`-158` draw calls, `-27.5%`)**, driven by Miniature Car atlasing (`-126`), Trailing Plant intra-vine leaf batching (`-31`), and Desktop duplicate slot cleanup (`-1`).
- **Why `416` Instead of Forcing `< 350` in Blender:** Three remaining multi-primitive groups were deliberately preserved intact for full animation and instancing fidelity:
  1. **Puzzle Cube (`CTRL_PuzzleCube`):** `81` primitives (`27` independent cubies × sticker/body slots) — preserved so Three.js can animate authentic Rubik layer rotations (`81 → ~2` draw calls if instanced/merged at runtime when idle).
  2. **Trailing Plant Crown Leaves (`10` shared mesh instances):** `10` primitives sharing `1` mesh datablock — converts directly to `1` Three.js `InstancedMesh` (`-9` draw calls).
  3. **Miniature Car Wheels (`8` wheel objects across 2 cars):** `16` primitives sharing `4` unique wheel datablocks (`FL/FR` and `RL/RR` per car) — can remain independent for wheel spin or instance per axle (`-8` draw calls).
  - With runtime instancing of just those three groups, browser draw calls drop to **`~320`**, comfortably inside the target range without sacrificing any interactive animation capability.

---

## 6. Visual Validation Results (Honest Comparison vs. WEB02B)

All renders were executed with identical CUDA Cycles settings (`AgX - Medium High Contrast`, `-0.27` EV, OIDN) and compared quantitatively and visually against WEB02B.

### 6.1 Hero Composition (`1920×1080`, 150 Samples, Locked Hero Camera)

- **Validation Render:** [`references/WEB02C-validation-render.png`](../references/WEB02C-validation-render.png)
- **Side-by-Side Comparison:** [`references/WEB02C-comparison.png`](../references/WEB02C-comparison.png)
- **6× Amplified Difference Heatmap:** [`references/WEB02C-difference.png`](../references/WEB02C-difference.png)

| Region | PSNR (dB) | MAE (0–255) | Visual Assessment |
| --- | ---: | ---: | --- |
| **Global Full Frame (`1920×1080`)** | **`48.36`** | **`0.532`** | Visually indistinguishable; at Cycles Monte Carlo noise floor |
| Top-Left (Tapestry / Pegboard / Trailing Plant) | `46.54` | `0.594` | Crisp artwork & birch holes; faint `6×` delta on foliage from removing Cycles `BSDF_TRANSLUCENT` |
| Center (Monitor / Light Bar / Forest Guardian) | `50.37` | `0.409` | Identical wallpaper, brushed aluminum anisotropy, and anti-reflective framed print |
| Right Shelf (Amber Bottle / Helmet / Tapestry) | `47.61` | `0.668` | Identical amber bottle, walnut grain, olive helmet, and Sukuna cloth weave |
| Lower-Left (Laptop / Goku / Yellow Supercar) | `49.70` | `0.482` | Identical laptop finish, Goku hair grade, `#28` decal, clearcoat paint, and rims |
| Lower-Center (Cutting Mat / Keyboard / Cased Car) | `49.99` | `0.409` | Identical 10 mm grid, PBT keycaps, acrylic box clarity, and red Ferrari paint |
| Lower-Right (Desktop Oak / Mouse / TWS Case) | `47.67` | `0.588` | Identical oak wood grain, matte mouse polymer, and clear/smoked TWS case |

### 6.2 Close-Up & Centered Camera Diagnostics (`references/WEB02C-diagnostics/`)

| Diagnostic Render | Focus Area | PSNR (dB) | MAE (0–255) | Verification Notes |
| --- | --- | ---: | ---: | --- |
| [`diag_01_desktop_wall_mat.png`](../references/WEB02C-diagnostics/diag_01_desktop_wall_mat.png) | Desktop oak, monitor stand, cars | `50.37` | `0.340` | Straight oak wood grain, zero baked shadows |
| [`diag_02_yellow_car_closeup.png`](../references/WEB02C-diagnostics/diag_02_yellow_car_closeup.png) | Yellow supercar macro (`77 → 16` prims) | `47.57` | `0.613` | Clearcoat yellow paint, `#28`, carbon wing, gold rims, `Mesh_Hex` grille intact |
| [`diag_03_cased_car_acrylic.png`](../references/WEB02C-diagnostics/diag_03_cased_car_acrylic.png) | Cased red car & PMMA display hood (`81 → 16` prims) | `48.19` | `0.622` | Acrylic edges, seams, reflections, and bright red interior lighting preserved |
| [`diag_04_tapestry_foliage_headphones.png`](../references/WEB02C-diagnostics/diag_04_tapestry_foliage_headphones.png) | Pegboard, drawings, foliage, `512px` headphones | `46.69` | `0.665` | `512×512` headphones indistinguishable; foliage variation preserved cleanly |
| [`diag_05_displays_lamp_deskprops.png`](../references/WEB02C-diagnostics/diag_05_displays_lamp_deskprops.png) | Displays, Goku, cars, Rubik's cube | `50.45` | `0.298` | Original wallpapers untouched; Goku hair pixel-exact |
| [`diag_06_transparent_bottle_frame.png`](../references/WEB02C-diagnostics/diag_06_transparent_bottle_frame.png) | Forest Guardian glazing, amber bottle, shelf, tapestry | `44.76` | `0.903` | Clear frame glass, amber liquid/glass transmission, crisp tapestry weave |
| [`diag_07_centered_camera.png`](../references/WEB02C-diagnostics/diag_07_centered_camera.png) | Centered intro-pan camera (`Camera_Desk_Level_C`) | `47.20` | `0.575` | Full workspace appearance verified from centered view |

### 6.3 Honest Visual Differences & Bugs Caught During Validation

1. **Caught & Fixed Before Approval:**
   - *Blender 5.3 Colorspace Buffer Bug:* Setting `img.colorspace_settings.name` on a freshly baked dirty image before `img.save()` zeroed RGB channels in Blender 5.3. Fixed in `bake_utils.py` with pre-save, post-pack, and disk-reload RGB non-zero assertions.
   - *Goku Out-of-Range UV Tile (`V ∈ [-1.99, -1.01]`):* Caught by the RGB guard; replaced object bake with exact linear pixel-level HSV grading (`S=0.94, V=0.90`) directly on `Image_0`.
   - *Initial Hero Validation Regressions (`28.05 dB` → `48.36 dB`):* First hero heatmap immediately caught (a) lost `Mix Shader` opacity factors on `Forest Guardian` glazing (`0.005`) and `Shelf bottle` (`0.65`), (b) solid Cycles shadows cast by glass after removing `LIGHT_PATH` (fixed cleanly via object `visible_shadow = False` = Three.js `castShadow = false`), and (c) rotated brushed anisotropy on the monitor light bar (fixed by preserving `ShaderNodeTangent(UV_MAP, UV_Brush)`).
   - *`Mesh_Hex` Alpha Source:* Visual inspection of `car_mesh_hex_rgba.png` caught that `hex` stores its honeycomb mask in `hex.Alpha`, not RGB luminance; rebuilt from `hex.Alpha >= 0.5`.
2. **Remaining Expected Differences (Cycles vs. glTF/Web):**
   - **Trailing Plant Backlight Translucency:** Removing Cycles `BSDF_TRANSLUCENT` slightly reduces backlit subsurface glow on top-left leaves (visible only in the `6×` heatmap; `46.54 dB` regional PSNR). Recreate subtly in Three.js via `MeshPhysicalMaterial` (`sheen` / thin-surface transmission or custom backlight shader) if desired.
   - **Tapestry Corner Vignette:** Removing the 4-corner `5%–8%` procedural vignette on `Tapestry | Printed matte cotton` in favor of preserving the untouched `1086×1448` Sukuna artwork directly on `Source Artwork` keeps artwork crisp with negligible perceptual shift (`47.61 dB`).

---

## 7. Deliverables Checklist & Handoff to WEB02D

All required WEB02C deliverables are complete and verified:

- [x] [`blender/WEB02C_Web_Materials.blend`](../blender/WEB02C_Web_Materials.blend)
- [x] [`docs/WEB02C_MATERIAL_REPORT.md`](WEB02C_MATERIAL_REPORT.md)
- [x] [`docs/WEB02C_SCENE_MANIFEST.json`](WEB02C_SCENE_MANIFEST.json)
- [x] [`docs/WEB02C_MATERIAL_MANIFEST.json`](WEB02C_MATERIAL_MANIFEST.json)
- [x] [`docs/WEB02C_TEXTURE_MANIFEST.json`](WEB02C_TEXTURE_MANIFEST.json)
- [x] [`references/WEB02C-validation-render.png`](../references/WEB02C-validation-render.png)
- [x] [`references/WEB02C-comparison.png`](../references/WEB02C-comparison.png)
- [x] [`references/WEB02C-difference.png`](../references/WEB02C-difference.png)
- [x] [`references/WEB02C-diagnostics/`](../references/WEB02C-diagnostics/) (`7` side-by-side WEB02B vs. WEB02C diagnostic comparisons)
- [x] `blender/_exports/web02c_baked_textures/` (`100` lossless intermediate PNG textures, gitignored)

### Deferred to WEB02D / WEB02E (Not Performed in WEB02C)
- Production `.glb` export (excluding `UTILITY_Cycles_Lighting`, enabling `export_attributes=True` for `_PIN_WEIGHT`), Draco/Meshopt geometry compression, and `gltf-transform` KTX2 (`UASTC`/`ETC1S`) + WebP texture encoding (**WEB02D**).
- Three.js scene bootstrap, `PMREMGenerator` golden-hour HDRI/lighting recreation, `MeshPhysicalMaterial` glass/translucency overrides (`castShadow = false`), `InstancedMesh` setup for Crown leaves/Puzzle cube, light bar interactive toggle, and GSAP scroll/camera choreography (**WEB02E+**).
