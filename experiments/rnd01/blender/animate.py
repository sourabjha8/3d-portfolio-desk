"""Make or render the RND01 checkpoint from the local approved Blender master."""

import argparse
import json
from math import radians
from pathlib import Path
import sys
import time

import bpy
from mathutils import Euler, Vector


ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / ".artifacts" / "rnd01"
SCENE = "R04A | Final Composition Refinement"
OPEN_END = 48
STUDY_END = 108


def key_pose(obj, frame):
    obj.keyframe_insert("location", frame=frame)
    obj.keyframe_insert("rotation_quaternion", frame=frame)


def set_camera(camera, position, aim):
    camera.location = position
    camera.rotation_quaternion = (Vector(aim) - Vector(position)).to_track_quat("-Z", "Y")


def pose_props(scene):
    moves = (
        ("CTRL_MechanicalKeyboard", (-0.05, -0.015, 0.26), (-10, 9, -13), 51),
        ("CTRL_YellowSportsCar", (-0.18, -0.07, 0.26), (8, -16, 23), 54),
        ("CTRL_VintageRacingCar", (0.15, -0.02, 0.31), (-14, -8, -22), 58),
        ("CTRL_PuzzleCube", (0.07, -0.01, 0.21), (33, -24, 39), 57),
    )
    for name, offset, degrees, start in moves:
        obj = scene.objects[name]
        rest_basis = obj.matrix_basis.copy()
        rest_world = obj.matrix_world.copy()
        world_from_basis = rest_world @ rest_basis.inverted_safe()
        obj.rotation_mode = "QUATERNION"
        obj.matrix_basis = rest_basis
        key_pose(obj, OPEN_END)
        key_pose(obj, start)
        # The existing controller pivot is the centre of rotation.
        rotation = Euler(tuple(map(radians, degrees))).to_matrix().to_4x4()
        destination = rest_world.copy()
        destination.translation += Vector(offset)
        obj.matrix_basis = world_from_basis.inverted_safe() @ destination @ rotation
        key_pose(obj, 91)
        key_pose(obj, STUDY_END)


def add_light_bar(scene, collection):
    diffuser = scene.objects["Light bar diffuser"]
    diffuser.data = diffuser.data.copy()
    glass = diffuser.data.materials[0].copy()
    diffuser.data.materials[0] = glass
    principled = next(node for node in glass.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    emission = principled.inputs["Emission Strength"]
    principled.inputs["Emission Color"].default_value = (1, 0.71, 0.44, 1)
    for frame, value in ((0, 0), (85, 0), (103, 3.3), (STUDY_END, 3.3)):
        emission.default_value = value
        emission.keyframe_insert("default_value", frame=frame)
    data = bpy.data.lights.new("RND01 | Light bar spill", "AREA")
    data.shape = "RECTANGLE"
    data.size = .45
    data.size_y = .018
    data.color = (1, .79, .56)
    light = bpy.data.objects.new(data.name, data)
    collection.objects.link(light)
    light.location = (0.001, -.16, 1.245)
    light.rotation_euler = Vector((0, -.43, -.92)).to_track_quat("-Z", "Y").to_euler()
    for frame, wattage in ((0, 0), (85, 0), (103, 3.6), (STUDY_END, 3.6)):
        data.energy = wattage
        data.keyframe_insert("energy", frame=frame)


def setup(scene):
    bpy.context.window.scene = scene
    scene.frame_set(0)
    original = scene.camera
    base_transform = original.matrix_world.copy()
    base_focus = original.data.dof.focus_object.matrix_world.translation.copy()
    collection = bpy.data.collections.new("RND01 | Camera study")
    scene.collection.children.link(collection)
    focus = bpy.data.objects.new("RND01 | Monitor focus", None)
    collection.objects.link(focus)
    for frame, position in ((0, base_focus), (OPEN_END, (0.001, -.17, 1.05)), (STUDY_END, (0.001, -.17, 1.08))):
        focus.location = position
        focus.keyframe_insert("location", frame=frame)
    for portrait in (False, True):
        name = "RND01 | Portrait camera" if portrait else "RND01 | Desktop camera"
        camera = bpy.data.objects.new(name, original.data.copy())
        collection.objects.link(camera)
        camera.data.dof.focus_object = focus
        camera.rotation_mode = "QUATERNION"
        camera.matrix_world = base_transform
        if portrait:
            camera.data.sensor_fit = "HORIZONTAL"
            camera.data.lens = 28
            set_camera(camera, (-.27, -1.29, .95), (-.01, -.14, 1.11))
        key_pose(camera, 0)
        set_camera(camera, (-.04, -1.34, 1.03), (0, -.14, 1.115))
        key_pose(camera, OPEN_END)
        key_pose(camera, 58)
        set_camera(camera, (-.02, -1.09, 1.09), (0, -.14, 1.13))
        key_pose(camera, STUDY_END)
    pose_props(scene)
    add_light_bar(scene, collection)
    scene.camera = scene.objects["RND01 | Desktop camera"]
    scene.frame_start, scene.frame_end = 0, STUDY_END
    scene.render.fps = 24
    scene.render.fps_base = 1
    for name, frame in (("Exact approved pose", 0), ("Resting hero", OPEN_END),
                        ("Dispersal", 58), ("Light bar rises", 85),
                        ("Monitor close-up", STUDY_END)):
        scene.timeline_markers.new(name, frame=frame)
    scene.frame_set(0)
    assert max(abs(base_transform[r][c] - scene.camera.matrix_world[r][c])
               for r in range(4) for c in range(4)) < 0.000001
    assert (scene.camera.data.dof.focus_object.matrix_world.translation - base_focus).length < 0.000001
    scene.render.filepath = str(OUT / "lossless" / "frame_")
    if bpy.data.filepath.endswith("MASTER_Workspace.blend"):
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "RND01_Workspace.blend"))
    return scene


def render(scene, args):
    scene.render.resolution_x, scene.render.resolution_y = args.size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPTIX"
    scene.render.use_persistent_data = True
    preferences = bpy.context.preferences.addons["cycles"].preferences
    preferences.compute_device_type = "OPTIX"
    preferences.refresh_devices()
    for device in preferences.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU"
    if args.portrait:
        scene.camera = scene.objects["RND01 | Portrait camera"]
    folder = OUT / "lossless" / args.tag
    folder.mkdir(parents=True, exist_ok=True)
    frames = [float(value) for value in args.frames.split(",")] if args.frames else [
        args.first + sample * 24 / args.fps
        for sample in range(round((args.last - args.first) * args.fps / 24) + 1)]
    for sample, frame in enumerate(frames):
        label = f"{sample:04d}" if not args.frames else f"{frame:06.2f}".replace(".", "-")
        file = folder / f"{label}.png"
        if file.is_file():
            continue
        whole = int(frame)
        scene.frame_set(whole, subframe=frame - whole)
        scene.render.filepath = str(file)
        start = time.monotonic()
        bpy.ops.render.render(write_still=True)
        print("RND01", json.dumps({"file": file.name, "frame": frame, "size": args.size,
                                   "seconds": round(time.monotonic() - start, 3)}), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--tag", default="proof")
    parser.add_argument("--size", type=int, nargs=2, default=(960, 540))
    parser.add_argument("--samples", type=int, default=16)
    parser.add_argument("--fps", type=int, default=24)
    parser.add_argument("--first", type=float, default=0)
    parser.add_argument("--last", type=float, default=STUDY_END)
    parser.add_argument("--frames")
    parser.add_argument("--portrait", action="store_true")
    parser.add_argument("--setup-only", action="store_true")
    arguments = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    OUT.mkdir(parents=True, exist_ok=True)
    scene = bpy.data.scenes[SCENE]
    bpy.context.window.scene = scene
    if "RND01 | Desktop camera" not in scene.objects:
        setup(scene)
    if not arguments.setup_only:
        render(scene, arguments)
