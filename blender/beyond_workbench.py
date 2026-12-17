"""Beyond the Workbench. Run in background on the final Workbench Focus checkpoint.
Use -- board for framing, -- check for clearance, -- render for delivery.
No scene is saved. Run from the repository root.
"""
import bpy, json, sys
from pathlib import Path
from math import radians, sqrt, degrees, atan2, hypot
from mathutils import Vector, Quaternion

OUT = Path('.artifacts/beyond')
OUT.mkdir(exist_ok=True)
scene = bpy.context.scene
scene.frame_set(162)
camera = scene.camera
start = camera.matrix_world.copy()
focus = camera.data.dof.focus_object
near = camera.data.clip_start
origin = start.translation
COUNT = 168
# Uniform cubic B-spline. Each knot specifies eye XYZ, rightward heading,
# inclination away from overhead and focus distance, in metres and degrees.
initial = (*origin, 0, 0, (origin-focus.matrix_world.translation).length)

def aim(eye, target, focus_distance):
    dx, dy, dz = (b-a for a,b in zip(eye,target))
    heading = degrees(atan2(dx,dy))
    tilt = degrees(atan2(hypot(dx,dy),-dz))
    return (*eye, heading, tilt, focus_distance)


# The line of sight and the depth-of-field target can be adjusted independently.
end = aim((.542,-.536,.954), (.6536844792,-.29649186144,.74), .39)
controls = [
    initial, initial, initial,
    (-.05,-.546,1.345, 1, 6, .625),
    (-.04,-.588,1.105, 9, 23, .406),
    (.032,-.581,.939, 23, 48, .275),
    (.148,-.538,.853, 40, 62, .248),
    (.274,-.467,.833, 58, 64, .298),
    (.411,-.440,.836, 67, 62, .312),
    (.524,-.464,.857, 59, 58, .307),
    (.56,-.515,.9, 39, 55, .348),
    end, end, end,
]

def sample(t):
    u = t*(len(controls)-3)
    i = min(int(u), len(controls)-4)
    v = u-i
    weights = ((1-v)**3, 4-6*v*v+3*v**3, 1+3*v+3*v*v-3*v**3, v**3)
    return [sum(a*b for a,b in zip(col,weights))/6 for col in zip(*controls[i:i+4])]

def pose(i):
    x,y,z,yaw,tilt,distance = sample(i/COUNT)
    q = Quaternion((0,0,1), -radians(yaw)) @ Quaternion((1,0,0), radians(tilt))
    return Vector((x,y,z)), q, distance

def validate():
    # Conservative world-space bounds of the visible desk assemblies, frozen
    # at the Workbench Focus hold. Include the web-only tablet and side button.
    import numpy as np
    samples = np.array([tuple(pose(i/4)[0]) for i in range(COUNT*4+1)])
    bounds = [('tablet', np.array([[-.09,-.67,.744],[.41,-.36,.755]]))]
    for obj in scene.objects:
        if obj.type != 'MESH' or obj.hide_render or obj.name not in bpy.context.view_layer.objects:
            continue
        vertices = np.array([tuple(obj.matrix_world @ Vector(corner)) for corner in obj.bound_box])
        bounds.append((obj.name, vertices))
    distances = {}
    for name, corners in bounds:
        gap = np.maximum(0, np.maximum(corners.min(0)-samples, samples-corners.max(0)))
        distances[name] = float(np.linalg.norm(gap, axis=1).min())
    print('Nearest bounds:', sorted(distances.items(), key=lambda pair: pair[1])[:10])
    # Radius of the farthest corner of the near plane, including both axes.
    radius = near*sqrt(1+(camera.data.sensor_width/2/camera.data.lens)**2*(1+(9/16)**2))
    print('Near plane radius:', radius, 'metres')
    assert min(distances.values()) > radius
    assert (pose(0)[0]-origin).length < 1e-6
    assert pose(0)[1].rotation_difference(start.to_quaternion()).angle < 1e-6
    assert (pose(COUNT)[0]-pose(COUNT-1)[0]).length < .00001

mode = sys.argv[-1]
assert mode in ('board','render','check')
poses = []
for i in range(COUNT+1):
    p,q,_ = pose(i)
    poses.append([round(a,8) for a in [*p,*q[1:],q[0]]])
if mode == 'check':
    validate()
    (OUT/'checked.json').write_text(json.dumps(poses,separators=(',',':')))
    sys.exit(0)
camera.animation_data_clear()
camera.rotation_mode = 'QUATERNION'
focus.animation_data_clear()
assert not focus.parent
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.refresh_devices()
for device in prefs.devices:
    device.use = device.type == 'OPTIX'
print('Devices',[(d.name,d.use) for d in prefs.devices],flush=True)
gpu = any(device.use for device in prefs.devices)
scene.cycles.device = 'GPU' if gpu else 'CPU'
scene.cycles.samples = 6
scene.cycles.adaptive_min_samples = 0
if gpu:
    scene.cycles.denoiser = 'OPTIX'
settings = scene.render
settings.use_persistent_data = True
settings.image_settings.file_format = 'PNG'
settings.resolution_x, settings.resolution_y = 1280,720
settings.resolution_percentage = 100 if mode == 'render' else 50
folder = OUT/mode
folder.mkdir(exist_ok=True)
for i in range(1,COUNT+1):
    p,q,d = pose(i)
    if mode=='board' and i not in (168,96,120,64,144,40): continue
    camera.location = p
    camera.rotation_quaternion = q
    focus.location = p + q @ Vector((0,0,-d))
    path = folder / f'{i:04}.png'
    settings.filepath = str(path.resolve())
    bpy.ops.render.render(write_still=True)
    print('Frame',i,flush=True)
if mode == 'render':
    (OUT/'track.json').write_text(json.dumps(poses,separators=(',',':')))
