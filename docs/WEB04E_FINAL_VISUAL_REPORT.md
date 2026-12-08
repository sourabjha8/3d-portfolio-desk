# WEB04E — Final cinematic color and rendering polish

## Visual result

**Preset C** is the default. It brings the monitor blues, ochre clothing, yellow car and warm oak closer to the approved Blender image while retaining the cloud highlights and readable shadows. Preset B is a gentler grade with the approved WEB04D optics and AA. Preset A restores the WEB04D look. All three frontend captures use the 16:9 lock, a `1920 × 1080` drawing buffer, DPR `1`, and a hidden development panel.

To reopen the approved WEB04D settings in the current build, use `?aspect=16x9&quality=high&visualPreset=web04d-baseline&hud=0` or use **Reset WEB04D** in the development panel. **Reset WEB04E** restores preset C and the approved AO, focus, and DOF defaults. The labeled comparison sheets preserve each frame's composition and include enlarged details where indicated.

| Deliverable | Evidence |
| --- | --- |
| Approved baseline and recovery settings | [Approved WEB04D hero](../references/WEB04D/WEB04D-candidate.png) · [Pre-change WEB04D capture](../references/WEB04E/WEB04D-baseline.png) · [Recoverable snapshot](../references/WEB04E/WEB04D-visual-snapshot.json) |
| Final browser hero | [Clean WEB04E hero](../references/WEB04E/WEB04E-final-hero.png) · [Exported visual configuration](WEB04E_FINAL_VISUAL_CONFIG.json) |
| Controlled comparisons | [WEB04D vs. WEB04E](../references/WEB04E/WEB04D-vs-WEB04E.png) · [Blender vs. WEB04E](../references/WEB04E/Blender-vs-WEB04E.png) · [A–C and Blender](../references/WEB04E/presets-A-C-vs-Blender.png) |
| Detail diagnostics | [Car-edge isolation](../references/WEB04E/car-edge-diagnostics.png) · [AA on thin geometry](../references/WEB04E/aa-edges-comparison.png) · [Keyboard and mat](../references/WEB04E/foreground-dof-diagnostics.png) |

## Grade and depth of field

The existing composer keeps the scene, GTAO/contact and DOF in linear HDR. The output pass runs optional HDR edge AA, Three.js AgX, a luminance-preserving chroma grade with a restrained S-curve, and one sRGB transfer. The curve anchors black and white. It applies separate shadow and highlight controls, a small warm midtone adjustment with blue protection, and hue-preserving chroma compression as channels approach the gamut limits. The grade approximates the approved Medium High Contrast appearance without importing a Blender LUT. Exposure stays at `0.83`. [Blender color management](https://docs.blender.org/manual/en/4.5/render/color_management.html)

C uses contrast `0.34`, saturation `1.12`, warmth `0.025`, shadow lift `−0.035` and highlight lift `−0.018`. The oak and Goku's skin and fabric gain color through the output grade. Monitor highlights, framed art and tapestry retain their source maps and material overrides. C reduces the foreground circle-of-confusion scale from `1.70` to `1.44` (**15.3%**). The `20%` reduction was also tested. The selected value retains more keycap definition than WEB04D and keeps mild optical falloff across the mat. The background scale stays at `1.45`, with `f/4.0` and target focus `1.108610 m` at the hero. [Foreground comparison](../references/WEB04E/foreground-dof-diagnostics.png)

## Anti-aliasing and car edges

The browser's default framebuffer has native antialiasing. The composed render uses its own half-float target, so framebuffer AA does not resolve scene geometry rendered into that target. The GPU supported `2×`, `4×` and `8×` for `RGBA16F`. Turning off composer MSAA made the spoiler, curved roofline and wheel silhouette visibly more jagged. Turning off dynamic shadows changed the stipple and contrast around the wheel and skirt, while finer silhouette irregularities persisted. A matte car probe changed bright specular pinpoints. Removing the car's atlases changed interior shading and tire detail, while the separate racing number and silhouette remained. This points to geometric coverage at the silhouette and a mixture of shadow and material sampling inside it.

C keeps `4×` HDR MSAA and adds a short `0.75 px` filter at high-contrast depth discontinuities in the existing output pass. The filter uses the full-resolution GTAO depth already available on High. Switching it off left an interior wallpaper crop pixel-identical at 1080p. The car and pegboard comparisons show the largest improvement when HDR MSAA is enabled, with a smaller change from the depth-edge filter. The test also covered shelf supports and keyboard bevels. The `8×` experiment is included in the measurements. Medium keeps the existing HDR MSAA and Low uses the graded output with HDR MSAA off. Both skip the depth-edge filter. [Car-edge isolation](../references/WEB04E/car-edge-diagnostics.png) · [Thin-edge comparison](../references/WEB04E/aa-edges-comparison.png)

## Motion and controls

The diagnostic camera pans `0.10 m` and approaches the target `0.13 m` while the keyboard and yellow car lift and rotate. The real-time shadow and contact response follows the moving props. The hero camera's transform and projection and all `70` controllers' resting transforms matched exactly after restoration. The monitor light bar starts off. The production panel provides the A–C presets, grade and AA controls, WEB04D and WEB04E resets, and a tested JSON export alongside the existing lighting, materials, AO, focus and object controls. [Moved camera and props](../references/WEB04E/diagnostic-motion.png) · [Moving GTAO/contact buffer](../references/WEB04E/diagnostic-motion-ao.png)

## Performance and loading

Chrome WebGL2 on ANGLE D3D11, NVIDIA GeForce RTX 3050 6 GB Laptop GPU. All rows use High quality, a **1920 × 1080** drawing buffer and **DPR 1**. Measurements start after 32 warm-up frames and cover at least four seconds and 90 frame intervals. GPU frame time is the median of the rolling WebGL timer-query readings. [Raw validation metrics](../references/WEB04E/validation-metrics.json)

| Configuration | Mode | Avg FPS | Median / P95 frame (ms) | GPU frame (ms) | Draw calls |
| --- | --- | ---: | ---: | ---: | ---: |
| WEB04D A · 4× MSAA | Static | 76.26 | 12.8 / 25.7 | 13.06 | 2,067 |
| WEB04E C · 4× MSAA + edge filter | Static | 75.88 | 11.8 / 25.6 | 13.09 | 2,067 |
| WEB04E C · 4× MSAA, edge filter off | Static | 75.90 | 13.7 / 25.9 | 13.12 | 2,067 |
| WEB04E C · 8× MSAA, edge filter off | Static | 71.34 | 9.9 / 26.0 | 13.98 | 2,067 |
| WEB04E C · 4× MSAA + edge filter, repeat | Static | 75.35 | 15.0 / 25.6 | 13.17 | 2,067 |
| WEB04D A · 4× MSAA, repeat | Static | 75.44 | 10.3 / 25.7 | 13.21 | 2,067 |
| WEB04D A · 4× MSAA | Camera and props moving | 73.18 | 13.0 / 27.1 | 13.55 | 2,033–2,120 |
| WEB04E C · 4× MSAA + edge filter | Camera and props moving | 71.27 | 10.9 / 26.3 | 13.57 | 2,033–2,120 |

The selected edge filter shares the output draw. Static GPU time was within the run-to-run spread of 4× MSAA alone. The 8× probe added approximately 0.9 ms of static GPU time in this session. During motion, C's raw focus tracked the monitor between `1.01201` and `1.108608 m`, within `0.000001 m` of the independently projected depth.

| Browser cache | Asset load | GLB fetch / parse and transcode | First-frame compilation | Navigation to ready |
| --- | ---: | ---: | ---: | ---: |
| Cold | 758.2 ms | 331.2 / 420.5 ms | 688.5 ms | 1,786 ms |
| Warm, with HTTP revalidation | 594.6 ms | 104.1 / 487.8 ms | 7,950.6 ms | 8,755 ms |

The warm run reduced asset load time. Shader initialization dominated the warm run's time to ready, and the two loads provide individual observations of that cost.

### Production build cross-check on Intel Iris Xe

The fresh headless Chrome production run used ANGLE D3D11, High quality, a locked `1920 × 1080` drawing buffer and DPR `1`. The run exercised the three presets, both resets, the JSON download and temporary camera and prop motion. The hero camera and all 70 controller transforms matched their initial values after restoration. The browser recorded zero console errors, warnings or failed requests.

| Configuration | Mode | Avg FPS | Median / P95 frame (ms) | GPU frame (ms) | Draw calls |
| --- | --- | ---: | ---: | ---: | ---: |
| WEB04D A | Static | 6.43 | 140.5 / 250.9 | 149.81 | 2,067 |
| WEB04E C | Static | 4.35 | 87.0 / 501.1 | 214.56 | 2,067 |
| WEB04D A | Camera and props moving | 3.64 | 133.4 / 792.3 | 195.68 | 2,117–2,120 |
| WEB04E C | Camera and props moving | 4.22 | 120.3 / 524.1 | 206.58 | 2,117–2,120 |

Cold and warm asset loading took `4.46 s` and `4.27 s`. First-frame initialization took `36.62 s` and `8.45 s`, with `46.07 s` and `15.40 s` to ready. The large frame-time spread on this session limits the precision of A-to-C GPU deltas. High at 1080p fell short of interactive frame rates on this integrated GPU. [Raw production measurements](../references/WEB04E/validation-metrics.json)

## Remaining differences from Blender

Cycles still shows richer local bounce around the oak and practical lamps, cleaner subpixel car details, and a different reflection on the clear TWS lid. Real-time shadow samples can remain visible on thin, dark parts. Transparent items continue to borrow opaque depth for DOF. The targeted AA filter reduces silhouette stair-stepping while leaving coplanar and interior shading detail to the existing assets and lighting. WEB04E covers the static visual finish and diagnostic movement only.
