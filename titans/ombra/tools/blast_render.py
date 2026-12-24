import bpy, sys, math
a=sys.argv[sys.argv.index('--')+1:]; out=a[0]; frames=[int(x) for x in a[1].split(',')]; px=int(a[2]); spp=int(a[3])
bpy.ops.wm.open_mainfile(filepath=out+'/b.blend'); sc=bpy.context.scene; D=[o for o in bpy.data.objects if o.modifiers and o.modifiers[0].fluid_type=='DOMAIN'][0]
m=bpy.data.materials.new('S'); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); L=m.node_tree.links; O=n.new('ShaderNodeOutputMaterial'); V=n.new('ShaderNodeVolumePrincipled'); L.new(V.outputs[0],O.inputs['Volume'])
V.inputs['Color'].default_value=(.42,.36,.31,1); V.inputs['Density'].default_value=22; V.inputs['Anisotropy'].default_value=.25
F=n.new('ShaderNodeAttribute'); F.attribute_name='flame'; R=n.new('ShaderNodeValToRGB'); r=R.color_ramp; r.elements[0].position=.04; r.elements[0].color=(0,0,0,1); r.elements[1].position=.95; r.elements[1].color=(1,.62,.24,1)
for p,c in ((.22,(.22,.018,.002,1)),(.5,(.85,.17,.02,1)),(.75,(1,.38,.08,1))): e=r.elements.new(p); e.color=c
L.new(F.outputs['Fac'],R.inputs['Fac']); L.new(R.outputs['Color'],V.inputs['Emission Color']); M=n.new('ShaderNodeMath'); M.operation='MULTIPLY'; M.inputs[1].default_value=26; L.new(F.outputs['Fac'],M.inputs[0]); L.new(M.outputs[0],V.inputs['Emission Strength'])
D.data.materials.clear(); D.data.materials.append(m)
c=bpy.data.cameras.new('c'); C=bpy.data.objects.new('c',c); sc.collection.objects.link(C); c.type='ORTHO'; c.ortho_scale=7.8; C.location=(0,-20,3.75); C.rotation_euler=(math.pi/2,0,0); sc.camera=C
s=bpy.data.lights.new('s','SUN'); s.energy=5; s.color=(1,.86,.66); S=bpy.data.objects.new('s',s); S.rotation_euler=(.75,.55,0); sc.collection.objects.link(S)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.5,.44,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=spp; cy.use_denoising=True; cy.volume_bounces=1; cy.max_bounces=3; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=px; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
for f in frames: sc.frame_set(f); sc.render.filepath=f'{out}/f/{f:03d}.png'; bpy.ops.render.render(write_still=True)
