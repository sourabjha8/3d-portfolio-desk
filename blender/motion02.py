"""Author and render Controlled Weightlessness from the approved workspace master."""

import argparse
import json
from math import radians
from pathlib import Path
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Vector


CAMERA_LEAD = 24
END = CAMERA_LEAD + 48
BOARD = (0, 10, 25, 40, 55, 70, 85, 100)
QUALITY = (CAMERA_LEAD, CAMERA_LEAD + 19, END)
SCENE = "R04A | Final Composition Refinement"

# Each pose is a frame, a world offset in metres, and a local tilt/yaw in degrees.
PATHS = {
    "CTRL_MechanicalKeyboard": (0, (
        (12, (-.045, -.05, .055), (-6, 2, 4)),
        (25, (-.20, -.23, .102), (-14, 8, 14)),
        (44, (-.62, -.55, .13), (-22, 13, 24)),
    )),
    "CTRL_Mouse": (4, (
        (11, (.027, -.048, .069), (5, -4, -7)),
        (24, (.25, -.29, .13), (9, -13, -21)),
        (38, (.68, -.59, .16), (13, -19, -34)),
    )),
    "CTRL_YellowSportsCar": (7, (
        (15, (-.046, -.073, .12), (6, -3, 8)),
        (28, (-.22, -.27, .23), (12, -10, 18)),
        (44, (-.65, -.43, .28), (15, -18, 29)),
    )),
    "CTRL_DisplayCase": (11, (
        (20, (.025, -.16, .088), (4, 1, -4)),
        (34, (.46, -.37, .125), (8, 4, -13)),
        (47, (.96, -.47, .18), (11, 9, -19)),
    )),
    "CTRL_VintageRacingCar": (13, (
        (21, (.079, -.035, .15), (-8, 4, 9)),
        (32, (.31, -.12, .31), (-16, 9, 17)),
        (45, (.76, -.25, .42), (-25, 4, 28)),
    )),
    "CTRL_GokuCollectible": (10, (
        (18, (-.054, .013, .102), (-4, 3, -4)),
        (31, (-.25, -.018, .29), (-9, 7, -8)),
        (48, (-.70, -.105, .48), (-13, 12, -11)),
    )),
    "CTRL_PuzzleCube": (15, (
        (22, (.028, -.09, .21), (10, -15, 11)),
        (32, (.11, -.29, .50), (25, -32, 29)),
        (46, (.39, -.41, .75), (44, -49, 46)),
    )),
    "CTRL_DeskDiary": (9, (
        (17, (.055, .035, .09), (-8, 4, 4)),
        (33, (.27, .005, .214), (-24, 12, 17)),
        (48, (.70, -.035, .33), (-35, 18, 26)),
    )),
    "CTRL_DiaryPen": (14, (
        (20, (.038, -.05, .105), (12, -25, -8)),
        (29, (.225, -.17, .30), (20, -51, -24)),
        (42, (.67, -.23, .53), (32, -80, -46)),
    )),
}


def key_pose(obj, pose, frame):
    obj.matrix_basis = pose
    obj.keyframe_insert("location", frame=frame, group="Translation")
    obj.keyframe_insert("rotation_quaternion", frame=frame, group="Orientation")


def animate(obj, title, poses):
    rest = obj.matrix_basis.copy()
    obj.rotation_mode = "QUATERNION"
    for frame, pose in [(0, rest), *poses]:
        key_pose(obj, pose, frame)
    action = obj.animation_data.action
    action.name = "MOTION02 | " + title
    curves = action.layers[0].strips[0].channelbag(obj.animation_data.action_slot).fcurves
    for curve in curves:
        for key in curve.keyframe_points:
            key.interpolation = "BEZIER"
            key.handle_left_type = key.handle_right_type = "AUTO_CLAMPED"


def author(scene, output):
    scene.frame_set(0)
    approved = scene.camera
    approved_world = approved.matrix_world.copy()
    group = bpy.data.collections.new("MOTION02 | Controlled Weightlessness")
    scene.collection.children.link(group)
    camera = bpy.data.objects.new("MOTION02 | Camera", approved.data.copy())
    group.objects.link(camera)
    camera.rotation_mode = "QUATERNION"
    camera.matrix_world = approved_world

    def tracking(position, target):
        matrix = (Vector(target) - Vector(position)).to_track_quat("-Z", "Y").to_matrix().to_4x4()
        matrix.translation = Vector(position)
        return matrix

    animate(camera, "Camera dolly toward monitor centre", [
        (CAMERA_LEAD, tracking((-.34, -1.27, .90), (-.065, -.102, 1.068))),
        (END, tracking((-.017, -1.36, .994), (0, -.105, 1.066))),
    ])

    # The case and car are separate roots. Carry their relative transform as a rigid pair.
    for name, (start, poses) in PATHS.items():
        root = scene.objects[name]
        root_world = root.matrix_world.copy()
        if name == "CTRL_DisplayCase":
            red_car = scene.objects["CTRL_CasedSportsCar"]
            constraint = red_car.constraints.new("CHILD_OF")
            constraint.name = "MOTION02 | Carry car with acrylic case"
            constraint.target = root
            constraint.inverse_matrix = root_world.inverted_safe()
        world_from_basis = root_world @ root.matrix_basis.inverted_safe()
        keys = [(CAMERA_LEAD + start, root.matrix_basis.copy())]
        for frame, offset, angles in poses:
            target = root_world.copy()
            target.translation += Vector(offset)
            tilt = Euler(tuple(map(radians, angles))).to_matrix().to_4x4()
            keys.append((CAMERA_LEAD + frame, world_from_basis.inverted_safe() @ target @ tilt))
        animate(root, root.name.removeprefix("CTRL_"), keys)

    scene.camera = camera
    scene.frame_start, scene.frame_end = 0, END
    scene.render.fps = 24
    scene.render.fps_base = 1
    for frame, name in ((0, "Approved opening"), (CAMERA_LEAD, "Full-size workspace / first lift"),
                        (CAMERA_LEAD + 12, "Foreground departure"), (CAMERA_LEAD + 19, "Midground release"),
                        (CAMERA_LEAD + 26, "Depth separation"), (CAMERA_LEAD + 41, "Centre approach"),
                        (END, "Centred hold")):
        scene.timeline_markers.new("MOTION02 | " + name, frame=frame)
    scene.frame_set(0)
    assert max(abs(approved_world[r][c] - camera.matrix_world[r][c]) for r in range(4) for c in range(4)) < 1e-6
    assert camera.data.dof.focus_object == approved.data.dof.focus_object
    assert camera.data.lens == approved.data.lens
    scene.render.filepath = str(output / "full" / "frame-")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output / "MOTION02_Workspace.blend"))


def measure(scene, output):
    stationary = [scene.objects[name] for name in ("CTRL_DeskMat", "CTRL_DeskSurface",
                                                    "CTRL_UltrawideMonitor", "CTRL_Laptop", "CTRL_DeskLamp")]
    scene.frame_set(0)
    baseline = [obj.matrix_world.copy() for obj in stationary]
    camera = scene.camera
    focus = camera.data.dof.focus_object.matrix_world.translation.copy()
    case = scene.objects["CTRL_DisplayCase"]
    car = scene.objects["CTRL_CasedSportsCar"]
    relative = case.matrix_world.inverted_safe() @ car.matrix_world
    prop_rest = {name: scene.objects[name].matrix_world.copy() for name in PATHS}
    entries = []
    case_error = 0
    for frame in range(END + 1):
        scene.frame_set(frame)
        assert [obj.matrix_world for obj in stationary] == baseline
        if frame <= CAMERA_LEAD:
            assert all(scene.objects[name].matrix_world == matrix for name, matrix in prop_rest.items())
        actual = case.matrix_world.inverted_safe() @ car.matrix_world
        case_error = max(case_error, max(abs(actual[i][j] - relative[i][j]) for i in range(4) for j in range(4)))
        entries.append({
            "frame": frame, "camera": list(camera.matrix_world.translation),
            "monitorFocusProjection": list(world_to_camera_view(scene, camera, focus)),
            "props": {name: list(scene.objects[name].matrix_world.translation) for name in PATHS},
        })
    assert case_error < 1e-6, case_error
    (output / "motion-measurements.json").write_text(json.dumps({
        "fullSizeFrame": CAMERA_LEAD, "caseToCarMaximumMatrixDeviation": case_error, "frames": entries,
    }, indent=2))


def render(scene, output, category, frames):
    settings = scene.render
    cycles = scene.cycles
    settings.image_settings.file_format = "PNG"
    settings.use_persistent_data = True
    if category == "storyboard":
        settings.resolution_x, settings.resolution_y, settings.resolution_percentage = 640, 360, 100
        cycles.samples = 6
        cycles.adaptive_min_samples = 0
        if cycles.device == "GPU":
            cycles.denoiser = "OPTIX"
    elif category == "motion-review":
        settings.resolution_x, settings.resolution_y, settings.resolution_percentage = 1280, 720, 100
        cycles.samples = 6
        cycles.adaptive_min_samples = 0
        if cycles.device == "GPU":
            cycles.denoiser = "OPTIX"
    elif category in ("preview", "subframes"):
        settings.resolution_percentage = 100
        cycles.samples = 8
        cycles.adaptive_min_samples = 0
        if cycles.device == "GPU":
            cycles.denoiser = "OPTIX"
    else:
        settings.resolution_percentage = 100
    folder = output / category
    folder.mkdir(exist_ok=True)
    for index in frames:
        storyboard = category == "storyboard"
        frame = index * END / 100 if storyboard else index / 2 if category in ("subframes", "motion-review") else index
        path = folder / (f"progress-{index:03d}.png" if storyboard else f"{index:04d}.png")
        if path.exists() and path.read_bytes()[-8:-4] == b"IEND":
            continue
        scene.frame_set(int(frame), subframe=frame - int(frame))
        settings.filepath = str(path)
        start = time.monotonic()
        bpy.ops.render.render(write_still=True)
        print(f"MOTION02 {category} {frame}/{END}: {time.monotonic() - start:.1f}s", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("stage", choices=("author", "storyboard", "preview", "subframes", "motion-review", "full"))
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    scene = bpy.data.scenes[SCENE]
    bpy.context.window.scene = scene
    if args.stage == "author":
        assert Path(bpy.data.filepath).name == "MASTER_Workspace.blend"
        author(scene, output)
        measure(scene, output)
        return
    assert scene.camera.name == "MOTION02 | Camera"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    gpu = [device for device in prefs.devices if device.type == "OPTIX"]
    if gpu:
        for device in prefs.devices:
            device.use = device in gpu
        scene.cycles.device = "GPU"
    else:
        scene.cycles.device = "CPU"
        if args.stage != "full":
            print("OptiX unavailable. Using OpenImageDenoise for preview.", flush=True)
    frames = {"storyboard": BOARD, "preview": range(1, END + 1), "subframes": range(1, 2 * END, 2),
              "motion-review": range(1, 2 * END + 1), "full": QUALITY}
    render(scene, output, args.stage, frames[args.stage])


if __name__ == "__main__":
    main()
