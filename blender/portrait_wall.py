"""Dress the portrait scene with actual prints, paper and pins, in metres."""
from pathlib import Path
from math import pi, radians
import bpy
from mathutils import Vector, Quaternion

def surface(name, color, texture=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color,1)
    shader.inputs['Roughness'].default_value = .78
    if texture:
        node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = bpy.data.images.load(str(Path(texture).resolve()))
        mat.node_tree.links.new(node.outputs[0],shader.inputs['Base Color'])
    return mat

def dress(scene):
    for obj in scene.objects:
        if obj.name.startswith(('Pegboard | PegboardSketch','Pegboard | PegboardNote','Sketch 01 clip','Pegboard | Mounting screw -0.14 0.27')):
            obj.hide_render = True
    paper = surface('Print border',(.93,.90,.85))
    yellow = surface('Butter paper',(1,.76,.25))
    brass = surface('Pins',(.5,.25,.06))
    ink = surface('Handwriting',(.02,.01,.01))
    def card(name,x,y,z,w,h,angle):
        q = Quaternion((1,0,0),pi/2) @ Quaternion((0,0,1),radians(angle))
        def place(mat, offset):
            obj = bpy.context.object
            obj.location = Vector((x,y,z))+q @ Vector(offset)
            obj.rotation_mode = 'QUATERNION'
            obj.rotation_quaternion = q
            obj.data.materials.append(mat)
            return obj
        bpy.ops.mesh.primitive_cube_add(size=1)
        base = place(yellow if name=='note' else paper,(0,0,0))
        base.scale = (w,h,.0006)
        if name=='note':
            bpy.ops.object.text_add()
            text = place(ink,(0,0,.0004))
            text.data.body = 'Powered by\ncoffee &\nquestionable\nsleep.'
            text.data.font = bpy.data.fonts.load('C:/Windows/Fonts/BRADHITC.TTF')
            text.data.align_x = text.data.align_y = 'CENTER'
            text.data.size = .014
        else:
            job = name=='experience'
            src = '.tmp/experience-print.png' if job else f'public/workspace/prints/{name}.jpg'
            mat = surface(name,(1,1,1),src)
            bpy.ops.mesh.primitive_plane_add(size=1)
            face = place(mat,(0,0 if job else .002,.00035))
            a,b = (w,h) if job else (w-.005,h-.009)
            face.scale = (a,b,1)
            width,height = mat.node_tree.nodes.get('Image Texture').image.size
            aspect = a*height/(b*width)
            for uv in face.data.uv_layers.active.data:
                uv.uv = (.5+(uv.uv.x-.5)*min(1,aspect),.5+(uv.uv.y-.5)*min(1,1/aspect))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.003)
        place(brass,(0,h/2-.004,.001))
    for i,name in enumerate(('cafe','code','gym','note','anime','coffee')):
        card(name,-.81+.087*(i%2),.217-.0008*i,1.493-.078*(i//2),.084,.078,[4,-6,-4,4,6,-3][i])
    card('experience',-.283,.236,1.564,.26,.398,-2)
