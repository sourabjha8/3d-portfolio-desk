"""Bake the deterministic MOTION02B weightlessness review in a copy of MOTION02."""

import argparse
import json
from math import exp, radians
from pathlib import Path
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Quaternion, Vector

from motion02 import CAMERA_LEAD, END, SCENE, animate


# Delay in seconds, linear velocity in m/s, spin in degrees/s, damping in 1/s.
# A strength correction can be made here before rebaking the editable actions.
IMPULSES = {
    "CTRL_MechanicalKeyboard": (.000, (-.145, -.119, .115), (-13, 7, -11), .28),
    "CTRL_Mouse":              (.018, (-.035, -.123, .170), (28, 15, -35), .55),
    "CTRL_YellowSportsCar":    (.042, (-.047, -.073, .145), (15, -17, 21), .38),
    "CTRL_DisplayCase":        (.028, (.071, -.064, .077), (7, 6, -10), .39),
    "CTRL_VintageRacingCar":   (.057, (.097, -.126, .207), (-23, 19, 11), .34),
    "CTRL_GokuCollectible":    (.034, (-.061, .033, .176), (-8, 10, -11), .42),
    "CTRL_PuzzleCube":         (.062, (.024, -.241, .275), (27, -29, 35), .29),
    "CTRL_DeskDiary":          (.048, (.002, -.131, .115), (-29, 6, 7), .31),
    "CTRL_DiaryPen":           (.010, (-.145, -.235, .255), (21, -86, 48), .57),
}
ANCHORS = ("CTRL_DeskMat", "CTRL_DeskSurface", "CTRL_UltrawideMonitor", "CTRL_Laptop",
           "CTRL_DeskLamp", "CTRL_Tapestry", "CTRL_WallPegboard", "CTRL_TWSChargingCase")
RATE = 24
SAMPLES = 2 * END + 1


def pulse_integral(t, damping, rise):
    """Integrate a short rising impulse followed by damped free drift."""
    return (1 - exp(-damping * t)) / damping - (1 - exp(-(damping + rise) * t)) / (damping + rise)


def centre_of_mass(root):
    if root.name == "CTRL_DeskDiary":
        # The model's contact pivot and page thickness describe the closed book.
        return root.matrix_world @ Vector((0, 0, .012))
    corners = [item.matrix_world @ Vector(corner)
               for item in root.children_recursive if item.type == "MESH" and not item.hide_render
               for corner in item.bound_box]
    if not corners:
        return root.matrix_world.translation.copy()
    return Vector(tuple((min(p[i] for p in corners) + max(p[i] for p in corners)) / 2 for i in range(3)))


def bake_prop(root, index, settings):
    delay, velocity, angular, damping = settings
    rest_world = root.matrix_world.copy()
    rest_basis = root.matrix_basis.copy()
    origin = rest_world.translation.copy()
    mass_centre = centre_of_mass(root)
    basis_from_world = (rest_world @ rest_basis.inverted_safe()).inverted_safe()
    spin = Vector(tuple(radians(a) for a in angular))
    # Small sideways acceleration decays quickly and gives adjacent bodies different drift.
    sideways = Vector((velocity[1], -velocity[0], 0)) * (.075 if index % 2 else -.062)
    root.animation_data_clear()
    root.rotation_mode = "QUATERNION"
    previous = None
    for sample in range(SAMPLES):
        frame = sample / 2
        elapsed = max(0, (frame - CAMERA_LEAD) / RATE - delay)
        if not elapsed:
            root.matrix_basis = rest_basis
        else:
            distance = pulse_integral(elapsed, damping, 31 - index)
            angle = spin.length * pulse_integral(elapsed, damping * .55 + .17, 23 + index)
            turn = Quaternion(spin.normalized(), angle)
            drift = Vector(velocity) * distance + sideways * (elapsed - (1 - exp(-2 * elapsed)) / 2)
            drift.z += 2.2 * velocity[2] * pulse_integral(elapsed, 13, 46)
            world = turn.to_matrix().to_4x4() @ rest_world
            world.translation = mass_centre + turn @ (origin - mass_centre) + drift
            root.matrix_basis = basis_from_world @ world
        if previous is not None and root.rotation_quaternion.dot(previous) < 0:
            root.rotation_quaternion.negate()
        previous = root.rotation_quaternion.copy()
        root.keyframe_insert("location", frame=frame, group="Free translation")
        root.keyframe_insert("rotation_quaternion", frame=frame, group="Angular momentum")
    action = root.animation_data.action
    action.name = f"MOTION02B | {root.name.removeprefix('CTRL_')} impulse bake"
    curves = action.layers[0].strips[0].channelbag(root.animation_data.action_slot).fcurves
    for curve in curves:
        for key in curve.keyframe_points:
            key.interpolation = "LINEAR"


def retime_camera(scene):
    camera = scene.camera
    camera.animation_data_clear()
    # Keep the opening and final transforms. Reserve most of the lateral travel for the event.
    def pose(position, aim):
        matrix = (Vector(aim) - Vector(position)).to_track_quat("-Z", "Y").to_matrix().to_4x4()
        matrix.translation = position
        return matrix
    animate(camera, "MOTION02B camera travel through the release", [
        (CAMERA_LEAD, pose((-.445, -1.245, .864), (-.109, -.102, 1.040))),
        (END, pose((-.017, -1.36, .994), (0, -.105, 1.066))),
    ])


def audit(scene, output, anchors, scales):
    focus = scene.camera.data.dof.focus_object.matrix_world.translation
    case = scene.objects["CTRL_DisplayCase"]
    car = scene.objects["CTRL_CasedSportsCar"]
    scene.frame_set(0)
    relation = case.matrix_world.inverted_safe() @ car.matrix_world
    rest = {name: scene.objects[name].matrix_world.copy() for name in IMPULSES}
    rows = []
    for sample in range(SAMPLES):
        frame = sample / 2
        scene.frame_set(int(frame), subframe=frame % 1)
        assert all(scene.objects[name].matrix_world == matrix for name, matrix in anchors.items())
        assert all((scene.objects[name].matrix_basis.to_scale() - scale).length < 1e-5
                   for name, scale in scales.items())
        if frame <= CAMERA_LEAD:
            assert all((scene.objects[name].matrix_world.translation - matrix.translation).length < 1e-6
                       for name, matrix in rest.items())
        relative = case.matrix_world.inverted_safe() @ car.matrix_world
        assert max(abs(relative[i][j] - relation[i][j]) for i in range(4) for j in range(4)) < 1e-6
        if sample in (0, 48, 50, 60, 84, 108, 144):
            rows.append({
                "frame": frame,
                "camera": list(scene.camera.matrix_world.translation),
                "focus": list(world_to_camera_view(scene, scene.camera, focus)),
                "props": {name: list(world_to_camera_view(scene, scene.camera, centre_of_mass(scene.objects[name])))
                          for name in IMPULSES},
            })
    (output / "motion-measurements.json").write_text(json.dumps({"samples": SAMPLES, "poses": rows}, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.output.mkdir(parents=True, exist_ok=True)
    scene = bpy.data.scenes[SCENE]
    bpy.context.window.scene = scene
    scene.frame_set(0)
    assert scene.camera.name == "MOTION02 | Camera"
    anchors = {name: scene.objects[name].matrix_world.copy() for name in ANCHORS}
    scales = {name: scene.objects[name].matrix_basis.to_scale() for name in IMPULSES}
    retime_camera(scene)
    for i, (name, settings) in enumerate(IMPULSES.items()):
        scene.frame_set(0)
        bake_prop(scene.objects[name], i, settings)
    scene.timeline_markers.clear()
    for frame, title in ((0, "Approach"), (24, "Release"), (26, "Free drift"), (72, "Suspended hold")):
        scene.timeline_markers.new("MOTION02B | " + title, frame=frame)
    audit(scene, args.output, anchors, scales)
    scene.frame_set(0)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str((args.output / "MOTION02B_Workspace.blend").resolve()))


if __name__ == "__main__":
    main()
