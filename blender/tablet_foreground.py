"""Bake scanline coverage for props crossing the tablet. Run on the master in
background mode. No scene is saved. Input matrices are from the 48 fps plate."""
import json, sys, gzip, struct
from pathlib import Path
import bpy
import numpy as np
from mathutils import Quaternion, Vector
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path("blender").resolve()))
from motion02b import bake_prop, IMPULSES, SCENE

s = bpy.data.scenes[SCENE]
track = json.loads(Path("src/workspace/tabletTrack.json").read_text())["camera"]
names = ["CTRL_GokuCollectible", "CTRL_YellowSportsCar", "CTRL_MechanicalKeyboard"]
width, height = 768, 1080  # left 40 percent at full HD


def geometry(root):
    vertices, triangles = [], []
    count = 0
    local = root.matrix_world.inverted()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for o in root.children_recursive:
        if o.type != "MESH" or o.hide_render:
            continue
        o = o.evaluated_get(depsgraph)
        mesh = o.data
        v = np.empty((len(mesh.vertices), 3), 'f')
        f = np.empty((len(mesh.loop_triangles), 3), 'i')
        mesh.vertices.foreach_get("co", v.ravel())
        mesh.loop_triangles.foreach_get("vertices", f.ravel())
        transform = np.array(local @ o.matrix_world, 'f')
        vertices.append(v @ transform[:3,:3].T + transform[:3,3])
        triangles.append(f + count)
        count += len(v)
    return np.concatenate(vertices), np.concatenate(triangles)


def raster(buffer, geometry, matrix):
    vertices, triangles = geometry
    m = np.array(matrix, 'f')
    p = vertices @ m[:3,:3].T + m[:3,3]
    xy = p[:,:2] / np.maximum(.01, -p[:,2:]) * (1920 * 26.87725258 / 36)
    xy[:,0] += 960
    xy[:,1] = 540 - xy[:,1]
    if xy[:,0].min() >= width or xy[:,0].max() < 0:
        return
    # At each pixel centre, accumulate the horizontal edge crossings for
    # every triangle. Union the spans, retaining the openings between parts.
    y = np.clip(np.ceil(xy[:,1] - .5), 0, height).astype('i')[triangles]
    active = (y[:,0] != y[:,1]) | (y[:,1] != y[:,2])
    f = triangles[active]
    y = y[active]
    if not len(f):
        return
    low = y.min(axis=1)
    size = y.max(axis=1) - low
    index = np.repeat(np.arange(len(f)), size)
    rows = np.arange(len(index)) + (low - np.cumsum(size) + size)[index]
    left = np.full(len(rows),width)
    right = np.zeros(len(rows),dtype='i')
    for k in range(3):
        a, b = y[index,k], y[index,k-1]
        hit = (a <= rows) != (b <= rows)
        ids = index[hit]
        x0,y0 = xy[f[ids,k]].T
        x1,y1 = xy[f[ids,k-1]].T
        x = np.clip(np.ceil(x0 + (rows[hit]+.5-y0)*(x1-x0)/(y1-y0) - .5),0,width).astype('i')
        left[hit] = np.minimum(left[hit],x)
        right[hit] = np.maximum(right[hit],x)
    np.add.at(buffer,(rows,left),1)
    np.add.at(buffer,(rows,right),-1)


finale = 'finale' in sys.argv
if finale:
    # Only the keyboard travels between the lens and the returning tablet.
    from restoration import build_restoration
    s = bpy.context.scene
    s.frame_set(162)
    names = ['CTRL_MechanicalKeyboard']
    width = 1152
    track = json.loads(Path('.artifacts/finale/track.json').read_text())
    restore = build_restoration(s)
else:
    s.frame_set(0)
meshes = {n: geometry(s.objects[n]) for n in names}
if not finale:
    for n in names:
        s.frame_set(0)
        bake_prop(s.objects[n],list(IMPULSES).index(n),IMPULSES[n])

output = bytearray()
for i in range(len(track) if finale else 225):
    if finale:
        if not .54 < i/(len(track)-1) < .92:
            output.extend(struct.pack('<H', 0))
            continue
        restore(i/(len(track)-1))
        bpy.context.view_layer.update()
    else:
        if i == 144:
            bpy.ops.wm.open_mainfile(filepath=str(Path(".artifacts/cinematic-descent/final/CinematicDescent_Workspace.blend").resolve()))
            s = bpy.context.scene
        s.frame_set(i//2,subframe=(i%2)/2)
    sample = track[i]
    camera = Quaternion((sample[6],*sample[3:6])).to_matrix().to_4x4()
    camera.translation = Vector(sample[:3])
    buffer = np.zeros((height,width+1),dtype='i')
    for n in names:
        raster(buffer,meshes[n],camera.inverted() @ s.objects[n].matrix_world)
    covered = buffer[:,:width].cumsum(axis=1) > 0
    changes = np.diff(covered,axis=1,prepend=False,append=False)
    rows, edges = np.nonzero(changes)
    spans = np.column_stack((rows[::2],edges[::2],edges[1::2])).astype('<u2')
    output.extend(struct.pack('<H',len(spans)))
    output.extend(spans.tobytes())
    if not i%20:
        print(i,len(spans),flush=True)
# Delta coding each column makes straight edges cheap to store.
samples = np.frombuffer(output,dtype='<u2')
samples[3:] = samples[3:] - samples[:-3]
Path('public/workspace/return-mask.bin' if finale else 'public/workspace/foreground.bin').write_bytes(gzip.compress(output, mtime=0))

