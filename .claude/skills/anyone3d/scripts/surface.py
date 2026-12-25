"""Fixed per-expression UVs, constrained to the visible facial surface."""
import bpy
import numpy as np
import fit
import studio


def _image(path):
    image = bpy.data.images.load(str(path), check_existing=True)
    if not image.has_data:
        _ = image.size[:]
    image.pack()
    return image


def _visibility(p):
    x, y, z = p.T
    # Approximate visibility in a 2 mm front depth grid. This is a rest-space
    # mask, so the texture does not follow the camera when orbiting.
    uv = np.clip(np.rint(p[:, [0, 2]]*500).astype('i')+128, 0, 255)
    cells = uv[:, 0] + 256*uv[:, 1]
    depth = np.full(65536, np.inf)
    np.minimum.at(depth, cells, y)
    r = np.hypot(x/.074, (z+.030)/.106)
    edge = np.clip((1-r)/.23, 0., 1.)
    front = np.clip((-y-.015)/.03, 0., 1.)
    margin = np.clip((.008-(y-depth[cells]))/.005, 0., 1.)
    return (front*edge*margin).astype('f')


def register(head, images, poses, weight):
    mesh = head.data
    keys = mesh.shape_keys
    p = studio.coordinates(mesh)
    front = mesh.attributes.new('Face coverage', 'FLOAT', 'POINT')
    # Keep photographic teeth/shadows off the moving inner lip. The actual
    # aperture is lit by the studio and contains separate teeth and a tongue.
    mouth = poses['closed']['mouth']
    r = np.hypot((p[:, 0]-mouth[2, 0])/(np.ptp(mouth[:, 0])*.53),
                 (p[:, 2]-mouth[2, 1])/.012)
    front.data.foreach_set('value', (_visibility(p)*np.clip((r-.68)*1.65, 0., 1.)).astype('f'))
    index = np.empty(len(mesh.loops), 'i')
    mesh.loops.foreach_get('vertex_index', index)
    active = mesh.uv_layers.active_index
    uv_names = {}
    for name, key in [('closed', 'Basis'), ('smile', 'smile'), ('open', 'jawOpen')]:
        q = np.empty_like(p)
        keys.key_blocks[key].data.foreach_get('co', q.ravel())
        uv = fit.project(q, poses[name])/poses[name]['size']
        uv[:, 1] = 1-uv[:, 1]
        layer = mesh.uv_layers.new(name='Registered '+name)
        layer.uv.foreach_set('vector', np.ascontiguousarray(uv[index], 'f').ravel())
        uv_names[name] = layer.name
    mesh.uv_layers.active_index = active
    mesh.uv_layers[active].active_render = True
    head['Reference color'] = float(weight)
    head.id_properties_ui('Reference color').update(min=0., max=1., description='Mix registered reference colour with source albedo')
    for mat in set(mesh.materials):
        if not mat or not mat.use_nodes:
            continue
        tree = mat.node_tree
        bsdf = next((n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        def node(kind, x, y):
            item = tree.nodes.new('ShaderNode'+kind)
            item.location = (bsdf.location.x+x, bsdf.location.y+y)
            return item
        link = tree.links.new
        def drive(socket, block, path):
            driver = socket.driver_add('default_value').driver
            driver.type = 'AVERAGE'
            variable = driver.variables.new()
            variable.type = 'SINGLE_PROP'
            target = variable.targets[0]
            target.id_type = 'KEY' if block == keys else 'OBJECT'
            target.id = block
            target.data_path = path
        color = bsdf.inputs['Base Color']
        original = color.links[0].from_socket if color.is_linked else None
        previous = None
        for i, name in enumerate(('closed', 'smile', 'open')):
            tex = node('TexImage', -1920, 1420-330*i)
            tex.image = images[name]
            tex.extension = 'EXTEND'
            uv = node('UVMap', -2140, 1420-330*i)
            uv.uv_map = uv_names[name]
            link(uv.outputs['UV'], tex.inputs['Vector'])
            if previous is None:
                previous = tex.outputs[0]
                continue
            mix = node('MixRGB', -1410+225*i, 1290-220*i)
            link(previous, mix.inputs[1])
            link(tex.outputs[0], mix.inputs[2])
            key = 'smile' if name == 'smile' else 'jawOpen'
            drive(mix.inputs[0], keys, keys.key_blocks[key].path_from_id('value'))
            previous = mix.outputs[0]
        attr = node('Attribute', -1140, 510)
        attr.attribute_name = 'Face coverage'
        mask = node('Math', -820, 545)
        mask.operation = 'MULTIPLY'
        link(attr.outputs['Fac'], mask.inputs[0])
        drive(mask.inputs[1], head, '["Reference color"]')
        blend = node('MixRGB', -505, 735)
        blend.label = 'Source × registered colour'
        link(mask.outputs[0], blend.inputs[0])
        if original:
            link(original, blend.inputs[1])
        else:
            blend.inputs[1].default_value = color.default_value
        link(previous, blend.inputs[2])
        link(blend.outputs[0], color)
        # Millimetre-scale scatter only on the registered facial region.
        sss = bsdf.inputs.get('Subsurface Weight')
        if sss and not sss.is_linked and sss.default_value == 0:
            gain = node('Math', -295, 485)
            gain.operation = 'MULTIPLY'
            gain.inputs[1].default_value = .075
            link(attr.outputs['Fac'], gain.inputs[0])
            link(gain.outputs[0], sss)
            bsdf.inputs['Subsurface Scale'].default_value = .0013
            bsdf.inputs['Subsurface Radius'].default_value = (1., .46, .24)
        specular = bsdf.inputs.get('Specular IOR Level')
        if specular and not specular.is_linked:
            specular.default_value = min(.29, specular.default_value)
