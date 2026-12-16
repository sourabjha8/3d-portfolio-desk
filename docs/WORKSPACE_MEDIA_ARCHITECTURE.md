# Workspace media architecture

The primary cinematic workspace uses offline-rendered Blender/Cycles media. The portfolio opens on the full-quality 1920 × 1080 PNG rendered during the fidelity investigation from frame 0 of the approved master camera. The PNG lives in [public/workspace](../public/workspace/). The file is published losslessly. Image decoding cues the existing intro. An image error releases the heading.

## Why the portfolio was still rendering in WebGL

WEB03–WEB05 established the live scene. RND01 lived at `/rnd01/` as an isolated comparison and its final handoff kept production on the existing baseline while motion and delivery were reviewed. The later hero implementation instantiated `WorkspaceApp` at the root and passed scroll progress to its live camera and animation director. The fidelity audit subsequently showed an image-quality gap already present inside the live renderer. An original PNG inside the existing mask matched the source pixel for pixel at 1920 × 1080. [Rendering experiment](RND01_RENDERING_EXPERIMENT.md)

## Layout and playback

- [Hero expansion](../src/animations/heroExpansion.ts) owns the existing Lenis/GSAP timeline, typography offsets and clipping geometry. The surface retains its layout size throughout scroll and the reveal exposes more of its image. The surface moves on the device-pixel grid and media preserves its aspect ratio with `object-fit: cover`.
- [Workspace media](../src/workspace/workspaceMedia.ts) receives normalized progress and can use ordered, media-query-selected motion sources. The native picture accepts responsive `source` declarations. The approved PNG remains visible while motion loads or if motion is unavailable, and stays in use for reduced motion or data saving.
- The video adapter keeps the element paused and seeks to the latest requested time on the same timeline in either direction. The sequence adapter draws into a fixed intrinsic-size Canvas 2D buffer and reuses RND01’s bounded, directional WebP cache. A decoded frame replaces the previous one once available.
- The default entry supplies the approved still and one 48 fps clip for expansion, Controlled Weightlessness and Cinematic Descent. Scroll maps those phases to Blender frames 0–24, 24–72 and 72–132 respectively. The extra scroll distance for Cinematic Descent starts at the existing Controlled Weightlessness endpoint. Lenis supplies the momentum in both directions and the still returns at the top. Motion and final delivery assets are under design review. The opt-in [WebGL experiment](../src/workspace/webglExperiment.ts) loads through a dynamic import at `?workspace=webgl`. Existing `?view=scene` and `?aspect=16x9` diagnostics remain available. [MOTION02 report](MOTION02_ANIMATION_REPORT.md) · [Cinematic Descent](CINEMATIC_DESCENT.md)

## Limited delivery proof

The opening frame comes from the original master. The earlier architecture proof used two desktop poses from the RND01 checkpoint, frames 48 and 72. It used the master’s Cycles sample ceiling of 150, OpenImageDenoise and AgX at 1920 × 1080.

| Proof pose | PNG | WebP Q94 | RGB PSNR against the PNG |
| --- | ---: | ---: | --- |
| Opening | 2,534,180 bytes | 269,542 bytes | WebP 41.77 dB, H.264 39.95 dB |
| Expansion | 2,617,681 bytes | 304,492 bytes | WebP 39.83 dB, H.264 38.46 dB |
| Dispersal | 2,626,116 bytes | 301,738 bytes | WebP 40.27 dB, H.264 38.77 dB |

The H.264 proof uses CRF 14, 4:2:0 and all-intra frames, packaged as a 1.48 MB, 2 fps sample for seek tests. Its size and cadence describe this three-pose proof. A production codec or resolution choice needs a moving sequence and device tests.

Chrome’s native comparison used a 1952 × 1112 CSS viewport at DPR 1. The 1920 × 1080 image occupied a 1920 × 1080 CSS surface throughout, with one source pixel per physical pixel. The visible mask grew from 1904 × 701 to 1920 × 1080. Interior pixels matched the source before, during and after expansion. The default hero loaded the picture with WebGL disabled, with zero WebGL context attempts and zero scene asset requests.
