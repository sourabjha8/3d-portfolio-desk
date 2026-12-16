# Workbench Focus · Sequence 04A

The camera starts at the final Cinematic Descent pose and moves about 9 cm closer to the mat at a fixed 90-degree angle and 26.88 mm focal length. The start is already centred on the mat. The dolly follows a quintic ease with zero velocity and acceleration at either end. Off-frame props continue with their incoming momentum and gentle damping.

Blender projects the mat to 97.6% of the render width to account for the desktop stage inset. On taller desktops, the presentation eases toward a width fit with equal margins above and below. The stage caps the image width at a 3:1 ratio on very wide desktops to keep the entire mat visible. The existing cover crop applies on smaller screens.

The paused 48 fps hero clip appends Workbench Focus as frames 265–324. Earlier scroll distances stay in place, and reverse scrolling returns through the same handoff frame. The last frame holds until scroll progress changes.

To adjust the final framing, run [workbench_focus.py](../blender/workbench_focus.py) against the Cinematic Descent Blender checkpoint with a new `--framing` fraction. The script calculates the required camera height, saves a separate editable checkpoint, and uses the existing Cycles preview settings. Use `--author-only` to save the checkpoint on its own.

All 265 preceding frames decode identically in the combined clip. Chrome reached the same handoff frame in both directions and held the final pose. Measured mat widths were 94.0%, 94.4%, 95.2%, and 95.8% at 1280 × 1024, 1440 × 900, 1920 × 1080, and 2560 × 1080 respectively. At 3840 × 1080 the mat fits within 95.7% of the stage height. The production build and reduced-motion check passed.
