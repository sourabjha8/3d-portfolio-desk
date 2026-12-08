# WEB05B — Native-resolution visual performance

**Balanced** starts at 1.0 render pixel per CSS pixel on desktop. It retains the approved hero camera, golden-hour lighting and grade. AO and denoising run at half width and height. The primary HDR color, opaque focus depth and DOF output stay at the drawing-buffer resolution. Balanced uses 2× HDR MSAA and a 12-tap optical gather. High uses 16 taps and selective physical refraction. Ultra recovers WEB04E. [Rendering configuration](WEB05B_RENDERING_CONFIG.json)

## Resolution and render path

WEB05 Balanced rendered a 1536 × 742 CSS viewport into a 1152 × 556 color buffer at 0.75×. That was approximately 64% fewer pixels than the reported 1920 × 927 WEB04E framebuffer. The browser then stretched the complete rendered frame. The composer path had already set its targets from the physical drawing buffer once. There was no second DPR multiplication.

WEB05B keeps the complete HDR frame at native resolution. The DOF gather samples full-size color and depth and returns the center color inside the focal band. Half-size AO gets its own target and shares that full-size depth when DOF or edge filtering needs it. The final grade still uses a single AgX conversion and sRGB transfer. The optimized presets shade and submit the live scene every frame. They reuse depth, screen coverage and the occlusion textures while geometry and camera are stationary. Camera motion redraws view-dependent buffers, and caster motion also invalidates shadows.

The adaptive path first pauses AO and DOF and tests the native buffer again. It reaches Low’s reduced resolution only after another sustained slow window. Manual ratio and quality selections lock the benchmark settings. Use `?quality=ultra&aspect=16x9&hud=0` for WEB04E and `?reference=web05&aspect=16x9&hud=0` for WEB05 Balanced. The development panel exposes both recovery commands and ratios from 0.75× to 1.25×. [WEB04E configuration](WEB04E_FINAL_VISUAL_CONFIG.json) · [WEB05 configuration](WEB05_RENDERING_CONFIG.json)

## Controlled comparisons

Headless Chrome 158 used the hardware-accelerated Intel Iris Xe with ANGLE D3D11. The CSS viewport was 1920 × 1080 and the original hero camera was locked to 16:9. The development panel and adaptive resolution were off. Windows and GPU scheduling varied between runs, so differences of a few FPS are directional. The scene assets, lighting preset and artwork were held fixed. Ultra used its approved full-resolution shadow maps and physical glass, and B–E used the same optimized material and lighting settings.

| Configuration | Drawing buffer | Avg FPS | Median / P95 frame (ms) | GPU (ms) | Draw calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · WEB04E Ultra | 1920 × 1080 | 7.81 | 102.9 / 217.3 | 124.56 | 2,067 |
| B · WEB05 Balanced at 0.75× | 1440 × 810 | 40.62 | 24.3 / 54.7 | 22.73 | 573 |
| C · WEB05 settings at 1.0× | 1920 × 1080 | 30.68 | 28.3 / 119.1 | 32.75 | 573 |
| D · Native with 16-tap DOF | 1920 × 1080 | 32.22 | 25.7 / 106.7 | 33.87 | 298 |
| E · WEB05B Balanced with 12-tap DOF | 1920 × 1080 | 30.60 | 18.1 / 121.0 | 43.39 | 298 |
| E at 0.75× | 1440 × 810 | 42.02 | 16.3 / 88.0 | 19.53 | 298 |
| E at 0.85× | 1632 × 918 | 39.56 | 16.7 / 85.4 | 26.35 | 298 |
| E at 1.25× | 2400 × 1350 | 19.53 | 25.3 / 177.7 | 58.20 | 298 |
| High native, selective physical refraction | 1920 × 1080 | 18.66 | 47.4 / 107.4 | 52.94 | 563 |

Native Balanced kept the same static throughput as C’s native WEB05 configuration in this run, while restoring optical DOF and reducing draw calls from 573 to 298. The 0.75× WEB05 reference was faster and visibly coarser. The 1.25× test gained little apparent detail at the same display size for the measured GPU cost. In a separate 1536 × 742 CSS viewport at browser DPR 1.25, Balanced kept a 1536 × 742 buffer and the manual 1.25× setting produced 1920 × 927. [Native browser frame](../references/WEB05B/E-WEB05B-final.png) · [WEB04E, WEB05 and WEB05B](../references/WEB05B/WEB04E-vs-WEB05-vs-WEB05B.png) · [A–E comparison](../references/WEB05B/presets-A-E.png) · [Monitor, keyboard, cars and pegboard crops](../references/WEB05B/sharpness-closeups.png)

## Optical blur and antialiasing

| Configuration | Drawing buffer | Avg FPS | Median / P95 frame (ms) | GPU (ms) | Draw calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Native, DOF disabled | 1920 × 1080 | 28.19 | 27.3 / 118.2 | 34.91 | 297 |
| A · 0× HDR MSAA | 1920 × 1080 | 23.57 | 31.1 / 103.5 | 38.49 | 298 |
| B · 0× HDR MSAA with depth-edge AA | 1920 × 1080 | 23.16 | 29.4 / 126.4 | 40.51 | 298 |
| C · 2× HDR MSAA | 1920 × 1080 | 24.01 | 32.7 / 102.0 | 41.99 | 298 |
| D · 4× HDR MSAA | 1920 × 1080 | 21.50 | 28.0 / 166.2 | 43.99 | 298 |
| Native with full-resolution AO | 1920 × 1080 | 23.76 | 29.0 / 157.7 | 43.68 | 298 |

The monitor crop changed by **0.043 luma levels out of 255** with DOF enabled versus disabled. The near keyboard and desk soften outside focus. At 12 versus 16 taps, the full-frame absolute luma difference averaged **0.31 levels**. The lower tap count retained the 16-tap appearance in these captures. Full-resolution AO changed the full image by **0.39 luma levels** on average relative to half-resolution AO, with the monitor crop effectively identical. The final profile keeps half-resolution AO plus full-size focus depth.

At identical resolution, depth-edge AA left the interior wallpaper crop pixel-identical, but 2× HDR MSAA cleaned up more of the thin pegboard and bezel edges. The 4× preset added about 2 ms GPU in this sweep and produced only a small further improvement at viewport scale. High and Balanced use 2× MSAA alone when supported. Canvas framebuffer AA operates separately from the HDR geometry resolve. [Native AA crops](../references/WEB05B/native-AA-closeups.png) · [Native DOF-off frame](../references/WEB05B/native-DOF-off.png)

## CPU, GPU and motion

The reported 21.54 ms frame interval and 10.96 ms GPU time measure different things. The first includes frame scheduling and delivery. The second measures elapsed GPU work between submitted timer commands. CPU and GPU work can overlap, and the counters use separate rolling windows.

In the native stage profile, the median interval was **29.0 ms** and CPU render submission was **28.0 ms**. Inside submission, the scene measured **23.6 ms CPU**. Scene updates took **0.4 ms**, shadow validation **1.1 ms**, and depth validation **0.6 ms**. Four target binds took **0.1 ms** total CPU, with timer polling below 0.01 ms at the median. The corresponding scene GPU query was **25.53 ms** and the optical gather **6.10 ms**. The bottleneck involved scene submission and GPU work together. Submission includes any waits inside WebGL driver calls, and this profiler did not force GPU synchronization to separate them. With the profiler off, the hidden-panel run with GPU timing disabled reached 30.55 FPS. A separate visible-panel run was 21.54 FPS and showed high variance. Hidden telemetry remains suspended and detailed instrumentation stays opt-in.

The browser verified all **70 controllers** and exact rest-state restoration. A camera-only step regenerated the depth and AO passes with **zero** shadow draws. Moving the keyboard regenerated the view buffers and **729** shadow draws. Focus moved from **1.10861 m** at rest to **0.97436 m** and returned to its starting value. The production build and JSON export passed, and the browser reported zero console errors in normal validation.

| Motion configuration | Drawing buffer | Avg FPS | Median / P95 frame (ms) | GPU (ms) | Draw calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| B · WEB05 Balanced | 1440 × 810 | 13.45 | 76.3 / 108.5 | 35.33 | 1,174–1,302 |
| C · Native WEB05 settings | 1920 × 1080 | 12.10 | 67.0 / 149.0 | 44.96 | 1,174–1,302 |
| E · Native WEB05B Balanced | 1920 × 1080 | 8.23 | 94.3 / 509.5 | 79.02 | 1,175–1,303 |
| Native adaptive fallback, AO and DOF paused | 1920 × 1080 | 15.24 | 61.5 / 124.4 | 36.71 | 961–1,025 |
| Low | 1024 × 576 | 32.74 | 31.0 / 47.7 | 13.32 | 549–612 |

The warmed motion stress moves the camera and four controllers with the monitor light bar on. It is heavier than the static hero or a camera-only move. Native Balanced remains the image-quality default. The native adaptive fallback retained the full color buffer and improved stressed motion to **15.24 FPS** by pausing AO and DOF. Low was the fastest motion tier at **32.74 FPS**. These short headless motion runs fell below the 60 FPS target, with significant slow frames on the Iris Xe. The browser verified the fallback order and both recovery switches.

[Raw timings, stage counters and validation](../references/WEB05B/validation-metrics.json)
