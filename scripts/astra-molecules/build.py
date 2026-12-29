#!/usr/bin/env python3
"""Bake the Molecule Theatre's 3D models.

Every compound is written out residue by residue as real chemistry, and its
formula and mass are checked against the published ones before anything is
drawn, so a mistyped sequence stops the build.

Short peptides: one low-energy shape from RDKit (ETKDG, then MMFF).
Long ones: backbone and side chains from PeptideBuilder, helical where these
hormones are helical when they sit in their receptor. Models, not measurements;
the page says so.

    pip install rdkit PeptideBuilder biopython scikit-image
    python build.py ../../public/astra/assets/molecules
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np
import PeptideBuilder
from PeptideBuilder import Geometry
from rdkit import Chem
from rdkit.Chem import AllChem, Descriptors, rdMolDescriptors
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else 'out')
OUT.mkdir(parents=True, exist_ok=True)

# Side chains, as SMILES hung on an L alpha carbon.
SIDE = {
    'G': None, 'A': 'C', 'V': 'C(C)C', 'L': 'CC(C)C', 'I': '[C@@H](C)CC', 'S': 'CO', 'T': '[C@@H](C)O', 'M': 'CCSC',
    'D': 'CC(=O)O', 'E': 'CCC(=O)O', 'N': 'CC(N)=O', 'Q': 'CCC(N)=O', 'K': 'CCCCN', 'R': 'CCCNC(N)=N',
    'F': 'Cc1ccccc1', 'Y': 'Cc1ccc(O)cc1', 'W': 'Cc1c[nH]c2ccccc12', 'H': 'Cc1c[nH]cn1',
}
AEEA = 'C(=O)COCCOCC'
def acyl(aeea, diacid):
    """Lys side chain carrying the albumin-binding tail: spacer(s), gamma-Glu, fatty diacid."""
    return 'CCCCN' + ''.join(f'{AEEA}N' for _ in range(aeea)) + 'C(=O)CC[C@@H](C(=O)O)NC(=O)' + 'C' * (diacid - 2) + 'C(=O)O'
SPECIAL = {
    'Aib': 'NC(C)(C)C(=O)', 'dA': 'N[C@H](C)C(=O)', 'MeL': 'N[C@@](C)(CC(C)C)C(=O)',
    'dNal': 'N[C@H](Cc1ccc2ccccc2c1)C(=O)', 'dF': 'N[C@H](Cc1ccccc1)C(=O)', 'P': 'N1CCC[C@H]1C(=O)',
    'Ks': f'N[C@@H]({acyl(2, 18)})C(=O)', 'Kt': f'N[C@@H]({acyl(2, 20)})C(=O)', 'Kr': f'N[C@@H]({acyl(1, 20)})C(=O)',
}
BASE = {'Aib': 'A', 'dA': 'A', 'MeL': 'L', 'Ks': 'K', 'Kt': 'K', 'Kr': 'K'}

def residue(code):
    if code in SPECIAL: return SPECIAL[code]
    return 'NCC(=O)' if SIDE[code] is None else f'N[C@@H]({SIDE[code]})C(=O)'

def seq(text): return text.split() if ' ' in text else list(text)

MOLECULES = {
    'bpc-157': dict(seq='GEPPPGKPADDAGLV', formula='C62H98N16O22'),
    'tb-500': dict(seq='LKKTETQ', cap='CC(=O)', formula='C38H68N10O14', note='The seven-residue fragment usually sold under this name, not full thymosin beta-4.'),
    'kpv': dict(seq='KPV', formula='C16H30N4O4'),
    'ghk-cu': dict(seq='GHK', formula='C14H24N6O4', copper=True, note='Shown holding its copper ion, which sits in a square of three nitrogens and one oxygen.'),
    'semaglutide': dict(seq='H Aib E G T F T S D V S S Y L E G Q A A Ks E F I A W L V R G R G', formula='C187H291N45O59', helix=(6, 28)),
    'tirzepatide': dict(seq='Y Aib E G T F T S D Y S I Aib L D K I A Q Kt A F V Q W L I A G G P S S G A P P P S', amide=True, formula='C225H348N48O68', helix=(3, 28)),
    'retatrutide': dict(seq='Y Aib Q G T F T S D Y S I MeL L D K Kr A Q Aib A F I E Y L L E G G P S S G A P P P S', amide=True, formula='C221H342N46O68', helix=(3, 28)),
    'cjc-1295': dict(seq='Y dA D A I F T Q S Y R K V L A Q L S A R K L L Q D I L S R', amide=True, formula='C152H252N44O42', helix=(5, 28), note='Shown without the DAC linker.'),
    'ipamorelin': dict(seq='Aib H dNal dF K', amide=True, formula='C38H49N9O5'),
    'tesamorelin': dict(seq='YADAIFTNSYRKVLGQLSARKLLQDIMSRQQGESNQERGARARL', cap='CC/C=C/CC(=O)', amide=True, formula='C221H366N72O67S', helix=(5, 34)),
    'semax': dict(seq='MEHFPGP', formula='C37H51N9O10S'),
    'selank': dict(seq='TKPRPGP', formula='C33H57N11O9'),
}
VDW = {'C': 1.7, 'N': 1.55, 'O': 1.52, 'S': 1.8, 'Cu': 1.4}

def full(m):
    s = m.get('cap', '') + ''.join(residue(c) for c in seq(m['seq'])) + ('N' if m.get('amide') else 'O')
    mol = Chem.MolFromSmiles(s)
    assert mol, s
    return mol

def owners(mol, m):
    """Residue index of every heavy atom: walk the backbone, then flood each side chain."""
    n = len(seq(m['seq']))
    # Atoms are numbered in SMILES order, which is residue order.
    cap = Chem.MolFromSmiles(m['cap'] + 'O').GetNumAtoms() - 1 if m.get('cap') else 0
    own, at = [0] * cap, []
    for i, c in enumerate(seq(m['seq'])):
        k = Chem.MolFromSmiles(residue(c) + 'O').GetNumAtoms() - 1
        own += [i] * k
        at.append(k)
    own += [n - 1] * (mol.GetNumAtoms() - len(own))
    return own, cap, at

def short_model(mol, m):
    h = Chem.AddHs(mol)
    ids = AllChem.EmbedMultipleConfs(h, 60, randomSeed=7)
    e = AllChem.MMFFOptimizeMoleculeConfs(h, maxIters=2000)
    # The most open of the low-energy shapes reads best; all are plausible.
    low = min(x[1] for x in e)
    def rg(i):
        p = h.GetConformer(i).GetPositions(); return np.sqrt(((p - p.mean(0)) ** 2).sum(1).mean())
    best = max((i for i in ids if e[i][1] < low + 12), key=rg)
    return h.GetConformer(best).GetPositions()[:mol.GetNumAtoms()]

def kabsch(a, b):
    ca, cb = a.mean(0), b.mean(0)
    u, _, vt = np.linalg.svd((a - ca).T @ (b - cb))
    d = np.sign(np.linalg.det(vt.T @ u.T))
    r = vt.T @ np.diag([1, 1, d]) @ u.T
    return lambda p: (p - ca) @ r.T + cb

ORDER = {  # side-chain atom names in the order SIDE writes them
    'A': 'CB', 'V': 'CB CG1 CG2', 'L': 'CB CG CD1 CD2', 'I': 'CB CG2 CG1 CD1', 'S': 'CB OG', 'T': 'CB CG2 OG1', 'M': 'CB CG SD CE',
    'D': 'CB CG OD1 OD2', 'E': 'CB CG CD OE1 OE2', 'N': 'CB CG ND2 OD1', 'Q': 'CB CG CD NE2 OE1', 'K': 'CB CG CD CE NZ',
    'R': 'CB CG CD NE CZ NH1 NH2', 'F': 'CB CG CD1 CE1 CZ CE2 CD2', 'Y': 'CB CG CD1 CE1 CZ OH CE2 CD2',
    'W': 'CB CG CD1 NE1 CE2 CZ2 CH2 CZ3 CE3 CD2', 'H': 'CB CG CD2 NE2 CE1 ND1',
}

def long_model(mol, m, own, cap):
    codes = seq(m['seq'])
    lo, hi = m['helix']
    s = None
    prev = 0.
    for i, c in enumerate(codes):
        g = Geometry.geometry(BASE.get(c, c))
        nxt = codes[i + 1] if i + 1 < len(codes) else ''
        if lo <= i + 1 <= hi: phi, psi = -62, -42
        elif i + 1 < lo: phi, psi = (-95, 125) if i % 2 else (-75, 145)
        else: phi, psi = {0: (-70, 145), 1: (-80, 150), 2: (-65, -30)}[(i - hi) % 3]   # a loose, folded-back tail
        if c == 'P': phi = -68; psi = 148 if i + 1 > hi else psi
        g.phi, g.psi_im1, g.omega = phi, prev, 180 if s else 180
        s = PeptideBuilder.add_residue(s, g) if s else PeptideBuilder.initialize_res(g)
        prev = psi
    chain = list(s.get_residues())
    pos = np.full((mol.GetNumAtoms(), 3), np.nan)
    placed = []
    k = cap
    pend = []
    for i, c in enumerate(codes):
        r = {a.get_name(): a.get_coord().astype(float) for a in chain[i]}
        b = BASE.get(c, c)
        n, ca, co, o = r['N'], r['CA'], r['C'], r['O']
        if c == 'P': xyz = [n, r['CD'], r['CG'], r['CB'], ca, co, o]
        elif b == 'G': xyz = [n, ca, co, o]
        else:
            # the hydrogen's place on the alpha carbon, where Aib and alpha-methyl-Leu carry a methyl
            u = lambda v: v / np.linalg.norm(v)
            ha = ca - u(u(n - ca) + u(co - ca) + u(r['CB'] - ca)) * 1.53
            side = [r[x] for x in ORDER[b].split()]
            if c == 'Aib': xyz = [n, ca, r['CB'], ha, co, o]
            elif c == 'dA': xyz = [n, ca, ha, co, o]
            elif c == 'MeL': xyz = [n, ca, ha, *side, co, o]
            elif c in ('Ks', 'Kt', 'Kr'):
                pend.append((i, c, k)); size = own.count(i); xyz = [n, ca, *side, *[[np.nan] * 3] * (size - 9), co, o]
            else: xyz = [n, ca, *side, co, o]
        pos[k:k + len(xyz)] = xyz
        k += len(xyz)
    if k < mol.GetNumAtoms():   # C-terminal amide or acid
        r = chain[-1]; a, b, c = (r[x].get_coord().astype(float) for x in ('CA', 'C', 'O'))
        v = (b - a) / np.linalg.norm(b - a) + (b - c) / np.linalg.norm(b - c)
        pos[k] = b + v / np.linalg.norm(v) * 1.33
    known = lambda: pos[~np.isnan(pos[:, 0])]
    axis = pos[[j for j in range(len(pos)) if own[j] in range(lo, hi) and not np.isnan(pos[j, 0])]].mean(0)
    def graft(frag, n_match, slots, anchor):
        """Shape a tail on its own, then hang the best-fitting copy on the backbone, clear of everything else."""
        h = Chem.AddHs(frag); ids = AllChem.EmbedMultipleConfs(h, 80, randomSeed=11); AllChem.MMFFOptimizeMoleculeConfs(h, maxIters=400)
        best = None; tree = cKDTree(known())
        for i in ids:
            p = h.GetConformer(i).GetPositions()[:frag.GetNumAtoms()]
            q = kabsch(p[n_match], anchor)(p)
            rest = q[slots]
            d = tree.query(rest[2:])[0]
            score = (np.minimum(d, 3.6) - 3.6).sum() * 3 + np.linalg.norm(rest[-3:] - axis, axis=1).mean() * .35
            if best is None or score > best[0]: best = (score, rest)
        return best[1]
    for i, c, k0 in pend:
        frag = Chem.MolFromSmiles('C(=O)' + residue(c) + 'NC')   # N, CA, CB.. are atoms 2, 3, 4..
        size = own.count(i)
        idx = list(range(2, 2 + size))
        slots = idx[7:size - 2]                      # beyond Lys NZ
        # Fit on the three atoms nearest the join, so the bond there is right.
        pos[k0 + 7:k0 + size - 2] = graft(frag, idx[4:7], slots, pos[k0 + 4:k0 + 7])
    if cap:
        frag = Chem.MolFromSmiles(m['cap'] + 'N[C@@H](C)C(=O)')
        pos[:cap] = graft(frag, [cap, cap + 1, cap + 3], list(range(cap)), pos[[cap, cap + 1, [j for j in range(cap, len(pos)) if own[j] == 0][-2]]])
    assert not np.isnan(pos).any()
    return pos

def occlusion(p, el):
    """How buried each atom is, 0 open to 1 buried: the share of directions blocked nearby."""
    g = (1 + 5 ** .5) / 2; k = np.arange(96); z = 1 - (2 * k + 1) / 96; a = 2 * np.pi * k / g
    d = np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1)
    r = np.array([VDW[e] for e in el]); out = []
    for i in range(len(p)):
        v = np.delete(p, i, 0) - p[i]; rr = np.delete(r, i)
        near = np.linalg.norm(v, axis=1) < 9
        v, rr = v[near], rr[near]
        t = d @ v.T; miss = (v ** 2).sum(1) - t ** 2
        out.append(((t > 0) & (miss < (rr * .9) ** 2)).any(1).mean())
    return np.array(out)

def surface(p, el, path, step):
    lo, hi = p.min(0) - 5, p.max(0) + 5
    n = np.ceil((hi - lo) / step).astype(int)
    grid = np.zeros(n)
    for q, e in zip(p, el):
        c = (q - lo) / step; w = int(np.ceil(4.6 / step)); a = np.maximum(0, c.astype(int) - w); b = np.minimum(n, c.astype(int) + w + 1)
        ax = [np.arange(a[i], b[i]) * step + lo[i] - q[i] for i in range(3)]
        d2 = ax[0][:, None, None] ** 2 + ax[1][None, :, None] ** 2 + ax[2][None, None, :] ** 2
        grid[a[0]:b[0], a[1]:b[1], a[2]:b[2]] += np.exp(-d2 / (VDW[e] ** 2) * 1.1)
    v, f, nn, _ = marching_cubes(grid, .30, spacing=(step,) * 3)
    v = v + lo; owner = cKDTree(p).query(v)[1].astype('<u2')
    # position int16 (1/200 A), normal int8, nearest atom, then triangles
    P = np.round(v * 200).astype('<i2'); N = np.round(-nn / np.linalg.norm(nn, axis=1, keepdims=True) * 127).astype('i1')
    vol = np.einsum('ij,ij->i', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum()
    if vol < 0: f = f[:, ::-1]
    centre_out = (N * (v - v.mean(0))).sum()
    if centre_out < 0: N = -N
    assert len(v) < 65536, len(v)
    N4 = np.zeros((len(v), 4), 'i1'); N4[:, :3] = N
    Path(path).write_bytes(struct.pack('<II', len(v), len(f)) + P.tobytes() + owner.tobytes() + N4.tobytes() + f.astype('<u2').tobytes())
    return len(v), len(f)

THREE = dict(A='Ala', R='Arg', N='Asn', D='Asp', Q='Gln', E='Glu', G='Gly', H='His', I='Ile', L='Leu', K='Lys', M='Met', F='Phe', P='Pro', S='Ser', T='Thr', W='Trp', Y='Tyr', V='Val',
             Aib='Aib', dA='D-Ala', MeL='αMe-Leu', dNal='D-2-Nal', dF='D-Phe', Ks='Lys*', Kt='Lys*', Kr='Lys*')
only = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
index = []
for name, m in MOLECULES.items():
    if only and name not in only: continue
    mol = full(m)
    got = rdMolDescriptors.CalcMolFormula(mol)
    assert got == m['formula'], f'{name}: built {got}, published {m["formula"]}'
    own, cap, _ = owners(mol, m)
    pos = long_model(mol, m, own, cap) if 'helix' in m else short_model(mol, m)
    el = [a.GetSymbol() for a in mol.GetAtoms()]
    bonds = [(b.GetBeginAtomIdx(), b.GetEndAtomIdx(), 2 if b.GetIsAromatic() or b.GetBondTypeAsDouble() == 2 else 1) for b in mol.GetBonds()]
    mass = Descriptors.MolWt(mol)
    if m.get('copper'):
        # Gly N-terminus, Gly-His amide N, His ring N, then a carboxylate O: fold the shape round the ion.
        h = Chem.AddHs(mol); patt = mol.GetSubstructMatch(Chem.MolFromSmarts('[NH2]CC(=O)NC(Cc1c[nH]cn1)C(=O)NC'))
        nt, amide, ring = patt[0], patt[4], patt[11]
        best = None
        for i in AllChem.EmbedMultipleConfs(h, 300, randomSeed=3):
            ff = AllChem.MMFFGetMoleculeForceField(h, AllChem.MMFFGetMoleculeProperties(h), confId=i)
            for a, b, d in ((nt, amide, 2.75), (amide, ring, 2.85), (nt, ring, 3.95)): ff.MMFFAddDistanceConstraint(a, b, False, d - .05, d + .05, 400.)
            ff.Minimize(maxIts=3000); e = ff.CalcEnergy()
            if best is None or e < best[0]: best = (e, h.GetConformer(i).GetPositions()[:mol.GetNumAtoms()])
        pos = best[1]; cu = (pos[nt] + pos[ring]) / 2; away = cu - pos[amide]
        el.append('Cu'); pos = np.vstack([pos, cu]); own = own + [1]
        k = len(el) - 1; bonds += [(nt, k, 0), (amide, k, 0), (ring, k, 0)]
        print('  Cu distances', [round(float(np.linalg.norm(cu - pos[j])), 2) for j in (nt, amide, ring)])
    # lay the long axis across the stage
    pos = np.asarray(pos); pos = pos - pos.mean(0)
    _, _, vt = np.linalg.svd(pos, full_matrices=False)
    if np.linalg.det(vt) < 0: vt[2] *= -1
    pos = pos @ vt.T
    if pos[own.index(0)][0] > 0: pos = pos * [-1, -1, 1]
    d = [np.linalg.norm(pos[a] - pos[b]) for a, b, o in bonds if o]
    long = [(a, b, round(float(np.linalg.norm(pos[a] - pos[b])), 2)) for a, b, o in bonds if o and np.linalg.norm(pos[a] - pos[b]) > (1.9 if 'S' in (el[a], el[b]) else 1.68)]
    assert not long, f'{name}: bonds too long {long}'
    tree = cKDTree(pos); bonded = {tuple(sorted(b[:2])) for b in bonds}
    clash = sum(1 for a, b in tree.query_pairs(2.0) if (a, b) not in bonded)
    ao = occlusion(pos, el)
    codes = seq(m['seq'])
    patt = [[j for j in range(len(own)) if own[j] == i] for i in range(len(codes))]
    ca = [mm for mm in mol.GetSubstructMatches(Chem.MolFromSmarts('[NX3][C;!$(C=O)][CX3](=O)[NX3,OX2H,OX1]'))]
    trace = {}
    for q in ca:
        if own[q[0]] == own[q[1]] == own[q[2]]: trace.setdefault(own[q[1]], (q[0], q[1], q[2], q[3]))
    ss = ''.join('H' if 'helix' in m and m['helix'][0] <= i + 1 <= m['helix'][1] else 'C' for i in range(len(codes)))
    sv = surface(pos, el, OUT / f'{name}.surf', .8 if len(el) < 160 else 1.05)
    index.append(dict(id=name, formula=m['formula'], mass=round(mass, 1), copper=bool(m.get('copper')), note=m.get('note'), kind='helix' if 'helix' in m else 'flexible',
                      residues=[dict(c=BASE.get(c, c if len(c) == 1 else 'X'), n=THREE[c]) for c in codes], ss=ss, amide=bool(m.get('amide')), cap=bool(m.get('cap')),
                      trace=[list(map(int, trace[i])) for i in range(len(codes))], span=round(float(np.ptp(pos[:, 0])) / 10, 2),
                      el=''.join({'Cu': 'U'}.get(e, e) for e in el), own=own, xyz=np.round(pos * 100).astype(int).ravel().tolist(), ao=np.round(ao * 99).astype(int).tolist(), bonds=[int(x) for b in bonds for x in b]))
    print(f'{name:12s} {got:18s} {mass:7.1f}  atoms {len(el):4d}  bond {min(d):.2f}-{max(d):.2f}  clashes {clash}  span {np.ptp(pos[:, 0]):.0f} A  surf {sv}')
part = OUT / ('molecules.json' if not only else f'part-{sorted(only)[0]}.json')
part.write_text(json.dumps(index, separators=(',', ':'), ensure_ascii=False))
if only:
    parts = sorted(OUT.glob('part-*.json'))
    merged = [x for f in parts for x in json.loads(f.read_text())]
    if len(merged) == len(MOLECULES):
        order = list(MOLECULES)
        merged.sort(key=lambda x: order.index(x['id']))
        (OUT / 'molecules.json').write_text(json.dumps(merged, separators=(',', ':'), ensure_ascii=False))
        for f in parts: f.unlink()
        print('merged', len(merged))
