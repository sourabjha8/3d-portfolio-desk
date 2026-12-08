# WEB04E — Final cinematic color and rendering polish

## Visual result

**Preset C** is the default. It brings the monitor blues, ochre clothing, yellow car and warm oak closer to the approved Blender image while retaining the cloud highlights and readable shadows. Preset B is a gentler grade with the approved WEB04D optics and AA. Preset A restores the WEB04D look. All three frontend captures use the 16:9 lock, a `1920 × 1080` drawing buffer, DPR `1`, and a hidden development panel.

| Deliverable | Evidence |
| --- | --- |
| Approved baseline and recovery settings | [Pre-change WEB04D hero](../references/WEB04E/WEB04D-baseline.png) · [Recoverable snapshot](../references/WEB04E/WEB04D-visual-snapshot.json) |
| Final browser hero | [Clean WEB04E hero](../references/WEB04E/WEB04E-final-hero.png) · [Exported visual configuration](WEB04E_FINAL_VISUAL_CONFIG.json) |
| Controlled comparisons | [WEB04D vs. WEB04E](../references/WEB04E/WEB04D-vs-WEB04E.png) · [Blender vs. WEB04E](../references/WEB04E/Blender-vs-WEB04E.png) · [A–C and Blender](../references/WEB04E/presets-A-C-vs-Blender.png) |
| Detail diagnostics | [Car-edge isolation](../references/WEB04E/car-edge-diagnostics.png) · [AA on thin geometry](../references/WEB04E/aa-edges-comparison.png) · [Keyboard and mat](../references/WEB04E/foreground-dof-diagnostics.png) |

## Grade and depth of field

The existing composer keeps the scene, GTAO/contact and DOF in linear HDR. The output pass runs optional HDR edge AA, Three.js AgX, a luminance-preserving chroma grade with a restrained S-curve, and one sRGB transfer. The curve anchors black and white. It applies separate shadow and highlight controls, a small warm midtone adjustment with blue protection, and hue-preserving chroma compression as channels approach the gamut limits. The grade approximates the approved Medium High Contrast appearance without importing a Blender LUT. Exposure stays at `0.83`. [Blender color management](https://docs.blender.org/manual/en/4.5/render/color_management.html)

C uses contrast `0.34`, saturation `1.12`, warmth `0.025`, shadow lift `−0.035` and highlight lift `−0.018`. The oak and Goku's skin and fabric gain color through the output grade. Monitor highlights, framed art and tapestry retain their source maps and material overrides. C reduces the foreground circle-of-confusion scale from `1.70` to `1.44` (**15.3%**). The `20%` reduction was also tested. The selected value retains more keycap definition than WEB04D and keeps mild optical falloff across the mat. The background scale stays at `1.45`, with `f/4.0` and target focus `1.108610 m` at the hero. [Foreground comparison](../references/WEB04E/foreground-dof-diagnostics.png)

## Anti-aliasing and car edges

The browser's default framebuffer has native antialiasing. The composed render uses its own half-float target, so framebuffer AA does not resolve scene geometry rendered into that target. The GPU supported `2×`, `4×` and `8×` for `RGBA16F`. Turning off composer MSAA made the spoiler, curved roofline and wheel silhouette visibly more jagged. Turning off dynamic shadows changed the stipple and contrast around the wheel and skirt, while finer silhouette irregularities persisted. A matte car probe changed bright specular pinpoints. Removing the car's atlases changed interior shading and tire detail, while the separate racing number and silhouette remained. This points to geometric coverage at the silhouette and a mixture of shadow and material sampling inside it.

C keeps `4×` HDR MSAA and adds a short `0.75 px` filter at high-contrast depth discontinuities in the existing output pass. The filter uses the full-resolution GTAO depth already available on High. It leaves monitor wallpaper interiors outside those edges. The test also covered the pegboard, shelf supports and keyboard bevels. The `8×` experiment is included in the measurements. Medium keeps the existing HDR MSAA and Low uses the graded output with HDR MSAA off. Both skip the depth-edge filter. [Car-edge isolation](../references/WEB04E/car-edge-diagnostics.png) · [Thin-edge comparison](../references/WEB04E/aa-edges-comparison.png)

## Motion and controls

The diagnostic camera pans `0.10 m` and approaches the target `0.13 m` while the keyboard and yellow car lift and rotate. The real-time shadow and contact response follows the moving props. The hero camera's transform and projection and all `70` controllers' resting transforms matched exactly after restoration. The monitor light bar starts off. The production panel provides the A–C presets, grade and AA controls, WEB04D and WEB04E resets, and a tested JSON export alongside the existing lighting, materials, AO, focus and object controls. [Moved camera and props](../references/WEB04E/diagnostic-motion.png) · [Moving GTAO/contact buffer](../references/WEB04E/diagnostic-motion-ao.png)

## Performance and loading

<!-- WEB04E_PERFORMANCE_RESULTS -->

## Remaining differences from Blender

Cycles still shows richer local bounce around the oak and practical lamps, cleaner subpixel car details, and a different reflection on the clear TWS lid. Real-time shadow samples can remain visible on thin, dark parts. Transparent items continue to borrow opaque depth for DOF. The targeted AA filter reduces silhouette stair-stepping while leaving coplanar and interior shading detail to the existing assets and lighting. WEB04E covers the static visual finish and diagnostic movement only.
