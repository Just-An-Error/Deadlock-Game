"""Render the occult transit terminal scene."""
from scene_kit import *

# Foundation and individually inlaid marble tiles.
box(stone2,(0,5,-.22),(14,43,.4))
for iy in range(43):
    y=-16+iy
    for ix in range(14):
        x=ix-6.5
        mat=floor1 if (ix+iy)%2 else floor2
        box(mat,(x,y,-.015),(.994,.994,.045))
        if ix in [3,6,7,10] and iy%2==0:
            tube(brass,[(x-.13,y,.013),(x,y+.22,.013),(x+.13,y,.013),(x,y-.22,.013),(x-.13,y,.013)],.013,5)
for x in [-4.6,-4.43,-1.7,-1.59,1.59,1.7,4.43,4.6]:
    box(brass,(x,5,.018),(.035,42,.025))

# Continuous side walls and the curved enamel vault.
for side in [-1,1]:
    box(stone2,(side*6.4,5,2.4),(.45,43,5.2))
for j in range(40):
    a0=math.pi*j/40
    a1=math.pi*(j+1)/40
    x0,z0=6.2*math.cos(a0),4.3+4.4*math.sin(a0)
    x1,z1=6.2*math.cos(a1),4.3+4.4*math.sin(a1)
    mesh(stone if j%4 else stone2,[(x0,-16,z0),(x1,-16,z1),(x1,26,z1),(x0,26,z0)],[(0,1,2,3)])

def arch(y,r=6.05,spring=4.2,rise=4.35):
    pts=[(-r,y,.08),(-r,y,spring)]
    for i in range(49):
        a=math.pi-math.pi*i/48
        pts.append((r*math.cos(a),y,spring+rise*math.sin(a)))
    pts.extend([(r,y,spring),(r,y,.08)])
    return pts

for y in range(-14,27,4):
    tube(stone,arch(y),.27,10)
    tube(brass,arch(y-.22,5.93,4.2,4.2),.075,8)
    tube(edge,arch(y-.25,5.78,4.2,4.05),.025,6)
    for side in [-1,1]:
        x=side*5.95
        for z,sz in [(.22,.38),(.5,.2),(3.9,.18),(4.17,.25)]:
            box(brass,(x,y,z),(.64,.62,sz))
        box(stone,(x,y,2.15),(.52,.52,3.3))
        for dy in [-.17,0,.17]:
            tube(brass,[(x-side*.28,y+dy,.65),(x-side*.28,y+dy,3.8)],.025,6)

# Stained-glass panels between the columns.
for side in [-1,1]:
    x=side*6.12
    for y in range(-12,25,4):
        box(brass,(x,y,2.45),(.12,3.18,3.45))
        box(glass2,(x-side*.08,y,2.45),(.08,2.96,3.2))
        for k in range(5):
            cy=y-1.16+k*.58
            pts=[(x-side*.15,cy,1.05),(x-side*.15,cy-.25,2.4),
                 (x-side*.15,cy,3.85),(x-side*.15,cy+.25,2.4)]
            mesh(jade if k%2 else glass2,pts,[(0,1,2,3)])
            tube(brass,pts+[pts[0]],.025,6)
        for z in [1.0,2.4,3.9]:
            tube(brass,[(x-side*.16,y-1.5,z),(x-side*.16,y+1.5,z)],.035,6)

# Hanging lanterns and their warm pools of light.
for y in [-10,-5,0,5,10,15,20]:
    for x in [-3.65,3.65]:
        tube(brass,[(x,y,8.0),(x,y,4.9)],.032,6)
        box(brass,(x,y,4.82),(.52,.52,.11))
        box(amber,(x,y,4.48),(.34,.34,.58))
        box(brass,(x,y,4.13),(.45,.45,.1))
        for dx in [-.2,.2]:
            for dy in [-.2,.2]:
                tube(brass,[(x+dx,y+dy,4.15),(x+dx,y+dy,4.8)],.025,5)
        light('Lantern glow',(x,y,4.45),(1,.49,.17),190, .65)
    light('Vault bounce',(0,y,7.3),(.08,.58,.48),300,3,'AREA',(0,y,0))

# The far portal and the city visible through it.
box(stone2,(-5.3,19,3.8),(2.3,.7,7.6))
box(stone2,(5.3,19,3.8),(2.3,.7,7.6))
box(stone,(0,19,8),(12,.8,1.2))
for radius in [3.45,3.62,3.91]:
    pts=[(radius*math.cos(a),18.1,3.6+radius*math.sin(a))
         for a in [2*math.pi*i/100 for i in range(101)]]
    tube(edge if radius==3.62 else brass,pts,.065,8)
for i in range(48):
    a=2*math.pi*i/48
    x,z=3.78*math.cos(a),3.6+3.78*math.sin(a)
    box(jade,(x,18.0,z),(.095,.12,.095))
for j in range(5):
    pts=[]
    for i in range(61):
        a=2*math.pi*i/60
        r=2.8+j*.14+.06*math.sin(a*7+j)
        pts.append((r*math.cos(a),18.12-j*.025,3.6+r*math.sin(a)))
    tube(jade,pts,.012,5)
light('Portal light',(0,17,3.8),(.13,1,.75),2300,3,'AREA',(0,8,1))
for i in range(60):
    x=random.uniform(-25,25)
    y=random.uniform(29,60)
    h=random.uniform(3,19)
    w=random.uniform(.7,2.3)
    box(skyline,(x,y,h/2-2),(w,w,h))
    box(brass,(x,y,h-2),(w*.63,w*.63,.24))
    box(skyline,(x,y,h-1.5),(w*.35,w*.35,1))
    for zz in range(1,int(h)):
        if random.random()>.3:
            box(window,(x,y-w/2-.012,zz-2),(.18,.025,.13))
back=material('Distant luminous fog',(.045,.23,.22),0,.8,1.6)
box(back,(0,65,10),(80,.2,35))
light('City mist',(0,29,8),(.13,.75,.66),6000,9,'AREA',(0,17,2))
light('Soft foreground',(0,-9,6),(.6,.35,.15),450,5,'AREA',(0,-3,0))

# Suspended central chandeliers give the hall a distinctive foreground.
for y in [-4,6,14]:
    tube(brass,[(0,y,8.5),(0,y,6.6)],.045)
    for r,z in [(1.05,6.25),(.78,6.0),(.38,5.75)]:
        pts=[(r*math.cos(a),y+r*math.sin(a),z) for a in [2*math.pi*i/40 for i in range(41)]]
        tube(brass,pts,.035,6)
    for i in range(8):
        a=2*math.pi*i/8
        x,yy=math.cos(a),y+math.sin(a)
        tube(brass,[(x,yy,6.25),(x*.4,y+(yy-y)*.4,5.75)],.026)
        box(amber,(x,yy,6.38),(.14,.14,.3))
    light('Chandelier light',(0,y,6.1),(1,.48,.18),230,1.4)

# Thin atmospheric haze makes the distant vault recede.
fog=bpy.data.materials.new('Atmosphere')
fog.use_nodes=True
nt=fog.node_tree
nt.nodes.clear()
out=nt.nodes.new('ShaderNodeOutputMaterial')
vol=nt.nodes.new('ShaderNodeVolumeScatter')
vol.inputs['Color'].default_value=(.24,.61,.54,1)
vol.inputs['Density'].default_value=.003
vol.inputs['Anisotropy'].default_value=.25
nt.links.new(vol.outputs[0],out.inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,7,4.4))
bpy.context.object.name='Hall atmosphere'
bpy.context.object.dimensions=(12,38,8.5)
bpy.context.object.data.materials.append(fog)

for name,(verts,faces) in batches.items():
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(bpy.data.materials[name])

bpy.ops.object.camera_add(location=(.65,-10,1.7))
camera=bpy.context.object
camera.rotation_euler=(Vector((0,16,3.05))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens=23
camera.data.clip_end=150
scene.camera=camera
out=Path(__file__).resolve().parents[1]/('tools/.terminal-preview.png' if preview else 'tools/.terminal-render.png')
scene.render.filepath=str(out)
bpy.ops.render.render(write_still=True)
