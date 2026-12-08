# WEB04C — Dynamic Ambient Occlusion and Contact Shadows Report

- **Phase:** `WEB04C` (Real-Time GTAO, Dynamic Contact Grounding & Postprocessing Architecture)
- **Date:** `2026-12-08`
- **Selected AO Pipeline:** Native Three.js `0.187.0` `EffectComposer` (`HalfFloatType`, `4× MSAA`) → `RenderPass` → [`WorkspaceGTAOPass`](../src/engine/WorkspaceGTAOPass.ts) (Ground Truth Ambient Occlusion + Poisson Bilateral Denoise + Tight-Radius Screen-Space Contact Pass) → `OutputPass` (single-pass `AgXToneMapping` + `SRGBColorSpace`). Zero extra third-party postprocessing dependencies added.
- **Exported Final AO Config:** [`docs/WEB04C_AO_CONFIG.json`](WEB04C_AO_CONFIG.json)
- **Preserved Invariants:** Approved `Camera_R04C_A | Reference Match` (`maxPositionDeltaM = 0`), approved WEB04A lighting, approved WEB04B material overrides, all `70/70` `CTRL_*` controllers, untouched Blender files/GLB/wallpapers, `Monitor light bar` resting OFF, zero DOF/bloom/vignette/global color grading added.

---

## 1. Architecture & Engineering Decisions

1. **Why Native Three.js `GTAOPass` (Extended as `WorkspaceGTAOPass`):**
   - Physically based horizon-integral AO (Jimenez 2016) + edge-preserving Poisson bilateral denoise, version-matched to `three@0.187.0` without introducing competing postprocessing libraries.
   - **Critical G-Buffer & Shadow Fix:** Stock `GTAOPass._renderOverride()` triggers `renderer.render()` with `shadowMap.autoUpdate = true`, which would redundantly re-render all 3 shadow maps (+~1,200 draw calls/frame) and render `window-shadow-mask.glb` & transparent glass into the AO depth buffer. [`WorkspaceGTAOPass.ts`](../src/engine/WorkspaceGTAOPass.ts) disables `shadowMap.autoUpdate` during the G-buffer pass and excludes `Window_Shadow_Mask_Group` and all 8 transmissive/glass materials cleanly.
   - **Zero-Darkening Emissive Screen Protection & Direct-Light Preservation:** Renders a 2-mesh depth-tested mask for `Ultrawide display panel` and `Laptop display panel` so monitor/laptop wallpapers receive strictly `0%` AO darkening, combined with linear-HDR highlight protection (`directLightProtection = 0.50`) so strong direct golden-hour sunlight stays clean and radiant.
   - **Dynamic Micro-Contact Grounding (Variant D):** Reuses the **exact same depth+normal G-buffer** (0 extra scene geometry draw calls, 0 baked shadows) to run a tight-radius screen-space contact pass (`contactRadius = 0.032 m`, `contactThickness = 0.046 m`, `contactStrength = 0.62`), grounding keyboard keycap gaps, miniature car tires, Goku's base & muscle folds, pegboard 6 mm holes, Rubik's cube, mouse, and monitor stand dynamically.
   - **Single Tone-Mapping & Zero-Overhead Bypass:** [`PostProcessingManager.ts`](../src/engine/PostProcessingManager.ts) renders linear HDR into a `HalfFloatType` `4× MSAA` target so `OutputPass` applies `AgXToneMapping` + `SRGBColorSpace` exactly once (and bypasses directly to `renderer.render()` when AO is disabled on Low tier or Variant A). Also adjusted `Forest Guardian | Anti-reflective glazing`'s lightweight overlay specular (`0.08`) to prevent un-tonemapped linear HDR glare inside `EffectComposer`.
   - **Multi-Pass Telemetry Fix:** Switched `renderer.info.autoReset = false` with explicit per-frame `renderer.info.reset()` so draw calls and triangles measure true full-frame totals across all postprocessing passes.

---

## 2. Controlled Visual Experiments (`1920×1080`, Locked 16:9, No HUD)

| Variant | Configuration | Visual Assessment |
| --- | --- | --- |
| **A — WEB04B Baseline** | [`variant-A-web04b-ao-off.png`](../references/WEB04C/variant-A-web04b-ao-off.png) (`AO OFF`) | Clean lighting/materials, but keycap crevices, car tires, Goku folds, pegboard holes, and desk props slightly float. |
| **B — Subtle GTAO** | [`variant-B-subtle-ao.png`](../references/WEB04C/variant-B-subtle-ao.png) (`intensity: 0.44, r: 0.14m`) | Gentle corner grounding, subtle on tight keycap & tire contacts. |
| **C — Medium GTAO** | [`variant-C-medium-ao.png`](../references/WEB04C/variant-C-medium-ao.png) (`intensity: 0.72, r: 0.19m`) | Strong shelf/wall/desk depth, slightly softer on sub-3 cm micro-crevices. |
| **D — WEB04C Candidate (Selected)** | [`WEB04C-browser-hero.png`](../references/WEB04C/WEB04C-browser-hero.png) (`GTAO 0.72 + Contact 0.62`) | Natural grounding across keyboard keycaps & chassis, car tires, Goku muscles/gi/base, pegboard holes & shelves, Rubik's cube, mouse, monitor stand, and tapestry folds with zero dirty halos and `0%` display darkening. |

- **2×2 Variant Grid:** [`references/WEB04C/WEB04C-variants-comparison.png`](../references/WEB04C/WEB04C-variants-comparison.png)
- **AO OFF vs. AO ON Side-by-Side:** [`references/WEB04C/WEB04C-ao-off-vs-on-comparison.png`](../references/WEB04C/WEB04C-ao-off-vs-on-comparison.png)
- **Original Blender vs. WEB04C Side-by-Side:** [`references/WEB04C/WEB04C-blender-vs-browser-comparison.png`](../references/WEB04C/WEB04C-blender-vs-browser-comparison.png)
- **AO-Only Diagnostic Pass:** [`references/WEB04C/diagnostic-ao-only.png`](../references/WEB04C/diagnostic-ao-only.png)
- **Close-Up Comparisons (AO OFF | WEB04C AO ON | Blender):**
  - [`closeup-1-keyboard-contact.png`](../references/WEB04C/closeup-1-keyboard-contact.png)
  - [`closeup-2-goku-yellow-car.png`](../references/WEB04C/closeup-2-goku-yellow-car.png)
  - [`closeup-3-pegboard-holes-shelves.png`](../references/WEB04C/closeup-3-pegboard-holes-shelves.png)
  - [`closeup-4-desk-accessories-cars.png`](../references/WEB04C/closeup-4-desk-accessories-cars.png)

---

## 3. Animation Compatibility Validation

Temporarily lifted and rotated `CTRL_MechanicalKeyboard`, `CTRL_YellowSportsCar`, `CTRL_GokuCollectible`, `CTRL_Mouse`, and `CTRL_UltrawideMonitor` simultaneously:
- **Live Dynamic Shadows & AO:** Confirmed in [`animation-dynamic-ao-moved.png`](../references/WEB04C/animation-dynamic-ao-moved.png) and [`animation-dynamic-ao-only-moved.png`](../references/WEB04C/animation-dynamic-ao-only-moved.png) that contact grounding and GTAO detach cleanly as objects rise, leaving **zero stale shadows** on the cutting mat or oak desktop and zero temporal flickering.
- **Exact Restoration:** All 5 controllers restored with **`positionDelta = 0`, `quaternionDelta = 0`**.

---

## 4. Measured Performance & Loading Validation (Chrome D3D11 WebGL2 — RTX 3050 Laptop, `1920×1080`, DPR `1.0`)

| Configuration | Mode | Avg FPS | Median / P95 Frame | GPU Frame | Draw Calls | Triangles |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| **WEB04B Baseline (High, AO OFF)** | Static | `70.5–94.6`* | `10.3–14.2 / 12.9–18.7 ms` | `9.73–12.33 ms` | `1,702` | `1,242,328` |
| **WEB04B Baseline (High, AO OFF)** | Moving (5 CTRLs) | `105.7` | `8.90 / 13.10 ms` | `9.24 ms` | `1,702` | `1,242,328` |
| **WEB04C Candidate (High, Full-Res 16s + Contact)** | Static | `72.4` | `13.60 / 18.30 ms` | `13.76 ms` | `2,066` | `1,510,390` |
| **WEB04C Candidate (High, Full-Res 16s + Contact)** | Moving (5 CTRLs) | `77.5` | `12.60 / 17.90 ms` | `12.51 ms` | `2,066` | `1,510,390` |
| **WEB04C High (Half-Res 16s + Contact)** | Static | `99.8` | `9.50 / 14.40 ms` | `9.04 ms` | `2,066` | `1,510,390` |
| **WEB04C Medium (Half-Res 8s + Contact)** | Static | `114.6` | `8.30 / 11.60 ms` | `8.79 ms` | `2,066` | `1,510,390` |
| **WEB04C Low (AO Bypass)** | Static | `126.9` | `7.30 / 10.90 ms` | `6.71 ms` | `1,133` | `836,961` |

*\*Note: Windows laptop GPU boost clocks fluctuate slightly across runs; GPU timer deltas consistently show Full-Res GTAO+Contact adds ~`3.3–4.0 ms` GPU time (`+364` G-buffer/quad draw calls), while Half-Res GTAO+Contact recovers `~4.7 ms` GPU (`99.8 FPS`, `9.04 ms` GPU).*

- **Loading Time Verification:** Asset fetch + Meshopt + 117 KTX2 transcode remains fast (`1.18 s` total asset load), while first-frame ANGLE D3D11 shader compilation measured `10.99 s` (`13.1 s` total wall time — consistent with WEB04B's finding and deferred to WEB05 shader-permutation consolidation).
- **Build & Audit:** `npm run build` passed cleanly in `1.66 s`; `0` console errors, `0` warnings, `0` network failures, and `blender/` untouched.

---

## 5. Ready for WEB04D (Deferred Effects)

[`PostProcessingManager.ts`](../src/engine/PostProcessingManager.ts) is structured cleanly so optional subtle optical-axis Depth of Field (`1.108610 m`, `f/4.0`), selective light-bar bloom, and fine `AgX - Medium High Contrast` tone-curve tuning can be evaluated independently in WEB04D.
