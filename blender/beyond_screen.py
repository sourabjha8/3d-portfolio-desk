"""Beyond the Screen. Run against the final Workbench Focus checkpoint, in memory only."""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector, Quaternion

finale = 'finale' in sys.argv
journey = 'journey' in sys.argv or finale
OUT = Path('.artifacts/journey' if journey else '.artifacts/beyond-screen')
COUNT = 112 if journey else 144
mode = sys.argv[-1]
assert mode in ('board', 'render')
OUT.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.frame_set(162)
camera = scene.camera
focus = camera.data.dof.focus_object
base = json.loads(Path('src/workspace/monitorTrack.json').read_text())[-1]
start_quat = Quaternion((base[6], *base[3:6])).normalized()
screen = scene.objects['Ultrawide display panel']
start = (*base[:3], 0, 90, (screen.matrix_world.translation - Vector(base[:3])).length)
end = (-.704, -.072, 1.435, -7, 90, .289)
# Retreat, arc around the left monitor edge and pass above the floating props.
controls = [start] * 3 + [
    (-.015, -.992, 1.07, -1, 91, .86),
    (-.097, -1.095, 1.115, -9, 94, 1.02),
    (-.27, -1.064, 1.215, -18, 98, 1.24),
    (-.432, -.88, 1.334, -18, 97, 1.13),
    (-.55, -.633, 1.431, -14, 92, .86),
    (-.612, -.382, 1.487, -13, 87, .603),
    (-.661, -.211, 1.47, -11, 86, .424),
    (-.694, -.110, 1.442, -8, 89, .33),
] + [end] * 3

if journey:
    # Continue from the published pegboard sample, including its original lens.
    base = json.loads(Path('src/workspace/storyTrack.json').read_text())[-1]
    start_quat = Quaternion((base[6], *base[3:6])).normalized()
    start = (*base[:3], *end[3:])
    end = (-.389, -.493, 1.45, 9, 89, .74)
    controls = [start] * 3 + [
        (-.694, -.126, 1.448, -7, 89, .345),
        (-.657, -.244, 1.481, -5, 87, .46),
        (-.575, -.377, 1.50, 0, 86, .60),
        (-.466, -.468, 1.476, 6, 87, .71),
        (-.408, -.491, 1.455, 8.5, 88.5, .735),
    ] + [end] * 3

if finale:
    OUT = Path('.artifacts/finale')
    OUT.mkdir(parents=True, exist_ok=True)
    COUNT = 168
    base = json.loads(Path('src/workspace/journeyTrack.json').read_text())[-1]
    start_quat = Quaternion((base[6], *base[3:6])).normalized()
    start = (*base[:3], *end[3:])
    end = (-.465, -1.76, 1.087, 20, 91, 1.72)
    controls = [start] * 3 + [
        (-.38, -.559, 1.447, 10, 87, .76),
        (-.33, -.749, 1.421, 12, 80, .84),
        (-.244, -1.01, 1.365, 11, 76, .94),
        (-.202, -1.281, 1.268, 8, 78, 1.17),
        (-.265, -1.535, 1.152, 12.1, 84, 1.41),
        (-.39, -1.7, 1.097, 17.1, 89, 1.61),
        (-.454, -1.75, 1.087, 19.5, 90.7, 1.7),
    ] + [end] * 3

# Change only the paper dressing of the upper panel in this continuation.
originals = []
existing = set(scene.objects)
for obj in scene.objects:
    if obj.name.startswith('Laptop'):
        obj.hide_render = True
    if obj.name.startswith(('Pegboard | PegboardSketch','Pegboard | PegboardNote','Sketch 01 clip','Pegboard | Mounting screw -0.14 0.27')):
        originals.append(obj)
        obj.hide_render = True

def material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*rgb, 1)
    bs.inputs['Roughness'].default_value = .66
    return mat

paper = material('Cotton paper', (.91,.88,.81))
yellow = material('Butter paper', (1,.77,.25))
ink = material('Ink', (.024,.018,.022))
brass = material('Drawing pins', (.53,.28,.065))
brass.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value = .75
photo = material('Print emulsion', (1,1,1))
nodes = photo.node_tree.nodes
tex = nodes.new('ShaderNodeTexImage')
tex.image = bpy.data.images.load(str(Path('blender/placeholder-prints.png').resolve()))
photo.node_tree.links.new(tex.outputs[0], nodes.get('Principled BSDF').inputs['Base Color'])
font = bpy.data.fonts.load('C:/Windows/Fonts/BRADHITC.TTF')

def print_card(x,z,w,h,angle,depth,index=None):
    origin = Vector((x, .2198-depth, z))
    q = Quaternion((1,0,0), math.pi/2) @ Quaternion((0,0,1),math.radians(angle))
    def place(obj, mat, offset):
        obj.location = origin + q @ Vector(offset)
        obj.rotation_mode = 'QUATERNION'
        obj.rotation_quaternion = q
        obj.data.materials.append(mat)
    bpy.ops.mesh.primitive_cube_add(size=1)
    card = bpy.context.object
    card.dimensions = (w,h,.00055)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = card.modifiers.new('Paper edges','BEVEL')
    bevel.width = .00018
    bevel.segments = 2
    place(card, paper if index is not None else yellow, (0,0,0))
    if index is not None:
        bpy.ops.mesh.primitive_plane_add(size=1)
        image = bpy.context.object
        a,b = w-.006,h-.010
        image.scale = (a,b,1)
        place(image,photo,(0,.002,.00029))
        for uv in image.data.uv_layers.active.data:
            uv.uv = ((index%2+.5)/2 + (uv.uv.x-.5)*.49*min(1,a/b),
                     (.5 if index>=2 else 1.5)/2 + (uv.uv.y-.5)*.49*min(1,b/a))
    else:
        bpy.ops.object.text_add()
        text = bpy.context.object
        text.data.body = 'Powered by\ncoffee &\nquestionable\nsleep.'
        text.data.font = font
        text.data.align_x = 'CENTER'
        text.data.align_y = 'CENTER'
        text.data.space_line = .87
        text.data.size = .014
        text.data.offset = .000055
        place(text, ink, (0,-.002,.00032))
        bpy.context.view_layer.update()
        text.scale *= .065 / text.dimensions.x
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=.00235)
    place(bpy.context.object, brass, (0,h/2-.003,.0015))

print_card(-.799,1.474,.117,.084, 5,.0006,0)
print_card(-.704,1.477,.070,.092,-6,.0016,1)
print_card(-.652,1.491,.057,.064, 7,.003,2)
print_card(-.814,1.389,.074,.089,-6,.0021,3)
print_card(-.698,1.390,.083,.080, 4,.003)
additions = set(scene.objects) - existing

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
if finale:
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(Path('blender').resolve()))
    from restoration import build_restoration
    restore = build_restoration(scene)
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
previews = (1, 32, 56, 82, COUNT) if journey else (1, 48, 84, 108, 124, COUNT)
if finale:
    previews = (1, 36, 52, 68, 84, 100, 116, 132, 150, COUNT)
track = [base]
for i in range(1, COUNT+1):
    p, q, distance = sample(i/COUNT)
    track.append([round(a, 8) for a in (*p, *q[1:], q[0])])
    if mode == 'board' and i not in previews:
        continue
    if finale:
        restore(i/COUNT)
    camera.location = p
    camera.rotation_quaternion = q
    focus.location = p + q @ Vector((0, 0, -distance))
    bpy.context.view_layer.update()
    settings.filepath = str((folder / f'{i:04}.png').resolve())
    bpy.ops.render.render(write_still=True)
    print('Frame', i, flush=True)
    # A short matched pass lets the old stationery dissolve into the new prints.
    if not journey and mode == 'render' and i <= 32:
        for obj in originals:
            obj.hide_render = False
        for obj in additions:
            obj.hide_render = True
        settings.filepath = str((OUT / 'original' / f'{i:04}.png').resolve())
        bpy.ops.render.render(write_still=True)
        for obj in originals:
            obj.hide_render = True
        for obj in additions:
            obj.hide_render = False
if mode == 'render':
    (OUT / 'track.json').write_text(json.dumps(track, separators=(',', ':')))


