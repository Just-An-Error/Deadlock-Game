"""Shared materials and geometry for the Soulspire scene renders."""
import math
import os
import random
from pathlib import Path

import bpy
from mathutils import Vector

random.seed(18)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.resolution_x = 1600
scene.render.resolution_y = 900
scene.render.resolution_percentage = 100
preview = os.environ.get('SOULSPIRE_PREVIEW') == '1'
if preview:
    scene.render.resolution_percentage = 50
    scene.cycles.samples = 8
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = -0.35
scene.world.color = (0.12, 0.16, 0.2)

def material(name, color, metallic=0, rough=.42, emission=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = rough
    p.inputs['Emission Color'].default_value = (*color, 1)
    p.inputs['Emission Strength'].default_value = emission
    return m

stone = material('Patinated basalt', (.034,.085,.085), .28, .34)
stone2 = material('Deep enamel', (.018,.043,.052), .38, .32)
brass = material('Aged brass', (.46,.27,.09), .78, .24)
edge = material('Warm engraved edges', (.72,.46,.17), .72, .25)
jade = material('Jade glass', (.035,.46,.38), .32, .24, .8)
glass2 = material('Deep turquoise glass', (.025,.19,.22), .32, .26, .4)
amber = material('Lantern glass', (1,.43,.09), .12, .23, 5)
floor1 = material('Polished green marble', (.035,.075,.075), .32, .23)
floor2 = material('Polished dark marble', (.022,.043,.048), .34, .27)
skyline = material('Distant silhouette', (.025,.07,.085), .28, .44)
window = material('Distant windows', (.72,.42,.13), .15, .34, 2)

# Subtle veins and surface variation on the stone and marble.
for m in [stone, stone2, floor1, floor2]:
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 5 if m in [floor1, floor2] else 11
    noise.inputs['Detail'].default_value = 4
    noise.inputs['Roughness'].default_value = .72
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .16
    bump.inputs['Distance'].default_value = .045
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    base = m.diffuse_color[:3]
    ramp.color_ramp.elements[0].position = .25
    ramp.color_ramp.elements[0].color = (*(c*.55 for c in base),1)
    ramp.color_ramp.elements[1].position = .78
    ramp.color_ramp.elements[1].color = (*(c*1.6 for c in base),1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs[0])
    nt.links.new(ramp.outputs['Color'], p.inputs['Base Color'])

# Batch geometry by material to keep the scene quick to render.
batches = {}
def mesh(mat, verts, faces):
    vs, fs = batches.setdefault(mat.name, ([], []))
    start = len(vs)
    vs.extend(verts)
    fs.extend(tuple(start+i for i in f) for f in faces)

def box(mat, center, size):
    x,y,z = center
    a,b,c = (s/2 for s in size)
    v = [(x-a,y-b,z-c),(x+a,y-b,z-c),(x+a,y+b,z-c),(x-a,y+b,z-c),
         (x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y+b,z+c),(x-a,y+b,z+c)]
    mesh(mat,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

def tube(mat, points, radius, sides=8):
    points = [Vector(p) for p in points]
    verts=[]
    for i,p in enumerate(points):
        tangent = (points[min(i+1,len(points)-1)]-points[max(i-1,0)]).normalized()
        ref = Vector((0,1,0)) if abs(tangent.y) < .9 else Vector((1,0,0))
        u = tangent.cross(ref).normalized()
        v = tangent.cross(u).normalized()
        for j in range(sides):
            a=2*math.pi*j/sides
            verts.append(tuple(p+radius*(u*math.cos(a)+v*math.sin(a))))
    faces=[]
    for i in range(len(points)-1):
        for j in range(sides):
            k=i*sides+j
            faces.append((k,i*sides+(j+1)%sides,(i+1)*sides+(j+1)%sides,k+sides))
    mesh(mat,verts,faces)

def light(name, pos, color, power, size, kind='POINT', target=None):
    data=bpy.data.lights.new(name,kind)
    data.color=color
    data.energy=power
    if kind=='POINT': data.shadow_soft_size=size
    else: data.shape='DISK'; data.size=size
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.location=pos
    if target: obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

