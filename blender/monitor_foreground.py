"""Bake monitor occlusion from the same world and camera poses as the scroll film."""
import gzip, json, struct, sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Quaternion, Vector
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path("blender").resolve()))
from motion02b import bake_prop, IMPULSES, SCENE
from restoration import build_restoration

WIDTH, HEIGHT = 1280, 720
FOCAL = WIDTH * 26.87725258 / 36
NAMES = list(IMPULSES)

def read_track(name):
    return json.loads(Path(f'src/workspace/{name}Track.json').read_text())

def geometry(root):
    vertices, faces = [], []
    count = 0
    local = root.matrix_world.inverted()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in root.children_recursive:
        if obj.type != 'MESH' or obj.hide_render or any(c.hide_render for c in obj.users_collection):
            continue
        obj = obj.evaluated_get(depsgraph)
        mesh = obj.data
        v = np.empty((len(mesh.vertices), 3), 'f')
        f = np.empty((len(mesh.loop_triangles), 3), 'i')
        mesh.vertices.foreach_get('co', v.ravel())
        mesh.loop_triangles.foreach_get('vertices', f.ravel())
        transform = np.array(local @ obj.matrix_world, 'f')
        vertices.append(v @ transform[:3,:3].T + transform[:3,3])
        faces.append(f + count)
        count += len(v)
    return np.concatenate(vertices), np.concatenate(faces)

def project(points, matrix):
    m = np.array(matrix, 'f')
    p = points @ m[:3,:3].T + m[:3,3]
    xy = p[:,:2] / np.maximum(.025, -p[:,2:]) * FOCAL
    xy[:,0] += WIDTH / 2
    xy[:,1] = HEIGHT / 2 - xy[:,1]
    return xy, p[:,2]

def raster(buffer, geom, matrix, box):
    vertices, triangles = geom
    xy, depth = project(vertices, matrix)
    x0,y0,x1,y1 = box
    if xy[:,0].min() >= x1 or xy[:,0].max() < x0 or xy[:,1].min() >= y1 or xy[:,1].max() < y0:
        return
    # Skip triangles wholly outside the screen's projected bounds.
    coords = xy[triangles]
    active = ((coords[:,:,0].min(axis=1) < x1) & (coords[:,:,0].max(axis=1) >= x0)
              & (coords[:,:,1].min(axis=1) < y1) & (coords[:,:,1].max(axis=1) >= y0)
              & (depth[triangles].min(axis=1) < -.025))
    f = triangles[active]
    y = np.clip(np.ceil(xy[:,1] - .5), y0, y1).astype('i')[f]
    active = (y[:,0] != y[:,1]) | (y[:,1] != y[:,2])
    f, y = f[active], y[active]
    if not len(f):
        return
    low = y.min(axis=1)
    size = y.max(axis=1) - low
    index = np.repeat(np.arange(len(f)), size)
    rows = np.arange(len(index)) + (low - np.cumsum(size) + size)[index]
    left = np.full(len(rows), x1)
    right = np.full(len(rows), x0)
    for k in range(3):
        a, b = y[index,k], y[index,k-1]
        hit = (a <= rows) != (b <= rows)
        ids = index[hit]
        xa,ya = xy[f[ids,k]].T
        xb,yb = xy[f[ids,k-1]].T
        x = np.clip(np.ceil(xa + (rows[hit]+.5-ya)*(xb-xa)/(yb-ya) - .5), x0, x1).astype('i')
        left[hit] = np.minimum(left[hit],x)
        right[hit] = np.maximum(right[hit],x)
    np.add.at(buffer,(rows,left),1)
    np.add.at(buffer,(rows,right),-1)

# Same monitor geometry as monitorProjection.ts.
def edge(y, x):
    half, focal = .3986, 26.87725258 / 36
    depth = half * focal / (.5 - x)
    return [.00091986-half, -.87907511+depth, 1.05630362+(.5-y)*(9/16)*depth/focal]
top, bottom = np.array(edge(.201584,.101483)), np.array(edge(.803557,.093809))
screen = np.array([top, top+[.7972,0,0], bottom, bottom+[.7972,0,0]])

s = bpy.data.scenes[SCENE]
s.frame_set(0)
meshes = {n: geometry(s.objects[n]) for n in NAMES}
for n in NAMES:
    s.frame_set(0)
    bake_prop(s.objects[n], NAMES.index(n), IMPULSES[n])

opening = read_track('tablet')['camera']
beyond = read_track('beyond')
monitor = read_track('monitor')
story = read_track('story')
journey = read_track('journey')
finale = read_track('finale')
# Workbench focus has 60 additional samples between the camera track and gallery.
track = opening + [opening[-1]]*60 + beyond[1:] + monitor[1:] + story[1:] + journey[1:] + finale[1:]
return_start = len(track)-len(finale)
out = bytearray()
for i, sample in enumerate(track):
    if i == 144:
        bpy.ops.wm.open_mainfile(filepath=str(Path('.artifacts/cinematic-descent/final/CinematicDescent_Workspace.blend').resolve()))
        s = bpy.context.scene
    if i < len(opening):
        s.frame_set(i//2, subframe=(i%2)/2)
    if i == return_start + 1:
        bpy.ops.wm.open_mainfile(filepath=str(Path('.artifacts/workbench-focus/final/WorkbenchFocus_Workspace.blend').resolve()))
        s = bpy.context.scene
        s.frame_set(162)
        restore = build_restoration(s)
    if i > return_start:
        restore((i - return_start)/(len(finale)-1))
        bpy.context.view_layer.update()
    camera = Quaternion((sample[6],*sample[3:6])).to_matrix().to_4x4()
    camera.translation = Vector(sample[:3])
    inverse = camera.inverted()
    xy, depth = project(screen, inverse)
    x0,y0 = np.maximum(0,np.floor(xy.min(axis=0)-3)).astype(int)
    x1,y1 = np.minimum([WIDTH,HEIGHT],np.ceil(xy.max(axis=0)+3)).astype(int)
    if (depth >= -.025).all() or x1<=x0 or y1<=y0:
        out.extend(struct.pack('<H',0))
        continue
    buf = np.zeros((HEIGHT,WIDTH+1), 'i')
    for name in NAMES:
        raster(buf, meshes[name], inverse @ s.objects[name].matrix_world, (x0,y0,x1,y1))
    covered = buf[:,:WIDTH].cumsum(axis=1)>0
    # Preserve a small margin for antialiasing at the source film resolution.
    padded = np.pad(covered,1)
    covered = np.logical_or.reduce([padded[y:y+HEIGHT,x:x+WIDTH] for y in range(3) for x in range(3)])
    rows, edges = np.nonzero(np.diff(covered,axis=1,prepend=False,append=False))
    spans = np.column_stack((rows[::2], edges[::2], edges[1::2])).astype('<u2')
    out.extend(struct.pack('<H',len(spans)))
    out.extend(spans.tobytes())
    if not i%24:
        print(i,len(spans),flush=True)
print('frames',len(track),'size',len(out),flush=True)
Path('public/workspace/monitor-occlusion.bin').write_bytes(gzip.compress(out,mtime=0))
