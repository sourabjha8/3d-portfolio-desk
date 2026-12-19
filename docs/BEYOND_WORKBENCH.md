# Beyond the Workbench

Six [motion prints](../src/workspace/motionPrints.ts) sit in an approved 3 × 2 grid on the right-hand portion of the original wooden desktop. The designs share a texture atlas and contact shadow texture. Their dimensions and spacing are in metres. The last Calmify image stays on the stationary tablet as the camera passes it.

## The Living Cards

Card 01 uses [the interaction controller](../src/workspace/livingCards.ts) to manage IDLE, HOVERED, ENTERING, FOCUSED and EXITING. Its hover lasts 250 ms. The selection and return use matching 55-frame camera plates at 48 fps. The Three.js camera and card respond to each presented video sample. GSAP controls the card's curved position and quaternion interpolation. The focus camera points perpendicular to the raised card. The dialog exposes an HTML surface aligned to the card face and keeps the printed artwork visible for review.

The interaction holds the current scroll position and releases it after returning. Reduced-motion visitors can access a static gallery after the case studies and select or close Card 01 without camera animation. The remaining five prints share the original static geometry.

The camera plate is authored from the same frozen checkpoint using [living_cards.py](../blender/living_cards.py) and encoded by [pack_living_cards.py](../blender/pack_living_cards.py). The existing scroll media is independent of these assets. The camera plate's duration, curve and focus framing are proposals for review.

## Playback

The case studies hold frame 324. The departure starts at the end of their GSAP timeline and fades the HTML while keeping the tablet texture intact. The 168 subsequent camera samples use the same 48 fps media clock as the rest of the workspace. The tablet follows the decoded sample during the glide. The last pose holds for the next section.

Edit the scroll span, copy fade and arrival hold in [beyondWorkbench.ts](../src/animations/beyondWorkbench.ts). These timings are exploratory. They do not require a render.

## Monitor showcase · proposed camera sequence

After the gallery holds at frame 492, the camera sweeps left around the floating display case, rises to the monitor's centre height and dollies forward to a level, centred view. The final screen projection covers approximately 81% of the rendered width. The original bezels, light bar and surrounding room stay visible. The screen retains its existing artwork during this motion review.

[Monitor camera authoring](../blender/monitor_showcase.py) defines the curved path in Blender world coordinates and samples the existing Workbench Focus checkpoint. Its clearance check uses conservative object bounds at four substeps per frame. [The encoder](../blender/pack_monitor_showcase.py) verifies the first 493 decoded frames against the existing gallery film and appends 120 new samples at 48 fps. [Scroll timing](../src/animations/monitorShowcase.ts) includes a gallery hold and a stable monitor endpoint. Card 01 remains selectable during the gallery hold, including when returning by scrolling backwards.

## Motion Studio · proposed

The editorial headline appears over the existing monitor crane shot and moves upward as the camera approaches. At the final decoded frame, the studio surface and six experiment controls reveal in sequence, followed by the preview. [The studio component](../src/workspace/motionStudio.ts) fits accessible HTML controls onto the projected display plane using the measured screen corners and the same media presentation dimensions. Narrow portrait screens provide the same controls beneath the fitted monitor for reliable touch targets. The reduced-motion version presents a stationary, paused studio after the static gallery.

[The experiment registry](../src/workspace/studioExperiments.ts) supports procedural Canvas 2D studies and lazy-loaded Lottie canvas playback. Orbit uses a local, expression-free Lottie sample and the other five studies use procedural motion. Only the selected study plays, and playback pauses when the studio leaves the scroll composition. The gallery, camera movement, and existing case study media remain the source of continuity.

## Camera authoring

[Camera controls](../blender/beyond_workbench.py) use the final Workbench Focus checkpoint at frame 162. Positions use metres in Blender world coordinates, with Z up. The heading and inclination spline keeps the horizon level. Repeated endpoints ease the camera to rest. The aim helper specifies the arrival target on the desktop separately from the optical focus distance.

From the repository root, open the local checkpoint in Blender background mode. Run the following for a clearance check, then replace the last argument with board for framing previews or render for production frames.

```powershell
blender -b .artifacts/workbench-focus/final/WorkbenchFocus_Workspace.blend --python-exit-code 1 -P blender/beyond_workbench.py -- check
```

After rendering, run `python blender/pack_beyond.py` with FFmpeg available on PATH or imageio-ffmpeg installed. The packer encodes only the new frames and checks timestamps and decoded frame hashes before publishing the combined movie and matching camera samples. Deploy both together. Earlier movies and Blender files remain unchanged.
