"""Cut the actual lip seam and build an editable oral cavity in Blender.

Input is a dense, closed-mouth triangle scan in metres. The camera looks
along local +Y and the head is upright (+Z). No external solver is needed.
"""
from collections import defaultdict, deque
import heapq

import bpy
import numpy as np


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _points(data):
    p = np.empty((len(data), 3), np.float32)
    data.foreach_get("co", p.ravel())
    return p


def _path(p, triangles, seam):
    """Trace the measured lip valley on the front surface, across UV islands."""
    sx, sz = seam.T
    width = sx[-1] - sx[0]
    x, y, z = p.T
    near = np.flatnonzero((x > sx[0] - .1 * width) & (x < sx[-1] + .1 * width)
                          & (z > sz.min() - .22 * width) & (z < sz.max() + .22 * width))
    if len(near) < 24:
        raise ValueError("No dense lip surface at these coordinates. Check the front view and scale.")

    # Sample local depth along the whole curve. The mouth corners can sit
    # much farther back than the centre, particularly on a curved muzzle.
    bins = np.clip(((x[near] - sx[0]) * 32 / width).astype(int), 0, 31)
    front = np.full(32, np.inf)
    close = abs(z[near] - np.interp(x[near], sx, sz)) < .06 * width
    np.minimum.at(front, bins[close], y[near][close])
    if not np.isfinite(front).all():
        raise ValueError("Sparse or open lips. Check the seam, orientation and closed-mouth GLB.")
    near = near[y[near] < front[bins] + .22 * width]
    # Join coincident points logically, leaving UVs, colors and normals intact.
    points, inv = np.unique(p[near], axis=0, return_inverse=True)
    local = np.full(len(p), -1, np.int32)
    local[near] = inv.ravel()
    ids = np.flatnonzero((local[triangles[:, 0]] >= 0)
                         & (local[triangles[:, 1]] >= 0) & (local[triangles[:, 2]] >= 0))
    faces = local[triangles[ids]]
    u, depth, v = points.T
    h = (v - np.interp(u, sx, sz)) / width
    band = faces[(abs(h[faces]) < .065).all(1)]
    edges = np.stack((band, np.roll(band, -1, axis=1)), axis=2).reshape(-1, 2)
    edges = np.unique(np.sort(edges, axis=1), axis=0)
    a, b = edges.T
    length = np.linalg.norm(points[a] - points[b], axis=1)
    if not len(length) or np.median(length) > width / 18:
        raise ValueError("Lip topology too coarse. Use a denser scan.")
    scale = max(.002, np.median(length) / width)
    cost = length * (1 + 1.25 * (h[a]**2 + h[b]**2) / scale**2)
    graph = defaultdict(list)
    for (i, j), w in zip(edges.tolist(), cost.tolist()):
        graph[i].append((j, w))
        graph[j].append((i, w))

    profile = np.interp(u, np.linspace(sx[0], sx[-1], 32), front)
    def pick(x0):
        return int(np.argmin(((u - x0) / width)**2 + 2*h*h + .035*((depth-profile)/width)**2))

    left, right = pick(sx[0]), pick(sx[-1])
    distances = {left: 0.0}
    queue = [(0.0, left)]
    parent = {}
    while queue:
        d, i = heapq.heappop(queue)
        if i == right:
            break
        if d > distances[i]:
            continue
        for j, weight in graph[i]:
            if d + weight < distances.get(j, np.inf):
                distances[j] = d + weight
                parent[j] = i
                heapq.heappush(queue, (distances[j], j))
    if right not in parent:
        raise ValueError("Cannot trace a continuous seal. Inspect the closed-mouth scan and seam.")
    order = [right]
    while order[-1] != left:
        order.append(parent[order[-1]])
    path = np.array(order[::-1], np.int32)
    if len(path) < 16 or abs(h[path]).max() > .052:
        raise ValueError("Lip path leaves its measured valley. Refine landmarks or scan density.")
    return ids, faces, points, path


def _split(p, tri, seam):
    ids, faces, points, path = _path(p, tri, seam)
    # Separate each incident triangle fan along the two cut edges. Flooding
    # across *all* adjacent triangles could leak around the mouth corners.
    interior = np.zeros(len(points), bool)
    interior[path[1:-1]] = True
    incident = np.flatnonzero(interior[faces].any(1))
    sides = {}
    for i in incident:
        a, b, c = faces[i].tolist()
        for edge in ((a, b), (b, c), (c, a)):
            if edge in sides:
                raise ValueError("Non-manifold lip fan. Repair overlapping faces at the measured seam.")
            sides[edge] = i
    cuts = set(zip(path[:-1], path[1:]))
    try:
        first = {sides[a, b] for a, b in cuts}
        second = {sides[b, a] for a, b in cuts}
    except KeyError as error:
        raise ValueError("Scan has an open boundary at the lip seam.") from error
    def height(group):
        pos = points[faces[list(group)]]
        return (pos[:, :, 2] - np.interp(pos[:, :, 0], *seam.T)).mean()
    bottom, top = sorted([first, second], key=height)
    todo = list(bottom)
    while todo:
        a, b, c = faces[todo.pop()].tolist()
        for i, j in ((a, b), (b, c), (c, a)):
            if not (interior[i] or interior[j]) or (i, j) in cuts or (j, i) in cuts:
                continue
            k = sides.get((j, i))
            if k is not None and k not in bottom:
                bottom.add(k)
                todo.append(k)
    if bottom & top:
        raise ValueError("Folded lip edge. Adjust the five seam landmarks.")
    lower_faces = np.array(list(bottom))
    upper_faces = np.setdiff1d(incident, lower_faces)

    def margin(group):
        # Keep multiple original points at a UV cut. Only duplicate a point
        # if its actual index appears on *both* banks of the cut.
        which = interior[faces[group]]
        return tri[ids[group]][which], faces[group][which]
    lower, lc = margin(lower_faces)
    upper, uc = margin(upper_faces)
    both = np.intersect1d(lower, upper)
    remap = np.arange(len(p), dtype=np.int32)
    remap[both] = len(p) + np.arange(len(both))
    tri[ids[lower_faces]] = remap[tri[ids[lower_faces]]]
    lower = remap[lower]
    representative = np.zeros(len(points), dtype=np.int32)
    representative[faces] = tri[ids]
    representative[uc] = upper
    up = representative[path]
    representative[lc] = lower
    down = representative[path]
    # Resolve curled folds using actual connectivity inside both corners.
    # Points across an atlas cut share a label but retain their distinct UVs.
    x = points[:, 0]
    within = (x > x[path[0]]) & (x < x[path[-1]]) & ~interior
    adjacent = defaultdict(list)
    for a, b, c in faces[within[faces].all(1)].tolist():
        adjacent[a].extend((b, c))
        adjacent[b].extend((c, a))
        adjacent[c].extend((a, b))
    labels = np.zeros(len(points), np.int8)
    labels[faces[upper_faces]] = 1
    labels[faces[lower_faces]] = -1
    labels[~within] = 0
    todo = deque(np.flatnonzero(labels).tolist())
    while todo:
        i = todo.popleft()
        for j in adjacent[i]:
            if labels[j] == 0:
                labels[j] = labels[i]
                todo.append(j)
    side = np.zeros(len(p) + len(both), np.int8)
    side[tri[ids]] = labels[faces]
    side[upper] = 1
    side[lower] = -1
    return up, down, both, side


def _jaw(p, seam, up, side, gap):
    # A softly hinged mandible with a small posterior glide. The lips roll
    # apart at centre and both branches meet continuously at the corners.
    x, y, z = p.T
    left, right = x[up[[0, -1]]]
    width = right - left
    u = (2*x - left - right) / width
    h = ((z - np.interp(x, *seam.T)) / width).astype(np.float32)
    depth = np.median(y[up[abs(u[up]) < .18]])
    d = (y - depth) / width
    region = _smooth(1.45, .42, d) * _smooth(2.8, 1.0, abs(u)) * _smooth(-1.9, -.87, h)
    inside = np.maximum(0, 1 - u*u)
    # Rounded aperture with finite derivative at the commissures. Gather
    # both corners inward as the mandible drops.
    aperture = inside * (1.05/(.05+inside))**.21
    lip = np.exp(-(h/.30)**2 - (np.maximum(abs(u)-.88, 0.)/.48)**2)
    lower = (side == -1) | ((side == 0) & (h < 0))
    hinge = _smooth(.01, -.42, h)
    # Shared envelope below the lips prevents a seam extending into the cheek.
    mandible = .74 * hinge
    lift = .26 * _smooth(.33, .016, h)
    corner = -.18*lip*(1-inside)
    dz = np.where(lower, -mandible - (.74 - mandible)*aperture, lift*aperture) + corner
    shift = np.zeros_like(p)
    shift[:, 0] = -.20*u*lip
    shift[:, 1] = -.19*dz + .07*hinge
    shift[:, 2] = dz
    shift *= (gap * region)[:, None]
    return shift, float(depth)


def _stabilize(p, shift, tri, side):
    """Protect narrow scanner triangles through the entire linear key travel."""
    moving = np.any(shift, axis=1)
    all_tri = tri
    tri = tri[moving[tri[:, 0]] | moving[tri[:, 1]] | moving[tri[:, 2]]]
    # Signed area is a quadratic. Bound its midpoint Bernstein coefficient
    # and endpoint value separately, so the whole polynomial stays positive.
    def corrections(faces):
        a = p[faces].astype(float)
        b = a + shift[faces]
        n = np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0])
        area = np.linalg.norm(n, axis=1)
        n /= np.maximum(1e-20, area[:, None])
        m = np.cross(b[:, 1]-b[:, 0], b[:, 2]-b[:, 0])
        end = (m*n).sum(1)
        mid = .5 * ((np.cross(b[:, 1]-b[:, 0], a[:, 2]-a[:, 0]) +
                     np.cross(a[:, 1]-a[:, 0], b[:, 2]-b[:, 0])) * n).sum(1)
        bad = (area > 1e-14) & (np.minimum(mid, end) < .08 * area)
        if not bad.any():
            return None
        # Gradient of twice the area is opposite edge crossed with rest normal.
        middle = (mid[bad] < end[bad])[:, None, None]
        q = np.where(middle, .5*a[bad], b[bad])
        grad = np.cross(q[:, [1, 2, 0]] - q[:, [2, 0, 1]], n[bad, None, :])
        deficit = .14*area[bad] - np.minimum(mid, end)[bad]
        step = deficit / np.maximum((grad**2).sum((1,2)), 1e-20)
        return faces[bad], grad * step[:, None, None]

    aliases = None
    for _ in range(12):
        fixes = [r for i in range(0, len(tri), 80000)
                 if (r := corrections(tri[i:i+80000])) is not None]
        if not fixes:
            return
        if aliases is None:
            # Texture duplicates move together except on the split lip.
            _, groups = np.unique(np.column_stack((p, side)), axis=0, return_inverse=True)
            aliases = groups.ravel()
        bad = np.vstack([r[0] for r in fixes])
        move = np.vstack([r[1] for r in fixes])
        changed, ix = np.unique(aliases[bad], return_inverse=True)
        delta = np.zeros((len(changed), 3))
        np.add.at(delta, ix.ravel(), move.reshape(-1, 3))
        delta /= np.bincount(ix.ravel())[:, None]
        selected = np.flatnonzero(np.isin(aliases, changed))
        shift[selected] += delta[np.searchsorted(changed, aliases[selected])]
        # Only triangles sharing a corrected vertex can need another pass.
        moving.fill(False)
        moving[selected] = True
        tri = all_tri[moving[all_tri].any(1)]


def _replace_indices(mesh, p, tri, duplicates):
    # The polygon and loop arrays never change size or order. This preserves
    # every UV layer and face material, even across embedded texture islands.
    n = len(mesh.vertices)
    if len(duplicates):
        # update(calc_edges=True) adds missing edges but retains old ones.
        # Reassign lower-only edges so no loose wires cross the open mouth.
        edges = np.empty((len(mesh.edges), 2), np.int32)
        mesh.edges.foreach_get("vertices", edges.ravel())
        changed = np.zeros(len(p), bool)
        changed[duplicates] = True
        upper = tri[changed[tri].any(1)]
        retained = {tuple(sorted(pair)) for face in upper.tolist()
                    for pair in zip(face, face[1:] + face[:1])}
        indices = np.flatnonzero(changed[edges].any(1))
        moved = [i for i in indices if tuple(sorted(edges[i])) not in retained]
        remap = np.arange(n, dtype=np.int32)
        remap[duplicates] = n + np.arange(len(duplicates))
        edges[moved] = remap[edges[moved]]
        colors = {}
        for attr in mesh.color_attributes:
            if attr.domain == "POINT":
                rgba = np.empty((n, 4), np.float32)
                attr.data.foreach_get("color", rgba.ravel())
                colors[attr.name] = np.vstack((rgba, rgba[duplicates]))
        mesh.vertices.add(len(duplicates))
        mesh.vertices.foreach_set("co", p.ravel())
        mesh.edges.foreach_set("vertices", edges.ravel())
        for name, rgba in colors.items():
            mesh.color_attributes[name].data.foreach_set("color", rgba.ravel())
    mesh.loops.foreach_set("vertex_index", tri.ravel())
    mesh.update(calc_edges=True)


def _key(obj, name, positions, parent=None):
    key = obj.shape_key_add(name=name, from_mix=False)
    key.data.foreach_set("co", np.asarray(positions, np.float32).ravel())
    if parent is not None:
        drv = key.driver_add("value").driver
        drv.type = "AVERAGE"
        var = drv.variables.new()
        var.type = "SINGLE_PROP"
        var.targets[0].id_type = "KEY"
        var.targets[0].id = parent.data.shape_keys
        var.targets[0].data_path = f'key_blocks["{name}"].value'
    return key


def _mat(label, rgb, roughness, bounce):
    mat = bpy.data.materials.new(label)
    if mat.node_tree is None:
        mat.use_nodes = True
    mat.diffuse_color = (*rgb, 1)
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Specular IOR Level"].default_value = .21
    # Very weak fill so the occluded arch reads under a white studio rig.
    shader.inputs["Emission Color"].default_value = (*rgb, 1)
    shader.inputs["Emission Strength"].default_value = bounce
    return mat


def _child(parent, name, p, faces, material, opened=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(p.tolist(), [], faces)
    mesh.materials.append(material)
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    parent.users_collection[0].objects.link(obj)
    obj.parent = parent
    if opened is not None:
        obj.shape_key_add(name="Basis", from_mix=False)
        _key(obj, "jawOpen", opened, parent)
    return obj


def _quads(rows, count, offset=0):
    ids = np.arange(rows*count).reshape(rows, count) + offset
    nxt = np.roll(ids, -1, axis=1)
    return np.stack((ids[:-1], nxt[:-1], nxt[1:], ids[1:]), axis=2).reshape(-1, 4)


def _lining(parent, p, opened, up, down, origin, width, gap):
    contact = np.r_[up, down[-2:0:-1]]
    t = (p[up, 0] - p[up[0], 0]) / width
    u = np.r_[t, t[-2:0:-1]] * 2 - 1
    sign = np.where(np.arange(len(u)) < len(up), 1., -1.)
    arch = sign * np.maximum(0., 1 - u*u)**.55

    def shell(edge, opening):
        # Co-located rim, rolled wet line, buccal return and recessed soft palate.
        rows = [edge]
        for f in (.14, .35, .62, 1.):
            q = edge.copy()
            q[:, 1] += width * (.092 + .019*(1-sign)) * f
            q[:, 2] += width * arch * (.039*f*f - .004*np.sin(f*np.pi))
            rows.append(q)
        for radius, depth, height in ((.57,.38,.31), (.61,.62,.38), (.51,.96,.36), (.30,1.04,.22)):
            # The cheeks fall away behind the central lips. Recess the near
            # return at the corners before it flares out around the molars.
            y = depth + (.19 if depth < .7 else -.035)*u*u
            rows.append(origin + width*np.column_stack((u*radius, y, arch*height))
                        - [0, 0, .22*opening])
        return np.vstack(rows)
    rest, pose = shell(p[contact], 0.), shell(opened[contact], gap)
    n = len(contact)
    # The camera sees the inner face of the cavity.
    faces = _quads(len(rest)//n, n)[:, ::-1].tolist()
    faces.append(list(range(len(rest)-1, len(rest)-n-1, -1)))
    wet = _mat("Inner lip", (.115,.015,.023), .34, .12)
    lining = _child(parent, "Lip roll and oral lining", rest, faces, wet, pose)
    lining.data.materials.append(_mat("Oral lining", (.028,.003,.004), .55, .13))
    lining.data.polygons.foreach_set("material_index", (np.arange(len(faces)) >= 4*n).astype(np.int32))
    lining["lip_contact"] = contact.tolist()


def sync_smile(obj):
    """Attach this head's explicit smile shape to the lining, after sculpting it."""
    keys = obj.data.shape_keys.key_blocks
    lining = next(child for child in obj.children if "lip_contact" in child)
    ids = np.asarray(lining["lip_contact"])
    delta = _points(keys["smile"].data)[ids] - _points(keys["Basis"].data)[ids]
    rest = _points(lining.data.vertices)
    weights = np.array([1, 1, .96, .9, .76, .42, .15, 0, 0])
    pose = rest + (weights[:, None, None] * delta).reshape(-1, 3)
    _key(lining, "smile", pose, obj)


def _solid(parent, name, rings, material, origin, width, motion=None):
    points, faces = [], []
    offset = 0
    for section in rings:
        m, n = section.shape[:2]
        pts = section.reshape(-1, 3)
        quads = _quads(m, n)
        # Mirrored crowns require the opposite winding.
        a, b, c = (pts[i] for i in quads[:, :3].T)
        flip = np.sum((a - pts.mean(0))*np.cross(b - a, c - a)) < 0
        step = -1 if flip else 1
        faces.extend((quads[:, ::step] + offset).tolist())
        indices = np.arange(m*n).reshape(m,n) + offset
        faces.extend([indices[0, ::-step].tolist(), indices[-1, ::step].tolist()])
        points.append(pts)
        offset += m*n
    pts = np.vstack(points)
    rest = origin + width*pts
    opened = None if motion is None else rest + motion(pts)
    _child(parent, name, rest, faces, material, opened)


def _dental(parent, origin, width, gap):
    """Curved dental arches with individual crowns, gums and a movable tongue."""
    enamel = _mat("Enamel", (.68,.62,.59), .33, .13)
    gingiva = _mat("Gingiva", (.19,.033,.038), .42, .10)
    tongue = _mat("Tongue", (.25,.058,.076), .44, .20)
    theta = np.arange(32)[None, :] * (np.pi / 16)
    cos, sin = np.cos(theta), np.sin(theta)
    u, v = np.sign(cos)*abs(cos)**.78, np.sign(sin)*abs(sin)**.66
    t = np.array([-.15, .05, .25, .48, .65, .78, .88, .95, .99, 1.])[:, None]
    span = np.array([.58,.75,.91,1,1,.995,.979,.947,.825,.48])[:, None]
    thickness = np.array([.68,.89,1,1,.94,.84,.71,.50,.25,.085])[:, None]
    def glide(pts, tongue=False):
        hinge = _smooth(1.05, .24, pts[:, 1])
        travel = .48*hinge if tongue else .594*(.81+.19*hinge)
        return gap*np.column_stack((np.zeros(len(pts)), .14*hinge, -travel))
    for lower, label in enumerate(("Upper", "Lower")):
        # Arc length, labial setback and yaw progress from midline to molars.
        widths = [.166,.129,.132,.126,.13,.158,.164] if not lower else [.11,.116,.136,.135,.131,.16,.16]
        radii = np.array([.047,.052,.061,.066,.075,.084,.088])
        yaw = np.array([.14,.44,.79,1.1,1.32,1.44,1.51])
        height = np.array([.19,.163,.178,.152,.147,.15,.145]) * (1-.17*lower)
        direction = 2*lower - 1
        edge = .006 - .017*lower
        x, y, crowns, sockets = 0., .156 + .065*lower, [], []
        for k, (w, angle) in enumerate(zip(widths, yaw)):
            dx, dy = np.cos(angle), np.sin(angle)
            cx, cy = x + w*dx/2, y + w*dy/2
            along = .50 * w * span * u
            depth = radii[k] * v * (thickness if k < 2 else thickness**.52) - .017*t
            taper = .014*u*u if k < 2 else .037*abs(u)**1.48
            if k > 2:
                taper += .009*np.cos(5*u)*np.cos(5*v)
            # Recess the lateral pair and canines. Retain the slight
            # scallop of the central pair behind the upper lip.
            rise = ([0,.009,.022,.036,.052,.067,.078] if lower
                    else [0,.065,.074,.078,.081,.084,.086])[k]
            z = edge - direction*(height[k]*(1-t) + t*taper + rise)
            for side in (-1, 1):
                crowns.append(np.stack((side*(cx+along*dx-depth*dy), cy+along*dy+depth*dx, z), axis=2))
            sockets.append([cx, cy, edge-direction*(height[k]+rise+.028), angle])
            x += w*dx
            y += w*dy
        motion = glide if lower else None
        _solid(parent, label+" teeth", crowns, enamel, origin, width, motion)
        controls = np.array(sockets)
        controls = np.vstack((controls[::-1]*[-1,1,1,-1], controls))
        f = np.linspace(0, len(controls)-1, 95)
        x, y, z, angle = [np.interp(f, np.arange(len(controls)), c)[:,None] for c in controls.T]
        gums = np.stack((x-.072*cos*np.sin(angle), y+.072*cos*np.cos(angle),
                         z+.082*sin+.007*np.cos(2*np.pi*f[:,None])), axis=2)
        _solid(parent, label+" gum", [gums], gingiva, origin, width, motion)
    s = np.linspace(-1.56, 1.56, 54)[:, None]
    a = np.arange(72)[None, :] * (np.pi / 36)
    x = .315*np.cos(s)*np.sin(a)
    y = .594 + .276*np.sin(s) + .011*np.cos(2*a)*np.cos(s)
    z = -.133 + (.139 - .017*np.exp(-(x/.045)**2))*np.cos(s)*np.cos(a)
    blade = np.stack((x, y, z), axis=2)
    _solid(parent, "Tongue", [blade], tongue, origin, width, lambda pts: glide(pts, tongue=True))


def prepare(obj, seam, gap):
    """Install Basis, jawOpen, two lip groups and the driven mouth geometry."""
    seam = np.asarray(seam, float)
    if (seam.shape != (5, 2) or not np.isfinite(seam).all()
            or not (np.diff(seam[:, 0]) > 0).all()):
        raise ValueError("Expected five finite (x,z) lip seam points from screen left to right.")
    width = seam[-1, 0]-seam[0, 0]
    if not 0 < gap <= .70*width:
        raise ValueError("The mouth opening must be positive and no larger than 70% of the lip width.")
    mesh = obj.data
    if obj.mode != "OBJECT" or mesh.shape_keys or len(mesh.loops) != 3*len(mesh.polygons):
        raise ValueError("Expected a triangulated scan in Object mode with no existing shape keys.")
    p = _points(mesh.vertices)
    tri = np.empty((len(mesh.polygons), 3), np.int32)
    mesh.loops.foreach_get("vertex_index", tri.ravel())
    up, down, duplicates, side = _split(p, tri, seam)
    p = np.vstack((p, p[duplicates]))
    shift, depth = _jaw(p, seam, up, side, gap)
    _stabilize(p, shift, tri, side)
    opened = p + shift
    measured = float((opened[up, 2] - opened[down, 2]).max())
    if not .9*gap <= measured <= 1.1*gap:
        raise ValueError("Insufficient lip aperture. Inspect the scan and seam.")
    _replace_indices(mesh, p, tri, duplicates)
    obj.shape_key_add(name="Basis", from_mix=False)
    _key(obj, "jawOpen", opened)
    for label, bank in (("Upper lip", up), ("Lower lip", down)):
        obj.vertex_groups.new(name=label).add(bank.tolist(), 1., "REPLACE")
    origin = np.array([seam[2, 0], depth, seam[2, 1]])
    _lining(obj, p, opened, up, down, origin, width, gap)
    _dental(obj, origin, width, gap)
    return {"seam_points": len(up), "vertices_added": len(duplicates),
            "width_mm": round(float(width)*1000, 3), "opening_mm": round(measured*1000, 3),
            "crowns": 28}
