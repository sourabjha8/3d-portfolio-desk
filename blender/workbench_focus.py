"""Extend the Cinematic Descent checkpoint with the Workbench Focus shot."""

import argparse
import json
from math import expm1
from pathlib import Path
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from cinematic_descent import END_FRAME, IMPULSES, SCENE, finish_action, key_pose, mat_geometry, matrix_error, render, set_frame, smoother


FRAME_COUNT = 60
FRAME_RATE = 48
# Account for the site's existing desktop inset and scrollbar.
MAT_WIDTH_FRACTION = .976


def animate_props(roots, previous):
    for root, past in zip(roots, previous):
        start = root.matrix_world.copy()
        basis = root.matrix_basis.copy()
        to_basis = (start @ basis.inverted()).inverted()
        velocity = (start.translation - past.translation) * FRAME_RATE
        spin = start.to_quaternion() @ past.to_quaternion().inverted()
        if spin.w < 0:
            spin.negate()
        axis, angle = spin.to_axis_angle()
        damping = IMPULSES[root.name][3]
        root.animation_data_clear()
        for index in range(FRAME_COUNT + 1):
            seconds = index / FRAME_RATE
            elapsed = -expm1(-seconds * damping) / damping
            world = Quaternion(axis, angle * FRAME_RATE * elapsed).to_matrix().to_4x4() @ start
            world.translation = start.translation + velocity * elapsed
            transform = basis if index == 0 else to_basis @ world
            key_pose(root, END_FRAME + index / 2, transform.to_translation(), transform.to_quaternion())
        finish_action(root, f"Workbench Focus | {root.name.removeprefix('CTRL_')}")


def author(scene, output, framing):
    camera = scene.camera
    roots = [scene.objects[name] for name in IMPULSES]
    set_frame(scene, END_FRAME - .5)
    previous = [root.matrix_world.copy() for root in roots]
    set_frame(scene, END_FRAME)
    start = camera.matrix_world.copy()
    forward = start.to_quaternion() @ Vector((0, 0, -1))
    assert (forward - Vector((0, 0, -1))).length < 1e-6
    assert (start.to_quaternion() @ Vector((1, 0, 0)) - Vector((1, 0, 0))).length < 1e-6
    case_car = scene.objects["CTRL_CasedSportsCar"]
    baseline = [(item, item.matrix_world.copy()) for item in (camera, *roots, case_car)]
    case = scene.objects["CTRL_DisplayCase"]
    case_offset = case.matrix_world.inverted() @ case_car.matrix_world
    mat = scene.objects["CTRL_DeskMat"]
    centre, low, high = mat_geometry(mat)
    width_at_surface = (high.x - low.x) / framing
    height = width_at_surface * camera.data.lens / camera.data.sensor_width
    destination = centre - forward * height
    assert destination.z < start.translation.z
    assert camera.parent is None
    start_location = camera.location.copy()
    start_rotation = camera.rotation_quaternion.copy()
    camera.animation_data_clear()
    for index in range(FRAME_COUNT + 1):
        location = start_location.lerp(destination, smoother(index / FRAME_COUNT))
        key_pose(camera, END_FRAME + index / 2, location, start_rotation.copy())
    finish_action(camera, "Workbench Focus | Dolly toward mat")
    animate_props(roots, previous)

    scene.frame_start = END_FRAME
    scene.frame_end = END_FRAME + FRAME_COUNT // 2
    scene.timeline_markers.clear()
    scene.timeline_markers.new("Cinematic Descent handoff", frame=scene.frame_start)
    scene.timeline_markers.new("Workbench Focus hold", frame=scene.frame_end)
    set_frame(scene, scene.frame_start)
    handoff_error = max(matrix_error(item.matrix_world, pose) for item, pose in baseline)
    assert handoff_error < 1e-6, handoff_error

    fixed_names = ("CTRL_DeskSurface", "CTRL_DeskMat", camera.data.dof.focus_object.name)
    fixed = [(scene.objects[name], scene.objects[name].matrix_world.copy()) for name in fixed_names]
    for frame in (scene.frame_start, scene.frame_start + FRAME_COUNT // 4, scene.frame_end):
        set_frame(scene, frame)
        assert all(matrix_error(item.matrix_world, pose) < 1e-6 for item, pose in fixed)
        assert camera.rotation_quaternion.rotation_difference(start_rotation).angle < 1e-6
        assert matrix_error(case.matrix_world.inverted() @ case_car.matrix_world, case_offset) < 1e-6
    projection = world_to_camera_view(scene, camera, centre)
    left = world_to_camera_view(scene, camera, Vector((low.x, centre.y, centre.z)))
    right = world_to_camera_view(scene, camera, Vector((high.x, centre.y, centre.z)))
    assert abs(projection.x - .5) < 1e-6 and abs(projection.y - .5) < 1e-6
    assert abs(right.x - left.x - framing) < 1e-6
    end_position = camera.matrix_world.translation.copy()
    set_frame(scene, scene.frame_end - .5)
    final_speed = (end_position - camera.matrix_world.translation).length * FRAME_RATE
    (output / "motion-measurements.json").write_text(json.dumps({
        "handoffMatrixError": handoff_error,
        "startHeightMetres": start.translation.z - centre.z,
        "finalHeightMetres": height,
        "lensMillimetres": camera.data.lens,
        "projectedMatWidth": right.x - left.x,
        "finalCameraSpeedMetresPerSecond": final_speed,
    }, indent=2))
    set_frame(scene, scene.frame_start)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output / "WorkbenchFocus_Workspace.blend"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--framing", type=float, default=MAT_WIDTH_FRACTION)
    parser.add_argument("--author-only", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if not .87 < args.framing < 1:
        parser.error("--framing must be between .87 and 1 for an inward move with visible side margins")
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    scene = bpy.data.scenes[SCENE]
    bpy.context.window.scene = scene
    author(scene, output, args.framing)
    if args.author_only:
        return
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU" if any(device.use for device in prefs.devices) else "CPU"
    render(scene, output, "motion-review", range(2 * END_FRAME + 1, 2 * END_FRAME + FRAME_COUNT + 1))


if __name__ == "__main__":
    main()
