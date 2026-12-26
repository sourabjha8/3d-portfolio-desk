"""Run in background on WEB_Workspace.blend. Only write local portrait studies."""
from pathlib import Path
import bpy
from mathutils import Euler, Vector

out = Path(__file__).resolve().parents[1] / ".tmp" / "portrait"
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.frame_set(0)
original = scene.camera
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.refresh_devices()
for device in prefs.devices:
    device.use = device.type == 'OPTIX'
scene.cycles.device = 'GPU' if any(d.use for d in prefs.devices) else 'CPU'
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.use_border = False
scene.render.use_persistent_data = True
shots = {
    'desk': ((-.22,-1.57,1.08), (0,-.15,1.245), 43),
    'angle': ((-.62,-1.46,1.03), (.04,-.15,1.235), 40),
    'screen': ((0,-1.27,1.06), (0,-.15,1.07), 46),
    'wall': ((-.7,-.66,1.23), (-.7,.22,1.23), 54),
    'float': ((-.04,-1.56,1.11), (0,-.16,1.09), 41),
    'overhead': ((-.03,-.51,1.55), (-.03,-.51,.74), 32),
}
for name, (eye, target, lens) in shots.items():
    data = original.data.copy()
    data.sensor_fit = 'HORIZONTAL'
    data.lens = lens
    data.dof.use_dof = False
    cam = bpy.data.objects.new('M03 | '+name, data)
    scene.collection.objects.link(cam)
    cam.location = eye
    cam.rotation_euler = (Vector(target)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = 780,1688
    scene.render.filepath = str(out / (name+'.png'))
    # Only stage the two composition tests in memory, then restore the scene.
    poses = {}
    if name == 'float':
        for prop, offset, spin in [
            ('MechanicalKeyboard', (.04,-.06,.15), (.22,.16,-.1)),
            ('YellowSportsCar', (-.06,-.18,.57), (.2,-.42,.1)),
            ('VintageRacingCar', (.03,-.09,.33), (.2,.35,.2)),
            ('Mouse', (.01,.06,.17), (.35,-.4,.1)),
            ('PuzzleCube', (-.25,-.15,.79), (.6,.5,.2)),
        ]:
            obj = scene.objects['CTRL_'+prop]
            poses[obj] = obj.matrix_world.copy()
            obj.location += Vector(offset)
            obj.rotation_euler.rotate(Euler(spin))
    try:
        bpy.ops.render.render(write_still=True)
    finally:
        for obj, pose in poses.items():
            obj.matrix_world = pose
scene.camera = bpy.data.objects['M03 | desk']
bpy.ops.wm.save_as_mainfile(filepath=str(out/'M03.blend'),copy=True)
