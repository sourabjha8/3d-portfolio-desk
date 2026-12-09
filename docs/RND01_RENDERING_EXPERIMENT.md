# RND01 — Cinematic rendering experiment

## Preview

Open the [Canvas 2D study](http://127.0.0.1:5198/rnd01/) for the automatic two-second opening. Scroll to lift the keyboard, cars, and cube and approach the monitor as the light bar turns on. Scroll up to reverse the movement. The [video version](http://127.0.0.1:5198/rnd01/?media=video) uses the same rendered sequence. The [static version](http://127.0.0.1:5198/rnd01/?motion=off) goes directly from the hero to the HTML work section.

From the repository root, run `node experiments/rnd01/serve.mjs` if the local server is closed. The experiment lives at `experiments/rnd01/`. The current production build, when available, is served at the same origin's root for side-by-side testing.

## What the interaction needs

| Interaction | Implementation |
| --- | --- |
| Automatic opening and hold | An authored camera clip runs once, then holds its last frame. The HTML headline is available immediately. |
| Object dispersal and reverse scroll | Native scroll selects an authored frame. Each prop has independent Blender keys. A visitor can control timing and direction along the same path. |
| Approach, light-bar spill and focus | Camera, focus and light curves share one timeline. Using full frames keeps reflections, illumination and occlusion coherent when the timeline reverses. |
| About, portfolio and navigation | HTML provides the reading order, links, focus targets and a keyboard-operable disclosure. |
| Arbitrary prop placement or independent lighting choices | Live 3D becomes useful if a later brief requires genuinely independent scene state. The current interactions are authored. |

## Blender study

The experiment is derived from `blender/MASTER_Workspace.blend`. The authoring script creates a new checkpoint at `.artifacts/rnd01/RND01_Workspace.blend`, with separate desktop and portrait cameras. The desktop opening starts on the approved camera's matrix and focus position, verified to a tolerance of 0.000001, with its original lens and optical settings. Cycles, AgX, packed materials, and the original lighting drive the render. The four selected props use their existing pivots. A keyed area light and diffuser in the checkpoint provide the light-bar demonstration.

The first proof was rendered at 960 × 540. It exposed a tight centered composition, so the staged camera was moved back for the desktop rest shot. The final prototype runs on a 24 FPS timeline. At 2.0 s it reaches the centered pose and begins the scroll range. The full motion lasts 4.5 s, from exact opening pose to monitor close-up. Lossless PNG renders are under `.artifacts/rnd01/lossless/`, outside the browser media directory. This is an animation proof. The source master uses a 150-sample ceiling, and the delivery test used a 24-sample ceiling with denoising.

The 810 × 1440 portrait camera moves closer to center earlier and keeps the keyboard visible under the monitor. It leaves the upper wall for HTML typography. The browser demo delivers the independently framed portrait still and accessible work content on narrow portrait screens. The checkpoint includes the portrait animation keys and three rendered poses for a later physical-device test. The desktop centered hold crops the front of the keyboard, while the subsequent lift brings it into the composition. [Authored poses and portrait test](../references/RND01/motion-study.png)

The matched 1920 × 1080 stills show the Canvas frame preserving the Cycles wall bounce, soft keycaps, acrylic outline and bright earbud case. The live Three.js High capture has stronger keyboard and mat contrast, a darker figurine and a different wall-light gradient. Canvas measured **40.18 dB RGB PSNR** against the Cycles PNG. Live High measured **19.18 dB** against the same image, with the lighting, geometry and material differences included in that number. Neither comparison scores artistic quality. [Matched overview](../references/RND01/matched-overview.png) · [Detail at native pixels](../references/RND01/matched-crops.png) · [Blender](../references/RND01/blender-starting-frame.png) · [Canvas](../references/RND01/canvas-starting-frame.png) · [Three.js](../references/RND01/three-starting-frame.png)

The browser captures show the opening hold, the light bar during the last scroll pose and the static portrait view. The unannotated dispersal image is Canvas readback. [Resting desktop](../references/RND01/canvas-resting-hero.png) · [Dispersal and light bar](../references/RND01/canvas-dispersal.png) · [Dispersal frame](../references/RND01/canvas-dispersal-frame.png) · [Portrait browser](../references/RND01/portrait-browser.png)

## Frame delivery and encoding

The poster loads independently of the animation. The Canvas player buffers the opening, then plays each pose at a target of 24 FPS. A decode miss extends the pose's hold during automatic playback. The native scroll position selects the remaining authored frames directly. The cache loads the target first, keeps neighbors and several full-resolution waypoints, and biases prefetch toward the current direction. It aborts out-of-window requests, closes evicted `ImageBitmap` objects, and holds the last rendered pixels during a miss. Rapid reversals may skip authored poses to catch up with the current input. The displayed buffer follows the viewport up to the source pixel density.

| Source | Q82 average | Q89 average | Q94 average |
| --- | ---: | ---: | ---: |
| 1920 × 1080 | 138.5 kB · 37.80 dB | 195.9 kB · 39.30 dB | 295.5 kB · 40.69 dB |
| 2560 × 1440 | 196.9 kB · 38.95 dB | 283.7 kB · 40.54 dB | 433.7 kB · 41.98 dB |

The table uses the opening, an airborne pose, and the final close-up. The 1080p candidates are downsampled from the same 1440p renders so the encoding comparison holds the composition constant. PSNR measures RGB error against the lossless image at each candidate's resolution. At 1080p, Q89 keeps the thin window lines, car markings, figurine shading and acrylic rim close to the source. Q82 softens small high-contrast edges and loses more of the monitor gradient detail. The soft foreground keycaps are already in the Cycles focus plane. The exposed wood line, desk mat and acrylic have different fine-detail limits across the source poses. Native 1440p gives a sharper result on a 1440p screen and costs about 45% more per test frame at Q89. [Equal-pixel crops](../references/RND01/encoding-crops.png) · [Encoder measurements](../references/RND01/encoding.json)

The delivered Q89 sequence contains **109 frames averaging 200.1 kB**, from 181.4 to 214.9 kB each, for **21.81 MB** across the full path. The separate 1080p poster is **219.8 kB** and the portrait poster is **97.4 kB**. The H.264 MP4 is **9.88 MB**, about 55% smaller than the full WebP set. It uses CRF 17, 4:2:0 chroma, a six-frame keyframe interval and fast-start metadata. Its decoded first frame measured 38.54 dB RGB PSNR. Video can reuse information across frames, while each WebP is independently decodable. The first-frame comparison is a snapshot and the browser tests cover temporal behavior. [Video decoded frame](../references/RND01/video-decoded-first.png) · [H.264 compatibility](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Video_codecs#avc_h.264) · [WebP compatibility](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types#webp_image)

The short timing study samples the same half-second move from frame 16 to frame 28. The 24 FPS clip has 13 poses at 41.7 ms intervals. The 30 FPS clip renders 16 genuine subframe poses at 33.3 ms intervals. The 960 × 540 WebP samples totaled 1.12 MB and 1.25 MB, respectively. The 30 FPS candidate has smaller pose steps, with approximately 11% more transfer in this sample. The 24 FPS material comes from downscaled production-size proof frames and the 30 FPS variant is a separate Cycles pass at 960 × 540. Their compressed sizes include those sampling differences. The full browser run used 24 FPS for both delivery methods. [24 FPS sample](../references/RND01/temporal-24fps.mp4) · [30 FPS sample](../references/RND01/temporal-30fps.mp4) · [Temporal measurements](../references/RND01/visual-comparison.json)

## Foreground Chrome comparison

Chrome 159 ran in a visible, focused Windows tab at 1920 × 1080, 100% zoom, DPR 1. The laptop was plugged in on the Balanced power plan. ANGLE reported the RTX 3050 6 GB Laptop GPU. Each cold row used its own fresh Chrome profile. Each warm row revisited the same page in that profile. All three modes loaded over the same loopback HTTP server. Timings are from single runs and varied with browser startup and graphics initialization. This measures the implementation under the tested conditions, with production CDN and physical-phone tests still open.

| Mode | First meaningful visual cold / warm | Animation or scene ready cold / warm | Completed HTTP transfer cold / warm |
| --- | ---: | ---: | ---: |
| Canvas WebP | 2.120 / 0.316 s | 2.205 / 1.158 s | 11.36 / 0.62 MB |
| H.264 video | 6.620 / 0.768 s | 6.874 / 0.734 s | 10.12 / 9.88 MB |
| Three.js High | 66.51 / 18.29 s, app timer | 66.51 / 18.29 s, app timer | 24.31 MB / 2.54 kB |

In the live app, the first meaningful visual is the rendered 3D scene, so the table uses its app timer for both scene readiness and its first rendered scene. The live loader showed earlier at 4.26 s cold and 0.66 s warm. The timer origin is app startup. The Canvas and video values use Chrome's poster paint event and the prototype's playback-ready mark, both relative to navigation. The poster can be ready to draw before Chrome reports its paint. Transfers include completed HTTP requests assigned to the navigation and introductory playback, through the first rest state. Video requested almost the entire MP4 on both visits. The live app cached nearly all of its static assets at repeat load.

The input script sent slow forward wheel steps, larger rapid steps, and seven sudden changes of direction. The live portfolio's wheel control held the rest camera. Its existing WebGL approach and combined-motion benchmarks exercise cameras and props separately from that input control. Each scripted observation window targeted 4.8 seconds.

| Scenario | Canvas callback median / P95 | Canvas exact targets / requested · final lag | Video callback median / P95 | Video exact targets / requested · final lag |
| --- | ---: | ---: | ---: | ---: |
| Idle | 7.1 / 13.8 ms | 0 source changes | 7.0 / 13.7 ms | 0 source changes |
| Slow scroll | 7.0 / 13.7 ms | 20/24 · 2 ms | 7.0 / 13.4 ms | 24/24 · 14 ms |
| Rapid scroll | 7.0 / 13.8 ms | 2/11 · 559 ms | 7.0 / 13.6 ms | 11/11 · 15 ms |
| Direction reversals | 7.0 / 13.8 ms | 2/7 · 298 ms | 7.0 / 13.5 ms | 7/7 · 14 ms |

An exact target counts if Canvas submitted it, or the video reported it through `requestVideoFrameCallback`, before the next target. Final lag measures the last target change to its submission. The Canvas fast tests submitted four and five distinct source changes. Some were intermediate full-resolution poses. Both modes settled on the correct final frames. Canvas logged **40** request aborts through the reversal test and zero frame-load failures. Each mode recorded one long animation frame in slow scroll, at about 119 ms for Canvas and 124 ms for video. Both were free of long-animation-frame entries in the rapid and reversal windows.

Each mode submitted all 49 opening poses including frame zero. The Canvas intro expanded to **5.41 s cold and 4.51 s warm** from its first Canvas draw through the rest pose, as decoding could hold playback. Video covered the same poses in **2.03 s cold and 2.02 s warm**. Chrome's separate video playback counter reported zero dropped frames on cold intro and one on warm intro. That counter includes decoder/compositor activity beyond the 49 distinct observed poses.

Page callbacks are distinct from source changes and monitor presentation. The idle Canvas window had 603 callback opportunities with no new source image. In slow scroll Chrome traced 71 compositor `Display::FrameDisplayed` events while the player submitted 23 distinct images. HTML or compositor updates can contribute to the trace counts. Exact display refresh and physical panel timing are unmeasured. [Browser measurements and callback trace](../references/RND01/browser-foreground.json) · [Video frame callback definition](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)

The Canvas cache peaked at **12 retained 1920 × 1080 bitmaps**, equivalent to **99.53 MB** of RGBA pixels. A separate 1920 × 1080 canvas backing is equivalent to 8.29 MB. These are pixel-byte calculations from tracked bitmap sizes and omit allocator overhead, poster pixels and browser internals. The video decoder's retained surface memory was unavailable, as were comparable GPU elapsed times for Canvas and video.

The live scene recorded 35.1/42.1 ms median/P95 at rest and 35.0/42.1 ms with wheel input. Its independent approach benchmark was **41.6/48.9 ms** with **26.52 ms median GPU time**. Combined motion measured **55.5/62.9 ms** and **49.23 ms median GPU time**. The earlier WEB05 foreground High result was faster, so the live results here are a run on this setup. Chrome's low-power request still selected NVIDIA, leaving integrated results unavailable. [Live benchmark record](../references/RND01/browser-foreground.json) · [Adapter check](../references/RND01/browser-integrated.json) · [Previous WEB05 measurements](WEB05_PERFORMANCE_REPORT.md)

At 390 × 844, DPR 2, the portrait hero used the portrait asset. With reduced motion emulated, the portfolio link moved focus to the HTML work section with zero sequence, video, or manifest requests. No physical phone or second browser was measured. The final replay-specific recheck remains open after automatic approval review declined the extra Chrome run because of a usage limit. The final automatic intro, end pose, and reverse scrub were measured before that review failure. [Portrait browser capture](../references/RND01/portrait-browser.png) · [Accessibility and viewport observations](../references/RND01/browser-foreground.json)

## Architecture decision

| Option | What it buys | Trade-off for this site |
| --- | --- | --- |
| A · Existing Three.js | Live camera, props, light and dynamic reflections within the real-time pipeline. Useful as the working performance and interaction control. | Continuous rendering and shader startup remain. Cycles and live shading visibly differ at matched framing. |
| B · Baked static indirect plus live 3D | A better account of local bounce on the furniture while retaining movable props and live direct shadows. | Needs UVs, linear irradiance calibration, baked receiver variants and live fill. Refraction, focus and dynamic shading still run in the browser. Feasibility is assessed here from RESEARCH01. |
| C · Offline sequence plus HTML | The Blender result carries through the whole authored camera and prop motion. Reverse direction is a frame index, and portfolio content stays semantic HTML. | Output needs separate responsive framing, re-rendering for art changes and a measured transfer and decoded-memory budget. |
| D · Offline sequences plus selective live sections | Keeps the cinematic landing and reserves live 3D for concrete interactions later. | Each live handoff adds visual matching, assets and lifecycle work. |

Take **C** into visual review. The intended interactions share a single authored timeline. Pre-rendering carries the Cycles appearance through movement and keeps semantic HTML independent of the plate. Retain A as the working benchmark during this review. D is a useful extension if a later portfolio section needs live scene state. B would be appropriate if the brief adds independent control of props or lights inside the same scene.

For the next delivery trial, keep the immediate poster and use the short-keyframe MP4 as the lead motion candidate. The measured H.264 variant was smaller as a complete clip and more responsive under seek on this laptop. Keep the WebP player for an A/B test over real network conditions, especially where progressive transfer, direct frame addressing or codec behavior changes the result. Test the cache and video seek behavior on integrated graphics and physical phones, author the real mobile framing, and judge the proposed choreography before migrating the site.

The experimental directory holds the player, local server, benchmark and authoring scripts. Renders and the Blender checkpoint stay in the local artifacts directory. The production site and Blender master remain available as the comparison and recovery points.
