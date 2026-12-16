import bpy, os
from mathutils import Vector
from math import sin, cos, pi, radians as rad
ROOT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='CUDA'
prefs.get_devices()
for dev in prefs.devices: dev.use=dev.type=='CUDA'
s.cycles.device='GPU'
s.cycles.samples=24
s.cycles.use_denoising=True
s.render.film_transparent=True
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Sky')

def rgb(h): return tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))
def mat(h, rough=.26, emit=0):
    m=bpy.data.materials.new(h)
    m.use_nodes=True
    sh=m.node_tree.nodes.get('Principled BSDF')
    sh.inputs['Base Color'].default_value=(*rgb(h),1)
    sh.inputs['Roughness'].default_value=rough
    sh.inputs['Emission Color'].default_value=(*rgb(h),1)
    sh.inputs['Emission Strength'].default_value=emit
    return m

def finish(o,m):
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    return o

def sphere(p,sz,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=p)
    o=bpy.context.object
    o.scale=sz if type(sz)==tuple else (sz,)*3
    return finish(o,m)

def block(p,sz,bevel,m,yaw=0):
    bpy.ops.mesh.primitive_cube_add(location=p)
    o=bpy.context.object
    o.dimensions=sz
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.z=yaw
    md=o.modifiers.new('Rounded','BEVEL')
    md.width=bevel
    md.segments=8
    o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return finish(o,m)

def tube(coords,r,m,weights=None,smooth=True):
    crv=bpy.data.curves.new('Porcelain','CURVE')
    crv.dimensions='3D'
    crv.resolution_u=18
    crv.bevel_depth=r
    crv.bevel_resolution=8
    crv.use_fill_caps=True
    line=crv.splines.new('BEZIER')
    line.bezier_points.add(len(coords)-1)
    for i,(bp,pt) in enumerate(zip(line.bezier_points,coords)):
        bp.co=pt
        bp.handle_left_type=bp.handle_right_type='AUTO' if smooth else 'VECTOR'
        if weights: bp.radius=weights[i]
    obj=bpy.data.objects.new('Detail',crv)
    s.collection.objects.link(obj)
    obj.data.materials.append(m)

def lathe(profile,m):
    n=96
    vertices=[(r*cos(2*pi*i/n),r*sin(2*pi*i/n),z) for r,z in profile for i in range(n)]
    faces=[]
    for j in range(len(profile)-1):
        for i in range(n):
            k=j*n
            l=(i+1)%n
            faces.append((k+i,k+l,k+n+l,k+n+i))
    mesh=bpy.data.meshes.new('Pottery')
    mesh.from_pydata(vertices,[],faces)
    o=bpy.data.objects.new('Cup',mesh)
    s.collection.objects.link(o)
    o.modifiers.new('Smooth','SUBSURF').levels=2
    return finish(o,m)

def area(p,color,power,size):
    bpy.ops.object.light_add(type='AREA',location=p)
    obj=bpy.context.object
    obj.data.energy=power
    obj.data.color=rgb(color)
    obj.data.shape='DISK'
    obj.data.size=size
    obj.rotation_euler=(Vector((0,0,1))-obj.location).to_track_quat('-Z','Y').to_euler()

def camera():
    s.render.resolution_x=1620
    s.render.resolution_y=1170
    direction=Vector((0,-cos(rad(19)),sin(rad(19))))
    bpy.ops.object.camera_add(location=Vector((0,0,1.36))+direction*18)
    cam=bpy.context.object
    cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO'
    cam.data.ortho_scale=6.32
    s.camera=cam

def book(z,w,d,h,angle,cover,bookmark):
    a=rad(angle)
    def local(x,y,height): return (x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z+height)
    for level in (.055,h-.055):
        block(local(0,0,level),(w,d,.11),.052,cover,a)
    block(local(-w/2+.08,0,h/2),(.19,d-.015,h-.035),.09,cover,a)
    block(local(0,.01,h/2),(w-.17,d-.15,h-.17),.048,paper,a)
    for i in range(1,5):
        block(local(0,.01,.11+i*(h-.22)/5),(w-.165,d-.145,.007),.003,line,a)
    if bookmark:
        pts=[local(w*.265,y,b) for y,b in [(-d/2+.11,h*.54),(-d/2-.045,h*.53),(-d/2-.118,h*.44),(-d/2-.151,h*.28),(-d/2-.16,-.14)]]
        v=[]
        for idx,p in enumerate(pts):
            for side in [-1,0,1]:
                v.append((p[0]+side*.14*cos(a),p[1]+side*.14*sin(a),p[2]+(.09 if idx==4 and side==0 else 0)))
        mesh=bpy.data.meshes.new('Ribbon')
        mesh.from_pydata(v,[],[(i,i+1,i+4,i+3) for i in range(12) if i%3!=2])
        o=bpy.data.objects.new('Ribbon',mesh)
        s.collection.objects.link(o)
        o.modifiers.new('Thickness','SOLIDIFY').thickness=.025
        md=o.modifiers.new('Edge','BEVEL')
        md.width=.01
        md.segments=3
        finish(o,bookmark)

def logo(m):
    for stroke in [[(-.32,.20),(-.51,.02),(-.51,-.02),(-.32,-.20)],[(.32,.20),(.51,.02),(.51,-.02),(.32,-.20)],[(-.085,-.285),(.085,.285)]]:
        ps=[]
        for (x,z) in stroke:
            a=x-.15
            r=.965+z*.055
            ps.append((r*sin(a),-r*cos(a),1.825+z))
        tube(ps,.059,m,smooth=False)
        for p in ps: sphere(p,.059,m)

def mug():
    lathe([(0,1.04),(.55,1.04),(.72,1.04),(.86,1.15),(.93,1.4),(.965,2.36),(.97,2.5),(.955,2.55),(.90,2.576),(.847,2.54),(.84,2.49),(.815,1.37),(.70,1.21),(0,1.21)],ceramic)
    tube([(.81,.02,2.22),(1.32,.03,2.26),(1.49,.04,1.98),(1.34,.03,1.59),(.84,.02,1.49)],.125,ceramic)
    sphere((0,0,2.425),(.863,.863,.027),coffee)
    bpy.ops.mesh.primitive_torus_add(major_radius=.812,minor_radius=.023,location=(0,0,2.438))
    finish(bpy.context.object,foam)
    logo(ink)
    for x,z,tilt in [(-.24,1.04,.15),(.14,.78,.10)]:
        tube([(x,-.04,2.49),(x+.089,-.04,2.49+.25*z),(x-.026,-.04,2.49+.62*z),(x+tilt,-.04,2.49+z)],.064,steam,[.01,1.18,.84,.01])

for dark in [False,True]:
    for obj in list(s.objects): bpy.data.objects.remove(obj,do_unlink=True)
    camera()
    if dark:
        s.world.color=rgb('616aaf')
        area((-4,-4,6),'b5dcff',510,5)
        area((2.8,2,4.3),'69ffff',850,3)
        area((-3,2,3),'b179ff',630,2)
        area((3,-4,2),'8282ff',170,2)
    else:
        s.world.color=rgb('ffdace')
        area((-3,-4,6),'fff5ed',540,5)
        area((3.2,2.5,5.2),'fff3bc',960,3)
        area((-4,2,3),'ffbf80',410,3)
        area((4,-3,2),'ffae89',120,3)
    paper=mat('ced9ff' if dark else 'ffecd2',.44)
    line=mat('8596e0' if dark else 'e3a072',.62)
    cover1=mat('4441c9' if dark else 'fb4623',.34)
    cover2=mat('1cacae' if dark else 'ffac24',.34)
    ribbon=mat('49ffe0' if dark else 'e63316',.37)
    ceramic=mat('eef4ff' if dark else 'fff8ee',.19)
    ink=mat('263fca' if dark else 'f24715',.25)
    coffee=mat('401c12',.18)
    foam=mat('c07a47',.3)
    steam=mat('d2faff' if dark else 'ffffff',.47,.7)
    book(0,3.66,2.64,.51,-19,cover1,None)
    book(.51,3.44,2.44,.53,12,cover2,ribbon)
    mug()
    s.render.filepath=os.path.join(ROOT, 'rain.png' if dark else 'sun.png')
    bpy.ops.render.render(write_still=True)
