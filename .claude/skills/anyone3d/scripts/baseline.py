"""Local coarse head for a frontal, closed-mouth PNG when no scan exists.

The front is registered to a single reference. Skull depth, ears and all
unobserved colours are estimates. Work in millimetres until mesh creation.
"""
from pathlib import Path

import bpy
import numpy as np

import fit


def _smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def _profile(q, knots, values):
    """Cubic interpolation with bounded tangents and no extra dependencies."""
    steps = np.diff(knots)
    slopes = np.diff(values) / steps
    same = slopes[:-1]*slopes[1:] > 0
    tangents = np.r_[slopes[0], np.where(same, np.sign(slopes[1:]) *
                     np.minimum(abs(slopes[:-1]), abs(slopes[1:])), 0), slopes[-1]]
    j = np.clip(np.searchsorted(knots, q)-1, 0, len(knots)-2)
    t = (q-np.take(knots, j))/steps[j]
    return (np.take(values, j) + t*t*(3-2*t)*np.take(np.diff(values), j)
            + steps[j]*t*(1-t)*((1-t)*tangents[j]-t*tangents[j+1]))


def _rings(pose, pixels):
    # Find a substantial section of the crown rather than a single flyaway.
    cols, rows = np.meshgrid(np.arange(-125, 126), np.arange(-170, 181))
    xy = np.stack((cols, rows), -1) @ np.linalg.inv(pose["transform"]) + pose["center"]
    valid = ((xy >= 0) & (xy < pose["size"])).all(2)
    u, v = np.clip(xy, 0, pose["size"]-1).astype(int).transpose(2, 0, 1)
    foreground = (pixels[v, u].min(2) < .76) & valid
    tops = rows[:, 0][foreground.sum(1) > 24]
    crown = float(np.clip(tops[-1]+2, 91, 163)) if len(tops) else 124.
    chin = pose["chin"][0, 1]-2
    lip = pose["mouth"][2, 1]
    a, b = lip-24, lip+24
    if chin >= a or b >= 0:
        raise ValueError("Check the distance between the lip seam, eyes and chin.")
    # Retain sub-millimetre sampling on both sides of the eventual lip cut.
    levels = np.r_[np.linspace(chin, a, max(4, int((a-chin)/1.4)), endpoint=False)[1:],
                   np.linspace(a, b, 80, endpoint=False),
                   np.linspace(b, crown, int((crown-b)/1.1), endpoint=False)]
    q = levels / np.where(levels > 0, crown, -chin)
    knots = [-1, -.96, -.84, -.69, -.5, -.32, -.15, 0, .22, .45, .66, .81, .93, 1]
    nominal = _profile(q, knots, [0, 27, 46, 59, 68, 72, 74, 76, 79, 83, 80, 66, 44, 0])
    # Ear and jaw widths have anatomical priors. In particular, do not treat
    # a neck stump or long hair as the width of the jaw.
    taper = _smooth(-.91, -.65, q)*_smooth(1, .91, q)
    widths = []
    for sign in (-1, 1):
        outer = np.where(foreground, sign*cols, 0).max(1)
        outer = np.convolve(outer, np.hanning(35)/17, mode="same")
        observed = np.interp(levels, rows[:, 0], outer)
        # The visible contour in this band includes the ears. Carrying its
        # sudden step around the whole cranium would produce a horizontal ridge.
        ear = _smooth(-74, -62, levels)*_smooth(13, -3, levels)
        skin = np.interp(levels, [-66, 4], [np.interp(-66, levels, observed), 76])
        measured = observed + ear*(skin-observed)
        width = nominal + taper*np.clip(measured-nominal, -9, 13)*.87
        widths.append(width)
    return levels, q, widths, chin, crown


def _relief(x, z, pose):
    """Anterior soft-tissue offsets around the registered facial landmarks."""
    def bell(cx, cz, rx, rz):
        return np.exp(-((x-cx)/rx)**2-((z-cz)/rz)**2)

    nx, nz = pose["nose"][0]
    mx, mz = pose["mouth"].T
    cx, cz = pose["chin"][0]
    # Bridge, tip, columella, nostril wings and the nasolabial transition.
    surface = (9*bell(nx*.6, nz*.40, 10, -nz*.79)
               + 12*bell(nx, nz+6, 9, 18) + 11*bell(nx, nz, 9, 7)
               + 5*bell(nx, nz-7, 4, 5))
    for sign, (ex, ez) in zip((-1, 1), pose["eyes"]):
        surface += (8*bell(nx+sign*11, nz-2, 6, 7)
                    - 3*bell(nx+sign*8, nz-6, 3, 2)
                    + 5*bell(ex, ez+13, 25, 8) - 6*bell(ex, ez, 22, 12)
                    + 5*bell(ex, ez, 12, 6) + 5*bell(ex*1.23, -23, 24, 18))
    h = z-np.interp(x, mx, mz)
    u = (x-mx[2])/(.5*np.ptp(mx))
    lip = np.exp(-u**4)
    upper = 3.8+1.7*np.exp(-((abs(u)-.29)/.16)**2)
    surface += (6*bell(mx[2], mz[2], 34, 21) + 6*bell(cx, cz+16, 23, 12)
                - 1.8*bell(mx[2], mz[2]-16, 22, 6)
                + lip*(3.7*np.exp(-((h-upper)/3.2)**2)
                       + 4.4*np.exp(-((h+4.8)/4.3)**2) - 1.5*np.exp(-(h/1.7)**2)))
    return surface


def _geometry(pose, pixels):
    levels, q, (left, right), chin, crown = _rings(pose, pixels)
    cols = 336
    # Spend the angular budget on the mouth and auricular folds rather
    # than the unseen crown. Sampling is symmetric around the midline.
    t = np.linspace(0, np.pi, 2049)
    density = .56 + 2.7*np.exp(-(t/.62)**2) + 1.5*np.exp(-((t-np.pi/2)/.25)**2)
    arc = np.r_[0, np.cumsum(density[:-1]+density[1:])]
    angle = np.interp(np.linspace(-1, 1, cols, endpoint=False),
                      np.r_[-arc[:0:-1], arc]/arc[-1], np.r_[-t[:0:-1], t])
    s, c = np.sin(angle), np.cos(angle)
    z = np.broadcast_to(levels[:, None], (len(q), cols))
    q = q[:, None]
    knots = [-1, -.95, -.83, -.7, -.54, -.35, 0, .28, .53, .78, .93, 1]
    front = _profile(q, knots, [23, 5, 3, 1, -3, -3, -2, -5, 1, 8, 28, 76])
    mid = _profile(q, knots, [23, 26, 44, 63, 76, 79, 80, 79, 77, 77, 76, 76])
    back = _profile(q, knots, [23, 47, 77, 115, 157, 180, 192, 193, 184, 153, 117, 76])
    x = s*np.where(s < 0, left[:, None], right[:, None])
    # A broad flatter mask transitions into a rounded occipital vault.
    face = _smooth(-.24, .24, c)
    y = mid - c*(face*(mid-front)*(1+.34*s*s) + (1-face)*(back-mid))
    y -= _relief(x, z, pose)*_smooth(.12, .62, c)*_smooth(-1, -.93, q)
    # Pinna, helix and concha occupy a narrow angular interval on each side.
    h = (z+26)/30
    ear_r2 = h*h + ((c+.045*h-.025)/(.155+.025*np.clip(h,-1,1)))**2
    ear = np.exp(-1.1*ear_r2**2)
    x += np.sign(s)*(15*ear - 4.2*np.exp(-ear_r2/.16)
                     + 1.9*np.exp(-((ear_r2-.62)/.17)**2))
    hairline = .47 - .50*(1-c) - .21*np.exp(-((c-.22)/.27)**2)
    cap = _smooth(-.05, .055, q-hairline)*(1-ear)
    wave = (1.4+.54*np.sin(angle*9+q*7)+.33*np.cos(angle*19-q*13)
            + .16*np.cos(angle*37+q*5))*cap*_smooth(1, .91, q)
    x += s*wave
    y -= c*wave
    points = np.column_stack([x.ravel(), y.ravel()-80, z.ravel()])
    n = len(points)
    points = np.vstack([points, [0, -57, chin], [0, -4, crown]])
    i = np.arange(n, dtype=np.int32).reshape(-1, cols)
    j = np.roll(i, -1, axis=1)
    triangles = np.concatenate([
        np.stack([i[:-1], j[:-1], i[1:]], -1).reshape(-1, 3),
        np.stack([j[:-1], j[1:], i[1:]], -1).reshape(-1, 3),
        np.column_stack([np.full(cols, n), j[0], i[0]]),
        np.column_stack([np.full(cols, n+1), i[-1], j[-1]])])
    frontal = np.maximum(_smooth(.10, .58, c), ear*_smooth(-.07, .12, c))
    return points, triangles, np.r_[cap.ravel(), 0, 1], np.r_[frontal.ravel(), 0, 0]


def _surface(mesh, image, pixels, pose, points, triangles, cap, frontal):
    size = pose["size"]
    uv = fit.project(points, pose)
    xi, yi = np.clip(uv, 0, size-1).astype(int).T
    inside = ((uv > 1) & (uv < size-2)).all(1)
    strength = frontal*inside*_smooth(.84, .60, pixels[yi, xi].min(1))
    # Reject white background around the contour, not bright details inside it.
    strength = np.where((frontal > .99) & (abs(points[:, 0]) < 51)
                        & (abs(points[:, 2]) < 77) & inside, 1, strength)
    uv = np.clip((uv+.5)/size, 0, 1)
    uv[:, 1] = 1-uv[:, 1]
    layer = mesh.uv_layers.new(name="Closed portrait")
    layer.data.foreach_set("uv", uv[triangles.ravel()].astype("f").ravel())
    x, _, z = points.T

    def sample(region, fallback):
        visible = region & (strength > .90)
        if visible.sum() < 20:
            return np.array(fallback)
        rgb = np.median(pixels[yi[visible], xi[visible]], axis=0)
        # Blender exposes byte-backed PNGs in sRGB but colour attributes are linear.
        if image.is_float:
            return rgb
        return np.where(rgb <= .04045, rgb/12.92, ((rgb+.055)/1.055)**2.4)

    skin = sample((abs(abs(x)-41) < 8) & (abs(z+23) < 9), (.48, .26, .18))
    hair = sample((cap > .8) & (abs(x) < 46) & (z > .71*z.max()), skin*.18)
    color = skin + (hair-skin)*cap[:, None]
    attr = mesh.color_attributes.new(name="Estimated sides", type="FLOAT_COLOR", domain="POINT")
    attr.data.foreach_set("color", np.column_stack([color, strength]).astype("f").ravel())
    mat = bpy.data.materials.new("Coarse portrait | projected front, estimated sides")
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = .54
    bsdf.inputs["Specular IOR Level"].default_value = .12
    texture = nodes.new("ShaderNodeTexImage")
    texture.image, texture.extension, texture.location = image, "EXTEND", (-670, -190)
    vertex = nodes.new("ShaderNodeVertexColor")
    vertex.layer_name, vertex.location = attr.name, (-690, 50)
    blend = nodes.new("ShaderNodeMixRGB")
    blend.location = (-320, 40)
    link(vertex.outputs["Alpha"], blend.inputs[0])
    link(vertex.outputs["Color"], blend.inputs[1])
    link(texture.outputs["Color"], blend.inputs[2])
    link(blend.outputs[0], bsdf.inputs["Base Color"])
    mesh.materials.append(mat)


def create(image_path, anchors, size):
    """Return one closed triangulated object, eye-aligned with 63 mm IPD."""
    pose = fit.read_pose(anchors, size, 63.)
    image = bpy.data.images.load(str(Path(image_path).absolute()), check_existing=False)
    if tuple(image.size) != tuple(size):
        raise ValueError("Closed reference dimensions differ from its landmarks.")
    image.pack()
    pixels = np.empty(len(image.pixels), "f")
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(size[1], size[0], 4)[::-1, :, :3]
    points, triangles, cap, frontal = _geometry(pose, pixels)
    mesh = bpy.data.meshes.new("Coarse skull | estimated depth")
    mesh.from_pydata((points*.001).tolist(), [], triangles.tolist())
    mesh.polygons.foreach_set("use_smooth", np.ones(len(triangles), bool))
    _surface(mesh, image, pixels, pose, points, triangles, cap, frontal)
    mesh.update()
    obj = bpy.data.objects.new("COARSE | single-view head", mesh)
    scene = bpy.context.scene
    scene.collection.objects.link(obj)
    obj["reconstruction"] = "Single view. Skull depth, ears, hair and hidden surfaces are approximate."
    scene["head_mesh"] = obj.name
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    return obj
