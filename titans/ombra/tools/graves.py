# Carves and bakes the chapel's gravestones, original designs: blender -b --factory-startup --python ombra/tools/graves.py -- outdir a|b
import bpy, math, sys, os
OUT,W=sys.argv[-2:]; bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
m=bpy.data.materials.new('s'); m.use_nodes=True; N=m.node_tree.nodes; K=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=.95
n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=5; n.inputs['Detail'].default_value=12; r=N.new('ShaderNodeValToRGB'); E=r.color_ramp.elements; E[0].position=.36; E[0].color=(.055,.065,.035,1); E[1].position=.62; E[1].color=(.36,.35,.31,1); e=E.new(.48); e.color=(.20,.195,.17,1)
t=N.new('ShaderNodeTexCoord'); K.new(t.outputs['Object'],n.inputs['Vector']); K.new(n.outputs['Fac'],r.inputs['Fac']); K.new(r.outputs['Color'],b.inputs['Base Color']); n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=38; n2.inputs['Detail'].default_value=8; bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.55; bu.inputs['Distance'].default_value=.03; K.new(t.outputs['Object'],n2.inputs['Vector']); K.new(n2.outputs['Fac'],bu.inputs['Height']); K.new(bu.outputs['Normal'],b.inputs['Normal'])
def poly(P,d,y=0,bev=.02):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=d/2; c.bevel_depth=bev; c.bevel_resolution=3
    for Q in P:
        s=c.splines.new('POLY'); s.points.add(len(Q)-1); s.use_cyclic_u=True
        for p,q in zip(s.points,Q): p.co=(q[0],q[1],0,1)
    o=bpy.data.objects.new('p',c); sc.collection.objects.link(o); o.rotation_euler=(math.pi/2,0,0); o.location=(0,y,0); c.materials.append(m); return o
arc=lambda x,y,r,a,b,n=24:[(x+math.cos(a+(b-a)*i/n)*r,y+math.sin(a+(b-a)*i/n)*r) for i in range(n+1)]
pi=math.pi
if W=='a':
    sh=lambda k:[(-.40*k,.0),(.40*k,0),(.40*k,.92)]+arc(.33*k,.92,.07*k,0,pi/2,6)+arc(0,.98,.30*k,0.02,pi-.02)+arc(-.33*k,.92,.07*k,pi/2,pi,6)
    poly([sh(1)],.20); inner=[(-.31,.12),(.31,.12),(.31,.90)]+arc(0,.95,.25,.0,pi)+[(-.31,.90)]; inn=[(x*.90,.05+y*.955) for x,y in inner]; poly([inner,inn[::-1]],.05,-.11,.008)
    bell=[(-.17,.62),(.17,.62),(.165,.655),(.125,.70),(.11,.82)]+arc(0,.86,.10,.2,pi-.2,14)+[(-.11,.82),(-.125,.70),(-.165,.655)]; poly([bell],.09,-.11,.014); poly([arc(0,.595,.035,0,2*pi,14)[:-1]],.09,-.11,.01); poly([arc(0,.985,.045,0,2*pi,16)[:-1],arc(0,.985,.022,0,2*pi,12)[:-1][::-1]],.06,-.11,.006)
    for i,w in enumerate((.21,.17,.19,.12)): poly([[(-w,.46-i*.075),(w,.46-i*.075),(w,.474-i*.075),(-w,.474-i*.075)]],.03,-.11,.004)
    poly([[(-.52,-.14),(.52,-.14),(.52,.03),(-.52,.03)]],.36)
else:
    a=.085; poly([[(-.12,-.05),(.12,-.05),(a,.86),(.40,.90),(.40,1.10),(a,1.12),(.11,1.46),(-.11,1.46),(-a,1.12),(-.40,1.10),(-.40,.90),(-a,.86)]],.17)
    poly([arc(0,1.0,.31,0,2*pi,40)[:-1],arc(0,1.0,.22,0,2*pi,40)[:-1][::-1]],.10); poly([arc(0,1.0,.09,0,2*pi,20)[:-1]],.24)
    for i in range(4): poly([[(-.055,.16+i*.16),(0,.24+i*.16),(.055,.16+i*.16),(0,.08+i*.16)]],.20,0,.01)
    poly([[(-.36,-.28),(.36,-.28),(.27,-.04),(-.27,-.04)]],.44); poly([[(-.46,-.40),(.46,-.40),(.46,-.27),(-.46,-.27)]],.58)
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active=sc.objects[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o=bpy.context.object
v=o.modifiers.new('r','REMESH'); v.mode='VOXEL'; v.voxel_size=.011; T=bpy.data.textures.new('t','CLOUDS'); T.noise_scale=.16; T.noise_depth=5; d=o.modifiers.new('d','DISPLACE'); d.texture=T; d.strength=.055; d.mid_level=.55; o.modifiers.new('s','SMOOTH').iterations=1; bpy.ops.object.shade_smooth()
bpy.ops.object.convert(target='MESH'); hi=bpy.context.object; bpy.ops.object.duplicate(); lo=bpy.context.object; d=lo.modifiers.new('d','DECIMATE'); d.ratio=2600/(2*len(lo.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1,island_margin=.01); bpy.ops.object.mode_set(mode='OBJECT'); q=bpy.data.materials.new('low'); q.use_nodes=True; lo.data.materials.clear(); lo.data.materials.append(q); Q=q.node_tree.nodes; J=q.node_tree.links; B=Q['Principled BSDF']; B.inputs['Roughness'].default_value=.95
sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.cycles.use_denoising=False; hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active=lo; w=bpy.data.worlds.new('w'); sc.world=w; os.makedirs(OUT,exist_ok=True)

for k,ty in (('c','DIFFUSE'),('n','NORMAL')):
    im=bpy.data.images.new(k,1024,1024); im.colorspace_settings.name='sRGB' if k=='c' else 'Non-Color'; t=Q.new('ShaderNodeTexImage'); t.image=im; Q.active=t; a=dict(type=ty,use_selected_to_active=True,use_clear=True,cage_extrusion=.04,margin=8)
    if k=='c': a['pass_filter']={'COLOR'}
    bpy.ops.object.bake(**a); im.filepath_raw=f'{OUT}/{k}.png'; im.file_format='PNG'; im.save()
    if k=='c': cn=t
    else: nm=Q.new('ShaderNodeNormalMap'); J.new(t.outputs['Color'],nm.inputs['Color']); J.new(nm.outputs['Normal'],B.inputs['Normal'])
J.new(cn.outputs['Color'],B.inputs['Base Color']); hi.select_set(False); bpy.ops.export_scene.gltf(filepath=f'{OUT}/g.glb',use_selection=True); print('BAKED',W,len(lo.data.polygons))
