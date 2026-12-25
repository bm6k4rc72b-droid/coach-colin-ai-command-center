# Second half of city.py: packs the light map, lets Cycles light everything, and writes the files.
MW = MH = 2048; DEN = 14.0; order = sorted(range(len(charts)), key=lambda i: -charts[i][1])
def pack(den):
    pos = {}; x = y = rowh = 0
    for i in order:
        w, h = (int(math.ceil(q * den)) + 4 for q in charts[i]); rot = w > MW
        if rot or w > MW: return None
        if x + w > MW: x = 0; y += rowh; rowh = 0
        if y + h > MH: return None
        pos[i] = (x + 2, y + 2); x += w; rowh = max(rowh, h)
    return pos
charts = [(w, h) for w, h in charts]; long_ = [i for i, (w, h) in enumerate(charts) if h > w * 1.5]; turn = {i: 1 for i in long_}; charts = [(h, w) if i in turn else (w, h) for i, (w, h) in enumerate(charts)]; order = sorted(range(len(charts)), key=lambda i: -charts[i][1])
while (pos := pack(DEN)) is None: DEN *= .97
LM = np.array([((pos[c][0] + (v if c in turn else u) * DEN) / MW, (pos[c][1] + (u if c in turn else v) * DEN) / MH) for c, u, v in BLM], 'f4'); print('CITY big quads', len(BL), 'charts', len(charts), 'texels/m %.1f' % DEN, 'small verts', sn, 'tris', sum(len(t) for t in TI), flush=True)
BV = np.array(BV, 'f4'); BUV = np.array(BUV, 'f4'); nq = len(BL); BT = (np.arange(nq)[:, None] * 4 + np.array([0, 1, 2, 0, 2, 3])).reshape(-1, 3); BN = np.cross(BV[1::4] - BV[0::4], BV[3::4] - BV[0::4]); BN /= np.linalg.norm(BN, axis=1, keepdims=True); BN = np.repeat(BN, 4, 0)
for q in range(len(SX)): SX[q] = SX[q] - np.floor(SX[q].min(0)) if np.max(SK[q]) != 3 else SX[q]   # keep the picture coordinates small
SV_, SN_, SX_, SL_, ST_, SK_, TI_ = (np.concatenate(q) for q in (SV, SN, SX, SL, ST, SK, TI))
if not PREV: os.makedirs(OUT, exist_ok=True)
TAG = dict(quads=nq, density=DEN, layers=LAYERS, kit=[k['key'] for k in KL], kd=KL); TAG.update(sign=SIGN, col=COL, steam=STEAM, hook=[[float(q) for q in h] for h in HOOK], roof=ROOF, lamp=[dict(p=l['p'], c=l['c'], w=l['w'], n=l.get('n') or '') for l in LAMP if l['w'] > 12]); json.dump(TAG, open(OUT + '/city.json', 'w'), separators=(',', ':'))
if os.environ.get('SHAPE'):   # only the shapes, no light
    np.savez_compressed(OUT + '/mesh.npz', BV=BV, BN=BN, BX=BUV, BLm=LM, BLa=np.repeat(BL, 4), BC=np.repeat(BC, 4), BT=BT, SV=SV_, SN=SN_, SX=SX_, SL=SL_, ST=ST_, SK=SK_, STr=TI_, far=sum(len(v) for v in SV[:SKYFROM])); sys.exit()
toB = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mesh(name, V, T): me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', toB(V).ravel()); me.loops.add(len(T) * 3); me.loops.foreach_set('vertex_index', T.ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(len(T)) * 3); me.polygons.foreach_set('loop_total', np.full(len(T), 3)); me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def mat(name, g, img=None): m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (g, g * .98, g * .95, 1); b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = 0; return m
O1 = mesh('big', BV, BT); uv = O1.data.uv_layers.new(name='lm'); uv.data.foreach_set('uv', LM[BT.ravel()].ravel()); img = bpy.data.images.new('lm', MW, MH, float_buffer=True, alpha=False); img.colorspace_settings.name = 'Non-Color'
for i, n_ in enumerate(LAYERS): m = mat(n_, ALB[n_] * 1.15); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t; O1.data.materials.append(m)
O1.data.polygons.foreach_set('material_index', np.repeat(np.array(BL), 2))
near = np.ones(len(SV_), bool); far0 = sum(len(v) for v in SV[:SKYFROM]); near[far0:] = False; NT = TI_[near[TI_[:, 0]]]; O2 = mesh('small', SV_[:far0], NT); O2.data.materials.append(mat('small', .16)); ca = O2.data.color_attributes.new('L', 'FLOAT_COLOR', 'POINT'); O2.data.color_attributes.active_color = ca; O2.data.attributes.active_color_name = 'L'; O2.data.color_attributes.render_color_index = 0
O2.data.polygons.foreach_set('use_smooth', np.ones(len(NT), bool)); O2.data.use_auto_smooth = True; N2 = toB(SN_[:far0]); O2.data.normals_split_custom_set_from_vertices(N2.tolist())
for i, l in enumerate(LAMP):
    s = l['s']; d = bpy.data.lights.new('l', 'AREA' if isinstance(s, tuple) else 'POINT'); d.color = l['c']; d.energy = l['w'] * (1.0 if isinstance(s, tuple) else 1.6); o = bpy.data.objects.new('l', d); x, y, z = l['p']; o.location = (x, -z, y)
    if isinstance(s, tuple): d.shape = 'RECTANGLE'; d.size, d.size_y = s; r = l['ry']; o.rotation_euler = Vector((-math.sin(r), math.cos(r), 0)).to_track_quat('-Z', 'Z').to_euler(); o.rotation_euler = Vector((math.sin(r), -math.cos(r), 0)).to_track_quat('-Z', 'Z').to_euler()
    else: d.shadow_soft_size = s
    sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.20, .46, .60, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .085
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = False; cy.max_bounces = 4; cy.diffuse_bounces = 3; cy.sample_clamp_indirect = 4; cy.use_adaptive_sampling = False; sc.render.bake.margin = 3; sc.render.bake.use_clear = True
import time; t0 = time.time()
def bake(o, target): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.target = target; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target=target)
if PREV:
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = 1280, 560; cam.data.angle = 1.25; sc.view_settings.exposure = 1.5
    for i, (p, t) in enumerate((((1.5, 1.6, 57), (0, 3.4, 20)), ((-10, 16.5, 58), (4, 9, 20)), ((0, 2, -62), (0, 6, -104)))): cam.location = (p[0], -p[2], p[1]); cam.rotation_euler = (Vector((t[0], -t[2], t[1])) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = PREV.replace('.jpg', f'{i}.jpg'); bpy.ops.render.render(write_still=True)
    sys.exit()
bake(O1, 'IMAGE_TEXTURES'); print('CITY light map %.0f s' % (time.time() - t0), flush=True); t0 = time.time(); bake(O2, 'VERTEX_COLORS'); print('CITY corners %.0f s' % (time.time() - t0), flush=True)
P = np.array(img.pixels[:], 'f4').reshape(MH, MW, -1)[:, :, :3]; c = np.empty(far0 * 4, 'f4'); O2.data.color_attributes['L'].data.foreach_get('color', c); c = c.reshape(-1, 4)[:, :3]; os.makedirs(OUT, exist_ok=True); np.savez_compressed(OUT + '/bake.npz', P=P, c=c)
print('CITY done', flush=True)
