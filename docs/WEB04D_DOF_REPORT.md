# WEB04D — Cinematic depth of field

## Visual result

Preset **D** is the High-tier default. It keeps the monitor wallpaper and light bar readable, softens the keyboard, mouse and cutting mat, and eases detail on the artwork, shelves and tapestry. B leaves the foreground grid and distant cloth sharper than the Cycles reference. C softens the keycaps and tapestry lettering more than the reference. D is the closest of the four captures. In the central wallpaper crop, switching DOF on changes mean absolute luma by **0.02 / 255**. Mean image luma shifts by **0.50 / 255** with exposure fixed at `0.83`.

| Capture | Evidence |
| --- | --- |
| Pre-change WEB04C and recovery settings | [Clean 1920 × 1080 baseline](../references/WEB04D/WEB04C-baseline.png) · [Snapshot and recovery query](../references/WEB04D/WEB04C-postprocessing-snapshot.json) |
| Selected WEB04D | [Clean 1920 × 1080 candidate](../references/WEB04D/WEB04D-candidate.png) · [Exported settings](WEB04D_DOF_SETTINGS.json) |
| Controlled optical comparisons | [DOF off/on](../references/WEB04D/dof-off-on.png) · [Presets A–D](../references/WEB04D/presets-A-D.png) · [Approved Blender vs. WEB04D](../references/WEB04D/blender-vs-web04d.png) |
| Detail crops | [Monitor and light bar](../references/WEB04D/closeup-monitor.png) · [Keyboard and cutting mat](../references/WEB04D/closeup-keyboard.png) · [Acrylic car case](../references/WEB04D/closeup-acrylic-car.png) · [TWS case](../references/WEB04D/closeup-tws-case.png) |

The hero frames use the exported camera at 16:9 with DPR 1 and a hidden development panel. A–D share the same artwork correction, lighting and AO. Preset A uses WEB04C postprocessing with DOF off. The separate pre-change capture records the original material state and can be reproduced with the snapshot query.

## Framed artwork glare

With the linear composer path held fixed, toggling AO changed the artwork crop by **0.39 / 255** mean absolute luma. Hiding the glazing reduced the veil by **5.12 / 255**, and it remained visible. Reducing the opaque print's `specularIntensity` from `0.40` to `0.08` reduced the veil by **11.00 / 255** with glazing visible and AO on. The crop's luma standard deviation rose from **29.29 to 33.69 / 255**. The specular adjustment still reduced the veil by **11.05 / 255** when environment lighting was temporarily removed, isolating direct-light specular as the dominant cause. The glass already uses a `0.006` alpha blend with transmission disabled. The output conversion audit confirmed one AgX and one sRGB conversion on the composed path. The correction is a one-material runtime override that retains the print texture, frame, glazing and approved lighting. [Before/after AO and glazing diagnostics](../references/WEB04D/artwork-glare-diagnostics.png)

## Camera and postprocessing

`Camera_R04C_A | Reference Match` loaded at `(-0.525422, 0.835136, 1.200410)` with quaternion `(0.083120, -0.255986, 0.022098, 0.962847)`, vertical FOV `41.284046°` at 16:9, and clip range `0.025–30 m`. The loaded `Focus_R04C_Monitor_Left_Center` node is at `(-0.12, 1.025, 0.174)`. Its dot product along the camera's forward axis gives **1.108610 m**, with a straight-line distance of **1.119791 m**. The live scene retained all 70 controllers and the monitor light bar was off.

Three.js's installed `BokehPass` renders a separate depth pass and uses a depth difference scaled by `aperture` and clamped in UV space. WEB04D instead reuses the existing GTAO depth. It converts `26.877253 mm` and `f/4.0` into a thin-lens circle-of-confusion radius using the active projection and drawing-buffer height. D uses a `±0.075 m` focus band, `1.70×` foreground and `1.45×` background radius scales, and a `7.5 px` radius cap at 1080p. The deterministic disk gather rejects samples across depth discontinuities and retains the original color at focused pixels. The composer runs `RenderPass → GTAO/contact → DOF → OutputPass` in linear HDR with AgX and sRGB applied at output. HTML and the development panel sit outside the canvas.

The depth buffer describes opaque surfaces. Car-case acrylic and clear TWS components retain their composited color and borrow depth from the opaque surface behind them. The cases remain visible. Their thin clear rims soften differently from Cycles, particularly on the TWS lid. The browser also retains sharper silhouettes and a few isolated dark seam pixels on the keyboard at 1:1. The remaining tonal differences include the reference's warmer lighting and stronger AgX look.

## Motion, resize and runtime controls

- A separate camera moved `0.13 m` horizontally and approached `0.22 m` along the hero's forward direction. Focus tracked the projected depth within `0.000001 m`. The exponential focus transition kept changes continuous while the monitor remained the intended subject. The hero camera's transform delta was zero. [Horizontal](../references/WEB04D/diagnostic-camera-horizontal.png) · [Approach](../references/WEB04D/diagnostic-camera-approach.png)
- The keyboard and yellow car were temporarily lifted and rotated, then exercised in motion. Focus tracked the moving keyboard pivot from `0.728407` to `0.739524 m` with less than `0.003 m` of smoothing lag. Both controllers returned to their exact rest position, quaternion and scale, and all 70 controller snapshots matched at the end. Two stationary candidate captures were byte-identical. [Moved objects](../references/WEB04D/diagnostic-moved-objects.png)
- At `1280 × 900`, the responsive projection updated and focus stayed at `1.108610 m`. Manual focus at `0.700 m`, target selection, both reset actions and the diagnostic views worked in the browser. Reduced motion applied the selected depth immediately. The WEB04D panel also exposes aperture, radius cap and near/far strength alongside the existing controls. The JSON download was verified in the production build. [Depth](../references/WEB04D/diagnostic-depth.png) · [Focus plane](../references/WEB04D/diagnostic-focus-plane.png)

## Performance

Headless Chrome WebGL2, ANGLE D3D11, RTX 3050 6 GB Laptop GPU, **1920 × 1080, DPR 1**. Each row uses a warmed window of at least 4.9 seconds and 90 frame intervals. GPU time is the median of the renderer's rolling WebGL timer-query readings. Motion uses the same temporary camera path for both configurations.

| Configuration | Mode | Avg FPS | Median / P95 frame (ms) | GPU (ms) | Draw calls |
| --- | --- | ---: | ---: | ---: | ---: |
| WEB04C High, DOF off | Static | 19.22 | 47.1 / 77.8 | 51.80 | 2,066 |
| WEB04D High, D | Static | 19.14 | 46.8 / 78.3 | 51.86 | 2,067 |
| WEB04C High, DOF off | Camera motion | 19.41 | 46.8 / 77.6 | 51.67 | 2,119 |
| WEB04D High, D | Camera motion | 18.83 | 47.1 / 78.4 | 52.99 | 2,120 |
| Medium, DOF off | Static | 19.74–19.77 | 46.9–47.1 / 77.5–78.4 | 46.94–47.69 | 2,066 |
| Medium, 16-sample DOF | Static | 19.36–19.88 | 46.6–46.9 / 77.0–78.4 | 47.95–48.80 | 2,067 |
| Low, DOF off | Static | 28.37 | 31.4 / 47.1 | 31.40 | 1,133 |

The paired High rows show one additional fullscreen draw with no additional scene geometry. They come from the development cross-check, where throughput was similar across the four windows. The production run reached `49.29 FPS` in the baseline static window and around `19 FPS` in subsequent High windows. This variability limits the precision of the GPU overhead estimate and makes the results specific to this session. Medium and Low rows use the production run. `npm run build` passed, and the production browser run recorded zero console errors, warnings or failed requests. [Production and development measurements](../references/WEB04D/validation-metrics.json)

High keeps full-resolution WEB04C AO plus the 24-sample DOF gather. Medium defaults to DOF off to protect frame time and avoid visible stair-stepping from its half-resolution AO depth on thin edges. The debug toggle can enable the 16-sample Medium pass. Low keeps DOF off. [Medium DOF diagnostic](../references/WEB04D/diagnostic-medium-dof.png)
