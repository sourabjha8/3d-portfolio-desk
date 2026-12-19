"""Extend the approved gallery camera toward the stationary ultrawide monitor.

Run on the final Workbench Focus checkpoint with -- board or -- render.
Only the camera and its optical focus target are changed in memory.
"""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector, Quaternion
from bpy_extras.object_utils import world_to_camera_view

OUT = Path('.artifacts/monitor-showcase')
COUNT = 120
mode = sys.argv[-1]
assert mode in ('board', 'render')
OUT.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.frame_set(162)
camera = scene.camera
focus = camera.data.dof.focus_object
base = json.loads(Path('src/workspace/beyondTrack.json').read_text())[-1]
start_quat = Quaternion((base[6], *base[3:6])).normalized()
direction = start_quat @ Vector((0, 0, -1))
start = (*base[:3], math.degrees(math.atan2(direction.x, direction.y)),
         math.degrees(math.acos(-direction.z)), .39)

screen = scene.objects['Ultrawide display panel']
screen_center = screen.matrix_world.translation
# The screen is .796 m wide, with a horizontal sensor of 36 mm.
# Frame its face at 80% of the rendered width using the original lens.
screen_distance = .796 * camera.data.lens / (camera.data.sensor_width * .80)
end = (screen_center.x, screen_center.y - screen_distance,
       screen_center.z, 0, 90, screen_distance)

# Travel out around the floating display case, rise, then approach the screen.
# Repeated boundary knots bring linear and angular velocity to rest.
controls = [start] * 3 + [
    (.49, -.59, .974, 13, 57, .40),
    (.38, -.68, 1.015, -13, 69, .53),
    (.23, -.87, 1.045, -16, 79, .73),
    (.10, -.99, 1.06, -7, 88, .85),
    (.018, -1.035, 1.065, -1, 89, .90),
    (end[0], -.97, end[2] + .006, 0, 89.5, .83),
] + [end] * 3


def sample(t):
    u = t * (len(controls) - 3)
    i = min(int(u), len(controls) - 4)
    v = u - i
    weights = ((1-v)**3, 4-6*v*v+3*v**3, 1+3*v+3*v*v-3*v**3, v**3)
    x, y, z, yaw, tilt, distance = [
        sum(a*b for a, b in zip(col, weights))/6 for col in zip(*controls[i:i+4])
    ]
    quat = (Quaternion((0, 0, 1), -math.radians(yaw)) @
            Quaternion((1, 0, 0), math.radians(tilt)))
    return Vector((x, y, z)), quat, distance


def check_clearance():
    import numpy as np
    eyes = np.array([tuple(sample(i/(COUNT*4))[0]) for i in range(COUNT*4+1)])
    bounds = [
        ('settled tablet', np.array([[-.09, -.67, .744], [.408, -.36, .755]])),
        ('motion prints', np.array([[.466, -.45, .74], [.872, -.078, .742]])),
    ]
    for obj in scene.objects:
        if obj.type != 'MESH' or obj.hide_render or obj.name not in bpy.context.view_layer.objects:
            continue
        points = np.array([tuple(obj.matrix_world @ Vector(corner)) for corner in obj.bound_box])
        bounds.append((obj.name, points))
    distances = []
    for name, points in bounds:
        gap = np.maximum(0, np.maximum(points.min(0)-eyes, eyes-points.max(0)))
        distances.append((name, float(np.linalg.norm(gap, axis=1).min())))
    radius = camera.data.clip_start * math.sqrt(
        1 + (camera.data.sensor_width/(2*camera.data.lens))**2*(1+(9/16)**2))
    print('Nearest object bounds:', sorted(distances, key=lambda item: item[1])[:8], flush=True)
    print('Near-plane radius:', radius, flush=True)
    assert min(d for _, d in distances) > radius, 'Camera path intersects conservative bounds'
    p, q, _ = sample(0)
    assert (p-Vector(base[:3])).length < 1e-6
    assert q.rotation_difference(start_quat).angle < 1e-5


check_clearance()
camera.animation_data_clear()
camera.rotation_mode = 'QUATERNION'
focus.animation_data_clear()
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.refresh_devices()
for device in prefs.devices:
    device.use = device.type == 'OPTIX'
gpu = any(device.use for device in prefs.devices)
scene.cycles.device = 'GPU' if gpu else 'CPU'
scene.cycles.samples = 6
scene.cycles.adaptive_min_samples = 0
if gpu:
    scene.cycles.denoiser = 'OPTIX'
settings = scene.render
settings.use_persistent_data = True
settings.image_settings.file_format = 'PNG'
settings.resolution_x, settings.resolution_y = 1280, 720
settings.resolution_percentage = 50 if mode == 'board' else 100
folder = OUT / mode
folder.mkdir(exist_ok=True)
track = [base]
for i in range(1, COUNT+1):
    p, q, distance = sample(i/COUNT)
    track.append([round(a, 8) for a in (*p, *q[1:], q[0])])
    if mode == 'board' and i not in (1, 24, 48, 72, 96, COUNT):
        continue
    camera.location = p
    camera.rotation_quaternion = q
    focus.location = p + q @ Vector((0, 0, -distance))
    bpy.context.view_layer.update()
    if i == COUNT:
        corners = [world_to_camera_view(scene, camera, screen.matrix_world @ Vector(c))
                   for c in screen.bound_box]
        print('Final screen projection:', [(min(p[k] for p in corners), max(p[k] for p in corners))
                                         for k in (0, 1)], flush=True)
    settings.filepath = str((folder / f'{i:04}.png').resolve())
    bpy.ops.render.render(write_still=True)
    print('Frame', i, flush=True)
if mode == 'render':
    (OUT / 'track.json').write_text(json.dumps(track, separators=(',', ':')))
