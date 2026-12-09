# WEB05 — Real-time rendering performance

**High is the optimized cinematic default.** The foreground comparison showed that Balanced's alpha-blended acrylic lost definition around the display-case edges. High keeps physical refraction for the acrylic case and main TWS shell, contact shadows, and photographic depth of field. It uses half-resolution AO and refraction buffers and retains native device pixels for the main color, focus depth, and output. Balanced and Low remain available as explicit choices. Quality changes leave the main drawing-buffer size fixed. [Native rendering sizing](WEB05C_NATIVE_SHARPNESS_REPORT.md)

**Ultra** recovers the approved WEB04E grade, optics, lighting, materials and camera. Use `?quality=ultra&aspect=16x9&hud=0` or **Reset to WEB04E** in the development panel. **Reset to Optimized Cinematic** restores the High settings. [Approved WEB04E configuration](WEB04E_FINAL_VISUAL_CONFIG.json) · [Current rendering configuration](../references/WEB05/foreground-rendering-config.json)

## Foreground RTX 3050 benchmark

Production Chrome 158 ran in a focused, visible Windows tab on an **RTX 3050 6 GB Laptop GPU** through ANGLE D3D11. The laptop was plugged in under the Windows Balanced power plan. All rows use **1920 × 1080 native output, DPR 1**, 16:9 lock, and a hidden panel. Frame-rate limiting was disabled for the benchmark. Each motion path warmed its scene and light states before a measurement window of at least four seconds. GPU times are medians of available elapsed timer-query samples.

| Preset | Scenario | Avg FPS | Median / P95 (ms) | GPU (ms) | Draw calls |
| --- | --- | ---: | ---: | ---: | ---: |
| WEB04E reference · Ultra | Static | 66.75 | 14.1 / 29.0 | 14.77 | 2,067 |
| WEB04E reference · Ultra | E · Combined | 24.46 | 11.9 / 31.4 | 15.73 | 2,005–2,195 |
| Optimized · High | Static | 183.07 | 5.3 / 7.3 | 5.14 | 563 |
| Optimized · High | A · Opening camera move | 151.75 | 6.3 / 9.2 | 6.21 | 807–855 |
| Optimized · High | B · Moving desk objects | 137.24 | 7.1 / 8.9 | 6.89 | 1,567–1,569 |
| Optimized · High | C · Monitor approach and focus | 151.71 | 6.2 / 12.0 | 6.26 | 664–840 |
| Optimized · High | D · Monitor light bar | 191.17 | 4.8 / 9.0 | 4.80 | 563 |
| Optimized · High | E · Combined | 135.96 | 7.1 / 9.4 | 6.89 | 1,338–1,569 |
| Balanced | Static | 247.73 | 3.8 / 6.0 | 3.48 | 298 |
| Balanced | E · Combined | 173.51 | 5.4 / 9.4 | 5.37 | 1,148–1,303 |

High met the 60 FPS and sub-12 ms GPU targets in the warmed RTX 3050 motion windows. An earlier High combined window reached 93.36 FPS on the same machine. The historical Iris Xe runs below remained slower, and cold shader initialization can still interrupt startup. Static High submitted **547,453 triangles and 563 draws**, down from **1,510,391 triangles and 2,067 draws** in Ultra. The scene itself contains **277,591 unique triangles**. The additional submissions come from drawing surfaces into multiple targets, including light shadows, the refraction background and the AO depth buffer. The WEB03, WEB04E and current counters were collected in different runs, which explains some variation from the values in the brief.

The per-pass profiler sampled the static Ultra scene at **7.55 ms GPU** including shadows and refraction. Its separate samples measured **0.72 ms shadows, 0.35 ms depth, 5.14 ms GTAO and denoise, 0.71 ms contact, 0.17 ms AO composite, 0.51 ms DOF, and 0.64 ms output**. High reused its stationary shadow and AO inputs. Its sampled scene stage was **3.68 ms GPU**, DOF **0.36 ms**, and output **0.13 ms**. Stage queries sample different frames. The original factor-by-factor transmission, shadow, MSAA, edge AA, grading and CPU probes are recorded below and in the historical JSON.

High's camera-only runs issued **zero shadow draws**, while moving casters triggered up to **729 per update**. During the monitor approach, optical-axis focus moved from **1.10861 m to 0.94861 m**. Each scenario restored the hero camera, the light bar and all **70 controllers** exactly. Chrome logged zero errors or warnings. The production build, both reset controls, and JSON download passed. [Foreground timing and per-pass samples](../references/WEB05/foreground-validation.json)

### Visual verification

The matched browser captures use the same 16:9 hero camera, native output, locked viewport, hidden panel, and color grade. The monitor wallpaper and thin pegboard structures retain their detail in High. AA, contact softness, and transparent refraction show smaller differences in the close-ups. Balanced retains the wallpaper at native resolution, with visibly simplified acrylic. This is why High is the default. [WEB04E reference](../references/WEB05/foreground-web04e-reference.png) · [High hero](../references/WEB05/foreground-web05-optimized.png) · [Side by side](../references/WEB05/foreground-reference-vs-optimized.png) · [Nine 100% material crops](../references/WEB05/foreground-detail-comparison.png)

### Telemetry, cache validation and idle behavior

- The live panel reports a 120-frame history, rolling median and P95, isolated GPU stage timers where supported, CSS and drawing-buffer sizes, shadow submissions and update counts, and instancing counts. GPU timer results are asynchronous, and a disjoint event drops every pending sample in that group. Each complete frame resets renderer counters once before the scene and all effect passes. FPS reports callback cadence. GPU time is a separate measurement, and neither metric measures display presentation.
- The five diagnostic motions test camera opening, moving props, focus on approach, light-bar illumination and the combined load. A separate scene test verified that replacing a geometry buffer, changing its index or draw range, and moving a caster invalidate both shadow and AO depth reuse. A camera move invalidates view depth and leaves the world-space shadow cache valid.
- The render loop stays continuous. Static frames reuse shadow maps, depth and occlusion results where valid. Fully stopping the render loop would require reliable invalidation for direct object, material, viewport, focus and timeline changes when GSAP is wired in. The static results measure rendering work with the loop active.

## Historical WEB05 browser benchmark

The tables below describe the original WEB05 optimization batches from before native device-pixel output was locked and High became the default. They retain the original settings and captures for reproducing the earlier comparisons.

Headless Chrome 158 used the hardware-accelerated Intel Iris Xe through ANGLE D3D11 on this Windows laptop. The active Acer power scheme was on battery. Both builds used a 1920 × 1080 CSS viewport, browser DPR 1, the locked hero composition and the same localhost asset files. Lower presets reduce only the internal drawing buffer. The older RTX 3050 and early WEB03/WEB04A figures came from separate sessions.

| Preset | Mode | Buffer / DPR | Avg FPS | Median / P95 frame (ms) | GPU (ms) | Draw calls |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| WEB04E | Static | 1920 × 1080 / 1.00 | 7.55 | 87.2 / 216.8 | 132.31 | 2,067 |
| WEB04E | Motion | 1920 × 1080 / 1.00 | 5.22 | 146.3 / 325.6 | 150.94 | 2,243–2,248 |
| Ultra | Static | 1920 × 1080 / 1.00 | 7.51 | 106.8 / 243.1 | 131.01 | 2,067 |
| Ultra | Motion | 1920 × 1080 / 1.00 | 7.37 | 101.0 / 247.0 | 137.02 | 2,240–2,247 |
| High | Static | 1920 × 1080 / 1.00 | 15.00 | 53.8 / 134.4 | 52.71 | 841 |
| High | Motion | 1920 × 1080 / 1.00 | 10.27 | 99.8 / 122.0 | 62.09 | 1,610–1,616 |
| Balanced | Static | 1440 × 810 / 0.75 | 33.03 | 25.1 / 78.4 | 26.83 | 573 |
| Balanced | Motion | 1440 × 810 / 0.75 | 19.45 | 50.4 / 72.2 | 34.43 | 1,325–1,329 |
| Low | Static | 1024 × 576 / 0.53 | 94.44 | 10.1 / 16.5 | 7.29 | 296 |
| Low | Motion | 1024 × 576 / 0.53 | 36.57 | 27.0 / 45.9 | 22.53 | 619–621 |

Balanced cut static GPU time from **132.31 ms to 26.83 ms** and static draw submissions from **2,067 to 573**. Its motion run stayed below 30 FPS. Low averaged **36.57 FPS** under the same stress, with a 45.9 ms P95, so occasional slow frames remain. Both presets fell short of the 60 FPS motion target on this GPU. The longer panel benchmark used a separate time-based movement path and measured 47.48 FPS on Low with a 34.4 ms P95.

## What drove the regression

- WEB04E's ordinary scene stage drew the opaque workspace twice whenever any physical transmission material was visible. Three.js renders a separate multisampled refraction background with mipmaps. The old lightweight switch reached one named material but missed a GLTFLoader variant of the TWS lid, leaving that redraw active. Balanced and Low now convert every registered variant, while High keeps refraction at half width and height.
- The approved quality rerendered three shadow maps in every resting frame. Optimized tiers reuse live maps and invalidate them when caster transforms, visibility, relevant light settings or instance matrices change. Camera-only motion can use the cached maps. The sun retains its framing coverage.
- Full-resolution GTAO, its denoise, and the separate micro-contact pass account for a substantial portion of Ultra's GPU time. AO, contact and DOF share the opaque depth/normal buffer. High runs half-resolution AO and a 16-sample DOF gather. Balanced runs 8-sample half-resolution AO and skips standalone contact and optical blur.
- Only the scene color target uses HDR MSAA. The postprocessing color targets are single-sample and have no depth attachment. The output stage performs AgX and the sRGB transfer once. There is one scene render path and one depth/normal render when required.
- Runtime instancing matches geometry, material, shadow flags and winding for compatible cube parts, foliage, brackets and wheels. Original scene nodes remain the transform sources. Distinct meshes, mirrored parts and transparent materials retain their own draws.

## Isolated effects

| 1080p effect probe | Avg FPS | Median / P95 frame (ms) | GPU (ms) | Draw calls |
| --- | ---: | ---: | ---: | ---: |
| Direct scene with HDR | 28.02 | 14.8 / 144.5 | 30.98 | 380 |
| Direct scene without HDR | 34.23 | 15.2 / 66.6 | 16.94 | 380 |
| Ultra effects, all shadow maps regenerated | 8.05 | 106.4 / 192.4 | 119.53 | 2,067 |
| Ultra effects, shadow maps reused | 8.29 | 52.1 / 318.1 | 114.57 | 1,096 |
| Ultra effects, sunshine map update only | 6.67 | 71.6 / 284.9 | 161.71 | 1,499 |
| Ultra effects, practical map updates only | 6.80 | 54.1 / 276.9 | 150.01 | 1,664 |
| Cached shadow maps, lightweight glass | 12.31 | 35.1 / 233.5 | 90.83 | 745 |
| Cached shadow maps, half-resolution real refraction | 9.19 | 59.0 / 248.8 | 109.13 | 1,096 |
| Cached shadow maps, AO/contact off | 8.89 | 49.1 / 253.2 | 103.96 | 1,090 |
| Cached shadow maps, half AO and 16-sample DOF | 8.15 | 50.0 / 306.9 | 116.44 | 1,096 |
| Cached shadow maps, half-size DOF target | 6.62 | 51.0 / 423.4 | 178.03 | 1,096 |

Stage queries in Ultra put the scene stage around **70 ms GPU** in one sampled window, including its shadow and refraction work. Separate queries measured **15.0 ms** for all shadow maps, **24–40 ms** for GTAO and denoise across sampled windows, **7–10 ms** for contact, **6–9 ms** for DOF, and roughly **2–4 ms** for output. Stage timings come from different frames, so summing them would overstate their precision. Sunlight submitted 403 shadow draws and the two practical maps together submitted 568. Reusing all three saves all 971 in a resting Ultra frame. Removing real refraction after caching shadows saves another 351 draws.

The 0×, 2× and 4× sampling probes and the grade, edge-filter, HUD, contact and DOF toggles are in the raw results. Short trial windows on this device showed wide timing variation, especially during the later 1080p probes. The small AA, grade and instrumentation timing differences cannot be isolated confidently from that variation. The image crops and the absence of extra post-MSAA resolves support retaining 2× HDR samples for High and Balanced. The half-size DOF target softened in-focus output and did not beat the cached-shadow control in the tested window, so High keeps its 16-tap gather at the active buffer size. The Balanced depth-aware AO upsample probe used full-resolution depth and four weighted taps. It measured 29.39 ms GPU versus 19.80 ms with the current bilinear upscale. Balanced keeps the cheaper path. Production GPU timing is disabled outside debug mode and a hidden HUD skips DOM updates.

[Raw measured frame, GPU, stage, loading and effect data](../references/WEB05/validation-metrics.json) · [Exported rendering presets](WEB05_RENDERING_CONFIG.json)

## Quality and validation

| Preset | Maximum internal size at 16:9 | AA | AO / contact | DOF | Transparent surfaces |
| --- | --- | --- | --- | --- | --- |
| Ultra | Native up to DPR 2 | 4× HDR MSAA and depth-edge filter | Full resolution, 16 samples / on | 24 samples | Full physical refraction |
| High | 1920 × 1080 | 2× HDR MSAA | Half resolution, 8 samples / on | 16 samples | Half-resolution physical refraction |
| Balanced | 1440 × 810 | 2× HDR MSAA | Half resolution, 8 samples / off | Off | Alpha-blended material variants |
| Low | 1024 × 576 | 0× HDR MSAA | Off | Off | Alpha-blended material variants |

The adaptive controller uses sustained median and P95 frame times, a 15-second tier-change cooldown, and a longer threshold for upgrades. Selecting a tier locks it until **Adaptive quality** is enabled again. Adaptation pauses during development benchmarks. If the lowest automatic tier remains unresponsive, or WebGL becomes unavailable, the page displays the approved static hero with a retry control.

The production test found all **70 controllers** and exactly restored the hero camera and object transforms. While Balanced was resting or moving only the camera, the shadow pass submitted **0 draws**. Moving the keyboard submitted **729 shadow draws**, and the following rest window returned to zero. The monitor light bar reached its off state again after the motion benchmark. Production tests reported zero console errors or failed requests. The rendering JSON download and production build both passed. The smoke test verified a sustained-load downgrade, a manual tier lock, cube instance updates and exact restoration, visible monitor-light response, and the approved static fallback after WebGL context loss. [Monitor light bar diagnostic](../references/WEB05/diagnostic-lightbar-on.png) · [Static fallback](../references/WEB05/diagnostic-static-fallback.png)

The scene contains **277,591 unique geometry triangles**. WEB04E submitted **1,510,391 triangles** in the static view after counting color, shadow, transmission and postprocessing work. Balanced submitted **548,741**. The optimized tiers use **26 batches for 113 draw sources**. Original source nodes and logical controller transforms remain available for animation.

The two Ultra and WEB04E browser captures at the same resolution differ by about **0.12 RGB levels out of 255** on average. Balanced keeps the composition and wallpaper, with sharper foreground focus, softer thin edges from internal scaling, and simplified refraction in the acrylic and TWS materials. [Ultra versus Balanced](../references/WEB05/Ultra-vs-Balanced.png) · [Ultra](../references/WEB05/WEB05-ultra.png) · [High](../references/WEB05/WEB05-high.png) · [Balanced](../references/WEB05/WEB05-balanced.png) · [Low](../references/WEB05/WEB05-low.png) · [WEB04E browser baseline](../references/WEB05/WEB04E-before.png)

## Loading

| Localhost run | Assets | GLB fetch / decode and KTX2 transcode | HDR fetch / PMREM | First render CPU submission | Navigation to ready |
| --- | ---: | ---: | ---: | ---: | ---: |
| WEB04E, cold | 2.13 s | 1.46 / 0.66 s | 0.36 / 0.74 s | 12.77 s | 17.59 s |
| WEB04E, warm | 1.94 s | 1.19 / 0.75 s | 0.30 / 0.67 s | 13.81 s | 16.93 s |
| WEB05 Ultra, cold | 2.06 s | 1.13 / 0.92 s | 0.19 / 0.69 s | 14.14 s | 19.11 s |
| WEB05 Ultra, warm | 1.57 s | 0.62 / 0.94 s | 0.23 / 0.33 s | 2.09 s | 4.59 s |
| WEB05 Balanced, cold | 1.73 s | 0.86 / 0.86 s | 0.13 / 0.62 s | 13.40 s | 17.81 s |
| WEB05 Balanced, warm | 1.41 s | 0.53 / 0.88 s | 0.16 / 0.32 s | 1.38 s | 3.21 s |

Ultra submitted its first visible render at 18.80 s cold and 4.22 s warm from application start. Interaction was enabled immediately after submission. These timings do not measure display scanout. The Ultra cold run was slower to ready than the matched WEB04E cold load, and the warm run was faster. Shader initialization remains the largest and most variable startup cost. Quality switches retain the loaded GLB and HDR assets. Transfer measurements are for localhost only.
