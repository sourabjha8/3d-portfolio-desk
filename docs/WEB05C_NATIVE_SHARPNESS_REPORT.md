# WEB05C — Native desktop sharpness

## Root cause

WEB05B treated one CSS pixel as the desktop native baseline. In `RendererManager.resize()`, Balanced and High forced DPR 1, even when the browser needed more physical pixels. `setPixelRatio()` and `setSize()` sized the drawing buffer to CSS dimensions, while the canvas filled the viewport via CSS. At browser DPR 1.25, a 1920 × 1080 CSS canvas occupied **2400 × 1350 physical pixels** and the browser enlarged the **1920 × 1080** frame. The beauty pass lost 36% of the expected pixel count before that enlargement.

A second path ran from `WorkspaceApp.startRenderLoop()` through `QualityManager.observeFrame()` to the Low preset after sustained slow frames. At the same viewport the old pixel budget reduced the beauty buffer to **1024 × 576**. The browser stretched that frame to 2400 × 1350. The reduced-resolution AO targets operated separately from both paths.

## Native sizing

`RendererManager.resize()` now uses the browser’s DPR and its reported device-pixel content box. Where that box is unavailable, it snaps both CSS edges to device pixels, which also accounts for centered letterboxing. Three.js receives the logical size and DPR together via `setDrawingBufferSize()`. The app updates on viewport changes, device-pixel content changes, and DPR changes. Quality levels change effects independently of resolution. WEB05C runs with adaptive resolution off, and the previous scale override is no longer a rendering input.

The active path uses explicit render targets and has no EffectComposer sizing step. HDR color, the AO composite, optical DOF color and final output use the actual WebGL drawing-buffer dimensions. AO, denoise and contact buffers can be half-size. Fullscreen center reads use integer texel coordinates through AO composition, DOF’s in-focus return and final grading. Neighbor filtering remains available for optical blur and the optional AA passes. Tone mapping and sRGB conversion run once before presentation. The canvas has no blur or transform styling. The development panel’s backdrop filter is limited to the panel footprint.

| Runtime case | Window CSS | Canvas client CSS | Browser / renderer DPR | Expected device box | WebGL output |
| --- | ---: | ---: | ---: | ---: | ---: |
| WEB05B Balanced | 1920 × 1080 | 1920 × 1080 | 1.25 / 1.00 | 2400 × 1350 | 1920 × 1080 |
| WEB05B adaptive Low replay | 1920 × 1080 | 1920 × 1080 | 1.25 / 0.53 | 2400 × 1350 | 1024 × 576 |
| WEB05C Balanced | 1920 × 1080 | 1920 × 1080 | 1.25 / 1.25 | 2400 × 1350 | 2400 × 1350 |
| WEB05C Low | 1920 × 1080 | 1920 × 1080 | 1.25 / 1.25 | 2400 × 1350 | 2400 × 1350 |
| Same CSS size as the earlier 1536 × 742 case | 1536 × 742 | 1536 × 742 | 1.25 / 1.25 | 1920 × 928 | 1920 × 928 |
| Fractional letterbox after DPR change | 1338 × 915 | 1338 × 752 | 1.10 / 1.10 | 1471 × 827 | 1471 × 827 |
| Desktop DPR 1 after resize | 1920 × 1080 | 1920 × 1080 | 1.00 / 1.00 | 1920 × 1080 | 1920 × 1080 |

For the final 2400 × 1350 capture, beauty HDR, AO composite, opaque focus depth, DOF color and final output were all **2400 × 1350**. AO and denoise were **1200 × 675**. The panel and structured browser log show those values separately. The browser also delivered stale device-box values during a DPR transition. WEB05C checks the reported box against the current CSS size and DPR before using it. The physical framebuffer returned to exactly **1920 × 1080** at DPR 1 after the transition.

[Native frame](../references/WEB05C/after-native.png) · [Before and after](../references/WEB05C/before-vs-native.png) · [Resolution panel capture](../references/WEB05C/native-panel-proof.png)

## Sharpness and AA

With DOF on and off at the same native resolution, the sampled wallpaper interior changed by **0.115 luma levels out of 255**, while the foreground keyboard crop changed by **3.63**. The native DOF-off frame resolves individual key edges. Balanced reduces the foreground blur scale from `1.44` to `0.90` and keeps the physical focus target and background softness. Ultra retains the WEB04E optics.

| Native 2400 × 1350 test | Avg FPS | Median / P95 frame (ms) | GPU timer (ms) |
| --- | ---: | ---: | ---: |
| DOF off · 2× MSAA | 20.90 | 31.1 / 78.9 | 82.73 |
| No AA | 16.43 | 31.3 / 359.4 | 91.83 |
| FXAA only | 12.53 | 31.1 / 99.2 | 124.26 |
| 2× HDR MSAA | 12.80 | 30.9 / 185.5 | 119.93 |
| 4× HDR MSAA | 21.43 | 32.0 / 154.6 | 98.49 |

FXAA cleaned some jagged edges but affected more wallpaper texture than geometry MSAA. The 2× resolve retained crisp texture and improved the bezel, pegboard holes and car silhouettes. 4× gave a smaller additional visual improvement at higher multisample storage cost. The measured times varied enough to preclude ranking AA by speed from this sweep alone. Balanced stays on 2×, with FXAA available as an isolated comparison mode. [Six detail crops](../references/WEB05C/native-detail-crops.png) · [Native resolution with the original optics](../references/WEB05C/after-native-matched-optics.png) · [DOF comparison](../references/WEB05C/native-dof-comparison.png) · [AA comparison](../references/WEB05C/native-aa-comparison.png)

## Runtime verification

Headless Chrome 158 used Intel Iris Xe through ANGLE D3D11. At the same physical viewport, WEB05B Balanced averaged **23.35 FPS** while compositing its smaller buffer. Native WEB05C Balanced averaged **19.01–21.33 FPS** in two static windows. The full device-pixel render has a real cost on this GPU. Low is available as a manual simplified-effects setting and uses the same native framebuffer.

Production build and final browser checks passed. The browser reported zero console errors in the completed native sizing and AA runs. All **70 controllers** were present. The camera-only test used **0 shadow draws**, and lifting the keyboard triggered **729**. Focus moved from **1.10861 m** to **0.97925 m**, and the camera and all object transforms matched exactly after restoration. The GLB, artwork and Blender source were preserved. [Resolution readout detail](../references/WEB05C/resolution-panel-detail.png) · [Raw browser evidence](../references/WEB05C/validation-metrics.json)
