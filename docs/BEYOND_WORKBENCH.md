# Beyond the Workbench

Six [motion prints](../src/workspace/motionPrints.ts) sit in an approved 3 × 2 grid on the right-hand portion of the original wooden desktop. The designs share a texture atlas and contact shadow texture. Their dimensions and spacing are in metres. The last Calmify image stays on the stationary tablet as the camera passes it.

## The Living Cards

Card 01 uses [the interaction controller](../src/workspace/livingCards.ts) to manage IDLE, HOVERED, ENTERING, FOCUSED and EXITING. Its hover lasts 250 ms. The selection and return use matching 55-frame camera plates at 48 fps. The Three.js camera and card respond to each presented video sample. GSAP controls the card's curved position and quaternion interpolation. The focus camera points perpendicular to the raised card. The dialog exposes an HTML surface aligned to the card face and keeps the printed artwork visible for review.

The interaction holds the current scroll position and releases it after returning. Reduced-motion visitors can access a static gallery after the case studies and select or close Card 01 without camera animation. The remaining five prints share the original static geometry.

The camera plate is authored from the same frozen checkpoint using [living_cards.py](../blender/living_cards.py) and encoded by [pack_living_cards.py](../blender/pack_living_cards.py). The existing scroll media is independent of these assets. The camera plate's duration, curve and focus framing are proposals for review.

## Playback

The case studies hold frame 324. The departure starts at the end of their GSAP timeline and fades the HTML while keeping the tablet texture intact. The 168 subsequent camera samples use the same 48 fps media clock as the rest of the workspace. The tablet follows the decoded sample during the glide. The final gallery sample leads directly into the monitor approach. The camera slows naturally near the shared pose.

Edit the scroll span and copy fade in [beyondWorkbench.ts](../src/animations/beyondWorkbench.ts). These timings are exploratory. They do not require a render.

## Monitor showcase · proposed camera sequence

From the shared gallery pose at frame 492, the camera sweeps left around the floating display case, rises to the monitor's centre height and dollies forward to a level, centred view. The final screen projection covers approximately 81% of the rendered width. The original bezels, light bar and surrounding room stay visible. The screen retains its existing artwork during this motion review.

[Monitor camera authoring](../blender/monitor_showcase.py) defines the curved path in Blender world coordinates and samples the existing Workbench Focus checkpoint. Its clearance check uses conservative object bounds at four substeps per frame. [The encoder](../blender/pack_monitor_showcase.py) verifies the first 493 decoded frames against the existing gallery film and appends 120 new samples at 48 fps. [Scroll timing](../src/animations/monitorShowcase.ts) joins the two camera spans at the shared frame with a stable monitor endpoint. Card 01 remains selectable within four decoded frames of the gallery pose, including when returning by scrolling backwards.

## Motion Studio · proposed

The editorial headline appears over the existing monitor crane shot and moves upward as the camera approaches. At the final decoded frame, the charcoal composition surface, full-width timeline, light grey toolbar and caption assemble before the first study plays. The neutral chrome and coloured tracks are local to the monitor. [The studio component](../src/workspace/motionStudio.ts) fits accessible HTML controls onto the projected display plane using the measured screen corners and the same media presentation dimensions. Narrow portrait screens provide the same controls beneath the fitted monitor for reliable touch targets. The reduced-motion version presents a stationary, paused studio after the static gallery.

[The registry](../src/workspace/studioExperiments.ts) presents six stand-ins for Intera launch, Designesto generation, Intera onboarding, Vitto Money launch and empty state, and call reactions. The Vitto splash uses the supplied case study artwork. The other treatments are provisional pending source files. Each entry can provide a component mount function or a Lottie source. Keep each asset’s native aspect ratio.

[The master timeline](../src/workspace/studioTimeline.ts) follows scroll across six equal six-second clips at 30 fps. Dragging, keyboard navigation, playback toolbar steps and the mobile slider seek the same sequence. Layer names and keyframe markers illustrate the placeholders. The Designesto loader seeks actual Lottie frames and holds until Play or Replay. Code studies retain local playback and pointer interaction. Playback pauses outside the studio.

## Camera authoring

[Camera controls](../blender/beyond_workbench.py) use the final Workbench Focus checkpoint at frame 162. Positions use metres in Blender world coordinates, with Z up. The heading and inclination spline keeps the horizon level. Repeated endpoints ease the camera to rest. The aim helper specifies the arrival target on the desktop separately from the optical focus distance.

From the repository root, open the local checkpoint in Blender background mode. Run the following for a clearance check, then replace the last argument with board for framing previews or render for production frames.

```powershell
blender -b .artifacts/workbench-focus/final/WorkbenchFocus_Workspace.blend --python-exit-code 1 -P blender/beyond_workbench.py -- check
```

After rendering, run `python blender/pack_beyond.py` with FFmpeg available on PATH or imageio-ffmpeg installed. The packer encodes only the new frames and checks timestamps and decoded frame hashes before publishing the combined movie and matching camera samples. Deploy both together. Earlier movies and Blender files remain unchanged.

## Beyond the Screen · proposed

After Call reactions, the studio minimizes inside the projected screen. A scroll-weighted typing sequence reveals the introduction in `about_me.txt`, pauses for reading and closes before the camera departs. The text remains live HTML. The reduced-motion view places the full introduction and the final photograph composition after the static studio.

[The shot](../blender/beyond_screen.py) starts at the final monitor pose. Its cubic spline travels away from the monitor and rises past the left edge toward the upper birch pegboard. The camera uses the original lens throughout. Only this continuation changes the pegboard dressing. The four placeholder prints share an atlas in `blender/placeholder-prints.png`. Their sizes, rotations, pin placement and photo crops are defined in metres in the shot script. The generated photographs do not depict the designer’s actual memories. The handwritten note uses Bradley Hand ITC on the authoring machine. The original Blender files are never saved.

To reproduce from the repository root, use Blender 5.3 with the final Workbench Focus checkpoint and an installed copy of Bradley Hand ITC at the configured Windows font path. Run with `board` for composition checks, then `render` for delivery.

```powershell
blender -b .artifacts/workbench-focus/final/WorkbenchFocus_Workspace.blend --python-exit-code 1 -P blender/beyond_screen.py -- render
python blender/pack_beyond_screen.py
```

The packer uses FFmpeg or imageio-ffmpeg. It blends two matching passes during the first 32 moving frames, copies the previous movie stream, and checks every decoded frame before publishing `beyond-screen.mp4`, `pegboard.png` and `storyTrack.json`. Deploy all three together.

## The journey so far · proposed

The next 112 frames pull away from the last pegboard sample, passing the hanging plant and turning toward the existing empty wall. No new props or lighting changes are used. The experience list is live HTML. The first two companies use a larger, heavier cut of Space Grotesk. No dedicated logo assets were available in the repository. Narrow portrait layouts shift the film up to leave readable space for the same text beneath it.

After rendering Beyond the Screen and exporting its story track, run the following from the repository root. Use `journey board` for a framing preview.

```powershell
blender -b .artifacts/workbench-focus/final/WorkbenchFocus_Workspace.blend --python-exit-code 1 -P blender/beyond_screen.py -- journey render
python blender/pack_beyond_screen.py journey
```

The combined delivery remains `beyond-screen.mp4`. The packer checks the 757 preceding decoded frames and exports `journeyTrack.json` for the WebGL overlay. Use the journey packing option for the complete site.

## Coming full circle · proposed

The last shot starts with the published wall transform. The camera arcs backwards and settles at a slightly wider, more frontal angle than the opening. The existing wallpaper stays on the monitor after the text editor closes. The six prints leave the stage while the desk is out of view, before the diary returns. The tablet follows a separate path to its stand. The keyboard coverage mask keeps the foreground edges in front of the live tablet.

[Restoration curves](../blender/restoration.py) specify individual release and landing times, bow, lift and rotation for the nine moving roots. The car inside the display case follows its original constraint. [Resting matrices](../blender/resting_poses.json) were sampled in world coordinates at frame 0 from MASTER_Workspace. The Blender file remains untouched.

Run after the journey export, substituting the Blender executable location if needed. The last step validates the original 869 frames and 168 additional frames.

```powershell
blender -b .artifacts/workbench-focus/final/WorkbenchFocus_Workspace.blend --python-exit-code 1 -P blender/beyond_screen.py -- finale render
blender -b .artifacts/workbench-focus/final/WorkbenchFocus_Workspace.blend --python-exit-code 1 -P blender/tablet_foreground.py -- finale
python blender/pack_beyond_screen.py finale
```

The runtime uses `full-circle.mp4`, `return-mask.bin` and `finaleTrack.json`. The [contact component](../src/workspace/contact.ts) provides the links in both the scroll and reduced-motion layouts. Update the local product-design PDF and its contact links together when changing the résumé.

### Monitor foreground compositing

The interactive monitor surface sits below the live tablet canvas. A 1,037-frame compressed foreground track clips the monitor around the nine moving prop groups. The browser uses the decoded video frame for both the monitor projection and its clip, preserving occlusion during forward and reverse scrolling. The preloader also waits for this track.

Regenerate the track alongside any camera or prop animation revisions. The following command reads the approved master and the existing descent and workbench checkpoints without saving changes to them.

```powershell
blender -b blender/MASTER_Workspace.blend --python-exit-code 1 -P blender/monitor_foreground.py
```
