# WEB04A — Cinematic Lighting and Shadow Reconstruction Report

- **Phase:** `WEB04A` (Real-Time Golden-Hour Lighting & Shadow Reconstruction)
- **Date:** `2026-12-08`
- **Reference Target:** [`references/WEB02D-validation-render.png`](../references/WEB02D-validation-render.png) (`Camera_R04C_A | Reference Match`, `1920×1080`, `16:9`)
- **Exported Final Lighting Config:** [`docs/WEB04A_LIGHTING_CONFIG.json`](WEB04A_LIGHTING_CONFIG.json)
- **Camera Lock Verified:** `Camera_R04C_A | Reference Match` untouched at `(-0.525422, 0.835136, 1.200410)`, `vfov = 41.284046°`, `near = 0.025`, `far = 30.0` (`maxPositionDeltaM = 0`, `maxQuaternionDelta = 0.000001`).

---

## 1. Root-Cause Audit of WEB03 Flatness

Inspecting [`LightingManager.ts`](../src/engine/LightingManager.ts), [`sceneConfig.ts`](../src/config/sceneConfig.ts), [`MaterialManager.ts`](../src/engine/MaterialManager.ts), and `docs/WEB02D_LIGHTING_MANIFEST.json` against the Blender render revealed four primary causes:

1. **Missing Shadow-Casting `Warm window bounce` Key Light:** In Blender, `Golden-hour sun` only enters through the 3×3 window cutout (`X ∈ [0.325, 1.078], Y ∈ [1.145, 1.637]` on the main wall), whereas Blender's `18.2 W` shadow-casting `Warm window bounce` DISK light at `(1.28, 1.66, 0.52)` aimed along `(-0.780, -0.548, -0.302)` provides the main directional right-to-left illumination and soft shadows across the wall, pegboard, Goku, keyboard, yellow car, and oak desk — while naturally falling off before the right return wall and Sukuna tapestry. WEB03 omitted this light and compensated with uniform IBL/fills.
2. **Excessive Uniform Ambient / EXR Fill:** WEB03's `environmentIntensity = 0.48` and `HemisphereLight = 0.10` (and even more so the observed debug screenshot's `ambient = 1.26` / `sun = 0.75`) lifted the right return wall, tapestry, and shadow crevices uniformly, flattening directional contrast.
3. **Incomplete Upper-Wall Attenuation Scope:** `upper-wall-attenuation-mask.png` (`Lighting | Upper gallery soft sun flag` at `Z = -0.104 m`) only attenuated `DirectionalLight`, not `Warm window bounce`, missing the soft typography darkening band above the monitor.
4. **Hard Desk Lamp Cutoff & Shadow Frustum Density:** WEB03's `Desk lamp practical` (`penumbra = 0.72`, `shadowRadius = 2.6`) produced a sharp diagonal shadow cut under the monitor bezel, and the sun shadow frustum (`±2.55 m`) had lower texel density than necessary.

---

## 2. Reconstructed Lighting & Shadow Changes

- **Golden-Hour Sunlight (`DirectionalLight`):** Kept verified Blender direction `(-0.309983, -0.419977, -0.852953)` positioned behind `window-shadow-mask.glb` (`z = +2.04 m`), tightened shadow frustum to `left/right = ±2.10 m, top = 1.95 m, bottom = -1.60 m` (`2048×2048`, `PCFShadowMap` Vogel-IGN `radius = 2.3`, `bias = -0.00024`, `normalBias = 0.011`), and rebalanced intensity to `8.8` (`#ffd6b0`).
- **Shadow-Casting `Warm window bounce` (`SpotLight`):** Added at verified Blender coordinates `(1.28, 1.66, 0.52)` aiming toward `(0.188, 0.893, 0.097)` (`#ffe0be`, `intensity = 7.4`, `angle = 1.06 rad`, `penumbra = 0.96`, `distance = 5.2 m`, `decay = 1.50`), casting soft `1024×1024` Vogel-IGN shadows (`radius = 5.8`, `shadow.intensity = 0.90`) on High tier (`512×512` on Medium, disabled on Low).
- **Rebalanced EXR Environment & Localized Fills:** Reduced `scene.environmentIntensity` to `0.27` and `HemisphereLight` to `0.055` while preserving higher per-material `envMapIntensity` (`1.15–1.40`) on metallic cars, gold astronaut visor, shelf helmet, light bar aluminum, and acrylic PMMA so reflections remain crisp. Rebalanced localized `Soft front-left fill` (`0.82`, neutral `#f7f4f0`) and `Desk-level reflected illumination` (`1.15`, warm `#ffe3c4`) without flooding the right wall or tapestry.
- **Physical Ray-Projected Upper-Wall Flag:** Upgraded `Room | Continuous main wall`'s `onBeforeCompile` hook to intersect rays from both `Golden-hour sun` and `Warm window bounce` with the exact Blender flag plane (`Z = -0.104 m`, `X ∈ [-0.622, 0.748], Y ∈ [1.342, 1.912]`) using `upper-wall-attenuation-mask.png` (`sunStrength = 1.0`, `bounceStrength = 0.65`) — zero baked base-color shadows.
- **Practical Lights:** Softened `Desk lamp practical` (`intensity = 7.4`, `angle = 0.94 rad`, `penumbra = 0.93`, `shadowRadius = 4.8`, `shadowIntensity = 0.82`), retained subtle `Pegboard miniature lamp` (`0.30`), and kept `Monitor light bar` strictly OFF at rest (toggle verified `OFF → ON → OFF`).
- **Debug Controls & Recoverable Presets:** Added A/B/C/D preset selector, `Reset WEB03`, `Reset WEB04A`, `Export JSON`, Warm Window Bounce / Desk Bounce / Pegboard Lamp sliders, `PCFShadowMap (Vogel-IGN)` vs `VSMShadowMap` filtering selector, window-mask diagnostic wireframe toggle, and WebGL2 GPU frame timing readout.

---

## 3. Controlled Variants Comparison (`1920×1080`, Locked 16:9, No HUD)

| Variant | Description | Visual Result |
| --- | --- | --- |
| **A — WEB03 Baseline** | [`variant-A-web03-baseline.png`](../references/WEB04A/variant-A-web03-baseline.png) | Flat wall illumination, bright right wall/tapestry, harsh diagonal desk lamp shadow under monitor. |
| **B — Sun Rebalance** | [`variant-B-sun-rebalance.png`](../references/WEB04A/variant-B-sun-rebalance.png) | Stronger sunlit window patch & darker right wall, but left desk/Goku/keyboard lack directional key modeling. |
| **C — Window Shadow + Bounce + IBL** | [`variant-C-window-shadow-ibl.png`](../references/WEB04A/variant-C-window-shadow-ibl.png) | Restores Blender's diagonal wall falloff, pegboard shadows, keyboard left shadow, and deep tapestry mood. |
| **D — WEB04A Candidate (Selected)** | [`WEB04A-browser-hero.png`](../references/WEB04A/WEB04A-browser-hero.png) | Smoothed upper-right bounce transition, velvety desk lamp pool, richer Goku/keyboard/oak desktop depth. |

- **2×2 Variant Grid:** [`references/WEB04A/WEB04A-variants-comparison.png`](../references/WEB04A/WEB04A-variants-comparison.png)
- **Blender vs. WEB04A Side-by-Side:** [`references/WEB04A/WEB04A-blender-vs-browser-comparison.png`](../references/WEB04A/WEB04A-blender-vs-browser-comparison.png)
- **WEB03 → WEB04A → Blender 3-Up:** [`references/WEB04A/WEB04A-progression-comparison.png`](../references/WEB04A/WEB04A-progression-comparison.png)

---

## 4. Measured Performance Validation (Chrome D3D11 WebGL2 — RTX 3050 Laptop, `1920×1080`, DPR `1.0`)

Measured over 130 static frames and 90 animated object-movement frames (`EXT_disjoint_timer_query_webgl2` GPU timing active, `0` console errors, `0` warnings):

| Configuration | Mode | Avg FPS | Median Frame | P95 Frame | GPU Time | Draw Calls | Triangles |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **WEB03 Baseline (High)** | Static | `144.0` | `6.90 ms` | `8.50 ms` | `6.73 ms` | `1,276` | `914,598` |
| **WEB03 Baseline (High)** | Moving (6 CTRLs) | `143.8` | `6.90 ms` | `8.10 ms` | `6.70 ms` | `1,276` | `914,598` |
| **WEB04A Candidate (High)** | Static | `131.7` | `7.50 ms` | `9.60 ms` | `7.72 ms` | `1,702` | `1,242,328` |
| **WEB04A Candidate (High)** | Moving (6 CTRLs) | `132.3` | `7.40 ms` | `9.30 ms` | `7.41 ms` | `1,702` | `1,242,328` |
| **WEB04A Candidate (Medium)** | Static | `111.6` | `7.90 ms` | `12.90 ms` | `7.83 ms` | `1,702` | `1,242,328` |
| **WEB04A Candidate (Low)** | Static | `138.1` | `7.10 ms` | `9.60 ms` | `6.73 ms` | `1,133` | `836,961` |

- **Cost Assessment:** Adding the `1024×1024` shadow pass for `Warm window bounce` added `+426` shadow-pass draw calls (`+0.99 ms` GPU time on High) while remaining well above `130 FPS` even with live object dispersal. Low tier disables both secondary shadow maps automatically (`1,133` draw calls, `6.73 ms` GPU).
- **Dynamic Shadows & Production Build:** Verified live shadow updates across all 6 moved controllers with zero stale baked shadows, exact resting restoration, monitor light bar OFF→ON→OFF, and clean `npm run build` (`1.77 s`).

---

## 5. Remaining Visual Differences (Deferred to WEB04B / WEB04C)

- **Micro-Contact Grounding & Keycap Crevice Depth:** Fine ambient occlusion between individual keyboard keycaps, beneath car tires, and behind the Rubik's cube / Goku base requires screen-space AO (`N8AO` / contact shadows — planned for WEB04C).
- **AgX Medium-High Contrast Look & Subtle Specular Polish:** Blender's `AgX - Medium High Contrast` S-curve gives slightly deeper darks on the monitor sky blue, purple keycaps, and dark green cutting mat than Three.js `AgX Base`, and fine PBR material roughness/clearcoat/wallpaper contrast tuning belongs in WEB04B/WEB04C.
- **Optical-Axis Depth of Field:** Blender's subtle `f/4.0` foreground/background softness (keyboard & tapestry) is intentionally deferred until WEB04C postprocessing.
