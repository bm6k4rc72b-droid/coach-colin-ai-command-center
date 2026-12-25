"""Camera, sun, sky and render settings for THIS shot. Everything comes from shot.json, so you never edit this file."""
import bpy, json, math, os, sys, numpy as np
from mathutils import Matrix, Vector
from lib.core import ROOT
J = json.load(open(ROOT + '/shot.json')); FPS, FRAMES = J['fps'], J['frames']; SUN_EL, SUN_AZ = J['sun']['elevation'], J['sun']['shadow_direction']; ASPECT = J['aspect']
_s = ROOT + '/' + J['solve'] if J.get('solve') else None; SOLVE = None
if _s and os.path.exists(_s):
    d = json.load(open(_s)); REF = dict(w=d['width'], h=d['height'], map=(1, 0, 1, 0)); LENS = d['lens_mm']; SOLVE = d
else: REF = dict(w=1600, h=int(1600/ASPECT), map=(1, 0, 1, 0)); LENS = J.get('lens', 35)
def _rot(v):                                                        # rotation vector -> matrix
    a = np.linalg.norm(v)
    if a < 1e-12: return np.eye(3)
    k = np.asarray(v)/a; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + math.sin(a)*K + (1-math.cos(a))*K @ K
def pose(t):
    """solved camera at clip time t -> 4x4 Blender matrix"""
    T = np.array([((t-SOLVE['t0'])/(SOLVE['t1']-SOLVE['t0']))**k for k in range(len(SOLVE['rotvec_poly']))]); R = _rot(T @ np.array(SOLVE['rotvec_poly'])) @ np.array(SOLVE['base']); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = R[0], -R[1], -R[2], T @ np.array(SOLVE['pos_poly']); return m
def ref_frame(t_ref):
    """scene frame that shows the same view as clip time t_ref"""
    a, b = J.get('clip_range', [0, FRAMES/FPS]); return 1 + (t_ref-a)/(b-a)*(FRAMES-1)
def setup_camera():
    s = bpy.context.scene; s.render.fps = FPS; s.frame_start, s.frame_end = 1, FRAMES; c = bpy.data.cameras.new('Cam'); o = bpy.data.objects.new('Cam', c); s.collection.objects.link(o); s.camera = o; c.sensor_width = 36; c.lens = LENS; c.clip_start, c.clip_end = J.get('clip', [.5, 5000]); amt = J.get('float', 1.); prev = None
    for f in range(0, FRAMES+2):
        u = (f-1)/(FRAMES-1)
        if SOLVE: a, b = J['clip_range']; m = Matrix(pose(a+(b-a)*u).tolist())
        else:                                                       # no reference clip: smooth move between hand-made keys {"at": 0..1, "loc": [x,y,z], "look": [x,y,z]}
            k = J['camera_keys']; x = [q['at'] for q in k]; v = u*u*(3-2*u) if J.get('ease') else u; L = Vector([float(np.interp(v, x, [q['loc'][i] for q in k])) for i in range(3)]); Q = Vector([float(np.interp(v, x, [q['look'][i] for q in k])) for i in range(3)]); m = (Q-L).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); m.translation = L
        q = f/FPS; e = m.to_euler('XYZ', prev) if prev else m.to_euler(); prev = e.copy(); h = math.radians(amt)                       # drone or crane float: centimetres and hundredths of a degree, never shake
        o.location = m.translation + Vector((.10*math.sin(q*.9+.4), .05*math.sin(q*.6), .08*math.sin(q*.7+1.1)))*amt
        o.rotation_euler = (e.x + h*.030*math.sin(q*1.1+.7), e.y + h*.035*math.sin(q*.8+2), e.z + h*.030*math.sin(q*.95+1.5)); o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    return o
def setup_light(sun=None, sky=None):
    s = bpy.context.scene; sun = sun or J['sun']['strength']; sky = sky or J['sky']['strength']; el, az = math.radians(SUN_EL), math.radians(SUN_AZ); d = np.array([math.cos(az)*math.cos(el), math.sin(az)*math.cos(el), -math.sin(el)])
    l = bpy.data.lights.new('Sun', 'SUN'); l.energy = sun; l.angle = math.radians(.53); l.color = J['sun'].get('color', [1, .83, .64]); o = bpy.data.objects.new('Sun', l); s.collection.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('Sky'); s.world = w; w.use_nodes = True; N = w.node_tree.nodes; bg = next(n for n in N if n.type == 'BACKGROUND'); k = N.new('ShaderNodeTexSky'); k.sky_type = 'MULTIPLE_SCATTERING'; k.sun_disc = False; k.sun_elevation = el; k.sun_rotation = math.atan2(-d[0], -d[1]); k.aerosol_density = 1.6
    h = N.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = J['sky'].get('saturation', .52); w.node_tree.links.new(k.outputs[0], h.inputs['Color']); w.node_tree.links.new(h.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = sky; return o
def setup_render(width=960, samples=48, aspect=None, gpu=True):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; aspect = aspect or ASPECT; p = bpy.context.preferences.addons['cycles'].preferences; kind = None
    for k in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
        try: p.compute_device_type = k; p.get_devices()
        except TypeError: continue
        if any(d.type == k for d in p.devices): kind = k; break
    for d in p.devices: d.use = d.type == kind
    c.device = 'GPU' if gpu and kind else 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 4; c.sample_clamp_indirect = 8; c.caustics_reflective = c.caustics_refractive = False
    s.render.resolution_x = width; s.render.resolution_y = int(round(width/aspect/2)*2); s.render.resolution_percentage = 100; s.render.use_persistent_data = True; s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = J.get('preview_exposure', .6); return s
