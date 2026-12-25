"""Landmark calibration in an eye-aligned, metric coordinate system."""
import numpy as np


def read_pose(data, size, ipd):
    """Pixels have origin at top left. World X points right and Z points up."""
    groups = {'eyes': 2, 'nose': 1, 'mouth': 5, 'chin': 1}
    if 'gap' in data:
        groups['gap'] = 2
    raw = {}
    for name, count in groups.items():
        p = np.asarray(data[name], float).reshape((count, 2))
        if not np.isfinite(p).all() or (p < 0).any() or (p >= size).any():
            raise ValueError(f'Out of bounds {name} for {size}')
        raw[name] = p
    left, right = raw['eyes']
    mid = (left + right) / 2
    d = right - left
    length = np.linalg.norm(d)
    if d[0] < .08*size[0] or abs(d[1]) > .35*d[0]:
        raise ValueError('Use a clear frontal portrait with pupils in screen order')
    a, b = d / length
    transform = np.array([[a, b], [b, -a]]) * (ipd / length)
    result = {k: (p-mid) @ transform for k, p in raw.items()}
    lip = result['mouth']
    if not (np.diff(lip[:, 0]) > 0).all() or not .36*ipd < np.ptp(lip[:, 0]) < 1.86*ipd:
        raise ValueError('Check the five lip points, in order from screen left to right')
    if not result['chin'][0, 1] < lip[2, 1] < result['nose'][0, 1] < 0:
        raise ValueError('Check nose, mouth and chin positions')
    return dict(result, center=mid, transform=transform, size=np.asarray(size))


def project(p, pose):
    return p[:, [0, 2]] @ np.linalg.inv(pose['transform']) + pose['center']


def align(p, pose, span):
    px = p[:, [0, 2]] * [1, -1] * pose['size'][0]/span + pose['size']/2
    out = np.empty_like(p)
    out[:, [0, 2]] = (px-pose['center']) @ pose['transform']
    out[:, 1] = p[:, 1]*np.linalg.norm(pose['transform'][0])*pose['size'][0]/span
    return out


def centers(p, points):
    """Anchor each pin on the front skin, keeping the same XY on the back immobile."""
    out = []
    for x, z in points:
        near = (p[:, 0]-x)**2 + (p[:, 2]-z)**2 < .004**2
        if not near.any():
            raise ValueError('A pin misses the surface. Check the scan camera and coordinates.')
        out.append((x, np.min(p[near, 1]), z))
    return np.asarray(out)


def field(p, pins, radii, delta):
    # Gaussian landmark displacement with depth falloff, solved on the small
    # pin set. Chunk application to bound memory on multi-million vertex scans.
    radii = np.asarray(radii)[:, None] * np.array([1., 1.32, 1.])
    def kernel(q):
        u = (q[:, None]-pins) / radii
        return np.exp(-.5*np.einsum('ijk,ijk->ij', u, u))
    k = kernel(pins)
    w = np.linalg.solve(k.T@k + .003*np.eye(len(k)), k.T@delta)
    out = np.empty_like(p)
    for i in range(0, len(p), 32768):
        out[i:i+32768] = kernel(p[i:i+32768]) @ w
    return out


def register(p, source, reference, strength, extra):
    groups = ['eyes', 'nose', 'mouth', 'chin']
    a, b = (np.vstack([pose[key] for key in groups]) for pose in (source, reference))
    radii = [.022, .022, .023, *([.015]*5), .034]
    for sx, sy, tx, ty, radius in extra:
        if not 4 <= radius <= 60:
            raise ValueError('Extra pin radius must be 4–60 mm')
        a = np.vstack((a, ([sx, sy]-source['center']) @ source['transform']))
        b = np.vstack((b, ([tx, ty]-reference['center']) @ reference['transform']))
        radii.append(radius*.001)
    delta = b-a
    if not np.isfinite(delta).all() or np.linalg.norm(delta, axis=1).max() > .022:
        raise ValueError('Over 22 mm of local drift. Check orientation, eye centers and corresponding pins.')
    c = centers(p, a)
    shift = np.insert(delta, 1, 0., axis=1)
    out = p + strength*field(p, c, radii, shift)
    res = delta - strength*field(c, c, radii, shift)[:, [0, 2]]
    def rms(v):
        return round(1000*float(np.mean(np.sum(v*v, axis=1))**.5), 3)
    return out, b[3:8]-res[3:8], {'before_mm': rms(delta), 'after_mm': rms(res)}


def smile(p, seam, neutral, expression):
    # Fit corners and live cheek volume. Suppress any rigid camera drift at
    # the eyes, nose and jaw. Opposite banks have identical closed positions.
    dxz = expression['mouth'] - neutral['mouth']
    width = np.ptp(seam[:, 0])
    if np.linalg.norm(dxz, axis=1).max() > width*.32:
        raise ValueError('Smile varies too far from the neutral. Check the sheet for a head turn.')
    corners = np.array([seam[0], seam[-1]])
    cheeks = corners + width*np.array([[-.19, .41], [.19, .41]])
    pins = centers(p, np.vstack((seam, cheeks, neutral['nose'], neutral['eyes'], neutral['chin'])))
    change = np.zeros_like(pins)
    change[:5, 0] = dxz[:, 0]
    change[:5, 2] = dxz[:, 1]
    change[:5, 1] = width * np.array([.032, .004, 0., .004, .032])
    change[5:7, 1:] = [-.0022, .0031]
    move = field(p, pins, [.015]*5 + [.022]*2 + [.016]*4, change)
    nose = neutral['nose'][0]
    r = np.linalg.norm((p[:, [0, 2]]-nose)/[.018, .015], axis=1)
    keep = np.clip((r-.80)/.85, 0., 1.)
    keep *= np.clip((-p[:, 2]-.007)/.025, 0., 1.)
    keep *= np.clip((.011-p[:, 1])/.045, 0., 1.)
    return p + move*(keep*keep*(3-2*keep))[:, None]
