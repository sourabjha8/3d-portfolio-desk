# MOTION02 · Controlled Weightlessness

The website assets are tracked in `public/workspace/`. The linked Blender checkpoints, comparison renders, validation captures and superseded previews are kept in the local authoring workspace.

## MOTION02B · Physical Weightlessness

The props share a release at full size. The nine controller groups begin within a 62 ms window. Their editable Blender curves bake a brief impulse into separate translation and angular momentum, with damping and slight cross-drift. The keyboard carries slow foreground momentum, the mouse lifts and turns more quickly, and the cars use different depths and axes. Goku keeps its pose, the case carries its contents, and the diary and pen rotate independently. The scene uses real Cycles lighting, shadows, reflections and optical focus.

The approved starting composition still moves at the first scroll. Roughly 84% of the camera's lateral travel now falls within the floating phase. Scroll holds the final suspended arrangement around the centred monitor and reverses the same frames. The layout, clip and Lenis settings carry through from the earlier preview. The 720p, 48 fps clip is an economical motion review.

The final frame places all nine prop centres within the shot. Blender checked 90 moving–moving and moving–stationary pairs at 73 poses and found no new mesh intersections. A separate 145-pose audit verified the fixed anchors, original prop scales and rigid relation between the display case and car. [Pose measurements](../references/MOTION02B/motion-measurements.json) · [Mesh checks](../references/MOTION02B/collision-measurements.json)

At 1440 × 900 in Chrome, wheel input moved the camera during expansion, reached release at presentation frame 48, held frame 144, and reversed to the opening PNG. The default route made no WebGL context attempts or asset requests during that test. The review asset is 8.06 MB. [Browser validation](../references/MOTION02B/browser-validation.json) · [Delivery measurements](../references/MOTION02B/delivery.json)

[Editable checkpoint](../references/MOTION02B/MOTION02B_Workspace.blend) · [Review frames](../references/MOTION02B/review-frames.jpg) · [Side-by-side motion](../references/MOTION02B/motion-comparison.mp4) · [Staging comparison](../references/MOTION02B/comparison.jpg)

## Scroll timing revision

The camera begins rotating and translating during the initial expansion. All nine animated controller groups hold their resting transforms through frame 24, which corresponds to the full-size workspace. The props then lift on the existing separate arcs as the camera continues toward centre. The floating phase has 38% more scroll distance, and Lenis's existing momentum drives both phases. The video adapter seeks distinct rendered frames and keeps the published 1080p format. [Revised checkpoint](../references/MOTION02/scroll-timing/MOTION02_Workspace.blend) · [Timing sheet](../references/MOTION02/scroll-timing/timing-review.jpg) · [Revised clip](../public/workspace/motion02-scroll-preview.mp4)

Chrome wheel input advanced the camera during expansion, reached the floating frames at full size, held the final composition, and reversed to the opening still. Blender found no new mesh intersections in the sampled retimed frames. [Wheel validation](../references/MOTION02/scroll-timing/browser-validation.json) · [Collision check](../references/MOTION02/scroll-timing/collision-measurements.json)

### Camera playback cadence

The smoother preview combines 73 existing renders with 72 intermediate poses rendered in Cycles. The 1080p clip presents those poses at 48 fps, with the full-size boundary at presentation frame 48. The player coalesces scroll and decoder events into one seek request per browser display tick. Lenis still supplies the weighted scroll, and the authored path and prop timing carry through to the centred hold. [48 fps preview](../public/workspace/motion02-smooth-preview.mp4)

In the same 800 px Chrome wheel sweep, distinct presented camera frames increased from 18 to 28, and the largest scroll distance between presented frames fell from 70 to 57 px. The full-size boundary, reverse scrub, and final hold passed the separate phase test. [Before](../references/MOTION02/scroll-timing/old-camera-cadence.json) · [After](../references/MOTION02/scroll-timing/new-camera-cadence.json) · [Phase test](../references/MOTION02/scroll-timing/smooth-browser-validation.json)

## Initial review

The shot starts on a copy of the approved low-angle camera and holds a nearly frontal, centred monitor composition at the end. The dolly travels about 51 cm laterally, 16 cm back and 16 cm up over the shot. It keeps the source lens and the original monitor focus target. The camera and prop curves overlap throughout the departures.

The expanded hero retains the approved Blender PNG until scroll reaches the dispersal phase. It then seeks the paused Cycles clip in both directions and holds the last frame at the endpoint. The opening composition of the encode uses the approved lossless render as frame zero. The presentation keeps the existing mask, layout, headline and scroll timing.

## Choreography

| Prop | Motion |
| --- | --- |
| Keyboard | Starts with a deliberate lift and crosses the low foreground on a forward-left arc. Increasing proximity gives it apparent weight and size. |
| Mouse | Takes a quicker forward-right route with a shallow roll. |
| Yellow sports car | Lifts behind the keyboard, then sweeps forward-left with a restrained yaw. |
| Red sports car and acrylic case | Lift together and swing across the lower right. The existing car root follows the case through a rigid constraint. |
| Vintage racer | Takes a higher rightward arc on its own timing, with a different roll and yaw from the other cars. |
| Goku | Rises toward the left with a small tilt around the display base. The figurine retains its original pose. |
| Cube | Lifts into the upper right through an advancing multi-axis turn. |
| Diary | Moves out to the right with a weighted, tilted lift. |
| Pen | Separates from the diary on a later, faster and higher trajectory. |

## Review files

- [Editable Blender checkpoint](../references/MOTION02/MOTION02_Workspace.blend) · [Authoring script](../blender/motion02.py)
- [Eight storyboard poses](../references/MOTION02/storyboard.jpg) · [Opening and centred compositions](../references/MOTION02/opening-and-centred.jpg)
- [Continuous preview](../public/workspace/motion02-preview.mp4) · [Forward and reverse demonstration](../references/MOTION02/forward-and-reverse.mp4)
- [Full-quality samples](../references/MOTION02/full/) · [Pose measurements](../references/MOTION02/motion-measurements.json)

The storyboard uses small Cycles renders. The continuous 1920 × 1080 review clip uses eight samples per animated frame at 24 fps with a six-frame H.264 keyframe interval. The representative full-size PNGs use the master’s 150-sample ceiling, OpenImageDenoise and AgX. The checkpoint carries the existing scene lighting and Cycles depth of field through the shot. The website retains the Canvas 2D adapter for a later comparison.

The opening camera matrix and optics match the approved camera. The desk mat, desk surface, monitor, laptop and lamp kept their original transforms at all 49 sampled frames. Blender triangle-overlap checks across 90 moving–moving and moving–stationary controller pairs found zero new intersections at those frames. The keyboard briefly crosses the lower edge of the display in the storyboard while the main wallpaper remains readable. [Collision measurements](../references/MOTION02/collision-measurements.json)

The review MP4 is 6.25 MB. Its decoded opening differs from the source PNG by a mean of 1.93 RGB levels out of 255. Chrome kept the 16 px expanded inset, sought through forward and rapid reverse inputs while paused, held the end frame, and restored the PNG below the dispersal boundary. Wheel input also drove forward and reverse playback through Lenis. The default route recorded zero WebGL context attempts and zero WebGL asset requests. [Delivery measurements](../references/MOTION02/delivery-measurements.json) · [Browser validation](../references/MOTION02/browser-validation.json) · [Wheel validation](../references/MOTION02/wheel-validation.json)

The written brief and the prior Poly research supplied the reference principles. A Poly recording was absent from the attachment directory inspected for this task. The camera curve, prop timing, exits, portrait framing and production encode are open for designer review.
