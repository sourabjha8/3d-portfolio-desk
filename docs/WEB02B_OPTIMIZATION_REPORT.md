# WEB02B — Geometry and Draw-Call Optimization Report

- **Optimized Working File:** `blender/WEB02B_Optimized_Geometry.blend` (`41.44 MB`, SHA-256: `24B7B570BD4B5BA9FB0ABB06C981966235FDF44DACBB7E48B6863D166A64BD4D`)
- **Source Files Preserved Untouched (Verified via SHA-256):**
  - `blender/MASTER_Workspace.blend` (`60.97 MB`, `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D`)
  - `blender/WEB_Workspace.blend` (`60.97 MB`, `357BFFD965B03349C29A518D06D090EF19DB95B8E99D6CA0BA9DD53F7F125C2D`)
  - `blender/WEB02A_Export_Staging.blend` (`46.83 MB`, `E212B81F9A3193D58C9B4599F9F001DD66CEDC12CF03575428CDFEE3F0BD1F0C`)
- **Approved Scene & Frame:** `R04A | Final Composition Refinement` at **Frame `0`**
- **Approved Hero Camera:** `Camera_R04C_A | Reference Match` (`1920 × 1080`, `16:9`) — **locked & verified bit-for-bit identical**
- **Updated Manifest:** `docs/WEB02B_SCENE_MANIFEST.json` (`718.8 KB`)
- **Visual Validation Outputs:**
  - `references/WEB02B-validation-render.png` (full `1920 × 1080` hero render)
  - `references/WEB02B-comparison.png` (side-by-side WEB02A vs. WEB02B hero)
  - `references/WEB02B-difference.png` (`6×` amplified pixel-difference heatmap)
  - `references/WEB02B-diagnostics/` (`7` diagnostic close-ups, centered camera view, and temporary in-memory animation stress test)
- **Recoverable Batch Checkpoints (gitignored):** `blender/_exports/WEB02B_ckpt_A.blend`, `WEB02B_ckpt_B.blend`, `WEB02B_ckpt_C.blend`

---

## 1. Executive Summary

WEB02B executed geometry and draw-call optimization in **four controlled batches (A → B → C → D)** followed by a **visual-inspection regression-fix pass** that caught and corrected three subtle close-up shading defects (car spoiler/rims, keyboard chassis weighted normals, and astronaut chest crease) before finalizing `blender/WEB02B_Optimized_Geometry.blend`.

- **Evaluated triangles reduced by `56.9%`**: `688,473` → **`296,437` tris** (within the `200,000–300,000` engineering objective).
- **Evaluated vertices reduced by `56.0%`**: `497,359` → **`218,598` verts**.
- **Estimated material primitives reduced by `55.3%`**: `1,285` → **`574` primitives** (`502` total objects vs. `1,002`, with `326` unique mesh datablocks; `188` curves collapsed to `7`).
- **Exact duplicate textures deduplicated (`18` pairs)**: `75` → **`57` file-backed images**, saving **`10.75 MB` uncompressed GPU VRAM** (`14.33 MB` with mipmaps) with zero pixel or colorspace change.
- **All `70` animation controllers (`20` root + `50` sub-controllers) preserved verbatim**, verified in a temporary multi-asset Poly.app dispersal stress test (`07_animation_stress_test.png`).
- **Visual validation against WEB02A baseline passed with `41.60 dB` global PSNR and `0.43 / 255` (`0.169%`) global MAE**; all four close-up comparisons achieved **`39.67 – 42.97 dB` PSNR**, and Cycles render time dropped by **`20%`** (`3m 33s` → `2m 50s`).

---

## 2. Before-and-After Scene Statistics (WEB02A → WEB02B)

| Metric | WEB02A Baseline | WEB02B Final | Delta | % Reduction |
| :--- | ---: | ---: | ---: | ---: |
| **Blend File Size** | 46.83 MB *(60.97 MB orig)* | **41.44 MB** | -5.39 MB *(-19.53 MB vs orig)* | **-11.5%** *(-32.0% vs orig)* |
| **Total Objects in `R04A`** | 1,002 | **502** | -500 | **-49.9%** |
| **Mesh Objects (Unique Datablocks)** | 722 (709) | **403 (326)** | -319 (-383) | **-44.2%** (-54.0% unique) |
| **Curve Objects** | 188 | **7** | -181 | **-96.3%** |
| **Font Objects** | 2 | **2** | 0 | 0.0% |
| **Evaluated Mesh Triangles** | 615,449 | **294,169** | -321,280 | **-52.2%** |
| **Evaluated Curve+Font Triangles** | 73,024 | **2,268** | -70,756 | **-96.9%** |
| **Combined Evaluated Triangles** | **688,473** | **296,437** | **-392,036** | **-56.9%** |
| **Combined Evaluated Vertices** | **497,359** | **218,598** | **-278,761** | **-56.0%** |
| **Estimated Material Primitives** | **1,285** | **574** | **-711** | **-55.3%** |
| **Root `CTRL_*` Controllers** | 20 | **20** | 0 | **100% preserved** |
| **Sub `CTRL_*` Controllers** | 50 | **50** | 0 | **100% preserved** |
| **Materials in File** | 310 | **310** | 0 *(no material merging yet)* | 0.0% |
| **File-Backed Images** | 75 | **57** | -18 exact duplicates | **-24.0%** |
| **Packed Image Disk Size** | 25.90 MB | **25.62 MB** | -0.28 MB | -1.1% |
| **Uncompressed Texture VRAM (No Mips)** | 145.81 MB | **135.06 MB** | **-10.75 MB** | **-7.4%** |
| **Embedded Text Notes (`03F`, `R02`)** | 2 | **2** | 0 | **100% preserved** |

### Batch-by-Batch Progression

| Stage | Evaluated Triangles | Estimated Primitives | Total Objects | Key Changes |
| :--- | ---: | ---: | ---: | :--- |
| **WEB02A Baseline** | 688,473 | 1,285 | 1,002 | Clean staging baseline |
| **Batch A** (`ckpt_A`) | 476,154 | 1,257 | 1,002 | Staged decimation on both supercars + 18 duplicate texture pairs removed |
| **Batch B** (`ckpt_B`) | 350,984 | 1,167 | 912 | Pegboard 527 holes `16→8` sides; Trailing Plant leaves/curves; Tapestry `58×45` grid + `1.2 mm` rim |
| **Batch C** (`ckpt_C`) | 306,274 | 1,034 | 779 | Diary/pen curves & covers; Stationery woven mesh; TWS, Shelf, Display Case batching |
| **Batch D** (initial) | 284,317 | 574 | 502 | Keyboard (`202→9`), Laptop (`180→17`), Cube instancing, Goku/Astronaut trim, safe per-CTRL batching |
| **Post-Inspection Fix Pass (Final)** | **296,437** | **574** | **502** | Retained higher fidelity on car carbon spoilers/rims (`+10.1k` tris), reverted Astronaut suit (`+2.0k` tris), restored `WEIGHTED_NORMAL` on Keyboard chassis |

---

## 3. Per-Asset Optimization Breakdown

| Asset / Controller | Batch | Tris Before | Tris After | % Tri Cut | Prims Before | Prims After | Method & Preservation Notes |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | :--- |
| **`CTRL_YellowSportsCar`** | A + Fix | 130,610 | **29,174** | **-77.7%** | 95 | **79** | 5-tier staged decimation (`tier_keep_tiny` 1.0, crisp unwelded `Carbon`/lights `0.34`, welded `Paint`/glass `0.23`, interior/under `0.10`, hidden mech `0.12`; wheels unwelded rims `0.28`, inner brake `0.15`). Preserved `Wheel_FL/FR` & `Wheel_RL/RR` sharing, `#28` decal, roundel, UVs, and wheel rotation. *(Kept ~29k instead of ~20k after visual inspection to prevent spoiler pinch & spoke gaps.)* |
| **`CTRL_CasedSportsCar`** | A + Fix | 129,121 | **28,387** | **-78.0%** | 93 | **81** | Identical 5-tier staged decimation & wheel instancing; independent of `CTRL_DisplayCase` / `CTRL_DisplayCaseCover`. |
| **`Pegboard \| Drilled board`** *(in `CTRL_WallPegboard`)* | B | 51,360 | **19,966** | **-61.1%** | 2 | **2** | Exact paired ring-weld on all **527 physical through-holes** (`16 → 8` sides) + planar dissolve (`1.5°`, `MATERIAL` delimited) + smooth hole walls. Preserves real hole depth, thickness, and exposed birch core. *(Physical lower bound for 527 true 3D circular holes is ~17–20k tris; WEB02C normal/alpha baking can drop this to `< 1k` tris if needed.)* |
| **`CTRL_TrailingPlant`** *(in `CTRL_WallPegboard`)* | B | 69,484 | **12,296** | **-82.3%** | 162 | **72** | Removed heavy `SUBSURF(1)` + `SOLIDIFY(0.16 mm)` on 52 tiny leaves (`46.6k → 5.9k` tris); reduced 101 curve resolutions (`petioles 12→3/bev 0`, `veins 12→2/bev 0`, `vines 12→5/bev 1`) & batched stems/veins per `CTRL_TrailingPlantVine1..5`. Preserved all 5 vine controllers, 10-user leaf instancing, and `Object`-coord leaf shaders (24 foliage scales intentionally deferred to WEB02C). |
| **`CTRL_Tapestry`** | B | 42,308 | **5,720** | **-86.5%** | 4 | **4** | Exact topological subsampling of structured `116×91` cloth grid → **`58×45` pure quad grid** (`5,220` tris) + explicit **`1.2 mm` outer stitched rim** (`412` tris, `Tapestry \| Cotton edge binding`) replacing double-layer `SOLIDIFY`. Preserved folds, sag, both UV maps (`Source Artwork`, `Cloth Layout`), `44` `Top corner pins` vertices, and top-edge pivot. |
| **`CTRL_DeskDiary` + `CTRL_DiaryPen`** | C + D | 42,150 | **10,638** | **-74.8%** | 37 | **9** | Spiral binding (`19.8k → ~3.2k` tris); 23 `40 µm` paper-leaf curves tuned & batched into 1 mesh; planar-simplified cover/page slabs; batched rigid same-material parts under `CTRL_DeskDiary` and `CTRL_DiaryPen` while keeping `CTRL_DeskDiaryCover` independently hinged. |
| **`CTRL_PegboardStationeryHolder`** | C + D | 17,604 | **9,156** | **-48.0%** | 19 | **14** | Woven black diamond mesh reduced `bev_res 2→0` + collinear planar dissolve (`16.0k → ~7.8k` tris, preserving real open 3D wire silhouette); `BEVEL 3→1` on brackets; batched rigid steel cup parts while keeping `CTRL_PegboardWritingTool01..04` independent. |
| **`CTRL_MechanicalKeyboard`** | D + Fix | 28,596 | **28,596** | 0.0% | **202** | **9** | **-95.5% draw calls!** Batched all 103 rigid meshes into `9` clean single-material meshes under `CTRL_MechanicalKeyboard`, preserving all keycap shapes, colors, legends, and restored `WEIGHTED_NORMAL` on the purple chassis. |
| **`CTRL_Laptop`** *(incl. `CTRL_LaptopHinge`)* | D | 18,348 | **18,348** | 0.0% | **180** | **17** | **-90.6% draw calls!** Batched 92 static keycaps/feet/ports by material inside base; kept `Laptop base`, `CTRL_LaptopHinge`, `Laptop display panel`, and `Display \| Laptop Content` completely independent. |
| **`CTRL_PuzzleCube`** | D | 15,228 | **3,564** | **-76.6%** | 81 | **81** | Reduced `BEVEL 3→1` across cubies/tiles; preserved **all 27 independent cubies + 54 tiles** for future layer animation while instancing **64 shared mesh datablocks** (`81 → 17` unique meshes). |
| **`CTRL_TWSChargingCase`** | C | 18,416 | **14,152** | **-23.2%** | 56 | **28** | Reduced `BEVEL 3→1` on charging tray & curve res on seal beads; batched opaque parts *within* each of the 4 sub-controllers (`Body`, `Lid`, `LeftEarbud`, `RightEarbud`) while keeping all 3 transparent shell shaders separated. |
| **`CTRL_RightWallShelf`** | C | 17,408 | **11,576** | **-33.5%** | 86 | **25** | Batched 28 bottle-cap knurl curves (`30→2` prims under `CTRL_ShelfBottleCap`), shelf steel frame, and helmet/visor trim curves while preserving `CTRL_ShelfAmberBottle`, `CTRL_ShelfDisplayHelmet`, `CTRL_ShelfHelmetVisor`, and `CTRL_ShelfHelmetCharm`. |
| **`CTRL_GokuCollectible`** | D | 23,877 | **20,933** | **-12.3%** | 19 | **18** | Conservative decimation on `Torn orange trousers` (`0.68`) and `Upper body` (`0.75`) with UV/material delimiting; hair, face, eyes, hands, boots, and base untouched; merged `Left eye` + `Right eye` (`Mat_11`). |
| **`CTRL_PegboardAstronaut`** | D + Fix | 8,606 | **8,606** | 0.0% | 9 | **6** | Reverted pressure suit to lossless WEB02A geometry after visual inspection spotted a tiny chest crease; batched mirrored hinge caps/hinges inside `CTRL_PegboardAstronautHelmet` while keeping `Gold mirrored visor` and helmet articulation independent. |
| **`CTRL_DisplayCase`** | C | 1,444 | **1,412** | -2.2% | 15 | **4** | Batched 8 thin seam curves & 5 PMMA panes inside `CTRL_DisplayCaseCover` (keeping PMMA & seams separated); plinth independent under `CTRL_DisplayCase`. |
| **`CTRL_DeskSurface`, `CTRL_UltrawideMonitor`, `CTRL_MonitorLightBar`, `CTRL_DeskLamp`, `CTRL_Mouse`, `CTRL_VintageRacingCar`, `CTRL_WallHeadphones`, `CTRL_ForestGuardianFrame`** | D | 48,187 | **48,187** | 0.0% | 118 | **67** | Safe per-controller rigid batching preserving `Ultrawide display panel`, `Light bar diffuser`, `Desk lamp underside`, `Forest Guardian` artwork & glazing, `Vintage racer` doors/bonnet/wheels, and all 6 headphone slider/fold/swivel pivots. |

---

## 4. Texture Deduplication Results

All **18 exact duplicate texture pairs** identified in WEB01/WEB02A were verified by SHA-256 byte hash, resolution, colorspace (`sRGB`/`Non-Color`), and `alpha_mode` (`CHANNEL_PACKED`) before remapping **21 shader nodes** to canonical textures and purging duplicates:

- **Deduplicated pairs (`18`):** `carbon(.001)`, `carbon_normal(.001)`, `hex(.001)`, `leather.001/.002`, `leather_normal.001/.002`, `perf(.001)`, `perf_normal(.001)`, `plastic(.001)`, `plastic_normal(.001)`, `rubber(.001)`, `rubber_normal(.001)`, `screens(.001)` (`1024×1024`), `side(.001)` & `side_normal(.001)` (`1024×128`), `treadSport(.001)` & `treadSport_normal(.001)` (`512×512`), `trim(.001)`, `trim_normal(.001)`.
- **Savings:** **`-18` images** (`75 → 57` file-backed), **`-10.75 MB` GPU VRAM** (`-14.33 MB` with mipmaps), **zero downscaling, zero lossy compression, zero pixel delta**.

---

## 5. Remaining Material & Draw-Call Complexity Breakdown (`574` Primitives)

Although `574` estimated primitives is above the ideal `200–350` pre-atlas target, **53% (`302` primitives) comes from three intentional, non-destructive preservation decisions** required by WEB02B rules:

1. **Two Miniature Supercars (`160` primitives — `79` Yellow + `81` Red):** Each car retains ~49 body + 7–10 wheel individual material slots because material atlasing/merging is deferred to WEB02C. Atlasing each car into 3–4 materials in WEB02C will drop **`160 → ~10` primitives (-150 draw calls!)**.
2. **Animatable Puzzle Cube (`81` primitives):** All 27 cubies + 54 tiles remain independent objects so cube layers can rotate in Three.js (`64` shared instanced datablocks). Using `THREE.InstancedMesh` or merging per-layer at runtime can cut these to **`7` draw calls**.
3. **Trailing Plant Leaves (`61` primitives):** Individual leaves remain separate objects to preserve 10-user instancing and `Texture Coordinate.Object` procedural noise until WEB02C foliage baking (**`61 → ~5–10` primitives** via `InstancedMesh` or baked per-vine batches).
4. **All remaining 65+ workspace controllers combined:** Only **`272` primitives** — already well within production WebGL budgets!

---

## 6. Controller, Camera & Lighting Integrity Verification

- **Strict Camera Lock:** `Camera_R04C_A | Reference Match` world matrix (`4×4`), focal length (`26.877253 mm`), `HORIZONTAL` `36 × 24 mm` sensor, `0.0` lens shift, `[0.025, 30.0] m` clip, `f/4.0` DOF (`Focus_R04C_Monitor_Left_Center`), and `1920 × 1080` resolution verified **100% bit-for-bit identical** before and after every batch and fix pass.
- **Controller Preservation:** All **`20` root `CTRL_*` controllers** and all **`50` sub-`CTRL_*` controllers** (`70` total) are preserved verbatim with exact original names and resting transforms; all newly batched child meshes use the `OptMesh_*` prefix so `CTRL_*` remains strictly exclusive to animation controller empties.
- **Tapestry Cloth Animation Transfer Plan (for WEB02C/GLB):** `Tapestry | Sukuna — The King` retains its clean `58 × 45` structured quad grid and `Top corner pins` vertex group (`44` pinned top-corner vertices). Because glTF 2.0 does not natively export Blender vertex groups on unrigged meshes, WEB02C should bake `Top corner pins` weights into a mesh vertex color attribute (`COLOR_0.r`, with `1.0` = pinned corner, `0.0` = free cloth) so a Three.js `onBeforeCompile` vertex shader can modulate gentle golden-hour cloth sway cleanly around the pinned corners while rendering the mesh `THREE.DoubleSide`.
- **Lighting & Utilities:** `UTILITY_Cycles_Lighting` (`6` lights + `Window shadow mask` + `Lighting | Upper gallery soft sun flag`), room `visible_shadow=False` settings, `AgX - Medium High Contrast` (`-0.27` EV), and monitor light bar rest state (`Emission = 0.0`) remain 100% untouched.

---

## 7. Visual Validation Findings (WEB02A vs. WEB02B)

### 7.1 Quantitative Metrics (`WEB02B-validation-render.png` vs. `WEB02A-validation-render.png`)

| Comparison | Global / Regional MAE | PSNR | Pixels > 5% | Assessment |
| :--- | :---: | :---: | :---: | :--- |
| **Full Hero (`1920 × 1080`)** | **`0.43 / 255` (`0.169%`)** | **`41.60 dB`** | `0.554%` (`0.089%` > 15%) | **PASS** — Visually indistinguishable at hero framing |
| — Monitor & Light Bar | `0.02 / 255` | `64.76 dB` | `0.000%` | Identical |
| — Upper Typography Wall | `0.03 / 255` | `63.36 dB` | `0.000%` | Identical |
| — Forest Guardian Frame | `0.14 / 255` | `56.14 dB` | `0.000%` | Identical |
| — Pegboard & Left Plant | `0.54 / 255` | `42.19 dB` | `0.701%` | Clean 8-sided holes & leaf silhouettes |
| — Sukuna Tapestry | `1.08 / 255` | `41.64 dB` | `0.762%` | Natural folds, artwork & stitched rim preserved |
| — Cased Red Car & Acrylic | `0.52 / 255` | `40.53 dB` | `1.077%` | Clean reflections & silhouette |
| — Vintage Racer & Puzzle Cube | `0.62 / 255` | `40.14 dB` | `1.631%` | Clean simplified cube bevels |
| — Goku Figurine | `0.46 / 255` | `40.00 dB` | `0.801%` | Exact pose, hair, face, and folds |
| — Keyboard & Desk Foreground | `0.92 / 255` | `35.99 dB` | `1.831%` | Keycaps identical; subtle bevel normal delta noted below |
| — Yellow Supercar (`#28`) | `1.67 / 255` | `31.24 dB` | `3.971%` | Clean body/spoiler/gold rims; subtle rim-spoke normal shifts at sub-pixel scale |
| **Close-Up: Pegboard & Plant (`02`)** | `0.42 / 255` | **`42.97 dB`** | `0.674%` | **PASS** — Indistinguishable side-by-side |
| **Close-Up: Tapestry (`03`)** | `0.91 / 255` | **`42.26 dB`** | `0.605%` | **PASS** — Indistinguishable side-by-side |
| **Close-Up: Keyboard (`04`)** | `0.63 / 255` | **`40.03 dB`** | `1.395%` | **PASS** — Keycaps, legends, spacing identical |
| **Close-Up: Both Cars (`01`)** | `0.49 / 255` | **`39.67 dB`** | `1.179%` | **PASS** — Improved `+5.21 dB` after fix pass |

### 7.2 Honest Visual Differences & Diagnostics Summary
1. **Regressions Caught & Fixed During Validation:**
   - Initial Batch A car pass caused a glossy shading pinch on the Yellow supercar's thin carbon spoiler and slight spoke thinning on the Red cased car's front rim (`34.46 dB` close-up); fixed by separating thin aero/carbon & outer rim tiers with unwelded `26°` sharp edges (`39.67 dB` close-up).
   - Initial Batch D astronaut suit decimation (`0.56`) created a faint vertical chest crease (`05_astronaut_helmet_diagnostic.png`); reverted cleanly to lossless `4,478`-tri suit geometry.
   - Initial Batch D keyboard chassis batching stripped its `WEIGHTED_NORMAL` modifier; restored `WEIGHTED_NORMAL`, lifting close-up PSNR from `37.99 → 40.03 dB`.
2. **Minor Residual Differences Observed (Acceptable at Hero Distance):**
   - **Red Cased Car Front Rim (`01_cars_closeup_comparison.png`):** Under extreme macro zoom, one thin inner spoke edge on the `5`-spoke alloy rim shows very minor angular simplification compared to the `10.3k`-tri original wheel; completely invisible inside the acrylic case at hero and centered camera distances.
   - **Keyboard Lower Front Bevel (`WEB02B-difference.png`):** The `6×` amplified diff heatmap reveals a thin `~2–4%` specular-angle shift along the bottom front purple chassis bevel from re-evaluated weighted normals; imperceptible to the eye in `04_keyboard_closeup_comparison.png` and `WEB02B-validation-render.png`.
   - **Tiny Collapsed Car Micro-Slots (`2–4` hidden slots per car):** Sub-millimeter `Bolt`, interior `Speaker`, and wheel `Disc_Hat`/`Dark.001` slots collapsed during decimation; invisible from all exterior angles including lifted stress-test angles.
3. **Multi-Angle & Animation Stress-Test Diagnostics:**
   - `05_astronaut_helmet_diagnostic.png`: Spotless white pressure suit, mirrored gold visor, cleanly aligned helmet & collar, crisp 8-sided pegboard holes behind it.
   - `06_centered_camera_diagnostic.png`: Clean full-desk view from archived `Camera_Desk_Level_C` (`35 mm`), confirming laptop, pegboard, astronaut, headphones, monitor, cars, cube, lamp, and shelf look crisp from the future intro-pan destination.
   - `07_animation_stress_test.png` *(in-memory only, never saved)*: Verified 14 simultaneously lifted/rotated controllers (`CTRL_YellowSportsCar`, `CTRL_CasedSportsCar`, `CTRL_DisplayCaseCover`, `CTRL_MechanicalKeyboard`, `CTRL_Mouse`, `CTRL_GokuCollectible`, `CTRL_DeskDiaryCover`, `CTRL_DiaryPen`, `CTRL_TWSLeftEarbud`/`RightEarbud`, `CTRL_PuzzleCube`, `CTRL_LaptopHinge`, `CTRL_DeskLamp`, `CTRL_PegboardAstronautHelmet`) — zero detached parts, clean car undersides & silhouettes, intact hinges and pivots.

---

## 8. Deferred Optimization Opportunities & Remaining Risks (Handoff to WEB02C)

1. **Material Baking (35 procedural materials):** `Desk | Natural oiled oak`, `Wall | Warm neutral mineral paint`, `Tapestry | Printed matte cotton` weave, `Desk Mat`, `Phase 2 | Lamp diffuser glow`, `Keyboard` PBT, `Laptop` aluminum/keycaps, `Light bar` brushed metal, `Pegboard` birch, and `Riser | Honey oak` still use Cycles procedural nodes and must be baked in WEB02C.
2. **Car Material Atlasing (`160 → ~10` primitives):** Both supercars still carry `~49` body + `7–10` wheel material slots each; baking/atlasing them in WEB02C is the single largest remaining draw-call win.
3. **Trailing Plant Foliage Baking & Scale Normalization (`24` deferred scales, `61` leaf primitives):** Bake the 5 translucent procedural leaf shaders, normalize the remaining `24` trailing-plant non-unit scales, and collapse leaves via `InstancedMesh` or per-vine batches.
4. **Optional Pegboard Further Reduction (`19,966 → < 1,000` tris):** If mobile performance profiling later demands further triangle cuts, the 527 physical 8-sided holes can be baked into an alpha/normal/AO hole map on a beveled birch board in WEB02C.
5. **Texture Compression & Resizing (`135 MB → < 45 MB` GPU VRAM):** Transcode all textures (including newly baked PBR/ORM maps) to KTX2 (BasisU UASTC/ETC1S) and downscale far-left `1024×1024` headphone PNGs (`el101_*`) to `512×512` in WEB02C.
6. **Three.js Glass/Translucency & Lighting Risks:** The `8` transmissive glass/polycarbonate materials (`Display case`, `TWS`, `Shelf bottle`, `Forest Guardian glazing`) and Cycles shadow gobos (`Window shadow mask`, `Upper gallery soft sun flag`, `Right return wall`/`Ceiling` `visible_shadow=False`) remain unchanged for WEB02C/Three.js recreation.
7. **Tapestry Pin Attribute Export:** Bake `Top corner pins` (`44` verts) to `COLOR_0.r` before GLB export in WEB02C.
