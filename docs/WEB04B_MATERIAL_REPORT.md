# WEB04B — Photorealistic Material and Surface Refinement Report

- **Phase:** `WEB04B` (Runtime PBR Material & Surface Refinement)
- **Date:** `2026-12-08`
- **Maintained Override Module:** [`src/config/materialOverrides.ts`](../src/config/materialOverrides.ts) (`71` material overrides across 4 batches)
- **Exported Overrides JSON:** [`docs/WEB04B_MATERIAL_OVERRIDES.json`](WEB04B_MATERIAL_OVERRIDES.json)
- **Preserved Invariants:** Approved `Camera_R04C_A | Reference Match` (`maxPositionDeltaM = 0`), approved WEB04A lighting (`web04a-candidate`), all `70/70` `CTRL_*` controllers, untouched Blender checkpoints, untouched GLB & original wallpapers/artwork, `Monitor light bar` resting OFF, zero SSAO/DOF/global color grading added.

---

## 1. Material Diagnosis & Root Causes Found Before Editing

Inspecting all `213` loaded materials in `public/models/workspace.glb` against `WEB02C_MATERIAL_MANIFEST.json` and 1:1 browser close-ups uncovered six concrete root causes:

1. **Zero Clearcoat Roughness Aliasing (`clearcoatRoughnessFactor = 0.0`):** Exported on all 3 miniature cars (`Paint_Silver`, `Paint_Racing_Blue`, `paint`, `Carbon`), `Shelf helmet`, `Shelf charm`, and all 5 `Trailing plant` leaf materials — creating razor-sharp GGX Dirac specular spikes & shimmering pixels under 4× MSAA.
2. **Keyboard Micrograin Normal Strength (`1.0`) & Shadow Penumbra Grain:** `micrograin_pbt_normal` at `1.0` added high-frequency keycap specular noise; additionally, 1:1 close-ups proved that fine checkerboard dither visible across keycap shadows and Goku's torso is **5-tap Vogel-IGN shadow-map penumbra noise** from `Warm window bounce` (`shadow.radius = 5.8`), *not* texture damage or normal-map failure.
3. **Unaddressed Goku Figurine Materials (`Mat_0..Mat_12`, `material.001`):** Goku's body/skin/gi/hair materials are exported as `Mat_0..Mat_12` and `material.001` (not `Goku | *`), with zero normal maps and `roughness` up to `0.952`.
4. **Display Glare & AgX Highlight Desaturation:** `Display | Ultrawide Monitor Content` at `emissiveIntensity = 1.20` sat too high on Three.js `AgX Base`'s upper desaturation rolloff, while `specularIntensity = 0.364` and `clearcoat = 0.115` added a warm front-fill veil over the blue sky and dark clothing.
5. **Pegboard Bright Through-Holes:** Confirmed `Pegboard | Drilled through-hole birch board` holes go completely through the board to `Room | Continuous main wall` `1.5 cm` behind it. Non-shadow `Soft front-left fill` illuminates the wall visible through the 6 mm holes, while `Pegboard | Exposed birch core` caught grazing light inside the hole cylinders (whereas solid-backed bottom mounting recesses rendered pitch black).
6. **Oblique Texture Aliasing on Desk & Cutting Mat:** `desk_cutting_mat_normal` at `1.0` over-sharpened grid lines at grazing angles, while `Desk | Natural oiled oak` benefited from `16×` anisotropic filtering and richer oiled-wood clearcoat/color depth.

---

## 2. Controlled Material Refinement Batches

All overrides live in [`src/config/materialOverrides.ts`](../src/config/materialOverrides.ts), applied non-destructively over automatic WEB04A baseline snapshots inside [`MaterialManager.ts`](../src/engine/MaterialManager.ts) (with per-material live sliders, `Reset Selected Material`, `Reset WEB04A`, `Reset WEB04B`, and `Export JSON` in [`DebugPanel.ts`](../src/ui/DebugPanel.ts)):

- **Batch A — Keyboard, Mouse, Oak Desktop & Cutting Mat** ([`stage-1-batch-a.png`](../references/WEB04B/stage-1-batch-a.png), [`closeup-1-keyboard-mat-desk.png`](../references/WEB04B/closeup-1-keyboard-mat-desk.png)):
  - Lowered `micrograin_pbt_normal` to `0.22`, softened PBT roughness (`0.50–0.56`) with crisp creamy-white vs rich velvet-purple balance; refined mouse satin polymer (`normalScale: 0.22`, `roughness: 0.50`).
  - Restored warm oiled-oak desktop tone, `clearcoat: 0.16`, `normalScale: 0.60`, and `16×` anisotropy.
  - Darkened & softened green cutting mat (`normalScale: 0.16`, `roughness: 0.84`, `specularIntensity: 0.28`, `16×` anisotropy) to tame digital grid sharpness while preserving the grid design.
- **Batch B — Monitor & Laptop Screens** ([`stage-2-batch-ab.png`](../references/WEB04B/stage-2-batch-ab.png), [`closeup-3-monitor-display.png`](../references/WEB04B/closeup-3-monitor-display.png)):
  - Tuned `Display | Ultrawide Monitor Content` (`emissiveIntensity: 0.90`, `specularIntensity: 0.06`, `clearcoat: 0.02`, `envMapIntensity: 0.06`, `colorMultiplyHex: #000000`) and `Display | Laptop Content` (`emissiveIntensity: 0.92`, `envMapIntensity: 0.12`), restoring cobalt sky blue and shadow contrast while keeping both `emissiveMap`s untouched and independently swappable.
- **Batch C — Goku, Miniature Cars & Metallic Accessories** ([`stage-3-batch-abc.png`](../references/WEB04B/stage-3-batch-abc.png), [`closeup-2-goku-yellow-car.png`](../references/WEB04B/closeup-2-goku-yellow-car.png)):
  - Refined Goku PVC skin (`Mat_0/7/8`, `roughness: 0.54`, `specularIntensity: 0.34`), gi (`Mat_1/2/3/6/12`, `roughness: 0.72`), matte cloth (`0.86`), and silver hair (`material.001`, `roughness: 0.44`) without plastic shine.
  - Replaced `clearcoatRoughness = 0.0` with `0.06–0.14` across all 3 cars, lowered metallic darkening on `Yellow supercar | Paint_Silver` (`metalness: 0.28`, `envMapIntensity: 1.95`) and red cars (`metalness: 0.16`, `envMapIntensity: 1.75`), and boosted metallic reflections on `Light bar`, `Desk lamp`, `Laptop`, `Astronaut | Polished gold visor`, `Shelf helmet`, and `Over-ear` headphones.
- **Batch D — Pegboard, Foliage, Tapestry & Transparent Glass** ([`WEB04B-browser-hero.png`](../references/WEB04B/WEB04B-browser-hero.png), [`closeup-4-pegboard-holes-foliage.png`](../references/WEB04B/closeup-4-pegboard-holes-foliage.png), [`closeup-5-acrylic-metals-tws.png`](../references/WEB04B/closeup-5-acrylic-metals-tws.png)):
  - Deepened `Pegboard | Exposed birch core` (`#30251c`, `roughness: 0.96`, `specularIntensity: 0.08`, `envMapIntensity: 0.12`) and refined `Warm laminated birch` (`normalScale: 0.55`, `16×` anisotropy).
  - Eliminated leaf `clearcoatRoughness = 0.0` aliasing (`0.24–0.26`) with subtle botanical sheen (`0.16–0.18`).
  - Conservative tapestry refinement (`sheen: 0.14`, `normalScale: 0.58`, `16×` anisotropy; `44/2714` `_pin_weight` vertices & double-sided UVs preserved).
  - Boosted specular edge clarity on `Display case | Optically clear PMMA`, `Polished clear seams`, and `TWS` transparent shells while keeping `Forest Guardian | Anti-reflective glazing` on its lightweight transparent overlay.

---

## 3. Performance & Loading-Time Investigation (Cold vs. Warm)

### 3.1 Root Cause of the ~24.4 s WEB04A Load Time
Granular instrumentation in [`AssetLoader.ts`](../src/engine/AssetLoader.ts) and [`WorkspaceApp.ts`](../src/app/WorkspaceApp.ts) isolated **first-frame WebGL shader compilation** as the exact bottleneck (not network transfer or KTX2 transcoding):

| Stage (localhost, Chrome D3D11, RTX 3050) | Cold Load (Cleared Cache) | Warm Load (HTTP Cached) |
| --- | ---: | ---: |
| `workspace.glb` Fetch (`15.82 MB`) | `1,914.1 ms` | `292.3 ms` |
| `workspace.glb` Parse + Meshopt + 117 KTX2 Transcode | `386.8 ms` | `398.8 ms` |
| `workspace-golden-hour.exr` Fetch + PMREM | `1,358.7 ms` (`351.0 ms` PMREM) | `262.6 ms` (`177.7 ms` PMREM) |
| **Total Asset Load (`AssetLoader.loadAll`)** | **`2,303.2 ms`** | **`691.9 ms`** |
| **First-Frame Shader Compile (`renderer.render`)** | **`15,889.1 ms`** | **`4,200–9,877 ms`** |
| **Total Wall Time to First Rendered Frame** | **`19.2 s`** | **`5.2–10.8 s`** |

- **Explanation:** Adding the 3rd shadow-casting light in WEB04A (`Warm window bounce`) alongside `213` `MeshPhysicalMaterial` instances with varying glTF extensions (`clearcoat`, `sheen`, `anisotropy`, `transmission`, `specular`, `ior`) multiplies unique GLSL→HLSL shader permutations compiled synchronously by Chrome ANGLE's D3D11 FXC compiler on frame 0 (and again if shadow filter modes are toggled). This is a prime target for **WEB05** (shader permutation consolidation & async compile prewarming).

### 3.2 Runtime Performance (WEB04A vs. WEB04B — `1920×1080`, High Tier, DPR `1.0`)

| Stage | Mode | Avg FPS | Median / P95 Frame | GPU Time | Draw Calls | Triangles |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| **WEB04A Baseline** | Static | `117.4` | `8.50 / 9.70 ms` | `8.23 ms` | `1,702` | `1,242,328` |
| **WEB04A Baseline** | Moving (6 CTRLs) | `123.1` | `8.00 / 10.50 ms` | `7.88 ms` | `1,702` | `1,242,328` |
| **WEB04B Candidate** | Static | `122.2` | `8.20 / 9.90 ms` | `7.82 ms` | `1,702` | `1,242,328` |
| **WEB04B Candidate** | Moving (6 CTRLs) | `121.9` | `8.20 / 10.20 ms` | `7.98 ms` | `1,702` | `1,242,328` |

- **Result:** WEB04B introduces **zero draw-call or GPU performance regression**, zero console errors/warnings, and a clean `npm run build` (`1.40 s`).

---

## 4. Visual Deliverables (`references/WEB04B/`)

- **Clean 16:9 Browser Hero (`1920×1080`):** [`WEB04B-browser-hero.png`](../references/WEB04B/WEB04B-browser-hero.png)
- **WEB04A vs. WEB04B Comparison:** [`WEB04B-web04a-vs-web04b-comparison.png`](../references/WEB04B/WEB04B-web04a-vs-web04b-comparison.png)
- **Original Blender vs. WEB04B Comparison:** [`WEB04B-blender-vs-browser-comparison.png`](../references/WEB04B/WEB04B-blender-vs-browser-comparison.png)
- **4-Batch Progression Grid:** [`WEB04B-batches-comparison.png`](../references/WEB04B/WEB04B-batches-comparison.png)
- **Close-Up Diagnostics (WEB04A | WEB04B | Blender):**
  - [`closeup-1-keyboard-mat-desk.png`](../references/WEB04B/closeup-1-keyboard-mat-desk.png)
  - [`closeup-2-goku-yellow-car.png`](../references/WEB04B/closeup-2-goku-yellow-car.png)
  - [`closeup-3-monitor-display.png`](../references/WEB04B/closeup-3-monitor-display.png)
  - [`closeup-4-pegboard-holes-foliage.png`](../references/WEB04B/closeup-4-pegboard-holes-foliage.png)
  - [`closeup-5-acrylic-metals-tws.png`](../references/WEB04B/closeup-5-acrylic-metals-tws.png)

---

## 5. Remaining Material & Rendering Limitations (For WEB04C / WEB05)

1. **Ambient Occlusion / Cavity Shadowing (WEB04C):** Deep crevices between keyboard keycaps, Goku's sculpted muscle recesses, tire-to-desktop contact, and the `1.5 cm` wall cavity visible through pegboard through-holes require real-time SSAO (`N8AO`) / contact shadowing in WEB04C — not darker material albedos.
2. **Vogel-IGN Shadow Penumbra Dither:** Fine dither grain on keycap shadows and Goku's torso comes from Three.js r187's 5-tap Vogel-IGN `PCFShadowMap` at `shadow.radius = 5.8` on `Warm window bounce` (can be softened via subtle temporal/post AA or reduced bounce radius in WEB04C).
3. **AgX Medium-High Contrast Look & Subtle Optical-Axis DOF (WEB04C):** The final small contrast/saturation gap on the monitor sky blue, yellow supercar, and Goku's orange gi stems from Blender's `AgX - Medium High Contrast` S-curve vs. Three.js `AgX Base`, alongside Blender's `f/4.0` DOF (`1.108610 m`) — both scheduled for WEB04C.
4. **Cold Shader Compilation Time (WEB05):** Consolidating redundant `MeshPhysicalMaterial` feature permutations (e.g., stripping `clearcoatFactor = 0` extensions that still force `MeshPhysicalMaterial` shaders on matte plastics) will drastically cut the `15.9 s` cold D3D11 FXC compile time in WEB05.
