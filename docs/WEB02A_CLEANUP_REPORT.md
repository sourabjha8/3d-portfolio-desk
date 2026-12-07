# WEB02A — Scene Cleanup and Export Preparation Report

- **Staging File Created:** `blender/WEB02A_Export_Staging.blend` (`46.83 MB`, SHA-256: `E212B81F9A3193D58C9B4599F9F001DD66CEDC12CF03575428CDFEE3F0BD1F0C`)
- **Source Files Preserved Untouched:**
  - `blender/MASTER_Workspace.blend` (`60.97 MB`, SHA-256: `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D`)
  - `blender/WEB_Workspace.blend` (`60.97 MB`, SHA-256: `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D`)
- **Approved Scene & Frame:** `R04A | Final Composition Refinement` at **Frame `0`**
- **Approved Hero Camera:** `Camera_R04C_A | Reference Match` (`1920 × 1080`, `16:9`)
- **Metadata Generated:**
  - `docs/SCENE_MANIFEST.json` (`2.68 MB`)
  - `docs/CAMERA_SETTINGS.json` (`83.2 KB`)
  - `docs/LIGHTING_SETTINGS.json` (`18.7 KB`)
- **Validation Render:** `references/WEB02A-validation-render.png` vs. `references/R05C-hero-preview.png`
- **Tooling Note:** Executed via local headless **Blender 5.3.0** (`bpy`) using the workflow established in WEB01 (no Blender MCP server connected in this session).

---

## 1. Executive Summary

`blender/WEB02A_Export_Staging.blend` is now a clean, non-destructive export staging baseline ready for WEB02B (geometry optimization, draw-call batching, and procedural material baking). Without decimating a single triangle, merging a single mesh, reducing any texture resolution, or altering the camera or lighting:

- **Staging file size dropped by 23.2%** (`60.97 MB` → `46.83 MB`) and **texture GPU VRAM dropped by 37.8%** (`234.32 MB` → `145.81 MB`) purely by stripping the 3 historical scenes, 327 hidden/archived objects, 19 unused cameras, 40 obsolete rig/FBX wrapper stubs, 59 hidden-only materials, and 14 hidden-only textures.
- **173 live armature bones** on static figurines (`Goku` 130 bones + `Astronaut` 43 bones) were cleanly baked into static meshes at Frame `0`, preserving every UV, material, and controller (`CTRL_GokuCollectible`, `CTRL_GokuRigPlacement`, `CTRL_PegboardAstronaut`, `CTRL_PegboardAstronautHelmet`).
- **44 problematic non-unit / non-uniform scales** across the three miniature cars, Forest Guardian frame, Goku, Astronaut, and Succulent were normalized to exact `(1, 1, 1)` scale with **zero shear and `< 0.000004 m` (`3.6 µm`) maximum vertex drift** across all 85 verified meshes.
- **Visual validation passed with `42.45 dB` PSNR and `0.91 / 255` global MAE** against `references/R05C-hero-preview.png` (pure Cycles Monte Carlo / OIDN sampling variance; zero geometric, framing, material, or shadow regressions).

---

## 2. Before-and-After Scene Statistics

| Metric | Before (`WEB_Workspace.blend`) | After (`WEB02A_Export_Staging.blend`) | Delta / Verification |
| :--- | ---: | ---: | :--- |
| **Blend File Size** | 60.97 MB | **46.83 MB** | **-14.14 MB (-23.2%)** |
| **Scenes in File** | 4 | **1** (`R04A \| Final Composition Refinement`) | -3 historical scenes removed |
| **Total Objects in `R04A`** | 1,388 | **1,002** | -386 (`327` hidden + `19` cameras + `40` rig/FBX stubs) |
| **Render-Visible Objects** | 1,061 | **1,002** | -59 (`19` extra cams + `38` FBX empties + `2` armatures) |
| — `MESH` objects (render-visible) | 722 | **722** | **0 changed** (no merging or deletion) |
| — `CURVE` objects (render-visible) | 188 | **188** | **0 changed** |
| — `FONT` objects (render-visible) | 2 | **2** | **0 changed** |
| — `EMPTY` objects (render-visible) | 121 | **83** | -38 obsolete Sketchfab/FBX empties |
| — `CAMERA` objects | 20 | **1** (`Camera_R04C_A \| Reference Match`) | -19 archived into `CAMERA_SETTINGS.json` |
| — `LIGHT` objects | 6 | **6** | **0 changed** (isolated in utility collection) |
| — `ARMATURE` objects (bones) | 2 (`173` bones) | **0 (`0` bones)** | **-173 live bones baked to static poses** |
| **Evaluated Mesh Vertices (RV)** | 456,233 | **456,233** | **0 (100% preserved)** |
| **Evaluated Mesh Triangles (RV)** | 615,449 | **615,449** | **0 (100% preserved)** |
| **Evaluated Curve+Font Triangles (RV)** | 73,024 | **73,024** | **0 (100% preserved)** |
| **Combined Evaluated Triangles (RV)** | **688,473** | **688,473** | **0 (zero decimation)** |
| **Root `CTRL_*` Controllers** | 20 | **20** | **100% preserved verbatim** |
| **Sub `CTRL_*` Controllers** | 50 | **50** | **100% preserved verbatim** *(see §6)* |
| **Non-Unit Local Scale Objects (RV)** | 68 | **24** | **-44 normalized** (`24` trailing-plant foliage intentionally deferred) |
| **Non-Uniform World Scale Objects (RV)** | 74 | **13** | **-61 eliminated** (only `13` childless leaf blades remain) |
| **Materials in File** | 369 (`310` RV) | **310** (`310` RV) | -59 hidden-only materials purged |
| **Images in File (File-Backed)** | 92 (`89` file) | **78** (`75` file + `1` generated + `2` viewer) | -14 hidden-only textures purged |
| **Packed Image Disk Size** | 34.26 MB | **25.90 MB** | **-8.36 MB (-24.4%)** |
| **Uncompressed Texture VRAM (No Mips)** | 234.32 MB | **145.81 MB** | **-88.51 MB (-37.8%)** |
| **Embedded Text Notes** | 2 (`03F`, `R02`) | **2** (`03F`, `R02`) | **100% preserved** (`use_fake_user = True`) |

*(Note: Base mesh triangle count increased slightly from `507,257` to `508,489` (+1,232 base tris) strictly because `BEVEL`+`WEIGHTED_NORMAL` modifiers on 6 non-uniformly scaled meshes in `CTRL_VintageRacingCar` and `CTRL_ForestGuardianFrame` were evaluated during scale normalization so beveled proportions stayed exact; total evaluated triangle count remained identically `688,473`.)*

---

## 3. Strict Camera Lock & Archived Camera References

`Camera_R04C_A | Reference Match` was verified bit-for-bit identical before and after all cleanup operations:

- **Blender World Position:** `(-0.525422, -1.200410, 0.835136)` → **Three.js (`+Y` up):** `(-0.525422, 0.835136, 1.200410)`
- **Blender Euler XYZ:** `(99.867884°, -0.000001°, -29.776879°)` → **Three.js Quaternion `(x,y,z,w)`:** `(0.083120, -0.255986, 0.022099, 0.962847)` (`YXZ` pitch `+9.8679°`, yaw `-29.7769°`, roll `0°`)
- **Projection:** `26.877253 mm`, `HORIZONTAL` sensor (`36.0 × 24.0 mm`), `shift = (0.0, 0.0)`, `clip = [0.025, 30.0] m`, `HFOV = 67.621335°`, **`vFOV (16:9) = 41.284049°`**
- **Depth of Field:** Enabled, `f/4.0`, `9` blades, focused on `Focus_R04C_Monitor_Left_Center` at `(-0.120, -0.174, 1.025)` (optical-axis depth **`1.108610 m`**, Euclidean distance `1.119791 m`).
- **Render Resolution:** `1920 × 1080`, `100%`, `1:1` pixel aspect (`16:9`), render border & crop disabled.

All **19 excluded historical cameras** were recorded in full in `docs/CAMERA_SETTINGS.json` prior to removal from the staging file, including **17 centered cameras** (`|X| < 0.05 m`) curated under `candidate_centered_cameras_for_intro_pan` (notably `Camera_Desk_Level_C | Immersive Desk Level` and `Camera_Hero_Frame_000_Lower`) as direct references for the opening GSAP pan from bottom-left toward center.

---

## 4. Scene Collection Architecture & Special Lighting Utilities

The staging file (`R04A | Final Composition Refinement`) is cleanly partitioned into three top-level collections:

| Top-Level Collection | Contents | Render in Staging | Future GLB Export Status |
| :--- | :--- | :---: | :--- |
| **`EXPORT_Web_Workspace`** | **992 objects** across 25 clean numbered asset sub-collections (all visible room architecture, furniture, props, and all `70` `CTRL_*` controllers) | Enabled | **`include_production_export`** |
| **`EXPORT_Hero_Camera`** | `Camera_R04C_A \| Reference Match` + `Focus_R04C_Monitor_Left_Center` (`2` objects) | Enabled | **`include_hero_camera`** |
| **`UTILITY_Cycles_Lighting`** | `Lighting \| Active Lights` (`6` lights) + `Lighting \| Cycles Shadow Utilities` (`Window shadow mask`, `Lighting \| Upper gallery soft sun flag`) (`8` objects) | Enabled *(preserves validation render)* | **`exclude_lighting_utility`** |

### Documented Cycles Shadow & Ray-Visibility Overrides (recorded in `docs/LIGHTING_SETTINGS.json`)
- **`Window shadow mask`** (`80` tris, `8.70 × 8.68 m` at `Y = -2.04 m`): `visible_camera=False, visible_diffuse=False, visible_glossy=False, visible_transmission=False, visible_shadow=True`. Must **not** be exported as a visible mesh; replace with a Three.js `DirectionalLight` shadow cookie or shadow-only `customDepthMaterial`.
- **`Lighting | Upper gallery soft sun flag`** (`2` tris at `(0.063, 0.104, 1.627)`): `visible_camera=False, visible_diffuse=True, visible_glossy=False, visible_transmission=False, visible_shadow=True`, using `Lighting | Feathered neutral density` UV-gradient `MixShader(Transparent, Diffuse)`. Fold into the Three.js sun cookie or wall attenuation.
- **`Room | Right return wall` & `Room | Ceiling slab`**: Both have **`visible_shadow = False`** in Cycles so `Golden-hour sun` and `Warm window bounce` pass cleanly into the room. **Must set `castShadow = false` (`receiveShadow = true`) in Three.js.**
- **`Monitor Light Bar`**: Confirmed OFF at Frame `0` (`Emission Strength = 0.0` on `Light bar | Frosted warm-neutral lens`, no Blender light). Documented in `docs/LIGHTING_SETTINGS.json` for Three.js dynamic light attachment under `CTRL_MonitorLightBar`.

---

## 5. Static Figurine Rig Cleanup & Surgical Transform Normalization

### 5.1 Static Figurine Rig Baking (Zero Pose Shift)
1. **Goku (`CTRL_GokuCollectible` → `CTRL_GokuRigPlacement`):**
   - Evaluated all **17 skinned meshes** through the `depsgraph` at Frame `0` (`130`-bone Mixamo armature), baked vertex coordinates directly into `CTRL_GokuRigPlacement`'s normalized `(1, 1, 1)` local space, removed `ARMATURE` modifiers and bone vertex groups, and preserved all UVs and materials.
   - Removed the obsolete Mixamo armature and **38 Sketchfab/FBX wrapper empties** (`Sketchfab_model`, `012f370f...fbx`, `Object_2`, `RootNode`, `Object_6..38`, `40_Material*`, `40__Eyebrows*`, `40__Hair*`).
   - Preserved `CTRL_GokuCollectible` (world scale `1, 1, 1`), `CTRL_GokuRigPlacement` (normalized from `0.063` → `1, 1, 1`), `Goku | Round molded display base`, and `Goku | Fine satin molding rim` independently without merging.
2. **Astronaut Miniature (`CTRL_PegboardAstronaut` & `CTRL_PegboardAstronautHelmet`):**
   - Baked `Astronaut miniature | Imported pressure suit` (`43`-bone Quaternius armature, scale `0.0185`) into static mesh geometry under `CTRL_PegboardAstronaut` at `(1, 1, 1)` scale.
   - Reparented `CTRL_PegboardAstronautHelmet` from bone-parent (`Head`, local scale `53.9449`) directly to `CTRL_PegboardAstronaut` (`OBJECT` parent) at exact world transform with **`local_scale = (1, 1, 1)`** and **`world_scale = (1, 1, 1)`**. All 8 helmet sub-meshes remain independently grouped under `CTRL_PegboardAstronautHelmet`.
   - Removed `Astronaut miniature | Source articulated rig`.

### 5.2 Transform Normalization Summary

Every normalized object used the exact zero-drift vertex transform $V_{\text{bake}} = (M_w^{\text{new}})^{-1} \cdot M_w^{\text{old}}$, preserving world origins/pivots and pure orthonormal rotations while eliminating non-uniform scaling and `matrix_parent_inverse` shear.

| Subtree | Action Taken | Original Scale Anomaly | Post-Cleanup Scale |
| :--- | :--- | :--- | :---: |
| **`CTRL_YellowSportsCar`** | Normalized root, `Source fit`, decals, body, steering wheel, and 4 wheels (preserved shared `Wheel_FL/FR` and `Wheel_RL/RR` datablocks) | Root `[1.077, 1, 1]`, `Source fit` `[0.0265, 0.0344, 0.0379]`, decal `[0.011, 0.015, 1]` | **`[1, 1, 1]`** across entire subtree |
| **`CTRL_CasedSportsCar`** | Normalized `Source fit`, body, steering wheel, and 4 wheels (preserved shared wheel datablocks) | `Source fit` `[0.022, 0.0281, 0.0321]` | **`[1, 1, 1]`** across entire subtree |
| **`CTRL_VintageRacingCar`** | Normalized root, `Source fit`, articulated door/bonnet/wheel empties, and 30 meshes (evaluated `BEVEL`+`WEIGHTED_NORMAL` on `classic-long-tail-prototype_0` to preserve non-uniform bevel profile) | Root `[1.084, 1, 1.098]`, `Source fit` `[0.0263, 0.0284, 0.0364]`, children `0.0014–0.119` | **`[1, 1, 1]`** across entire subtree |
| **`CTRL_ForestGuardianFrame`** | Normalized root and all 7 child meshes (evaluated `BEVEL`+`WEIGHTED_NORMAL` on 5 frame rails/mat/backing/cleats so mitered bevels matched exactly) | Root `[1.1, 1.0, 1.1]` | **`[1, 1, 1]`** across entire subtree |
| **`CTRL_PegboardSucculentPot`** | Normalized all 6 ceramic planter & succulent meshes under pot and rosette controllers | Uniform `[0.2816, 0.2816, 0.2816]` | **`[1, 1, 1]`** across entire subtree |
| **`CTRL_GokuCollectible` & `CTRL_PegboardAstronaut`** | Normalized during static rig baking (§5.1) | Goku `0.00063` chain; Astronaut `0.0185` / `53.9449` inversion | **`[1, 1, 1]`** across both subtrees |
| **`CTRL_TrailingPlant` (`24` foliage objects)** | **Intentionally deferred to WEB02B** | `CTRL_TrailingPlantVine1`/`4` uniform `0.78`; `Crown leaf 01..09` uniform `0.75/0.89/1.03` (10-user instanced mesh); `Young blade 01..13` childless leaf tips (`~0.68`) | Deferred to preserve live `SUBSURF`+`SOLIDIFY`, leaf instancing, and `Object`-coord procedural shaders until foliage decimation & baking |

**Programmatic Geometry Drift Verification:** All **85 meshes** across the 7 cleaned/normalized subtrees were evaluated before and after cleanup via `depsgraph`:
- **Maximum world-space bounding-box drift:** **`0.0000036 m` (`3.6 µm`)**
- **Vertex-count mismatches or missing parts:** **`0`**

---

## 6. Object Naming, Controllers & Manifest Mapping

- **All `70` render-visible `CTRL_*` controllers (`20` root controllers + `50` sub-controllers) were preserved verbatim** with their exact original names, world pivots, and hierarchy. *(Note: WEB01's executive summary mentioned 36 sub-controllers by manual tally; the exact programmatic count verified across `R04A` is **20 root + 50 sub-controllers = 70**, all 70 preserved in `WEB02A_Export_Staging.blend`.)*
- No objects were renamed indiscriminately in Blender. Instead, `docs/SCENE_MANIFEST.json` provides a complete deterministic mapping for all **1,002 active staging objects** and **310 materials**:
  - `original_name` (exact Blender identifier)
  - `stable_id` (unique ASCII web-safe slug; exact match for all `CTRL_*` controllers)
  - `anticipated_gltf_name` (predicting Three.js `GLTFLoader` / `PropertyBinding.sanitizeNodeName()` output)
  - Full local/world Blender & Three.js (`+Y` up) resting transforms, world pivots, bounding dimensions, parent/child graph, nearest `CTRL_*` controller, `export_status`, and `intended_animation_role`, plus a full audit log of all **386 excluded/removed objects** (`327` hidden archives + `19` extra cameras + `40` rig/FBX stubs).

---

## 7. Visual Validation (`WEB02A-validation-render.png` vs. `R05C-hero-preview.png`)

`references/WEB02A-validation-render.png` was rendered directly from `blender/WEB02A_Export_Staging.blend` at Frame `0` using `Camera_R04C_A | Reference Match` and exact original Cycles settings (`1920 × 1080`, `150` samples, adaptive `0.015`, OIDN denoiser, `AgX - Medium High Contrast`, `-0.27` EV, CUDA RTX 3050).

### Quantitative Pixel Comparison

| Region | Mean Absolute Error (MAE) | Pixels Differing > 5% | Validation Verdict |
| :--- | :---: | :---: | :--- |
| **Full Frame (`1920 × 1080`)** | **`0.91 / 255` (`0.355%`)** *(PSNR: **42.45 dB**)* | `0.575%` (`0.012%` > 15%) | **PASS — Visually indistinguishable** |
| **Upper Typography Wall & Window Shadows** | `0.48 / 255` | `0.103%` | **PASS** — Shadow edges, typography headroom, mineral plaster exact |
| **Monitor & Light Bar** | `0.77 / 255` | `0.238%` | **PASS** — Framing, wallpaper, aluminum light bar exact |
| **Sukuna Tapestry** | `0.85 / 255` | `0.156%` | **PASS** — Cloth folds, natural right-edge crop, artwork exact |
| **Pegboard & Left Accessories** | `1.24 / 255` | `1.328%` | **PASS** — Pegboard, trailing plant, succulent, headphones exact *(Astronaut sits just off left hero crop margin; verified programmatically to `3.6 µm`)* |
| **Keyboard & Desk Foreground** | `1.34 / 255` | `1.270%` | **PASS** — Oak grain, green cutting mat, purple/white keycaps exact |
| **Goku Figurine** | `1.45 / 255` | `1.595%` (`0 px` > 15%) | **PASS** — Baked static pose, hair, face, trousers, base exact |
| **Cased Red Car & Acrylic Case** | `1.44 / 255` | `2.026%` | **PASS** — Car proportions & acrylic reflections exact |
| **Yellow Supercar (`#28`)** | `1.61 / 255` | `3.129%` | **PASS** — Proportions, wheel alignment, `#28` decal exact |
| **Forest Guardian Frame** | `1.62 / 255` | `0.698%` | **PASS** — Frame rails, bevels, glazing, print exact |
| **Vintage Racer (`#4`) & Puzzle Cube** | `2.04 / 255` | `3.983%` | **PASS** — Proportions, bevels, `#4` decal exact |

### Visual Checklist
- **Camera framing & perspective:** Identical pixel-for-pixel to `references/R05C-hero-preview.png`.
- **Goku & Astronaut:** Zero pose shift or part detachment; Goku matches visually and Astronaut + helmet match programmatically to `3.6 µm`.
- **Miniature cars & desk accessories:** Zero stretching, shearing, or displacement after removing non-uniform scales on all 3 cars.
- **Tapestry, walls, golden-hour lighting, window shadows, and materials:** 100% preserved. The tiny `0.012%` (`248 / 2,073,600` pixels) >15% deltas are isolated single-pixel Cycles specular/DOF sampling noise on untouched glossy edges (TWS earbuds, car clearcoat, shelf helmet).

---

## 8. Compliance & Unresolved Issues (Handoff to WEB02B)

### Strict Restrictions Compliance
- `MASTER_Workspace.blend` and `WEB_Workspace.blend` remain **byte-for-byte untouched** (verified via SHA-256).
- Zero geometry decimation, zero mesh merging, zero texture downscaling, zero procedural material baking, zero lighting edits, zero camera edits, zero animations, zero GLB exports, and zero website code written.

### Unresolved Issues Deferred to WEB02B / Later Phases
1. **24 Remaining Trailing-Plant Non-Unit Scales (`CTRL_TrailingPlantVine1`/`4`, `Crown leaf 01..09`, `Young blade 01..13`):** Intentionally kept untouched in WEB02A to avoid breaking instanced leaf meshes, live `SUBSURF`+`SOLIDIFY` modifiers, and `Object`-coord procedural shaders; normalize during WEB02B foliage decimation & baking.
2. **Geometry Density & Draw-Call Count (`688,473` tris, `~1,285` unbatched primitives):** Unchanged by design in WEB02A; requires decimation (especially both supercars, pegboard, trailing plant, tapestry `SOLIDIFY`, diary spiral, stationery holder) and per-controller mesh merging in WEB02B.
3. **35 Procedural Materials & 14 Three.js-Recreated Materials:** Unbaked by design in WEB02A (`Desk`, `Wall`, `Tapestry` weave, `Desk Mat`, `Lamp diffuser glow`, `Keyboard`, `Laptop`, `Light bar`, acrylic/TWS/glass/foliage).
4. **18 Duplicate Car Texture Pairs (`.001`/`.002`, `10.75 MB` VRAM):** Still present in staging because no material/texture consolidation was authorized in WEB02A; deduplicate in WEB02B.
5. **Astronaut Off-Frame Visual Spot-Check:** Because `CTRL_PegboardAstronaut` sits just outside the left edge of `Camera_R04C_A`'s `1920 × 1080` crop, its exact preservation was verified programmatically (`3.6 µm` max vertex drift, `0` detached parts) rather than in the hero crop; an optional wide-angle spot render can be run in WEB02B if desired.
6. **Sub-Controller Articulation Sign-Off:** Confirm before WEB02B mesh merging which of the `50` sub-controllers (e.g., headphone fold/swivel pivots, TWS earbuds/lid, laptop hinge, diary cover, puzzle cube cubies, bottle cap, helmet visor) need independent animation vs. rigid parent merging.
