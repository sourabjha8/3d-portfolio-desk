"""Art-directed return curves from the settled floating pose to MASTER_Workspace."""
from pathlib import Path
import json
from math import radians
from mathutils import Matrix, Quaternion, Vector

# Release, landing, lateral bow in metres, lift, residual twist in degrees.
# The encased car inherits its case's constraint. The pen lands after its diary.
CURVES = {
    'GokuCollectible': (.09, .51, (.03, .06), .045, -7),
    'YellowSportsCar': (.17, .57, (.04, .104), .032, 13),
    'DisplayCase': (.24, .68, (-.052, -.018), .034, -9),
    'VintageRacingCar': (.34, .76, (-.032, -.032), .062, 15),
    'DeskDiary': (.36, .80, (.026, .05), .044, -14),
    'DiaryPen': (.41, .905, (.07, .035), .064, 24),
    'Mouse': (.42, .855, (.063, -.048), .042, -12),
    'MechanicalKeyboard': (.46, .93, (.024, -.112), .038, 8),
    'PuzzleCube': (.31, .975, (-.09, .038), .036, 25),
}


def smooth(v):
    v = max(0, min(1, v))
    return v*v*v*(10 + v*(-15 + 6*v))


def build_restoration(scene):
    rest = json.loads(Path('blender/resting_poses.json').read_text())
    paths = []
    for name, settings in CURVES.items():
        obj = scene.objects['CTRL_' + name]
        initial = obj.matrix_world.copy()
        target = Matrix(rest[name])
        obj.animation_data_clear()
        paths.append((obj, initial, target, settings))

    def restore(progress):
        for obj, initial, target, (begin, finish, bow, lift, twist) in paths:
            t = (progress-begin)/(finish-begin)
            if t <= 0 or t >= 1:
                obj.matrix_world = initial if t <= 0 else target
                continue
            u = smooth(t)
            # The translation leads the fall. Level out before touching wood.
            span = 4*u*(1-u)
            pos = initial.translation.lerp(target.translation, smooth(t*1.09))
            pos += Vector((*bow, 0)) * span
            pos.z = initial.translation.z + (target.translation.z-initial.translation.z)*u + lift*span
            rot = initial.to_quaternion().slerp(target.to_quaternion(), smooth(t*1.19))
            rot = Quaternion((0,0,1), radians(twist)*span) @ rot
            obj.matrix_world = Matrix.LocRotScale(pos, rot, initial.to_scale())
    return restore
