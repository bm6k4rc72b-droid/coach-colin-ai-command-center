# A ground blast simulated in Angelo (Blender's fluid solver) and rendered with Cycles, one see-through frame at a time.
import bpy, sys, math, os
out = sys.argv[sys.argv.index('--')+1]; mode = sys.argv[sys.argv.index('--')+2]
RES=80; END=48
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=END
bpy.ops.mesh.primitive_cube_add(size=8, location=(0,0,3.9)); D=bpy.context.object; m=D.modifiers.new('F','FLUID'); m.fluid_type='DOMAIN'; d=m.domain_settings; d.domain_type='GAS'; d.resolution_max=RES; d.cache_directory=out+'/cache'; d.cache_type='ALL'; d.cache_frame_start=1; d.cache_frame_end=END; d.use_noise=False; d.vorticity=.6; d.alpha=.6; d.beta=2.6; d.burning_rate=.9; d.flame_smoke=1.6; d.flame_vorticity=.9; d.flame_max_temp=3.2; d.flame_ignition=1.4; d.use_dissolve_smoke=True; d.dissolve_speed=70; d.use_adaptive_domain=False; d.time_scale=1.0
for i,(x,y,z,r) in enumerate([(0,0,.7,.95),(.95,.3,.55,.6),(-.9,-.3,.6,.65),(.1,-.7,.8,.55),(-.2,.5,1.4,.55),(.4,0,1.9,.45)]):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x,y,z)); o=bpy.context.object; o.hide_render=True; f=o.modifiers.new('F','FLUID'); f.fluid_type='FLOW'; s=f.flow_settings; s.flow_type='BOTH'; s.flow_behavior='INFLOW'; s.fuel_amount=2.4; s.density=1.6; s.use_initial_velocity=True; s.velocity_normal=7; s.velocity_coord=(x*4,y*4,5.2)
    s.use_inflow=True; s.keyframe_insert('use_inflow',frame=1); s.use_inflow=False; s.keyframe_insert('use_inflow',frame=7+i%4)
if mode=='sim':
    bpy.context.view_layer.objects.active=D; D.select_set(True); bpy.ops.fluid.bake_all(); bpy.ops.wm.save_as_mainfile(filepath=out+'/b.blend'); sys.exit()
