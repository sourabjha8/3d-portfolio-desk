# WEB01 — Blender-to-Web Technical Audit

- **Target Scene File:** `blender/WEB_Workspace.blend` (copied baseline: `blender/MASTER_Workspace.blend`)
- **Audited Blender Scene:** `R04A | Final Composition Refinement` at **Frame `0`**
- **Approved Hero Camera:** `Camera_R04C_A | Reference Match` (`Lens_R04C_A | Reference Match`)
- **Reference Render:** `references/R05C-hero-preview.png` (`1920 × 1080`)
- **Audit Mode:** Strictly read-only inspection (no scene modifications, no exports, no optimizations applied)
- **File Integrity Verification:** Both `blender/MASTER_Workspace.blend` and `blender/WEB_Workspace.blend` verified unchanged before and after audit (SHA-256: `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D`).
- **Tooling Note:** No Blender MCP server was connected in this session; all measurements were collected directly from `blender/WEB_Workspace.blend` via strictly read-only headless **Blender 5.3.0** (`--background --factory-startup -noaudio`, file version `5.3.31`).

---

## 1. Executive Summary

`WEB_Workspace.blend` is **structurally well-prepared for interactive animation** thanks to an explicit `CTRL_*` root/sub-controller hierarchy, clean metric world scale (`1.0 m`), zero negative scales, and pre-documented display-swap UVs (`03F | Wallpaper source and replacement`). However, **the scene cannot be exported directly to glTF/WebGL as-is** without dedicated optimization, material baking, and Three.js lighting/shader reconstruction.

### Key Findings at a Glance

| Dimension | Current Render-Visible State | Web Readiness Verdict |
| :--- | :--- | :--- |
| **Geometry** | **688,473 evaluated triangles** (`615,449` mesh + `73,024` curve/font), **497,359 evaluated vertices** | **Heavy — requires targeted decimation.** Two tiny miniature cars alone account for **37.7%** (`259,731` tris) of all geometry; pegboard/vines/diary curves add another **29.4%**. |
| **Draw Calls** | **~1,285 primitives** (`1,095` mesh material slots + `190` curve/font objects); minimal instancing (`6` shared mesh datablocks) | **Critical bottleneck — especially for mobile & iGPU.** Must batch static sub-parts inside each `CTRL_*` group and consolidate car materials (`51` slots on each car body). |
| **Hidden Archive Bloat** | **228 hidden meshes** (`157,164` tris), **82 hidden curves** (`22,272` tris), **14 hidden-only textures** (`8.36 MB` packed / `88.51 MB` VRAM), **19 extra cameras** | **Must be excluded at export** (visible/renderable collections only) to avoid wasting ~25–30 MB and 179k tris. |
| **Materials** | **310 render-visible materials**: `228` Direct, `33` Minor Conversion, `35` Texture Baking, `14` Three.js Recreation | **Requires baking + Three.js shader rebuild.** Hero surfaces (`Desk`, `Walls`, `Tapestry`, `Desk Mat`, `Keyboard`, `Laptop`, `Light bar`) rely on procedural Cycles nodes; acrylic/TWS/glass/foliage use `LIGHT_PATH` / `MIX_SHADER` / `BSDF_TRANSLUCENT`. |
| **Lighting & Fidelity** | Cycles GPU (`150` samples, `6` bounces), `AgX - Medium High Contrast` (`-0.27` EV), **6 lights**, plus Cycles ray-visibility gobos (`Window shadow mask`, `Upper gallery soft sun flag`, `visible_shadow=False` on right wall & ceiling) | **Must be reconstructed in Three.js.** Area lights, ray-visibility shadow blockers, and indirect bounce do not transfer via glTF. **Monitor light bar is currently OFF** (`Emission = 0.0`, no Blender light). |
| **Camera** | `Camera_R04C_A | Reference Match`, `26.877 mm`, `HORIZONTAL` sensor (`36 × 24 mm`), `0` shift, `0°` roll, DOF `f/4.0` focused on `Focus_R04C_Monitor_Left_Center` (`1.10861 m` optical depth) | **Directly reproducible in Three.js** (`vfov = 41.284°` at `16:9`), with a responsive horizontal-fit formula required for non-16:9 viewports. |
| **Animation Readiness** | **20 render-visible root `CTRL_*` empties** + **36 sub-controllers**; all major props are cleanly decoupled | **Mostly ready, with specific fixes needed:** bake/strip `173` live armature bones on static figurines (Goku `130` + Astronaut `43`), normalize `68` non-unit/non-uniform scales, sanitize `702` names containing `\|`/`/`/`—`, and account for parent coupling (`CTRL_WallHeadphones` under `CTRL_WallPegboard`, `CTRL_MonitorLightBar` under `CTRL_UltrawideMonitor`). |

---

## 2. Actual Scene Statistics

The `.blend` file contains **4 scenes** (`Previous Hero | Approved`, `Previous Hero | Refined Typography`, `Previous Hero | Typography First`, and the active approved scene **`R04A | Final Composition Refinement`**). All counts below reflect `R04A | Final Composition Refinement` at Frame `0`, distinguishing **render-visible objects** (active view layer, `hide_render=False`, not in excluded/hidden archive collections) from **all objects in the scene** (which includes archived collections `90 Archive | R01 Decluttering`, `94 Archive | R04 Riser and Mecha`, `95 Archive | Original Goku Sculpt`, `02C Monitor Riser`, `10A Black & Gold Mecha`, and `glTF_not_exported`).

### 2.1 Object, Geometry & Scene Totals

| Metric | Render-Visible (`R04A`) | Hidden / Archived (`R04A`) | Total in `R04A` Scene | File-Wide (`bpy.data`) |
| :--- | ---: | ---: | ---: | ---: |
| **Total Objects** | **1,061** | 327 | 1,388 | 1,389 |
| — `MESH` objects | **722** | 228 | 950 | 938 unique datablocks |
| — Unique `MESH` datablocks used | **709** | 228 | 937 | 938 |
| — `CURVE` objects | **188** | 82 | 270 | 270 |
| — `FONT` objects | **2** | 0 | 2 | 2 |
| — `EMPTY` objects | **121** | 16 | 137 | — |
| — `CAMERA` objects | **20** | 0 | 20 | 20 |
| — `LIGHT` objects | **6** | 0 | 6 | 6 |
| — `ARMATURE` objects | **2** (`173` bones) | 1 (`21` bones) | 3 (`194` bones) | 3 |
| **Base Mesh Vertices** (before modifiers) | 403,144 | 119,083 | 522,227 | — |
| **Base Mesh Triangles** (before modifiers) | 507,257 | 157,164 | 664,421 | — |
| **Evaluated Mesh Vertices** (with modifiers) | **456,233** | 119,083 | 575,316 | — |
| **Evaluated Mesh Triangles** (with modifiers) | **615,449** | 157,164 | 772,613 | — |
| **Evaluated `CURVE` + `FONT` Vertices** | **41,126** | 11,776 | 52,902 | — |
| **Evaluated `CURVE` + `FONT` Triangles** | **73,024** | 22,272 | 95,296 | — |
| **Combined Evaluated Vertices (Mesh+Curve+Font)** | **497,359** | 130,859 | 628,218 | — |
| **Combined Evaluated Triangles (Mesh+Curve+Font)** | **688,473** | 179,436 | 867,909 | — |
| **Materials Used** | **310** | 59 | 369 | 369 |
| **Renderable Mesh Primitives (Material-Slot Draw Calls)** | **1,095** | — | — | — |
| **Renderable Curve/Font Primitives (Draw Calls)** | **190** | — | — | — |
| **Estimated Unbatched Draw Calls** | **~1,285** | — | — | — |
| **Light Sources** | **6** | 0 | 6 | 6 |

**Modifier Evaluation Note:** Zero modifiers have viewport-vs-render discrepancies (`show_viewport == show_render` and `levels == render_levels` across all evaluated meshes). Render-visible active modifiers comprise: `WEIGHTED_NORMAL` (223), `BEVEL` (200), `SOLIDIFY` (59), `SUBSURF` (52), and `ARMATURE` (18). Evaluating modifiers adds **+108,192 triangles (+21.3%)** to mesh geometry.

### 2.2 Texture & Image Statistics

The `.blend` file packs **89 file-backed images** plus 1 generated blank note image (`96 × 96`) and 2 Blender viewer buffers (`Render Result`, `Viewer Node`) = **92 total `bpy.data.images`**. All file-backed images are 8-bit sRGB or Non-Color (`is_float = False`).

| Texture Scope | Image Count | Packed Disk Size | Uncompressed GPU VRAM (RGBA8, No Mips) | Uncompressed GPU VRAM (RGBA8, With Mips ×1.333) |
| :--- | ---: | ---: | ---: | ---: |
| **Used by Render-Visible Objects** | **76** | **25.90 MB** | **145.81 MB** | **194.41 MB** |
| **Used ONLY by Hidden/Archived Objects** | 14 | 8.36 MB | 88.51 MB | 118.01 MB |
| **All Scene-Referenced Images** | 90 | 34.26 MB | 234.32 MB | 312.43 MB |
| **Duplicate Texture Waste (in Render-Visible)** | **18 duplicate pairs** | 0.28 MB | **10.75 MB** | **14.33 MB** |

**Resolution Breakdown (76 Render-Visible Images):**

| Resolution | Count | Notable Examples & Notes |
| :--- | ---: | :--- |
| `3072 × 1024` | 1 | `Desk Mat \| 10 mm metric cutting grid.png` (`3.09 MB` PNG, `12.58 MB` VRAM, **NPOT width**) |
| `2048 × 640` | 1 | `Riser \| Honey oak grain.png` (`0.89 MB` PNG, `5.24 MB` VRAM, **NPOT height**; used on pegboard shelves) |
| `1933 × 813` | 1 | `Wallpaper \| Observatory Terrace` (`0.61 MB` JPG, `6.29 MB` VRAM, **NPOT**, ultrawide display) |
| `1428 × 992` | 1 | `Wallpaper \| Night Transit` (`0.65 MB` JPG, `5.67 MB` VRAM, **NPOT**, laptop display) |
| `1086 × 1448` | 1 | `Sukuna · The King \| Original supplied artwork` (`3.69 MB` 32-bit PNG, `6.29 MB` VRAM, **NPOT**) |
| `1220 × 881` | 1 | `Personal drawing \| Sketch 01 (original)` (`1.47 MB` PNG, `4.30 MB` VRAM, **NPOT**) |
| `1024 × 1024` | 17 | Headphones (`el101_*`, 9 PNGs totaling **11.98 MB** packed / **37.75 MB** VRAM!), Goku (`Image_1.001`, `Image_6`), car screens (`screens` + duplicate `screens.001`), headphone ports |
| `900 × 589` | 1 | `Personal drawing \| Sketch 02 (original)` (`0.69 MB` PNG, `2.12 MB` VRAM, **NPOT**) |
| `1024 × 512` | 3 | Goku clothing/body (`Image_3.001`, `Image_7`, `Image_8`) |
| `537 × 718` | 1 | `Wall art \| Forest Guardian` (`0.86 MB` PNG, `1.54 MB` VRAM, **NPOT**) |
| `1024 × 320` | 1 | `Riser \| Satin oak roughness.png` (`0.14 MB` PNG, `1.31 MB` VRAM, **NPOT**) |
| `512 × 512` | 13 | Goku parts (`Image_0`..`Image_11`), car plates & tire treads (duplicated `.001`) |
| `1024 × 128` | 4 | Car tire sidewalls (`side`, `side_normal` + `.001` duplicates) |
| `256 × 256` | 27 | Car interior/carbon/leather/rubber/plastic/trim (12 duplicated `.001`/`.002` pairs) + `Image_12` |
| `96 × 96` & `64 × 64` | 3 | `Blank natural note` (generated) + 2 tiny headphone detail textures |

> **Hidden-Only Texture Alert:** Four `2048 × 2048` cap textures (`fa801_*`, **67.1 MB VRAM**), three `1024 × 1024` Mecha RONIN textures (**12.6 MB VRAM**), and three archived wall prints (`Red Transit`, `Scarlet Explorer`, `Space Courier`) are only used by hidden/archived collections. Excluding them cuts raw VRAM by **37.8%** immediately.

### 2.3 Estimated glTF/GLB Export Size *(Estimates Only — No Export Performed)*

Because no GLB export was executed during this audit, the following figures are **analytical estimates** based on actual evaluated vertex/triangle counts (`497,359` verts × `1.3–1.6×` UV/normal split factor × `32–40 B/vert` + index buffers) and exact packed image byte lengths (`25.90 MB` render-visible, `34.26 MB` file-wide):

| Export Scenario | Geometry (Est.) | Textures (Est.) | Total GLB Size (Est.) | Notes |
| :--- | ---: | ---: | ---: | :--- |
| **Unfiltered Scene (All `R04A`, Raw GLB)** | 32 – 50 MB | 34.3 MB | **~66 – 85 MB** | Unacceptable for web; includes hidden archives & uncompressed meshes. |
| **Render-Visible Only (Unoptimized, Raw GLB)** | 24.8 – 40.1 MB | 25.9 MB | **~51 – 66 MB** | Unacceptable for web; unbaked procedural materials will also look wrong. |
| **Render-Visible + Draco + WebP (No Decimation)** | 3.0 – 8.0 MB | 9.0 – 13.0 MB | **~12 – 21 MB** | Still heavy for mobile initial load; high GPU vertex/draw-call cost remains. |
| **Target Optimized Pipeline** *(Decimated to ~150–220k tris + Baked Procedural Maps + Deduplicated/Resized KTX2/WebP + Draco/Meshopt)* | **1.5 – 3.5 MB** | **4.5 – 8.5 MB** | **~6 – 12 MB** *(split hero + lazy/streaming textures)* | Recommended production target for smooth desktop, iGPU, and mobile loading. |

---

## 3. Asset Complexity Breakdown

### 3.1 Top 10 Heaviest Logical Assets (Render-Visible, Grouped by Collection/Asset Unit)

Combined render-visible total: **688,473 triangles** / **497,359 vertices**.

| Rank | Logical Asset (Collection / Controller) | Meshes / Curves / Fonts | Eval Triangles | % of Scene | Eval Vertices | Primary Complexity Driver |
| ---: | :--- | :---: | ---: | ---: | ---: | :--- |
| **1** | **Yellow Wedge Supercar** (`10B` / `CTRL_YellowSportsCar`) | 8 / 0 / 0 | **130,610** | **18.97%** | 118,780 | Automotive-grade body (`85,586` tris, **51 material slots**) + 4 wheels (`43,348` tris, `10` slots each) for a `16.8 cm` desk toy. |
| **2** | **Red Cased Sports Car** (`10E` / `CTRL_CasedSportsCar`) | 6 / 0 / 0 | **129,121** | **18.75%** | 117,404 | Duplicate automotive-grade car (`86,333` tris body, **51 slots** + `41,272` tris wheels) sitting *inside* an acrylic case. |
| **3** | **Trailing Plant** (`11C` / `CTRL_TrailingPlant` under Pegboard) | 52 / 96 / 0 | **68,320** | **9.92%** | 35,992 | 52 individual leaf meshes (`45,760` tris) + 96 high-res `res_u=12` vine/petiole curves (`22,560` tris). |
| **4** | **Pegboard, Hooks & Storage** (`11A` / `CTRL_WallPegboard` base) | 21 / 0 / 0 | **54,096** | **7.86%** | 26,036 | `Pegboard \| Drilled through-hole birch board` alone is **`51,360` tris** of modeled physical holes! |
| **5** | **Sukuna Tapestry** (`28` / `CTRL_Tapestry`) | 3 / 0 / 0 | **42,308** | **6.15%** | 21,160 | Dense cloth simulation mesh (`20,700` base tris) doubled to `42,220` tris by live `SOLIDIFY` (`1.2 mm`). |
| **6** | **Diary & Pen** (`06D` / `CTRL_DeskDiary` + `CTRL_DiaryPen`) | 13 / 24 / 0 | **42,150** | **6.12%** | 21,347 | `Notebook \| Continuous spiral binding` curve alone is **`19,776` tris**; cover/pages/endpapers add `13,810` tris. |
| **7** | **Pegboard Shelves & Accessories** (`16` / under `CTRL_WallPegboard`) | 69 / 9 / 2 | **37,822** | **5.49%** | 24,352 | `Stationery holder \| Woven black diamond mesh` curve is **`16,048` tris**; Astronaut (`4,478` tris + `43`-bone rig), succulent, shelves, mini lamp. |
| **8** | **Mechanical Keyboard** (`05A` / `CTRL_MechanicalKeyboard`) | 103 / 0 / 0 | **28,596** | **4.15%** | 20,694 | **103 separate mesh objects** (every keycap is its own uninstanced beveled mesh = 100+ draw calls!). |
| **9** | **Goku Collectible** (`21` / `CTRL_GokuCollectible`) | 19 / 0 / 0 | **23,877** | **3.47%** | 15,318 | 19 separate skinned meshes bound to a **130-bone Mixamo armature** + 35+ leftover Sketchfab/FBX empty nodes. |
| **10** | **Transparent TWS Earbuds** (`06A` / `CTRL_TWSChargingCase`) | 50 / 6 / 0 | **18,416** | **2.67%** | 9,444 | `56` tiny parts (`6.5 cm` wide case) with heavy `BEVEL` modifiers (`Recessed charging tray` alone = `4,428` tris) + 3 transmissive glass/polycarbonate shaders. |

*Top 10 cumulative share:* **575,316 triangles (83.56% of the entire render-visible scene)**.

*(Note: When rolled up strictly by top-level parent `CTRL_*` root, `CTRL_WallPegboard` encompasses `11A`, `11C`, `16`, `07A Headphones`, and `11A1 Drawings`, totaling **178,646 tris / 25.95%** across `293` renderable geometry objects. Just outside the top 10 are `03A Aluminum Laptop` at `18,348` tris / `99` meshes, `11E Shelving & Decor` at `17,408` tris / `86` objects, `07A Wall Headphones` at `15,804` tris / `34` objects, and `10H 3x3 Puzzle Cube` at `15,228` tris / `81` meshes.)*

### 3.2 Top 10 Heaviest Individual Objects (Meshes & Curves)

| Rank | Object Name | Type | Eval Triangles | % of Scene | Modifiers / Cause |
| ---: | :--- | :---: | ---: | ---: | :--- |
| 1 | `Cased sports car \| Body` | MESH | 86,333 | 12.54% | High-poly CAD/automotive import, 51 material slots |
| 2 | `Yellow supercar \| Body` | MESH | 85,586 | 12.43% | High-poly CAD/automotive import, 51 material slots |
| 3 | `Pegboard \| Drilled through-hole birch board` | MESH | 51,360 | 7.46% | Hundreds of boolean/modeled circular perforations |
| 4 | `Tapestry \| Sukuna — The King` | MESH | 42,220 | 6.13% | `SOLIDIFY` (`1.2 mm`) doubling dense 20.7k-tri cloth grid |
| 5 | `Notebook \| Continuous spiral binding` | CURVE | 19,776 | 2.87% | High-detail continuous wire helix curve |
| 6 | `Stationery holder \| Woven black diamond mesh` | CURVE | 16,048 | 2.33% | Modeled woven wire mesh curve |
| 7 | `Yellow supercar \| Wheel_RL` *(+ RR, FL, FR each ~10.8k)* | MESH | 10,839 | 1.57% | 4 wheels × ~10,837 tris = `43,348` tris total |
| 8 | `Cased sports car \| Wheel_RL` *(+ RR, FL, FR each ~10.3k)* | MESH | 10,320 | 1.50% | 4 wheels × ~10,318 tris = `41,272` tris total |
| 9 | `Goku \| Torn orange trousers` | MESH | 6,684 | 0.97% | Dense sculpt mesh with live `ARMATURE` modifier |
| 10 | `Astronaut miniature \| Imported pressure suit` | MESH | 4,478 | 0.65% | Tiny `7 cm` shelf prop with live 43-bone `ARMATURE` |

---

## 4. Material Compatibility

All **310 render-visible materials** in `R04A | Final Composition Refinement` were inspected node-by-node (the remaining `59` materials belong exclusively to hidden/archived collections).

### 4.1 Category Distribution (310 Render-Visible Materials)

| Compatibility Category | Count | Share | Transfer Behavior |
| :--- | ---: | ---: | :--- |
| **1. Directly compatible with glTF** | **228** | 73.5% | Standard `Principled BSDF` with constant parameters or direct `TEX_IMAGE` + `NORMAL_MAP` links. Exports cleanly to `MeshStandardMaterial`. |
| **2. Requiring minor conversion** | **33** | 10.6% | Uses `KHR_materials_clearcoat`, `KHR_materials_emissive_strength`, `Anisotropic`, `HUE_SAT`, `MIX_RGB` color tint, or `MATH` alpha thresholding. Needs lightweight node simplification, tint baking, or `MeshPhysicalMaterial` verification. |
| **3. Requiring texture baking** | **35** | 11.3% | Relies on Cycles procedural graphs (`TEX_NOISE`, `VALTORGB`, `MAP_RANGE`, `BUMP`, `NEW_GEOMETRY`, `Object`/`Generated` coords, `TANGENT`, or heavy UV math). **Will silently fail or turn flat gray in glTF unless baked to PBR textures (BaseColor / Roughness / Normal / Emissive).** |
| **4. Requiring recreation in Three.js** | **14** | 4.5% | Uses `LIGHT_PATH` + `BSDF_TRANSPARENT` + `MIX_SHADER` architectural glass/polycarbonate (`7`), transmissive liquid (`1`), `BSDF_TRANSLUCENT` foliage (`5`), or Cycles UV shadow-gobo shaders (`1`). Must be authored/configured directly in Three.js. |

### 4.2 Major Asset Material Compatibility Table

| Asset | Key Material(s) | Inspected Node Structure | Category | Required Action for Three.js / glTF |
| :--- | :--- | :--- | :--- | :--- |
| **Wooden Desk & U-Frames** | `Desk \| Natural oiled oak` (`Desktop slab`)<br>`Desk frame \| Matte black powder-coated steel` (`6` frame parts) | **100% procedural:** `TEX_COORD(Object)` → `VECT_MATH` → 2× `TEX_NOISE` → `MIX_RGB` → `VALTORGB` (BaseColor), `MAP_RANGE` (Roughness), `BUMP` (Normal), `Coat=0.09`. Steel uses `NEW_GEOMETRY` + `TEX_NOISE` + `BUMP` + `MAP_RANGE`. | **Requiring texture baking** | Bake high-res tileable or UV-unwrapped `BaseColor`, `Roughness`, and `Normal` maps (`2048×1024` for desktop; `512×512` tileable for steel frame). Preserve subtle `clearcoat: 0.09`. |
| **Ultrawide Monitor** | `Display \| Ultrawide Monitor Content`<br>`Monitor \| Matte black polycarbonate`<br>`Monitor \| Satin black bezel`<br>`Monitor \| Casing seams...`, `Hardware \| Satin-black...` | Display: `UVMAP(UV_Display)` → `TEX_IMAGE(Observatory Terrace)` → `Emission Color`, `Emission Strength=1.135`, `Coat=0.115`, dark base. Shell: `Object` coords → `TEX_NOISE` → `MAP_RANGE` (Roughness). Bezel: `Coat=0.12`. | Display & Bezel: **Minor conversion**<br>Shell: **Texture baking**<br>Seams/Stand: **Directly compatible** | Display is already glTF-ready per `03F` note (`emissiveMap` on `TEXCOORD_0`, `SRGBColorSpace`, `flipY=false`). Convert shell roughness noise to a flat roughness scalar or tiny tileable map. Verify `toneMapped` / `emissiveIntensity` calibration under Three.js `AgXToneMapping`. |
| **Monitor Light Bar** | `Light bar \| Brushed warm aluminum`<br>`Light bar \| Frosted warm-neutral lens` | Aluminum: `Generated` coords + `TANGENT` + 2× `TEX_NOISE` + `MAP_RANGE` + `Anisotropic=0.47`, `Coat=0.09`. Diffuser lens: `Principled BSDF`, `Coat=0.14`, **`Emission Strength=0.0`** (currently OFF). | Aluminum: **Texture baking**<br>Diffuser lens: **Minor conversion** (+ Three.js animation setup) | Bake brushed aluminum roughness/normal map (or use `MeshPhysicalMaterial` `anisotropy: 0.47`). Add emissive color/intensity control on `Light bar \| Frosted warm-neutral lens` in Three.js for animated illumination. |
| **Aluminum Laptop** | `Display \| Laptop Content`<br>`Laptop \| Bead-blasted graphite aluminum`<br>`Laptop \| Low-profile charcoal keycaps`<br>`Laptop \| Black glass bezel...`, `Satin glass trackpad`, `Webcam optical glass`<br>`Laptop \| Machined aluminum edge`, `Pale key legends`, `Rubber feet` | Display: `UVMAP(UV_LaptopDisplay)` → `TEX_IMAGE(Night Transit)` → `Emission Color`, `Emission Strength=0.665`, `Coat=0.105`. Aluminum & keycaps: `Object` coords → `TEX_NOISE` → `BUMP`. Glass/trackpad/webcam: `Coat=0.13–0.27`. | Aluminum & Keycaps: **Texture baking**<br>Display/Bezel/Trackpad/Webcam: **Minor conversion**<br>Edge/Legends/Feet: **Directly compatible** | Bake fine bead-blast micro-bump into a small `512×512` tileable normal map (shared across aluminum/keycaps) or drop micro-bump at viewing distance and tune scalar roughness. Swap/control laptop display via `emissiveMap` (`SRGBColorSpace`, `flipY=false`). |
| **Sukuna Tapestry** | `Tapestry \| Printed matte cotton`<br>`Tapestry \| Cotton edge binding`<br>`Tapestry \| Concealed pin steel` | Printed cotton: `UVMAP(Source Artwork)` → `TEX_IMAGE(Sukuna 1086×1448)` + `UVMAP(Cloth Layout)` → **33× `MATH` + 5× `VECT_MATH` + 4× `MAP_RANGE` + `SEPXYZ` + `MIX_RGB` + `BUMP`** procedural woven-cotton thread shader + `Sheen=0.17`. | Cotton body: **Texture baking**<br>Binding & Pins: **Directly compatible** | Bake procedural cotton weave/tint onto `BaseColor`, `Roughness`, and `Normal` maps (or keep clean artwork on `TEXCOORD_0` and pair with a small tileable cotton weave normal/roughness map to preserve artwork sharpness!). Add `sheen: 0.17` on `MeshPhysicalMaterial`. |
| **Goku Figurine** | `Mat_0`..`Mat_12`, `RootNode`, `RootNode0`<br>`material.001` (hair)<br>`Goku \| Black round display base`, `Satin charcoal base edge` | 15 materials are simple `TEX_IMAGE` → `Principled BSDF` (`Roughness=0.66–0.95`). Hair (`material.001`) inserts a **`HUE_SAT`** node (`Refinement \| Texture color response`). Base uses `Coat=0.10–0.12`. | Body/Clothes/Face/Boots: **Directly compatible**<br>Hair & Base: **Minor conversion** | **Bake `HUE_SAT` into `Image_0`** (otherwise glTF drops the color grade and hair tint shifts). Consider atlasing Goku's 13 separate textures into 1–2 `1024×1024` atlases to collapse 19 draw calls into 1–2! |
| **Astronaut Figurine** | `Astronaut \| Warm white painted pressure suit`, `Polished gold visor`, `Safety orange trim`, `Elastomer fitting...` | Flat `Principled BSDF` scalars only. | **Directly compatible** | Exports cleanly as-is. Requires PMREM environment map in Three.js for the mirrored gold visor reflections. |
| **Miniature Cars (3 Cars)** | `Yellow supercar \| *` (**51** body + wheel mats)<br>`Cased sports car \| *` (**51** body + wheel mats)<br>`Vintage racer \| *` (paint, accent, etc.) | Majority are direct `Principled BSDF` or `TEX_IMAGE` + `NORMAL_MAP`. Exceptions: `Mesh_Hex` (both supercars) uses **`MATH(LESS_THAN)` + `MATH(SUBTRACT)`** to invert/threshold alpha; `Carbon` & car paints use `Coat=0.42–1.0`; `Glass`/`Lens` use scalar `Alpha=0.16–0.62`. | Most slots: **Directly compatible**<br>`Mesh_Hex`, `Carbon`, car paints: **Minor conversion** | Pre-invert `hex` alpha texture and switch to `ALPHA_CLIP`/`MASK` (glTF drops `MATH` nodes). Deduplicate the 18 identical `.001`/`.002` texture pairs shared between the yellow and red supercars. Aggressively merge/atlas the 51 material slots per car! |
| **Acrylic Display Case** | `Display case \| Optically clear PMMA`<br>`Display case \| Polished clear seams`<br>`Display case \| Bevelled plinth`, `Flocked insert` | PMMA (`Transmission=1.0`, `IOR=1.49`, `Roughness=0.016`) & Seams (`Transmission=0.87`) both use **`LIGHT_PATH` + `BSDF_TRANSPARENT` + `MIX_SHADER`** so Cycles casts minimal shadow while showing crisp glass reflections. | PMMA & Seams: **Recreation in Three.js**<br>Plinth & Insert: **Directly compatible** | Rebuild in Three.js as `MeshPhysicalMaterial({ transmission: 0.96, ior: 1.49, roughness: 0.02, thickness: 0.004, transparent: false })` with `castShadow = false` (or lightweight specular-alpha glass on mobile/iGPU to avoid expensive multi-pass transmission rendering). |
| **Mechanical Keyboard** | `Keyboard \| Deep-violet PBT`, `Lavender PBT`, `Warm off-white PBT`<br>`Keyboard \| Satin violet chassis`<br>Switches/plate/stabilizers | All 3 PBT keycap shaders use `Object` coords → `TEX_NOISE` → `BUMP` for matte PBT micro-texture. Chassis uses `Coat=0.10`. | Keycaps (3): **Texture baking**<br>Chassis: **Minor conversion**<br>Internals: **Directly compatible** | Replace procedural PBT bump with a single shared `256×256` tileable micro-grain normal map (or flat `roughness: 0.62` at hero distance). |
| **Over-Ear Headphones** | `Over-ear \| Matte polycarbonate`, `Protein leather`, `Brushed aluminium slider`<br>`Over-ear \| Fabric scrim L/R`, `Button rubber`, `Nickel-plated steel`, `Status LED`, etc. | Uses `1024×1024` `el101_*` PNGs + `NORMAL_MAP`. Three main shaders insert **`MIX_RGB(MULTIPLY)`** over `TEX_IMAGE`; brushed aluminium slider also uses `Anisotropic=0.25`. | Main 3 materials: **Minor conversion**<br>Scrims/Hardware/LED: **Directly compatible** | Bake the `MIX_RGB(MULTIPLY)` tint directly into baseColor textures (guarantees exact color match across glTF importers). Downscale `1024×1024` PNG normal maps (`el101_*`, currently `11.98 MB` packed!) to `512×512` KTX2/WebP — headphones sit on the far-left pegboard. |
| **Walls, Ceiling & Floor** | `Wall \| Warm neutral mineral paint` (main wall, right return, ceiling)<br>`Room \| Matte unfinished floor` | Wall: **100% procedural** (`2× NEW_GEOMETRY` + `3× TEX_NOISE` + `2× BUMP` + `VALTORGB` + `MAP_RANGE`). Floor: flat `Principled BSDF` (`Roughness=0.78`). | Walls & Ceiling: **Texture baking**<br>Floor: **Directly compatible** | Bake a seamless `1024×1024` tileable warm mineral-plaster `BaseColor` + `Roughness` + `Normal` map set (with proper UV scaling on the `2.9718 m` wall and right return) so the hero typography area preserves its subtle plaster texture without stretching. |
| **Other Notable Assets** | `Desk lamp` (`Phase 2 \| Lamp diffuser glow`)<br>`TWS` clear case/lid/stems (3 mats)<br>`Trailing plant` leaves (5 mats) & vines<br>`Pegboard` birch + `Riser \| Honey oak` shelves + `Desk Mat`<br>`Forest Guardian` glazing & print<br>`Shelf bottle` amber glass & liquid<br>`Lighting \| Feathered neutral density` | Lamp diffuser: procedural `Generated` radial gradient driving Emission Color/Strength. TWS/Bottle/Frame glazing: `LIGHT_PATH` + `BSDF_TRANSPARENT` + `MIX_SHADER` + `Transmission=1.0`. Plant leaves: procedural `TEX_NOISE` + `BSDF_TRANSLUCENT` + `MIX_SHADER`. Desk mat & Riser oak: `TEX_IMAGE` mixed with procedural `TEX_NOISE` + `BUMP`. | Lamp diffuser, Desk mat, Pegboard, Riser oak, Vines: **Texture baking**<br>TWS glass, Bottle glass, Glazing, Plant leaves, Sun flag: **Recreation in Three.js**<br>Forest Guardian print (`HUE_SAT`): **Minor conversion** | Bake radial glow gradient texture (`256×256`) for lamp diffuser; bake procedural wood/mat/paper textures; rebuild glass/polycarbonate shaders in Three.js (`MeshPhysicalMaterial`); bake leaf albedo/normal + recreate backlit foliage translucency in Three.js; replace `Feathered neutral density` flag with Three.js lighting/shadow cookie. |

---

## 5. Lighting and Visual Fidelity

### 5.1 Current Cycles Render & Color Management Configuration

| Setting | Actual Value in `WEB_Workspace.blend` | Three.js Equivalent / Notes |
| :--- | :--- | :--- |
| **Render Engine** | `CYCLES` (GPU, `150` samples, adaptive `0.015`, `OPENIMAGEDENOISE`) | Real-time rasterization (`WebGLRenderer`) — requires analytical lights + PMREM IBL + shadow maps + SSAO/N8AO. |
| **Bounce Depth** | `max_bounces=13` (`diffuse=6`, `glossy=6`, `transmission=8`, `transparent=9`, `volume=1`, indirect clamp `5.5`) | Real-time WebGL has **0 automatic diffuse bounces**; indirect warmth must be recreated via PMREM environment map + hemisphere/fill lights (NOT by baking movable-object shadows!). |
| **Color Management** | `sRGB` display, **`AgX`** view transform, look **`AgX - Medium High Contrast`**, exposure **`-0.27`**, gamma `1.0` | Set `renderer.outputColorSpace = THREE.SRGBColorSpace`, `renderer.toneMapping = THREE.AgXToneMapping`, and start `renderer.toneMappingExposure = Math.pow(2, -0.27) ≈ 0.829` (note: Three.js `AgXToneMapping` approximates AgX Base, so a subtle contrast curve / LUT in postprocessing may be needed to match `Medium High Contrast`). |
| **Compositor** | `use_nodes = True`, **no compositor node group attached (`None`)** | No Blender compositor effects to port (bloom/glare/vignette are not applied in Blender). |
| **World Shader** | `Phase 2 \| Ambient skylight`: Solid `Background` RGB `(0.42, 0.462, 0.515)` (cool slate-blue sky), `Strength = 0.103`, **no HDRI** | Easily replaced by a cool-sky/warm-bounce procedural `RoomEnvironment` or custom studio/golden-hour HDRI (`.exr`/`.hdr`) prefiltered with `PMREMGenerator` to supply both cool fill and realistic specular reflections. |

### 5.2 Exact Light Sources & Ray-Visibility Gobos

| Object Name | Type | Position (Blender World `m`) | Rotation (Blender XYZ `°`) | Color (Linear RGB) | Energy / Size / Spread | Cycles Visibility / Parent | glTF Transfer |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`Golden-hour sun`** | `SUN` | `(2.24, -1.83, 2.80)` | `(65.17, 0.0, 19.97)` | `(1.000, 0.595, 0.352)` | `18.0`, angular `0.33°`, shadows ON | Root, `cam=False` | Partial (`KHR_lights_punctual` directional, needs intensity + shadow-frustum tuning) |
| **`Warm window bounce`** | `AREA` (`DISK`) | `(1.28, -0.52, 1.66)` | `(56.77, 0.0, 68.82)` | `(1.000, 0.700, 0.500)` | `18.2 W`, `Ø 0.88 m`, spread `99°`, shadows ON | Root, `cam=False` | **Not supported in glTF** — recreate in Three.js |
| **`Soft ambient fill`** | `AREA` (`DISK`) | `(-0.76, -1.16, 1.30)` | `(77.75, 0.0, -29.74)` | `(1.000, 0.925, 0.860)` | `8.1 W`, `Ø 1.62 m`, spread `180°`, shadows ON | Root, `cam=False` | **Not supported in glTF** — recreate in Three.js |
| **`Desk lamp practical`** | `AREA` (`DISK`) | `(0.603, 0.043, 1.183)` | `(0.0, 0.0, 0.0)` (straight down) | `(1.000, 0.411, 0.125)` | `7.15 W`, `Ø 0.183 m`, spread `89°`, shadows ON | Parent: `CTRL_DeskLamp` | **Not supported in glTF** — recreate as `SpotLight` / `RectAreaLight` parented to `CTRL_DeskLamp` |
| **`Desk-level reflected daylight`** | `AREA` (`RECT`) | `(0.883, -0.634, 0.892)` | `(84.11, 0.0, 67.43)` | `(1.000, 0.760, 0.560)` | `3.65 W`, `0.64 × 0.14 m`, spread `104°`, shadows ON | Root, `cam=False` | **Not supported in glTF** — recreate in Three.js |
| **`Pegboard miniature lamp \| Warm practical`** | `POINT` | `(-0.829, 0.140, 1.077)` | `(0.0, 0.0, 0.0)` | `(1.000, 0.520, 0.235)` | `0.22 W`, soft radius `0.02 m`, shadows ON | Parent: `CTRL_PegboardMiniLamp` | Partial (`KHR_lights_punctual` point light, needs Three.js decay/intensity calibration) |
| **`Window shadow mask`** *(Gobo Mesh)* | `MESH` (`80` tris) | `(-0.152, 0.0, 0.0)` *(BBox at `Y = -2.04 m`, `8.70 × 8.68 m`)* | `(0, 0, 0)` | No material | Casts crisp architectural window-mullion shadow pattern on back wall | **`cam=False, dif=False, glo=False, tr=False, sh=True`** | **Incompatible!** Would render as giant opaque wall if exported normally |
| **`Lighting \| Upper gallery soft sun flag`** *(Gobo Mesh)* | `MESH` (`2` tris) | `(0.063, 0.104, 1.627)` | `(0, 0, 0)` | `Feathered neutral density` | Softly feathers/attenuates sun on upper blank wall behind website typography | **`cam=False, dif=True, glo=False, tr=False, sh=True`** | **Incompatible!** Cycles UV-gradient `MixShader(Transparent, Diffuse)` |
| **`Room \| Right return wall` & `Room \| Ceiling slab`** | `MESH` | Room enclosure | `(0, 0, 0)` | `Wall \| Warm neutral mineral paint` | Lets exterior sun & window bounce pass cleanly into the room | **`visible_shadow = False`** | **Incompatible!** Must set `castShadow = false, receiveShadow = true` in Three.js |

### 5.3 Visual Fidelity Features Compatibility Table

| Visual Feature | Current Blender Implementation | Transfers via glTF? | Three.js Recreation Strategy |
| :--- | :--- | :---: | :--- |
| **Sunlight & Window Shadows** | `Golden-hour sun` (`0.33°` crisp angle) + invisible `Window shadow mask` + `Upper gallery soft sun flag` + `Right return wall`/`Ceiling` `visible_shadow=False` | **No** (ray visibility & feathered shader lost) | Primary `DirectionalLight` (`castShadow=true`, tight frustum around desk/wall, `2048×2048` `PCFSoftShadowMap` or `VSM`). Keep `Window shadow mask` as a shadow-only mesh (`material.colorWrite=false, depthWrite=false, castShadow=true`, `receiveShadow=false`) OR project a high-res soft-feathered window+typography-flag **light cookie** directly onto the directional sun (eliminating shadow-map aliasing on the gobo and preserving the feathered neutral-density gradient!). Set `castShadow=false` on right return wall & ceiling. |
| **Ambient & Indirect Lighting** | `Phase 2 \| Ambient skylight` (`0.103`) + 6-bounce Cycles GI (`Warm window bounce` + `Soft ambient fill` + `Desk-level reflected daylight`) | **No** | Use a **custom warm/cool HDRI environment map** (captured directly as an equirectangular 360° probe from inside the *empty* room shell in Cycles—no movable objects!) fed into `PMREMGenerator` for `scene.environment`, paired with a soft `HemisphereLight` (cool sky `#6b7683` / warm oak ground `#8a6142`). Provides authentic golden-hour bounce and reflections while remaining 100% valid when objects disperse! |
| **Area Lights (3 Fill/Bounce)** | `Warm window bounce`, `Soft ambient fill`, `Desk-level reflected daylight` | **No** | Recreate key warm bounce as a shadowless or soft-shadow `SpotLight` (wide penumbra) or `RectAreaLight` (via `RectAreaLightUniformsLib` — note `RectAreaLight` does not cast shadows in Three.js and adds shader cost, so 1–2 wide soft `SpotLight`/`DirectionalLight` fills + custom room IBL is faster and works uniformly on mobile/iGPU). |
| **Monitor Light Bar** | **Currently OFF** (`Light bar \| Frosted warm-neutral lens` has `Emission=0.0`, no light object) | **N/A** (not active yet) | Add a downward-aimed `SpotLight` (or `RectAreaLight` on high tier) parented to `CTRL_MonitorLightBar`, synchronized via GSAP with `emissive` / `emissiveIntensity` on `Light bar \| Frosted warm-neutral lens` so it illuminates the keyboard/desk dynamically on scroll or load. |
| **Desk Lamp** | `Desk lamp practical` (`AREA` `DISK`, `7.15 W`, `89°`, warm orange) + `Desk lamp underside` (`Phase 2 \| Lamp diffuser glow` radial gradient) | **No** | Bake radial diffuser glow into a `256×256` emissive texture on `Desk lamp underside` + parent a warm `SpotLight` (`angle ≈ 44.5°` half-angle, soft `penumbra ≈ 0.65`, shadow-casting on desktop tier) to `CTRL_DeskLamp` so the warm pool moves with the lamp during dispersal! |
| **Pegboard Mini Lamp** | `Pegboard miniature lamp \| Warm practical` (`POINT`, `0.22 W`) + `Miniature lamp \| Warm opal diffuser` (`Emission=2.0`) | Partial | Keep emissive diffuser + lightweight shadowless `PointLight` (`distance ≈ 0.35 m`, `decay: 2`) parented to `CTRL_PegboardMiniLamp`. |
| **Material Reflections** | Cycles 6-bounce glossy raytracing on monitor glass, desk oil coat, aluminum laptop/light bar, acrylic case, gold visor, cars | **No** | Driven by the prefiltered **PMREM environment map** (`scene.environment`) + `envMapIntensity` tuned per material (higher on metallic/clearcoat assets, lower on matte walls/tapestry). |
| **Contact Shadows** | Path-traced global illumination + micro-occlusion under keyboard, cars, Goku, monitor base, pegboard standoffs | **No** (and **must NOT bake permanent shadows from movable objects into desk/wall!**) | Use **tight directional shadow frustum** (high texel density on desk surface) + real-time screen-space ambient occlusion (**`N8AO`** or `GTAOPass` on desktop/mid-tier) for crisp dynamic contact darkening that updates automatically as objects lift off the desk and disperse! |
| **Color Management** | `AgX` + `AgX - Medium High Contrast`, Exposure `-0.27` | **No** | `THREE.AgXToneMapping`, `toneMappingExposure ≈ 0.83`, optional lightweight contrast/warmth grade in postprocessing (`EffectComposer` / `postprocessing`) calibrated side-by-side against `references/R05C-hero-preview.png`. |
| **Depth of Field** | Cycles thin-lens DOF (`f/4.0`, 9 blades, focused at `1.10861 m` on `Focus_R04C_Monitor_Left_Center`) | **No** | Optional subtle postprocessing DOF (`postprocessing` `DepthOfFieldEffect` on dedicated-GPU tier, dynamically tracking focus target during camera transitions; disabled on mobile/iGPU for performance). |

### 5.4 Recommended Golden-Hour Dynamic Lighting Strategy (No Static Movable-Object Shadow Baking)

1. **Zero Permanent Contact/Shadow Baking for Movable Props:** Never bake shadows from the keyboard, monitor, laptop, Goku, cars, lamp, or pegboard props into the desk or wall textures—doing so would leave floating "ghost shadows" as soon as Poly.app scroll dispersal begins.
2. **Capture an Empty-Room Golden-Hour IBL Probe:** In a separate temporary Cycles step (later phase), hide all movable `CTRL_*` props and render a single `1024×512` 32-bit `.exr` equirectangular probe from desk-center inside the bare room lit by the approved Cycles rig. This captures the exact warm oak/wall bounce and cool skylight ambience for `scene.environment` **without** baking any movable-object shadows!
3. **Real-Time Hero Shadow Rig (Dynamic):**
   - **Sun Key (`DirectionalLight`):** Exact orientation of `Golden-hour sun`, casting soft dynamic shadows across the desk and wall (`2048×2048` on desktop, `1024×1024` on mobile), using either a shadow-only `Window shadow mask` + feathered `Upper gallery soft sun flag` (via custom depth alpha-dither) OR a projected shadow cookie texture so the iconic diagonal window light bar and typography-area softening remain exact.
   - **Movable Practical Lights:** `SpotLight` parented to `CTRL_DeskLamp`, shadowless `PointLight` parented to `CTRL_PegboardMiniLamp`, and animatable downward `SpotLight` parented to `CTRL_MonitorLightBar`.
   - **Real-Time Contact Occlusion:** Pair tight sun shadow cascades/frustum with **`N8AO`** (half-res on iGPU, full-res on dGPU, off on low-end mobile) so objects feel grounded on the desk at rest and cleanly detach as they float during scroll dispersal.

---

## 6. Camera Compatibility

### 6.1 Exact Approved Hero Camera Parameters (`Camera_R04C_A | Reference Match`)

No constraints, parent transforms, keyframes, or drivers exist on the approved hero camera (`parent = None`, `scale = (1, 1, 1)`).

| Parameter | Exact Blender Value (`R04A`, Frame `0`) | Exact Three.js Equivalent (`+Y` Up glTF Export) |
| :--- | :--- | :--- |
| **Object / Data Name** | `Camera_R04C_A \| Reference Match` / `Lens_R04C_A \| Reference Match` | Export camera node or instantiate `THREE.PerspectiveCamera` |
| **World Position `(m)`** | `(-0.525422, -1.200410, 0.835136)` | `(-0.525422, 0.835136, 1.200410)` |
| **World Rotation (Euler)** | `XYZ: (99.867884°, -0.000001°, -29.776879°)` (`[1.743023, 0.0, -0.519705]` rad) | `YXZ: pitchX = +9.8679°, yawY = -29.7769°, rollZ = 0.0000°` |
| **World Quaternion** | `(w, x, y, z) = (0.622061, 0.739610, -0.196635, -0.165383)` | `(x, y, z, w) = (0.083120, -0.255986, 0.022099, 0.962847)` |
| **Forward Vector (Unit)** | `(0.489276, 0.855125, 0.171377)` | `(0.489276, 0.171377, -0.855125)` |
| **Up Vector (Unit)** | `(-0.085110, -0.148749, 0.985206)` | `(-0.085110, 0.985206, 0.148749)` |
| **Right Vector (Unit)** | `(0.867966, -0.496624, 0.000000)` *(level horizon)* | `(0.867966, 0.000000, 0.496624)` *(level horizon)* |
| **Look-At Point (at `1.119791 m`)** | `(0.022465, -0.242849, 1.027042)` | `(0.022465, 1.027042, 0.242849)` |
| **Focal Length** | `26.877253 mm` (`MILLIMETERS`) | Driven via `fov` below |
| **Sensor Settings** | `sensor_fit = HORIZONTAL`, `sensor_width = 36.0 mm`, `sensor_height = 24.0 mm` | Three.js uses **vertical FOV** by default; must convert from `HORIZONTAL`! |
| **Lens Shift** | `shift_x = 0.0`, `shift_y = 0.0` | `camera.clearViewOffset()` (no off-axis frustum shift required!) |
| **Field of View (at `16:9`)** | **Horizontal FOV: `67.621335°`**<br>**Vertical FOV: `41.284049°`** *(Note: Blender's raw `angle_y = 48.119°` assumes 3:2 sensor `24 mm`, NOT 16:9 render aspect!)* | **`camera.fov = 41.284049`** at `aspect = 1920 / 1080` (`1.777778`) |
| **Clipping Distances** | `clip_start = 0.025 m`, `clip_end = 30.0 m` | `near = 0.05` (or `0.025` if tight close-ups needed), `far = 30.0` *(raising `near` to `0.05 m` doubles depth-buffer precision on mobile while still clearing all foreground objects)* |
| **Depth of Field** | `use_dof = True`, `aperture_fstop = 4.0`, `blades = 9`, `rotation = 0°`, `ratio = 1.0` | Optional postprocessing DOF (`f/4.0` equivalent bokeh scale) |
| **Focus Target & Distance** | `Focus_R04C_Monitor_Left_Center` at `(-0.120, -0.174, 1.025)`<br>Optical-axis depth (`dof.focus_distance`): **`1.108610 m`**<br>Euclidean distance: **`1.119791 m`** | Focus target in Three.js: `(-0.120, 1.025, 0.174)`<br>Use projected depth **`1.108610 m`** for thin-lens DOF focal plane |
| **Render Resolution & Aspect** | `1920 × 1080`, `100%`, pixel aspect `1:1` (`16:9 = 1.777778`), border/crop disabled | Reference baseline `16:9`; responsive handler required for arbitrary browser viewports |

### 6.2 Reproducing Exact Framing in Three.js (Including Responsive Viewports)

1. **Zero-Shift Advantage:** Because `shift_x = 0` and `shift_y = 0` and camera roll is `0°`, `THREE.PerspectiveCamera` matches Blender's projection matrix **pixel-for-pixel** at `16:9` using `fov = 41.284049`, `position = (-0.525422, 0.835136, 1.200410)`, and `quaternion = (0.083120, -0.255986, 0.022099, 0.962847)`.
2. **Matching Blender's `HORIZONTAL` Sensor Fit on Non-16:9 Screens:**
   Because Blender locks `HFOV = 67.621335°`, on narrower viewports (e.g., `16:10` laptops, tablets, portrait mobile) keeping `camera.fov = 41.284°` would crop the Goku figurine on the left and tapestry on the right. To preserve horizontal framing cleanly:
   ```ts
   const APPROVED_HFOV_RAD = THREE.MathUtils.degToRad(67.621335);
   const APPROVED_VFOV_DEG = 41.284049;
   // On landscape screens narrower than 16:9, widen vFOV to preserve horizontal composition;
   // on ultrawide (> 16:9), lock vFOV so upper typography wall and desk foreground aren't cropped:
   camera.fov = aspect < 16 / 9
     ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(APPROVED_HFOV_RAD / 2) / aspect))
     : APPROVED_VFOV_DEG;
   camera.updateProjectionMatrix();
   ```
   *(On very tall portrait mobile screens, clamp `fov` around `58–62°` and pull the camera slightly back along its `-forward` axis to avoid fisheye distortion.)*
3. **Useful Reference Cameras Already in Scene for the Intro Pan:** While the 19 non-active cameras should be excluded from the final production GLB, their transforms are already documented in `WEB_Workspace.blend` and provide ready-made centered destinations for the planned intro transition from bottom-left (`Camera_R04C_A`) toward the center—for example `Camera_Desk_Level_C | Immersive Desk Level` at `(0.001, -1.448, 0.833)` (`35 mm`) or `Camera_Hero_Frame_000_Lower` at `(0.001, -1.554, 1.010)` (`39.41 mm`).

---

## 7. Animation Readiness

### 7.1 Controller Hierarchy Assessment

The scene already follows an exceptionally clean **`CTRL_*` Empty controller convention**: there are **20 render-visible root `CTRL_*` controllers** (`parent = None`) and **36 render-visible sub-controllers** (for articulated lids, hinges, earbuds, headphones fold/swivel, light bar, vines, shelf items, etc.). Crucially, desktop props are **independent root controllers** rather than children of `CTRL_DeskSurface`, which directly supports Poly.app-style independent scroll dispersal without unparenting hacks.

### 7.2 Per-Asset Independent Control Audit

| Target Asset | Controller Node | Parent | Direct Control Ready? | Pivot / Origin Placement | Issues & Caveats |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Ultrawide Monitor** | `CTRL_UltrawideMonitor` | `None` (Root) | **Yes** | Bottom-center of stand base (`off_bottom = 0.03 m`, `off_center = 0.27 m`) | Owns `CTRL_MonitorLightBar` as a child (moving monitor carries light bar; light bar also animates independently). |
| **Monitor Light Bar** | `CTRL_MonitorLightBar` | `CTRL_UltrawideMonitor` | **Yes** | Centered at clamp hinge (`off_center = 0.006 m`) | Currently has **no light object** and **`Emission = 0.0`** on `Light bar diffuser`. Attach Three.js light + emissive animation directly under this node. |
| **Aluminum Laptop** | `CTRL_Laptop` (+ `CTRL_LaptopHinge`) | `None` (Root) | **Yes** | Base center (`off_bottom = 0.032 m`); hinge pivot is cleanly aligned at lid joint | **99 separate mesh objects** (78 individual keycap meshes). Merge static base/keycaps into 1–2 meshes while keeping `CTRL_LaptopHinge` separate if lid animation is desired. |
| **Mechanical Keyboard** | `CTRL_MechanicalKeyboard` | `None` (Root) | **Yes** | Base center (`off_center = 0.035 m`, `off_bottom = 0.027 m`) | **103 separate mesh objects** (every keycap is separate). Merge into 1 mesh under `CTRL_MechanicalKeyboard` unless per-key typing animation is planned. |
| **Wireless Mouse** | `CTRL_Mouse` | `None` (Root) | **Yes** | Base center (`off_center = 0.029 m`, `off_bottom = 0.011 m`) | 12 small parts; clean unit scale (`1, 1, 1`). Ideal candidate for merging into 1–2 meshes under `CTRL_Mouse`. |
| **Goku Figurine** | `CTRL_GokuCollectible` | `None` (Root) | **Partial (Needs Cleanup)** | Bottom center of round base (`off_bottom = 0.000 m`, `off_center = 0.105 m`) | **Critical hierarchy bloat:** Deep 7-level Sketchfab/FBX chain (`CTRL_GokuRigPlacement` scale `0.063` → `Sketchfab_model` → `012f370f...fbx` scale `0.01` → world scale **`0.00063`**) + **130-bone live Mixamo armature** + **35+ empty FBX stub nodes** (`Object_6..38`, `40_Material*`). Bake rest pose, strip armature & dead empties, apply scale, and merge into 1–2 static meshes under `CTRL_GokuCollectible`. |
| **Yellow Supercar** | `CTRL_YellowSportsCar` | `None` (Root) | **Partial (Scale Fix)** | Bottom center (`off_bottom = 0.000 m`, `off_center = 0.022 m`) | **Non-uniform root scale `[1.077, 1.0, 1.0]`** + child `Source fit` non-uniform scale `[0.0265, 0.0344, 0.0379]` + `Side race number 28` scale `[0.011, 0.015, 1.0]`. Non-uniform parent scales cause **shearing** when rotating child objects (like wheels) or applying local rotations in GSAP! Must apply transforms in staging copy. |
| **Red Cased Sports Car** | `CTRL_CasedSportsCar` | `None` (Root) | **Partial (Scale Fix)** | Bottom center (`off_bottom = 0.000 m`, `off_center = 0.018 m`) | Sibling (NOT child) of `CTRL_DisplayCase` — great for independent dispersal, or group in code to move together. Child `Source fit` has non-uniform scale `[0.022, 0.0281, 0.0321]`. Apply transforms + decimate. |
| **Red Vintage Racer** | `CTRL_VintageRacingCar` | `None` (Root) | **Partial (Scale Fix)** | Bottom center (`off_bottom = 0.003 m`, `off_center = 0.024 m`) | **Non-uniform root scale `[1.084, 1.0, 1.098]`** + 27 child meshes with stacked non-uniform world scales (`0.0014`–`0.119`). Apply transforms and merge static body parts. |
| **Acrylic Display Case** | `CTRL_DisplayCase` (+ `CTRL_DisplayCaseCover`) | `None` (Root) | **Yes** | Bottom center (`off_bottom = 0.000 m`) | Clean separation between plinth (`CTRL_DisplayCase`) and removable clear cover (`CTRL_DisplayCaseCover`). |
| **Wall Headphones** | `CTRL_WallHeadphones` (+ 6 slider/fold/swivel sub-CTRls) | **`CTRL_PegboardHeadphoneMount`** → **`CTRL_WallPegboard`** | **Yes (Coupled to Pegboard)** | Top headband hanging hook (`off_center = 0.080 m`, `off_bottom = 0.186 m`) | **Parenting note:** Moving `CTRL_WallPegboard` moves the headphones with it; translating `CTRL_WallHeadphones` independently lifts them cleanly off the pegboard mount. Pivot at headband top is great for gentle pendulum sway; for mid-air 3D tumble during dispersal, offset pivot to center in Three.js. |
| **Desk Lamp** | `CTRL_DeskLamp` | `None` (Root) | **Yes** | Bottom center of base (`off_bottom = 0.028 m`, `off_center = 0.254 m`) | **`Desk lamp practical` light is already parented to `CTRL_DeskLamp`** — ensure the Three.js `SpotLight` preserves this parenting! |
| **Sukuna Tapestry** | `CTRL_Tapestry` | `None` (Root) | **Yes (Static/Shader Cloth)** | Top-center hanging line (`Z = 2.169 m`, `off_center = 0.547 m`) | Pivot at top hanging edge is ideal for gentle wall sway. Has live `SOLIDIFY` (`1.2 mm`) and `Top corner pins` vertex group (which glTF does not export unless converted to vertex color/attribute for a Three.js wind-wave vertex shader!). |
| **TWS Earbuds & Case** | `CTRL_TWSChargingCase` (+ Body, Lid, Left/Right Earbud) | `None` (Root) | **Yes** | Bottom center (`off_bottom = 0.009 m`); lid hinged at `-105°` | Excellent articulation (lid opens/closes, earbuds lift out independently), but `56` tiny parts should be merged per sub-controller (`4` meshes total). |
| **Puzzle Cube, Diary, Pen, Desk Mat, Shelf, Frame** | `CTRL_PuzzleCube`, `CTRL_DeskDiary` (+ Cover), `CTRL_DiaryPen`, `CTRL_DeskMat`, `CTRL_RightWallShelf` (+ Bottle/Helmet/Charm), `CTRL_ForestGuardianFrame` | `None` (Root) | **Yes** *(Watch Frame Scale)* | Cube centered (`off_center = 0.000 m`); Shelf/Diary/Pen/Mat grounded | `CTRL_ForestGuardianFrame` has **non-uniform scale `[1.1, 1.0, 1.1]`**; `CTRL_DeskDiary` still parents **3 hidden archived leather-trim objects**; `CTRL_PuzzleCube` has **81 separate meshes** (`27` cubies + `54` tiles — merge into 1 mesh unless Rubik's rotation is animated!). |
| **Desk Surface & U-Frames** | `CTRL_DeskSurface` | `None` (Root) | **Yes** | Top surface center (`Z = 0.740 m`, `off_bottom = 0.740 m`) | Owns `Desktop slab` + both floor-supported U-frames (`15` meshes). Clean unit scale. |
| **Pegboard & Accessories** | `CTRL_WallPegboard` (owns `17` sub-`CTRL_*` nodes) | `None` (Root) | **Partial (Astronaut Rig)** | Board center (`off_center = 0.064 m`) | Contains **331 render-visible descendants**! `Astronaut miniature` has a **43-bone live armature** scaled `0.0185` with child `CTRL_PegboardAstronautHelmet` inversely scaled **`53.9449`** to cancel it out — huge risk for precision drift/skinning bugs in Three.js! Bake pose & normalize scale. |

### 7.3 Identified Hierarchy, Transform & Naming Issues

1. **68 Render-Visible Objects Have Non-Unit Local Scales (Including Non-Uniform Scales on Root Controllers):**
   - Root controllers with non-uniform scale: `CTRL_YellowSportsCar` (`[1.077, 1, 1]`), `CTRL_VintageRacingCar` (`[1.084, 1, 1.098]`), `CTRL_ForestGuardianFrame` (`[1.1, 1, 1.1]`).
   - Deep non-uniform/extreme scale chains: `Yellow supercar | Source fit` (`0.0265–0.0379`), `Cased sports car | Source fit` (`0.022–0.0321`), `Vintage racer` (`0.0014–0.119`), `Goku` (`0.063 × 0.01 = 0.00063`), `Astronaut` (`0.0185` inverted by `53.9449`), `Succulent` (`0.2816`), and `Trailing plant` blades/vines (`0.51–1.03`).
   - *Risk:* Rotating or interpolating children under non-uniformly scaled parents causes visible geometric shear; extreme scales (`0.00063`) introduce floating-point normal/skinning artifacts and break Three.js bounding-sphere frustum culling!
   - *Good news:* **Zero negative scales** exist in the scene (no inverted face winding).
2. **173 Live Armature Bones on Two Static Figurines:** `Goku | Imported Mixamo armature` (`130` bones, `17` skinned meshes, plus `animation_data` block) and `Astronaut miniature | Source articulated rig` (`43` bones, `1` skinned mesh). Live GPU skinning wastes vertex-shader uniform registers (and can exceed WebGL mobile `MAX_VERTEX_UNIFORM_VECTORS` for 130 bones in a single `SkinnedMesh`!) for figurines that only need rigid-body dispersal.
3. **702 Render-Visible Object Names Contain Special Characters (`|`, `/`, `—`, `←`):**
   - *Good news:* All `CTRL_*` controller names use pure ASCII alphanumeric + underscores (`CTRL_UltrawideMonitor`, `CTRL_GokuCollectible`, etc.) — **zero special characters in `CTRL_*` names!**
   - *Caution:* Three.js `GLTFLoader` calls `PropertyBinding.sanitizeNodeName()`, which strips/replaces characters like `/`, `.`, `:`, and whitespace when resolving animation tracks, and `|` / `—` / `·` in child mesh and material names (e.g., `Display | Ultrawide Monitor Content`, `Tapestry | Sukuna — The King`, `Vintage racer | wheel-front-left/alloy`) can break string lookups if not matched verbatim or mapped cleanly via a manifest. Always target **`CTRL_*` nodes** for GSAP transforms!
4. **Pivot Offsets for Center-of-Mass Dispersal:** Grounded assets (`CTRL_DeskLamp`, `CTRL_UltrawideMonitor`, `CTRL_RightWallShelf`, `CTRL_GokuCollectible`, `CTRL_Tapestry`) correctly have their origins at their physical resting/hanging contact points (ideal for placement and subtle tilt/sway). However, if Poly.app scroll dispersal applies 3D tumbling rotations around an object's center of mass, rotating around a bottom/top-edge pivot (`0.25 m`–`0.55 m` off-center) will cause wide orbital swings—either use subtle grounded/hinged rotations or wrap dispersed objects in a runtime center-of-mass pivot group in Three.js while preserving rest transforms.
5. **Reversible Scroll Animations:** Zero Blender constraints, drivers, or active timeline actions exist on any `CTRL_*` controller. Storing every `CTRL_*` node's initial rest `position`, `quaternion`, and `scale` immediately after GLB load guarantees deterministic, 100% reversible GSAP ScrollTrigger timelines back to the approved `R05C` frame.

---

## 8. Performance Risks & Device-Tier Analysis

### 8.1 Bottleneck Assessment by Hardware Tier

| Target Hardware Tier | Primary Bottlenecks in Current Scene | Severity | Real-Time Risk Without Optimization |
| :--- | :--- | :---: | :--- |
| **Dedicated GPU (Desktop & Laptop)** *(e.g., RTX 3060 / 4060 / M2 Pro+)* | 1. **~1,285 unbatched draw calls** (CPU main-thread WebGL overhead + shadow-pass doubling to ~2,500 calls/frame).<br>2. **8 transmissive glass/polycarbonate materials** triggering full-resolution transmission scene re-renders.<br>3. **51–66 MB raw download** causing multi-second blank/loading screen. | **Medium–High** | Likely playable at 30–60 fps once loaded, but **stutters during GSAP scroll transitions**, slow Time-to-Interactive, and wasted GPU frame time on invisible micro-detail. |
| **Integrated GPU Laptops** *(e.g., Intel Iris Xe, AMD Radeon iGPU, base Apple M1/M2)* | 1. **~1,285 draw calls** saturating single-threaded WebGL command submission.<br>2. **688k triangles × 2 passes** (shadow map + main pass ≈ 1.38M tris/frame) + transmission pass.<br>3. **194 MB uncompressed RGBA8 VRAM** (+ 35 baked PBR maps ≈ 250+ MB) competing with unified system RAM.<br>4. Postprocessing DOF + SSAO fill-rate at Retina `dpr = 2`. | **High** | **15–28 fps**, janky scroll scrubbing, thermal throttling, long shader-compilation hitch on first frame. |
| **Mobile Devices** *(iOS Safari / Android Chrome)* | 1. **194–312 MB texture VRAM** (iOS Safari frequently crashes/reloads WebGL tabs above ~150–250 MB GPU memory!).<br>2. **130-bone Mixamo `SkinnedMesh`** risking vertex uniform limit failures or software fallback on mobile GPUs.<br>3. **~1,285 draw calls** + **688k tris** + transmission pass + `12–66 MB` cellular download.<br>4. Non-power-of-two (NPOT) textures & uncompressed PNGs. | **Critical / Crash Risk** | **Likely tab crash on iOS Safari** or `<10 fps` slideshow unless aggressively optimized and quality-tiered. |

### 8.2 Concrete Optimization Opportunities (Without Compromising Hero Visual Quality)

1. **Geometry Optimization (Target: `688k` → `140k–210k` triangles, ~70–78% reduction):**
   - **Miniature Cars (`259,731` → `~25,000–35,000` tris):** Both `16 cm` supercars are the single biggest win (**-225k tris!**). Strip unseen undercarriages, cabin interiors behind tinted glass, brake internals, and decimate bodies/wheels to ~12–18k tris each (still razor-sharp at hero camera distance!).
   - **Pegboard (`51,360` → `~1,000` tris):** Replace physically modeled through-holes with a clean low-poly board + baked normal/AO/albedo hole texture (or alpha-cutout grid plane) — **saves ~50k tris** with identical look!
   - **Trailing Plant (`68,320` → `~12,000` tris):** Lower curve resolution (`res_u: 12 → 4`), merge vines per stem, and use instanced/merged low-poly heart leaves — **saves ~56k tris**.
   - **Tapestry (`42,220` → `~6,000–10,000` tris):** Apply/remove `SOLIDIFY` (use `DoubleSide` with thin hem edge instead of doubling 20.7k tris) and decimate gentle cloth folds slightly — **saves ~32k tris**.
   - **Diary Spiral & Stationery Mesh (`35,824` → `~4,000` tris):** Simplify spiral wire helix & replace woven diamond wire curve with a clean cylinder + alpha-cutout diamond-mesh texture — **saves ~31k tris**.
   - **TWS Earbuds, Keyboard, Laptop, Cube:** Reduce unnecessary `BEVEL` segments on tiny millimeter-scale bevels unseen at camera distance.
2. **Draw-Call Reduction (Target: `~1,285` → `< 120–160` draw calls, ~88% reduction):**
   - **Collapse Car Material Slots (`102` body slots + `80` wheel slots → `6–10` slots total):** Bake/atlas the 51 material slots on each supercar into 2–3 shared PBR materials (opaque atlas, clearcoat body paint, glass/chrome).
   - **Merge Static Sub-Meshes Inside Each `CTRL_*` Unit:**
     - `CTRL_MechanicalKeyboard`: `103` meshes → `1` mesh (`4–5` materials max, or `1` atlased material).
     - `CTRL_Laptop`: `99` meshes → `2` meshes (base+keys + hinged lid).
     - `CTRL_PuzzleCube`: `81` meshes → `1` mesh (or `1` merged body + `1` merged sticker mesh with vertex/atlas colors).
     - `CTRL_GokuCollectible`: `19` skinned meshes → `1–2` static merged meshes with `1` atlased `1024×1024` texture.
     - `CTRL_TWSChargingCase`: `56` objects → `4` meshes (body, lid, left bud, right bud).
     - `CTRL_DeskDiary`, `CTRL_RightWallShelf`, `CTRL_WallHeadphones`, `CTRL_DeskLamp`, `CTRL_Mouse`, `CTRL_UltrawideMonitor`: merge static sub-components per articulated controller.
   - **Share Instanced Geometry:** Reuse identical mesh datablocks for repeated hardware (brackets, standoffs, writing tools, plant leaves, wheels).
3. **Texture Compression & Memory Optimization (Target: `194 MB` → `< 35–55 MB` GPU VRAM):**
   - Exclude all `14` hidden-only textures (**-88.5 MB VRAM** vs full file).
   - Deduplicate the `18` identical `.001`/`.002` car texture pairs (**-10.75 MB VRAM**).
   - Convert all textures (including newly baked procedural maps) to **KTX2 (Basis Universal UASTC for normals/hero art, ETC1S for diffuse/ORM)** — reduces GPU VRAM by **4× to 8×** directly on the GPU (unlike PNG/WebP, which still decompress to full RGBA8 in VRAM!).
   - Pack metallic, roughness, and AO into single **ORM** textures (R=AO, G=Roughness, B=Metallic) per glTF 2.0 spec.
   - Resize oversized/far-left textures (e.g., headphone `1024×1024` PNGs → `512×512` KTX2; desk mat `3072×1024` → `2048×1024` or `2048×512` power-of-two; keep hero wallpapers & Sukuna tapestry sharp at power-of-two or clean WebP/KTX2).
4. **Material & Rendering Optimization:**
   - Replace `transmission: 1.0` physical pass on minor glass (`Forest Guardian glazing`, `TWS` clear shells, `Shelf bottle`) with lightweight Fresnel/specular transparent materials on mobile/iGPU, reserving full WebGL transmission only for `Display case` on desktop/high tier.
   - Cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))` on iGPU/mobile (`2.0` on dGPU).
   - Disable postprocessing DOF and reduce shadow map size (`1024×1024`) on mobile/iGPU tiers.

---

## 9. Recommended Export Strategy

Do **not** modify `MASTER_Workspace.blend`. Perform all export preparation on a dedicated working/export stage derived from `WEB_Workspace.blend`, outputting intermediate test exports to gitignored `blender/_exports/` and final production assets to `public/models/` and `public/textures/`.

1. **Collection & Scene Filtering (Export Manifest):**
   - Export **only** from scene `R04A | Final Composition Refinement` at Frame `0`.
   - Include **only** render-visible collections (exclude all `90`/`94`/`95` Archives, `02C Monitor Riser`, `10A Mecha`, `glTF_not_exported`).
   - Exclude the **19 non-approved cameras** (export `Camera_R04C_A | Reference Match` + `Focus_R04C_Monitor_Left_Center` empty only, or load exact JSON camera metadata alongside the GLB).
   - Handle lighting meshes explicitly: **do NOT export `Window shadow mask` or `Lighting | Upper gallery soft sun flag` as visible meshes** — either export them in a tiny separate utility mesh/metadata or replace with a Three.js directional light cookie.
2. **Pre-Export Geometry & Hierarchy Pass (in Staging Blend):**
   - Bake posed rest state of Goku (`130` bones) and Astronaut (`43` bones), remove armatures and dead FBX empties.
   - Apply all non-unit/non-uniform transforms (`Scale`) across the 68 affected objects while preserving exact `CTRL_*` world rest positions and orientations.
   - Bake `Tapestry` `Top corner pins` vertex group into a vertex color channel (e.g., `COLOR_0.r`) before export if Three.js cloth wind sway is planned.
   - Decimate heavy assets (cars, pegboard, plant, tapestry, diary spiral, stationery holder) and merge static children *within* each `CTRL_*` controller so every animatable `CTRL_*` node remains intact and traceable.
   - Convert remaining `CURVE`/`FONT` objects to optimized meshes.
3. **Material Baking & Standardization Pass:**
   - Bake the 35 procedural materials (`Desk`, `Wall`, `Tapestry` weave, `Desk Mat`, `Lamp diffuser glow`, `Light bar` brushed metal, `Keyboard` PBT, `Laptop` aluminum, `Pegboard`, `Riser oak`, etc.) into clean `Principled BSDF` ORM + Normal + BaseColor/Emissive setups.
   - Flatten the `MIX_RGB`/`HUE_SAT`/`MATH` minor-conversion materials (`Headphones`, `Goku hair`, `Forest Guardian print`, car `Mesh_Hex`).
   - Tag the 14 Three.js-recreated materials with stable material names (`Display case | Optically clear PMMA`, `TWS | Clear molded polycarbonate`, etc.) so Three.js upgrades them cleanly on `GLTFLoader` traverse.
4. **GLB Packaging & Asset Split:**
   - **Recommended Modular Split (2 GLBs + External Hero Media):**
     - `public/models/workspace-scene.glb` (Draco or Meshopt compressed geometry + KTX2 textures): Room shell + all `CTRL_*` hero workspace assets.
     - `public/textures/wallpapers/` (`03F-monitor-observatory.webp`, `03F-laptop-night-transit.webp`) & `public/textures/sukuna-tapestry.webp`: Loaded/swappable cleanly per `03F` handoff instructions (`SRGBColorSpace`, `flipY = false`), also enabling future `VideoTexture` swaps on the displays without re-exporting the GLB!
     - `public/textures/env/golden-hour-room.hdr` (or `.exr`, `512×256`–`1024×512`): Empty-room Cycles golden-hour IBL probe.
   - Use **`gltf-transform`** CLI post-export pipeline (`dedup`, `prune`, `weld`, `meshopt` or `draco`, `ktx2` UASTC/ETC1S) and commit a traceable `docs/SCENE_MANIFEST.json` mapping every `CTRL_*` node name to its animation role and rest transform.

---

## 10. Prioritized List of Required Changes (for Subsequent Phases)

### P0 — Export Blockers (Must Fix Before First Web Prototype)
1. **Filter Export Scope:** Strip all 228 hidden meshes, 82 hidden curves, 14 hidden-only textures, and 19 non-approved cameras during export.
2. **Bake Critical Procedural Materials (35 materials):** Prioritize `Desk | Natural oiled oak`, `Wall | Warm neutral mineral paint`, `Tapestry | Printed matte cotton` (weave), `Desk Mat`, `Phase 2 | Lamp diffuser glow`, `Pegboard | Warm laminated birch`, `Riser | Honey oak`, and `Light bar | Brushed warm aluminum` so nothing exports flat gray.
3. **Handle Cycles Ray-Visibility Lighting Tricks:** Prevent `Window shadow mask` and `Lighting | Upper gallery soft sun flag` from rendering as opaque walls; set `castShadow = false` on `Room | Right return wall` and `Room | Ceiling slab` in Three.js; recreate golden-hour lighting + window shadow gobo + empty-room IBL.
4. **Normalize Non-Uniform Scales & Strip Static Armatures:** Apply non-uniform scales on `CTRL_YellowSportsCar`, `CTRL_VintageRacingCar`, `CTRL_ForestGuardianFrame`, and child `Source fit` chains; bake rest poses and remove the 130-bone Goku and 43-bone Astronaut armatures + 35+ dead FBX empties.
5. **Fix Minor Material Node Incompatibilities:** Bake `HUE_SAT` on Goku hair (`material.001`) and `Forest Guardian` print; pre-invert `Mesh_Hex` alpha (`MATH` nodes); verify/bake `MIX_RGB` tints on `Over-ear` headphones.

### P1 — High-Impact Performance & Visual Fidelity
6. **Decimate Top 7 Geometry Offenders:** Cars (`260k` → `~30k`), Pegboard (`51k` → `~1k`), Trailing Plant (`68k` → `~12k`), Tapestry (`42k` → `~8k`), Diary Spiral (`20k` → `~2k`), Stationery Holder (`16k` → `~2k`) — cuts total triangles by **~70%**.
7. **Batch Draw Calls Per `CTRL_*` Controller:** Collapse 51 material slots per car, merge 103 keyboard parts, 99 laptop parts, 81 puzzle-cube parts, 56 TWS parts, and 19 Goku parts to cut draw calls from **~1,285 → < 150**.
8. **Deduplicate & KTX2-Compress Textures:** Remove 18 duplicate `.001`/`.002` car textures, downscale far-left headphone PNGs, pack ORM maps, and transcode to KTX2 (BasisU) to cut GPU VRAM from **194 MB → < 55 MB**.
9. **Recreate Transmissive Glass & Foliage Shaders in Three.js:** Configure `MeshPhysicalMaterial` for `Display case` PMMA, `TWS` polycarbonate, `Shelf bottle` glass, `Forest Guardian` glazing, and backlit `Trailing plant` leaves.
10. **Implement Monitor Light Bar Illumination:** Add Three.js light parented to `CTRL_MonitorLightBar` and wire emissive animation on `Light bar | Frosted warm-neutral lens`.

### P2 — Polish, Responsiveness & Progressive Enhancement
11. **Implement Responsive Camera Framing & Quality Tiers:** Add `HORIZONTAL`-fit vFOV handler for non-16:9 screens; tier `dpr`, shadow resolution, `N8AO`, transmission, and optional `f/4.0` DOF across Desktop dGPU / iGPU / Mobile.
12. **Calibrate Three.js `AgXToneMapping` Against Reference:** Visually A/B-match Three.js render against `references/R05C-hero-preview.png` (exposure, warm-to-cool contrast, display `emissiveIntensity`).
13. **Tapestry Cloth Sway & Display Swapping:** Export `Top corner pins` as a vertex attribute for subtle Three.js vertex-shader cloth motion; wire `Display | Ultrawide Monitor Content` and `Display | Laptop Content` for dynamic image/video swaps per `03F`.

---

## 11. Unresolved Issues & Measurements That Could Not Be Obtained

1. **Blender MCP Unavailability:** No Blender MCP server was configured in this session; inspection was executed read-only via local Blender 5.3.0 CLI (`bpy`) against `blender/WEB_Workspace.blend`. All extracted scene numbers are exact, live `bpy` values from the file.
2. **Actual GLB Export Sizes & Draco/KTX2 Ratios:** Because strict audit restrictions prohibit exporting a GLB or optimizing assets in WEB01, all GLB sizes in Section 2.3 are **analytical estimates** rather than measured `.glb` file sizes. Exact byte sizes will be confirmed during the first staging export.
3. **Runtime WebGL Telemetry (FPS, Frame Time, Shader Compile Hitch, Real Driver VRAM):** Browser/GPU performance risks in Section 8 are engineering assessments derived from triangle, draw-call, bone, shader, and texture-VRAM counts. Exact frame times on target dGPU, iGPU, and mobile hardware require live profiling once the Three.js scene loads in a browser.
4. **Monitor Light Bar Target Photometry:** Because the monitor light bar is completely off in `WEB_Workspace.blend` (`Emission Strength = 0.0`, no Blender light source), its intended lit color temperature, beam spread, peak desk illuminance, and animation curve remain unspecified and need creative sign-off before implementation.
5. **Cycles `AgX - Medium High Contrast` vs. Three.js `AgXToneMapping` Delta:** Three.js's built-in `AgXToneMapping` implements the base AgX view transform without Blender's `Medium High Contrast` look LUT; exact postprocessing contrast/saturation calibration cannot be measured until rendered side-by-side against `references/R05C-hero-preview.png`.
6. **Exact Mobile / Portrait Framing Spec:** The approved composition is locked to `1920 × 1080` (`16:9`) with `HORIZONTAL` sensor fit and clear upper wall space for typography. How the hero composition and typography adapt on narrow portrait viewports (`9:16` mobile) is not yet defined.
7. **Per-Part Articulation Scope:** Several assets have deep sub-controllers (`CTRL_WallHeadphones` 6 fold/swivel pivots, `CTRL_TWSChargingCase` lid/earbuds, `CTRL_LaptopHinge`, `CTRL_DeskDiaryCover`, `CTRL_PuzzleCube` 27 cubies, `CTRL_ShelfBottleCap`, `CTRL_ShelfHelmetVisor`). Before merging geometry inside controllers (P1), confirm which sub-parts will actually animate independently vs. move rigidly with their parent `CTRL_*`.
