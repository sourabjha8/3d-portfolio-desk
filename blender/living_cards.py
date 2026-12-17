"""Render the camera plate for Card 01 from the frozen Workbench checkpoint."""
import bpy
import json
from pathlib import Path
from math import radians
from mathutils import Vector, Quaternion

out = Path('.artifacts/living-cards')
out.mkdir(exist_ok=True)
scene = bpy.context.scene
scene.frame_set(162)
camera = scene.camera
focus = camera.data.dof.focus_object
last = json.loads(Path('src/workspace/beyondTrack.json').read_text())[-1]
start = Vector(last[:3])
rotation = Quaternion((last[6], *last[3:6])).normalized()
end_rotation = Quaternion((0, 0, 1), -radians(22)) @ Quaternion((1, 0, 0), radians(44))
card_center = Vector((.64, -.28, .805))
end = card_center + end_rotation @ Vector((0, 0, .225))

def sample(i):
    t = max(0, min(1, (i / 54 - .12) / .88))
    t = t**3 * (10 + t * (-15 + 6*t))
    u = 1-t
    p = u**3*start + 3*u*u*t*(start+Vector((-.012,.04,.002))) + 3*u*t*t*(end+Vector((-.008,-.035,.012))) + t**3*end
    q = rotation.slerp(end_rotation, t)
    return p, q

camera.animation_data_clear()
camera.rotation_mode = 'QUATERNION'
focus.animation_data_clear()
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.refresh_devices()
for device in prefs.devices:
    device.use = device.type == 'OPTIX'
scene.cycles.device = 'GPU' if any(d.use for d in prefs.devices) else 'CPU'
scene.cycles.samples = 6
scene.cycles.adaptive_min_samples = 0
if scene.cycles.device == 'GPU':
    scene.cycles.denoiser = 'OPTIX'
settings = scene.render
settings.use_persistent_data = True
settings.image_settings.file_format = 'PNG'
settings.resolution_x, settings.resolution_y = 1280,720
settings.resolution_percentage = 100
samples = []
for i in range(55):
    p,q = sample(i)
    samples.append([round(v, 8) for v in [*p,*q[1:],q[0]]])
    if i == 0:
        continue
    camera.location = p
    camera.rotation_quaternion = q
    # Maintain the physical depth of field of the existing plate.
    focus.location = p + q @ Vector((0,0,-.39))
    settings.filepath = str((out / f'{i:04}.png').resolve())
    bpy.ops.render.render(write_still=True)
    print('Living Cards frame', i, flush=True)
(out/'track.json').write_text(json.dumps(samples,separators=(',',':')))
