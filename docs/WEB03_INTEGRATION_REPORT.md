# WEB03 — Three.js Website Foundation and Runtime Integration Report

- **Phase:** `WEB03` (Browser Foundation, Modular Three.js Runtime & Visual Baseline)
- **Date:** `2026-12-08`
- **Local Dev Server:** `http://127.0.0.1:5173/` (`npm run dev`, Vite `6.4.6`)
- **Stack:** Vite `6.4.6`, TypeScript `5.8`, Three.js `0.187.0`, GSAP `3.12` + `ScrollTrigger`, native CSS
- **Assets Used (Untouched):** `public/models/workspace.glb`, `public/environment/workspace-golden-hour.exr`, `public/environment/window-shadow-mask.glb`, `public/environment/upper-wall-attenuation-mask.png`, self-hosted `public/decoders/basis/basis_transcoder.{js,wasm}`

---

## 1. Architecture Summary

The runtime is organized into focused TypeScript modules under `src/`:

- `src/main.ts` & `src/app/WorkspaceApp.ts` — WebGL capability fallback, lifecycle orchestration, resize handling, render loop.
- `src/config/sceneConfig.ts` — Verified hero camera spec, lighting/exposure defaults, quality presets, room shadow overrides, and the 8 documented transmissive material specs.
- `src/engine/RendererManager.ts` — `WebGLRenderer` (`AgXToneMapping`, `SRGBColorSpace`, `PCFShadowMap`), DPR capping, responsive stage & optional 16:9 lock (`?aspect=16x9`).
- `src/engine/AssetLoader.ts` & `src/engine/SceneLoader.ts` — `GLTFLoader` with `MeshoptDecoder`, self-hosted `KTX2Loader` (`detectSupport(renderer)` called prior to loading), native WebP support, `EXRLoader` + `PMREMGenerator`, and weighted async progress reporting.
- `src/engine/CameraManager.ts` — Strictly preserves exported `Camera_R04C_A | Reference Match` transform, `41.284046°` 16:9 FOV (`HORIZONTAL` sensor fit on narrow viewports), `near = 0.025`, `far = 30.0`, plus an isolated `OrbitControls` inspection camera and reset control.
- `src/engine/LightingManager.ts` — OpenEXR PMREM IBL, golden-hour `DirectionalLight` positioned behind `window-shadow-mask.glb` (`z = +2.04 m`) so dynamic 3×3 window mullions cast onto walls and moving props, localized soft front-left & desk-bounce fills, and `worldToLocal`-parented practical lights (`CTRL_DeskLamp`, `CTRL_PegboardMiniLamp`, and resting-OFF `CTRL_MonitorLightBar`).
- `src/engine/MaterialManager.ts` — Independent `emissiveMap` display access, monitor light bar diffuser toggle, 8 transmissive material profiles + lightweight glass fallback, tapestry sheen & `_pin_weight` verification, room shadow overrides (`Right return wall` & `Ceiling slab` `castShadow = false`), and `upper-wall-attenuation-mask.png` directional attenuation on `Room | Continuous main wall`.
- `src/engine/ObjectRegistry.ts` — Maps all `70` `CTRL_*` controllers from `docs/WEB02E_EXPORTED_NODE_REGISTRY.json` + live scene, excludes all `34` `[QuantizedMesh]` child nodes from animation targets, captures rest snapshots, and provides exact restore & movement tests.
- `src/engine/QualityManager.ts` & `src/engine/PerformanceMonitor.ts` — High / Medium / Low presets and live measured `renderer.info` / `performance.now()` telemetry.
- `src/animations/AnimationDirector.ts` & `src/animations/sequences/index.ts` — GSAP + `ScrollTrigger` architectural scaffolds for Sequences `01`–`06` (inactive in WEB03).
- `src/ui/OverlayUI.ts` & `src/ui/DebugPanel.ts` — Minimal loading/error overlays and collapsible dev-only control & telemetry panel.

---

## 2. Key Technical Findings & Visual Fixes

1. **Window Shadow Mask Alignment (Root Cause of Flat WEB02E Preview):**
   - `window-shadow-mask.glb` sits at `z = +2.04 m` in Three.js world space, whereas Blender's raw `SUN` gizmo position was `z = +1.83 m` (behind the mask relative to the sun vector `(-0.310, -0.420, -0.853)`). Projecting the Three.js `DirectionalLight` shadow camera backward along `-sunDirection` (`6.2 m` behind target) restored the exact 3×3 golden-hour window mullion projection across the wall, framed painting, and shelf while putting the right corner and tapestry in natural shadow.
2. **Tapestry Sheen & `_PIN_WEIGHT` Investigation (`tapestry_pin_weight_max_quant_delta = 1`):**
   - **Sheen:** Blender exported `KHR_materials_sheen` with `sheenColorFactor = [1, 1, 1]` without a `sheenWeight` field, causing Three.js default `sheen = 1.0` to wash out the tapestry. Applying Blender's verified `sheen = 0.17` restored deep matte crimson cotton shading.
   - **`_PIN_WEIGHT` Verification:** Confirmed **comparison artifact, NOT a weight mismatch**. `EXT_meshopt_compression` reordered vertices for GPU cache locality, so index-by-index diffing between `workspace-reference.glb` and `public/models/workspace.glb` yielded `maxIdxDelta = 1`. Position-matched comparison confirms all **44** pinned vertices remain at the exact top cloth corners with normalized `BufferAttribute.getX(i)` values in `[0.0, 1.0]` (`maxWeightDelta = 0.000119`).
3. **Display Glare & Acrylic PMMA Clarity:**
   - Reduced `envMapIntensity` on `Display | Ultrawide Monitor Content` (`0.18`) and `Display | Laptop Content` (`0.25`) to prevent HDR reflection washout while keeping both `emissiveMap`s independently replaceable.
   - Set `Display case | Optically clear PMMA` / seams to `FrontSide` physical transmission (eliminating double-sided Fresnel fogging) and switched `Forest Guardian | Anti-reflective glazing` to the documented lightweight transparent specular overlay.

---

## 3. Measured Runtime Validation (Chrome D3D11 WebGL — RTX 3050 Laptop, 1920×1080)

All values below are **directly measured** at runtime (`renderer.info`, `performance.now()`, CDP network/console logs — zero estimates):

| Metric | High Tier | Medium Tier | Low Tier |
| --- | ---: | ---: | ---: |
| **FPS (measured)** | `138.4` | `144.0` | `144.0` |
| **Frame Time (measured)** | `7.22 ms` | `6.95 ms` | `6.95 ms` |
| **Draw Calls (`renderer.info.render.calls`)** | `1,276` | `1,276` | `1,133` |
| **Triangles (`renderer.info.render.triangles`)** | `914,598` | `914,598` | `836,961` |
| **GPU / Scene Textures** | `123 / 128` | `123 / 128` | `123 / 128` |
| **Sun / Desk Lamp Shadow Map** | `2048 / 1024` | `1024 / 512` | `1024 / OFF` |
| **Physical Transmission Pass** | Enabled (7 mats) | Enabled (7 mats) | Alpha-specular fallback |

- **Measured Asset Load Time (localhost):** `802.5 ms` total (`workspace.glb`: `799.6 ms`, `workspace-golden-hour.exr`: `413.1 ms`, `window-shadow-mask.glb`: `63.1 ms`, `upper-wall-attenuation-mask.png`: `38.2 ms`).
- **Console / Network Audit:** **`0` console errors, `0` console warnings, `0` network failures**; self-hosted `/decoders/basis/basis_transcoder.js` and `.wasm` returned HTTP `200`.
- **Camera Preservation:** `Camera_R04C_A | Reference Match` verified at `(-0.525422, 0.835136, 1.200410)`, `vfov = 41.284046°`, `near = 0.025`, `far = 30.0` (`maxPositionDeltaM = 0`, `maxQuaternionDelta = 0.000001`). Inspection mode & reset verified `0` hero camera drift.
- **Controllers & Object Movement:** All `70/70` `CTRL_*` controllers accessible (`34` `[QuantizedMesh]` nodes excluded). Lifted/rotated `CTRL_MechanicalKeyboard`, `CTRL_Mouse`, `CTRL_YellowSportsCar`, `CTRL_GokuCollectible`, `CTRL_UltrawideMonitor`, and `CTRL_LaptopHinge`, confirmed dynamic shadow updates with zero stale baked shadows, and restored all 6 with **`positionDelta = 0`, `quaternionDelta = 0`**.
- **Monitor Light Bar:** Verified resting OFF (`#000000`, `0.0`), toggled ON (`#ffebd2`, `emissiveIntensity = 3.5`, `SpotLight = 4.5`), and restored cleanly to OFF.
- **Production Build (`npm run build`):** Passed cleanly in `1.11 s` (`tsc --noEmit` + `vite build`, zero errors).

---

## 4. Visual Deliverables

- **Actual Browser Hero Screenshot (`1920×1080`):** [`references/WEB03-browser-hero.png`](../references/WEB03-browser-hero.png)
- **Blender vs. Browser Side-by-Side Comparison:** [`references/WEB03-blender-vs-browser-comparison.png`](../references/WEB03-blender-vs-browser-comparison.png)

### Remaining Focus for WEB04 (Cinematic Visual Matching)
- Subtle `AgX - Medium High Contrast` S-curve / tone-mapping contrast polish to deepen keycap crevices and dark oak shadows further.
- Optional High-tier half-resolution SSAO / contact grounding and subtle optical-axis DOF (`1.108610 m`, `f/4.0`) once visual grading begins in WEB04.
- Major draw-call optimization (`1,276` → instancing Rubik's cube / trailing plant leaves & transmission pass reduction) remains deferred to WEB05 as planned.
