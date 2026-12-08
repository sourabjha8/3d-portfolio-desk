# WEB05 — Real-time rendering performance

The production default starts at **Balanced** and measures frame cadence before changing quality. **Ultra** recovers the approved WEB04E grade, optics, lighting, materials and camera. Use `?quality=ultra&aspect=16x9&hud=0` for a clean reference or **Reset to WEB04E** in the development panel. [Approved WEB04E configuration](WEB04E_FINAL_VISUAL_CONFIG.json)

## Matched browser benchmark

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
