"""Physical handset and camera-space transform for the portrait Motion Studio."""
import bpy
from math import pi, sin, cos
from mathutils import Vector
from portrait_wall import surface

REST = Vector((.134,-.58,.7481))
YAW = -.075

def handset(scene):
    root = bpy.data.objects.new('Motion Studio | Handset', None)
    scene.collection.objects.link(root)
    metal = surface('Brushed titanium',(.29,.26,.23))
    bs = metal.node_tree.nodes['Principled BSDF']
    bs.inputs['Metallic'].default_value = .88
    bs.inputs['Roughness'].default_value = .24
    glass = surface('Black ceramic',(.006,.006,.008))
    glass.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .2
    glass.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .12
    def slab(name,w,h,d,r,z,mat,x=0,y=0):
        vertices = []
        for depth in (-d/2,d/2):
            for j,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
                for k in range(13):
                    a = (j+k/12)*pi/2
                    vertices.append((sx*(w/2-r)+r*cos(a),sy*(h/2-r)+r*sin(a),depth))
        n = len(vertices)//2
        faces = [list(reversed(range(n))), list(range(n,2*n))]
        faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices,[],faces)
        obj = bpy.data.objects.new(name,mesh)
        scene.collection.objects.link(obj)
        obj.parent = root
        obj.location = (x,y,z)
        mesh.materials.append(mat)
        bevel = obj.modifiers.new('Machined edge','BEVEL')
        bevel.width = min(.0007,d*.35)
        bevel.segments = 4
    slab('Metal frame',.076,.158,.008,.012,0,metal)
    slab('Glass face',.0746,.1566,.0014,.0114,.0043,glass)
    for x,y in ((.038,.019),(-.038,.032),(-.038,.016)):
        slab('Side key',.0014,.013,.002,.0006,0,metal,x,y)
    root.location = REST
    root.rotation_euler.z = YAW
    return root

def fly(frame,cam,phone,ease,mix):
    entering = frame <= 260
    t = (frame-168)/92 if entering else (336-frame)/76
    start = .32 if entering else .43
    u = ease(t/start)
    lift = ease((t-start)/(1-start))
    resting = REST
    phone.location = mix(resting,(.215,-.909,1.085),lift)
    phone.location.z += .068*sin(lift*pi)
    phone.rotation_euler = (lift*pi/2, -.32*sin(lift*pi), YAW*(1-lift)+.26*sin(lift*pi))
    if t < start:
        tilt = 0 if entering else (pi/2+.009)*(1-u)
        focus = mix((-.033,-.516,.744) if entering else (0,-.15,1.07),resting,u)
        distance = (.376 if entering else 1.12)*(1-u)+.348*u
        lens = (67 if entering else 46)*(1-u)+46*u
    else:
        tilt = lift*pi/2
        focus = phone.location
        distance = .348-.207*lift
        lens = 46
    eye = focus + Vector((0,-sin(tilt),cos(tilt)))*distance
    cam.location = eye
    cam.rotation_euler = (tilt,0,0)
    cam.data.lens = lens
    dof = cam.data.dof
    dof.use_dof = True
    dof.focus_object = None
    dof.focus_distance = (eye-phone.location).length-.005
    dof.aperture_fstop = 128*(1-lift)**3+6
    for key in ('focus_distance','aperture_fstop'):
        dof.keyframe_insert(key,frame=frame)
    for key in ('location','rotation_euler'):
        phone.keyframe_insert(key,frame=frame)

def project(cam,phone):
    # Homogeneous film coordinates at three corners of the live display.
    model = cam.matrix_world.inverted() @ phone.matrix_world
    f = cam.data.lens / 36
    corners = []
    for x,y in ((-.0348,.0758),(.0348,.0758),(-.0348,-.0758)):
        p = model @ Vector((x,y,.005))
        corners.extend(round(c,8) for c in (p.x*f-.5*p.z,-p.y*f*432/936-.5*p.z,-p.z))
    return corners
