"""M04. Run Blender in background on WEB_Workspace.blend, without saving the scene."""
from pathlib import Path
from math import pi, sin
import bpy
from mathutils import Vector, Euler
import sys
import json
sys.path.insert(0, str(Path(__file__).resolve().parent))
from portrait_wall import dress
from portrait_phone import handset, fly, project

phone_pass = 'phone' in sys.argv
out = Path(__file__).resolve().parents[1] / '.tmp' / ('phone-mat-pass' if phone_pass else 'phone-mat-room')
out.mkdir(parents=True, exist_ok=True)
s = bpy.context.scene
s.frame_set(0)
dress(s)
cam = bpy.data.objects.new('M04 | Portrait journey', s.camera.data.copy())
s.collection.objects.link(cam)
s.camera = cam
cam.data.sensor_fit = 'HORIZONTAL'
cam.data.dof.use_dof = False
cam.data.clip_start = .01
s.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.refresh_devices()
for d in prefs.devices:
    d.use = d.type == 'OPTIX'
s.cycles.device = 'GPU' if any(d.use for d in prefs.devices) else 'CPU'
s.cycles.samples = 3
if s.cycles.device == 'GPU':
    s.cycles.denoiser = 'OPTIX'
s.cycles.adaptive_min_samples = 0
s.cycles.use_denoising = True
s.render.resolution_x, s.render.resolution_y = 432, 936
s.render.resolution_percentage = 100
s.render.use_border = False
s.render.image_settings.file_format = 'PNG'
s.render.use_persistent_data = True
props = [
    ('MechanicalKeyboard', (.04,-.06,.15), (.22,.16,-.1), (-.7,-.14,.5)),
    ('YellowSportsCar', (-.06,-.18,.57), (.2,-.42,.1), (-.3,0,.17)),
    ('VintageRacingCar', (.03,-.09,.33), (.2,.35,.2), (.3,0,.17)),
    ('Mouse', (.01,.06,.17), (.35,-.4,.1), (.36,0,.35)),
    ('PuzzleCube', (-.25,-.15,.79), (.6,.5,.2), (.36,0,.05)),
]
roots = [s.objects['CTRL_'+name] for name,*_ in props]
rest = [o.matrix_world.copy() for o in roots]
# In the mobile shot, leave an unobstructed space between the keyboard and mouse.
rest[0].translation += Vector((-.064,.034,0))

def ease(x):
    t = max(0, min(x, 1))
    return t*t*(3-2*t)

def mix(a,b,t):
    return Vector(a).lerp(Vector(b), t)

desk = (-.22,-1.57,1.08)
look = (0,-.15,1.245)
raised = (-.04,-1.56,1.11)
screen = (0,-1.27,1.06)
wall = (-.767,-.12,1.412)
paper = (-.283,-.224,1.564)
mat = (-.033,-.516,.744)

def stage(frame):
    i = frame / 2
    lift = ease((i-5)/39) * (1-ease((i-235)/39))
    scatter = ease((i-39)/27) * (1-ease((i-205)/30))
    for obj, base, (_, delta, spin, exit_vector) in zip(roots,rest,props):
        obj.matrix_world = base
        obj.location += Vector(delta)*lift + Vector(exit_vector)*scatter
        obj.rotation_euler.rotate(Euler(Vector(spin)*(lift + scatter)))
    if i <= 44:
        t = ease(i/44)
        eye, target, lens = mix(desk,raised,t), mix(look,(0,-.16,1.09),t), 43-2*t
    elif i <= 124:
        # Orbit towards the mat without crossing the keyboard or passing through the desk.
        returning = i > 84
        t = ease((124-i if returning else i-44)/40)
        start = screen if returning else raised
        aim = (0,-.15,1.07) if returning else (0,-.16,1.09)
        eye = mix(start,(-.033,-.516,1.12),t)
        eye.z += .47*sin(t*pi)
        eye.y -= .16*sin(t*pi)
        target = mix(aim,mat,t)
        lens = (46 if returning else 41)*(1-t) + 67*t
    elif i <= 158:
        t = ease((i-124)/34)
        eye = mix(screen,wall,t)
        eye.y -= .34*sin(pi*t)
        eye.z += .23*sin(pi*t)
        target = mix((0,-.15,1.07),(-.767,.22,1.412),t)
        target.z += .18*sin(pi*t)
        lens = 46+12*t
    elif i <= 186:
        t = ease((i-158)/28)
        eye = mix(wall,paper,t)
        eye.y -= .19*sin(pi*t)
        target = mix((-.767,.22,1.412),(-.283,.236,1.564),t)
        lens = 58-4*t
    elif i <= 235:
        t = ease((i-186)/49)
        eye = mix(paper,raised,t)
        eye.z += .22*sin(pi*t)
        target = mix((-.283,.236,1.564),(0,-.16,1.09),t)
        lens = 54-13*t
    else:
        t = ease((i-235)/39)
        eye, target, lens = mix(raised,desk,t), mix((0,-.16,1.09),look,t), 41+2*t
    cam.location = eye
    direction = target-eye
    cam.rotation_euler = direction.to_track_quat('-Z','Y').to_euler() if i!=84 else Euler((0,0,0))
    if abs(i-84) < 8:
        cam.rotation_euler.z *= ease(abs(i-84)/8)
    cam.data.lens = lens
    for obj in [cam, *roots]:
        obj.keyframe_insert('location', frame=frame)
        obj.keyframe_insert('rotation_euler', frame=frame)
    cam.data.keyframe_insert('lens', frame=frame)

phone = handset(s)
if phone_pass:
    for frame in range(168,337):
        stage(168)
        fly(frame,cam,phone,ease,mix)
        cam.keyframe_insert('location',frame=frame)
        cam.keyframe_insert('rotation_euler',frame=frame)
        cam.data.keyframe_insert('lens',frame=frame)
    track = []
    for frame in range(168,337):
        s.frame_set(frame)
        track.append(project(cam,phone))
    (out/'track.json').write_text(json.dumps(track,separators=(',',':')))
else:
    for i in range(549):
        stage(i)
s.render.filepath = str(out / '###')
s.render.use_overwrite = False
s.frame_start, s.frame_end = 0, 548
if phone_pass:
    s.frame_start, s.frame_end = 168,336
    if 'check' in sys.argv:
        for frame in [168,196,212,226,238,250,260,274,288,304,336]:
            s.frame_set(frame)
            s.render.filepath = str(out / f'check-{frame}.png')
            bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.render.render(animation=True)
        s.frame_set(260)
        s.render.resolution_percentage = 200
        s.cycles.samples = 12
        s.render.filepath = str(out/'phone.png')
        bpy.ops.render.render(write_still=True)
elif 'prints' in sys.argv:
    s.render.resolution_percentage = 200
    s.cycles.samples = 12
    for frame in [0,248,316,372]:
        s.frame_set(frame)
        s.render.filepath = str(out / f'detail-{frame}.png')
        bpy.ops.render.render(write_still=True)
elif 'check' in sys.argv:
    for frame in [0,56,139,168,248,548]:
        s.frame_set(frame)
        s.render.filepath = str(out / f'{frame:03}.png')
        bpy.ops.render.render(write_still=True)
else:
    bpy.ops.render.render(animation=True)
