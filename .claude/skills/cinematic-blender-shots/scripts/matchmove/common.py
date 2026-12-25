"""Shared helpers. Needs python3 + numpy + scipy, and ffmpeg/ffprobe on PATH. Pixels: x right, y down, origin top left.
World: 1 unit = 1 metre after leveling, +Z up, ground at z = 0, +Y = direction you choose (usually along the street)."""
import json, subprocess, numpy as np
from scipy.spatial.transform import Rotation as Rn
def probe(path):
    s = json.loads(subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height,r_frame_rate:stream_side_data=rotation:stream_tags=rotate:format=duration','-of','json',path],capture_output=True,check=True).stdout)
    v = s['streams'][0]; a, b = v['r_frame_rate'].split('/'); w, h = v['width'], v['height']
    turn = next((d['rotation'] for d in v.get('side_data_list', []) if 'rotation' in d), v.get('tags', {}).get('rotate', 0))      # phones film sideways and leave a note; ffmpeg turns the picture, so turn the size too
    if int(float(turn)) % 180: w, h = h, w
    return w, h, float(a)/float(b), float(s['format'].get('duration', 0) or 0)
def frames(path, fps, start=0, end=None, crop=None, width=None, gray=True):
    """Decode to [n,h,w] (or [n,h,w,3]) uint8. crop = 'w:h:x:y' removes letterbox bars BEFORE scaling."""
    W, H, _, _ = probe(path); vf = []
    if crop: vf.append('crop='+crop); W, H = (int(k) for k in crop.split(':')[:2])
    if width and width != W: H = int(round(H*width/W/2)*2); W = width; vf.append(f'scale={W}:{H}:flags=lanczos')
    still = path.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')); vf += ['null'] if still else [f'fps={fps}']
    cmd = ['ffmpeg','-nostdin','-v','error'] + ([] if still else ['-ss',str(start)] + (['-to',str(end)] if end else [])) + ['-i',path,'-vf',','.join(vf),'-f','rawvideo','-pix_fmt','gray' if gray else 'rgb24','-']
    b = np.frombuffer(subprocess.run(cmd,capture_output=True,check=True).stdout, np.uint8); c = 1 if gray else 3; n = len(b)//(W*H*c)
    return b[:n*W*H*c].reshape((n,H,W) if gray else (n,H,W,3))
def save_rgb(path, a):
    a = np.clip(a,0,255).astype(np.uint8); h, w = a.shape[:2]; subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-i','-',path],input=a.tobytes(),check=True)
class Solve:
    """A leveled camera solve (solve.json). cam(t) -> rotation (world->camera rows: right, down, forward) and position at clip time t."""
    def __init__(s, path): s.d = json.load(open(path)); s.W, s.H, s.f = s.d['width'], s.d['height'], s.d['focal_px']; s.t0, s.t1 = s.d['t0'], s.d['t1']; s.R = np.array(s.d['rotvec_poly']); s.P = np.array(s.d['pos_poly']); s.B = np.array(s.d['base'])
    def cam(s, t):
        T = np.array([((t-s.t0)/(s.t1-s.t0))**k for k in range(len(s.R))]); return Rn.from_rotvec(T @ s.R).as_matrix() @ s.B, T @ s.P
    def project(s, X, t):
        R, c = s.cam(t); q = (np.asarray(X, float)-c) @ R.T; return np.stack([q[...,0]/q[...,2]*s.f+s.W/2, q[...,1]/q[...,2]*s.f+s.H/2], -1), q[...,2]
    def ray(s, u, v, t):
        R, c = s.cam(t); d = np.stack([(np.asarray(u, float)-s.W/2)/s.f, (np.asarray(v, float)-s.H/2)/s.f, np.ones_like(np.asarray(u, float))], -1) @ R; return c, d
    def at_height(s, u, v, z, t): c, d = s.ray(u, v, t); return c + d*((z-c[2])/d[...,2])[...,None]
    def at_x(s, u, v, x, t): c, d = s.ray(u, v, t); return c + d*((x-c[0])/d[...,0])[...,None]
    def at_y(s, u, v, y, t): c, d = s.ray(u, v, t); return c + d*((y-c[1])/d[...,1])[...,None]
def miss(E, d, f):
    """E: lines [u1,v1,u2,v2] measured from the picture centre, d: the 3D direction of each in camera axes. Pixels between a line's end and the line through its middle that aims exactly at its vanishing point."""
    a, m = E[:, :2], (E[:, :2]+E[:, 2:])/2; v = np.stack([f*d[:, 0]-m[:, 0]*d[:, 2], f*d[:, 1]-m[:, 1]*d[:, 2]], 1); return ((a-m)[:, 0]*v[:, 1]-(a-m)[:, 1]*v[:, 0])/np.linalg.norm(v, axis=1)
def snap(im, L, half=4, seg=10):
    """Slide the two ends of a clicked line sideways until the grey picture looks the same all along it: about 0.1 px instead of 0.5. Returns the line and how alike its pieces look (1 = the same everywhere)."""
    from scipy import ndimage as ni
    L = np.array(L, float); s = np.arange(-half, half+.01, .25); im = ni.gaussian_filter(im.astype(float), .6); m = int(np.hypot(*(L[2:]-L[:2]))//seg)
    if m < 4: return L, 0.
    for _ in range(6):
        a, b = L[:2], L[2:]; d = (b-a)/np.linalg.norm(b-a); n = np.array([-d[1], d[0]]); q = (a+(b-a)*np.linspace(0, 1, m*seg)[:, None])[:, None]+n*s[:, None]; v = ni.map_coordinates(im, [q[..., 1], q[..., 0]], order=1, mode='nearest').reshape(m, seg, -1).mean(1)
        v = v-v.mean(1, keepdims=True); v /= np.linalg.norm(v, axis=1, keepdims=True)+1e-6; T = np.median(v, 0); T -= T.mean(); g = np.gradient(T, .25); sh = np.clip(-((v-T) @ g)/(g @ g+1e-9), -1.5, 1.5); like = np.clip((v @ T)/(np.linalg.norm(T)+1e-9), 0, 1); t = (np.arange(m)+.5)/m; M = np.stack([1-t, t], 1); w = like**2
        for _ in range(5): e = np.linalg.lstsq(M*w[:, None], sh*w, rcond=None)[0]; w = like**2/np.sqrt(1+((sh-M @ e)/.2)**2)          # pieces hidden behind something else lose their vote
        L = np.r_[a+n*e[0], b+n*e[1]]
    return L, float(np.median(like))
