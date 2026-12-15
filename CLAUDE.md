# Portfolio Web

This workspace is for the web integration phase of the Blender portfolio. The approved static scene is R05C, which includes the extended workspace wall and right return, the desk frames, and the wall-mounted Sukuna tapestry.

## Design system

- Read [design.md](design.md) before making any UI or design change, including typography, colour, iconography, layout or motion. It is the source of truth for approved design decisions. Read [AGENTS.md](AGENTS.md) for the repository-wide workflow.
- Keep approved decisions, [design tokens](design/tokens/), editable Figma artifacts and the [design changelog](design/CHANGELOG.md) in sync. Record discrepancies and get designer approval before changing approved values or finalizing open foundations.

## Scene files

- `blender/MASTER_Workspace.blend` is the approved baseline copied from `R05C-tapestry.blend`. Use it for comparisons and recovery. Save authorized changes to `blender/WEB_Workspace.blend` or a new working checkpoint.
- `blender/WEB_Workspace.blend` is the working copy for later Three.js and GSAP integration.
- `references/R05C-hero-preview.png` is the approved hero composition reference.
- The approved scene has 89 packed file-backed images, including both screen wallpapers and the supplied Sukuna artwork. Its generated image, viewer buffers and built-in font require no sidecar files.
- The Blender copies retain the original render-output paths. Set a path under `.tmp/` when you need to write new previews from a working copy.

## Scene and camera invariants

- The main scene is named `R04A | Final Composition Refinement` in Blender. At frame 0 it uses `Camera_R04C_A | Reference Match` at 1920 × 1080, 100% scale, square pixels, with render border and crop disabled. The other Blender scenes are historical references.
- Preserve the hero camera's world transform, focal length, sensor fit and size, lens shift, depth of field, focus target, perspective and approved framing. Allow the tapestry to crop naturally. Keep the blank wall above the monitor clear for website typography.
- Preserve object names, hierarchy, origins, rest transforms, pivots, parenting, materials, render visibility, scene scale and existing lighting. Keep the window-shadow setup and its existing visibility settings.
- Keep the desk at the far left of the 2.9718 m main wall. Keep the main wall coplanar through the tapestry area, the right return perpendicular, and the room floor and ceiling in place.
- Preserve the wooden desktop, its accessories and display images, and the two floor-supported U-frames. Maintain the relationship to `CTRL_DeskSurface`.
- Keep the Sukuna tapestry on the main wall above the intended bed area. Preserve `CTRL_Tapestry`, the independent cloth mesh and material, the original artwork proportions, the UV maps, and the top-corner pin group.
- Keep the embedded Blender notes `03F | Wallpaper source and replacement` and `R02 | Asset sources and licence` available for later asset work.

## Web integration handoff

- The primary cinematic workspace uses offline-rendered Blender/Cycles media. The opening plate is the lossless master render. GSAP and Lenis drive the existing HTML reveal and clipping mask independently of the media.
- The media layer supports a responsive still, paused video scrubbing or a Canvas 2D image sequence. The MOTION02B review starts on the approved still and scrubs an offline Cycles preview as soon as scrolling starts. Camera movement leads the expansion, and props lift at full size. Final grading, delivery encoding, responsive framing and choreography require review. See [Workspace media architecture](docs/WORKSPACE_MEDIA_ARCHITECTURE.md).
- Three.js remains an opt-in experiment for scenarios that require live scene state. Use `?workspace=webgl` for the experimental hero or `?view=scene` for full-screen diagnostics. Treat the approved frame as the reference rest state and keep mappings to the Blender controllers traceable.
- Reserve `src/` for application code, `public/models/` and `public/textures/` for deployable runtime assets, and `docs/` for integration notes.
- Track exported runtime models and textures used in production. Use `blender/_exports/`, `.artifacts/` or `.tmp/` for disposable export candidates and other generated intermediates. Establish how oversized runtime files will be fetched as part of deployment before changing their tracking rules.
- Preserve the approved Blender master. Keep render samples and unapproved motion studies in the local artifacts directory.
