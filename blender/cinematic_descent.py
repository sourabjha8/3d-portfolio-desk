"""Author and render the overhead continuation of the MOTION02B workspace."""

import argparse
import json
from math import atan2, cos, exp, hypot, sin
from pathlib import Path
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from motion02 import END, SCENE, render
from motion02b import IMPULSES, centre_of_mass


FRAMES = 120  # Additional presentation frames at 48 fps.
END_FRAME = END + FRAMES // 2
FOCUS_NAME = "Cinematic Descent | Focus"
# Additional drift in metres over the shot. It enters with zero velocity.
CLEARANCE = {
    "CTRL_MechanicalKeyboard": (-.19, -.17, .04),
    "CTRL_Mouse": (.40, -.20, .03),
    "CTRL_YellowSportsCar": (-.21, -.11, .09),
    "CTRL_DisplayCase": (.27, .01, .035),
    "CTRL_VintageRacingCar": (.28, .02, .055),
    "CTRL_GokuCollectible": (-.25, -.13, .04),
    "CTRL_PuzzleCube": (.27, -.08, .06),
    "CTRL_DeskDiary": (.23, -.06, .017),
    "CTRL_DiaryPen": (.26, -.25, .095),
}


def set_frame(scene, frame):
    scene.frame_set(int(frame), subframe=frame % 1)


def smoother(t):
    return t ** 3 * (10 + t * (-15 + 6 * t))


def bezier(points, t):
    a, b, c, d = points
    u = 1 - t
    return u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * d


def key_pose(obj, frame, position, rotation):
    if obj.rotation_quaternion.dot(rotation) < 0:
        rotation.negate()
    obj.location = position
    obj.rotation_quaternion = rotation
    obj.keyframe_insert("location", frame=frame)
    obj.keyframe_insert("rotation_quaternion", frame=frame)


def finish_action(obj, name):
    animation = obj.animation_data
    action = animation.action
    action.name = name
    for curve in action.layers[0].strips[0].channelbag(animation.action_slot).fcurves:
        for key in curve.keyframe_points:
            key.interpolation = "LINEAR"


def visible_meshes(root):
    return [item for item in root.children_recursive if item.type == "MESH"
            and not item.hide_render and not any(c.hide_render for c in item.users_collection)]


def mat_geometry(mat):
    corners = [item.matrix_world @ Vector(corner) for item in visible_meshes(mat) for corner in item.bound_box]
    low = Vector(tuple(min(p[i] for p in corners) for i in range(3)))
    high = Vector(tuple(max(p[i] for p in corners) for i in range(3)))
    return Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, high.z)), low, high


def prepare_props(scene):
    roots = [scene.objects[name] for name in IMPULSES]
    set_frame(scene, 0)
    local_pivots = [root.matrix_world.inverted() @ centre_of_mass(root) for root in roots]
    set_frame(scene, END - .5)
    previous = [root.matrix_world.copy() for root in roots]
    set_frame(scene, END)
    return [(root, pivot, past, root.matrix_world.copy(), root.matrix_basis.copy())
            for root, pivot, past in zip(roots, local_pivots, previous)]


def continue_prop(prop):
    root, pivot, previous, start, initial_basis = prop
    basis_from_world = (start @ initial_basis.inverted()).inverted()
    start_centre = start @ pivot
    velocity = (start_centre - previous @ pivot) * 48
    spin = start.to_quaternion() @ previous.to_quaternion().inverted()
    if spin.w < 0:
        spin.negate()
    axis, angle = spin.to_axis_angle()
    damping = IMPULSES[root.name][3]
    clearance = Vector(CLEARANCE[root.name])
    root.animation_data_clear()
    for sample in range(FRAMES + 1):
        t = sample / FRAMES
        seconds = sample / 48
        spin_decay = damping * .55 + .17
        turn = Quaternion(axis, angle * 48 * (1 - exp(-seconds * spin_decay)) / spin_decay)
        drift = velocity * ((1 - exp(-seconds * damping)) / damping)
        drift += clearance * smoother(t)
        world = turn.to_matrix().to_4x4() @ start
        world.translation = start_centre + drift + turn @ (start.translation - start_centre)
        basis = initial_basis if sample == 0 else basis_from_world @ world
        key_pose(root, END + sample / 2, basis.to_translation(), basis.to_quaternion())
    finish_action(root, f"Cinematic Descent | {root.name.removeprefix('CTRL_')}")


def animate_camera(scene, centre, width):
    camera = scene.camera
    start = camera.matrix_world.copy()
    start_forward = start.to_quaternion() @ Vector((0, 0, -1))
    monitor_focus = camera.data.dof.focus_object.matrix_world.translation.copy()
    initial_aim = start.translation + start_forward * ((monitor_focus - start.translation).dot(start_forward))
    # Fit the mat with side margins using the existing focal length and sensor.
    height = width * camera.data.lens / (camera.data.sensor_width * .87)
    finish = centre + Vector((0, 0, height))
    points = (start.translation, Vector((-.016, -1.26, 1.365)),
              Vector((centre.x, -.83, finish.z - .02)), finish)
    start_yaw = atan2(start_forward.x, start_forward.y)
    camera.animation_data_clear()
    focus = bpy.data.objects.new(FOCUS_NAME, None)
    scene.collection.objects.link(focus)
    camera.data.dof.focus_object = focus

    for sample in range(FRAMES + 1):
        frame = END + sample / 2
        t = sample / FRAMES
        travel = smoother(t)
        position = bezier(points, travel)
        aim = initial_aim.lerp(centre, smoother(t))
        if sample == 0:
            rotation = start.to_quaternion()
        elif sample == FRAMES:
            rotation = Quaternion()
        else:
            direction = aim - position
            yaw = start_yaw * (1 - travel)
            horizontal = hypot(direction.x, direction.y)
            forward = Vector((sin(yaw) * horizontal, cos(yaw) * horizontal, direction.z)).normalized()
            right = Vector((cos(yaw), -sin(yaw), 0))
            rotation = Matrix((right, right.cross(forward), -forward)).transposed().to_quaternion()
        key_pose(camera, frame, position, rotation)
        focus.location = monitor_focus.lerp(centre, travel)
        focus.keyframe_insert("location", frame=frame)
    finish_action(camera, "Cinematic Descent | Crane spline")
    finish_action(focus, "Cinematic Descent | Monitor to mat focus")


def matrix_error(left, right):
    return max(abs(left[row][column] - right[row][column]) for row in range(4) for column in range(4))


def author(scene, output):
    props = prepare_props(scene)
    camera = scene.camera
    moving = {camera.name, "CTRL_CasedSportsCar", *IMPULSES}
    moving_children = {child.name for name in moving for child in scene.objects[name].children_recursive}
    fixed = {obj.name: obj.matrix_world.copy() for obj in scene.objects
             if obj.name not in moving and obj.name not in moving_children}
    baseline = {name: scene.objects[name].matrix_world.copy() for name in moving}
    optics = (camera.data.lens, camera.data.sensor_width, camera.data.shift_x, camera.data.shift_y)
    centre, low, high = mat_geometry(scene.objects["CTRL_DeskMat"])
    animate_camera(scene, centre, high.x - low.x)
    for prop in props:
        continue_prop(prop)

    set_frame(scene, END)
    assert max(matrix_error(scene.objects[name].matrix_world, matrix)
               for name, matrix in baseline.items()) < 1e-6
    scene.frame_start, scene.frame_end = END, END_FRAME
    scene.timeline_markers.clear()
    for frame, name in ((END, "Controlled Weightlessness handoff"), (END_FRAME, "Cinematic Descent overhead hold")):
        scene.timeline_markers.new(name, frame=frame)
    positions = []
    for i in range(0, FRAMES + 1, 12):
        set_frame(scene, END + i / 2)
        changed = [name for name, matrix in fixed.items()
                   if matrix_error(scene.objects[name].matrix_world, matrix) > 1e-6]
        assert not changed, changed
        assert optics == (camera.data.lens, camera.data.sensor_width, camera.data.shift_x, camera.data.shift_y)
        positions.append(camera.matrix_world.translation.copy())
    projected = world_to_camera_view(scene, camera, centre)
    toward = camera.matrix_world.to_quaternion() @ Vector((0, 0, -1))
    assert (toward - Vector((0, 0, -1))).length < 1e-6
    assert abs(projected.x - .5) < 1e-6 and abs(projected.y - .5) < 1e-6
    set_frame(scene, END_FRAME - .5)
    speed = (positions[-1] - camera.matrix_world.translation).length * 48
    (output / "motion-measurements.json").write_text(json.dumps({
        "frames": FRAMES,
        "cameraStart": list(positions[0]),
        "cameraEnd": list(positions[-1]),
        "viewDirection": list(toward),
        "matProjection": list(projected),
        "lensMillimetres": camera.data.lens,
        "finalCameraSpeedMetresPerSecond": speed,
    }, indent=2))
    set_frame(scene, END)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output / "CinematicDescent_Workspace.blend"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", choices=("author", "board", "preview"))
    parser.add_argument("output", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    scene = bpy.data.scenes[SCENE]
    bpy.context.window.scene = scene
    if args.stage == "author":
        author(scene, output)
        return
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU" if any(d.use for d in prefs.devices) else "CPU"
    indexes = (0, 24, 48, 72, 96, 120) if args.stage == "board" else range(1, FRAMES + 1)
    render(scene, output, "motion-review", (2 * END + index for index in indexes))


if __name__ == "__main__":
    main()
