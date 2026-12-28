# Fetches the CC0 surfaces Marrowfen is built of from Poly Haven and packs them: colour, and normal x, normal y, roughness.
import sys, json, io, urllib.request as U, concurrent.futures as C, os
from PIL import Image
N = dict(ashlar='castle_wall_slates', flag='monastery_stone_floor', cobble='patterned_cobblestone', plaster='damaged_plaster', concrete='dirty_concrete', tile='long_white_tiles', hall='interior_tiles', rust='green_metal_rust', wood='dark_wooden_planks', mud='brown_mud_leaves_01', brick='church_bricks_03', block='medieval_blocks_05', asphalt='asphalt_02', panel='corrugated_iron_02', facade='grey_plaster_03')
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/tex/'); os.makedirs(O, exist_ok=True)
get = lambda u: U.urlopen(U.Request(u, headers={'User-Agent': 'texture-fetch'}), timeout=60).read()
def one(kv):
    k, s = kv; F = json.loads(get('https://api.polyhaven.com/files/' + s)); im = lambda n: Image.open(io.BytesIO(get(F[n]['1k']['jpg']['url']))).convert('RGB').resize((1024, 1024), Image.LANCZOS)
    im('Diffuse').save(O + k + '_c.webp', quality=78, method=6); r, g, _ = im('nor_gl').split(); q = (im('Rough') if 'Rough' in F else Image.new('RGB', (1024, 1024), (200,) * 3)).split()[0]; Image.merge('RGB', (r, g, q)).save(O + k + '_n.webp', quality=82, method=6); return k, s
N = {k: v for k, v in N.items() if not os.path.exists(O + k + '_n.webp')}
with C.ThreadPoolExecutor(6) as E: print(list(E.map(one, N.items())))
