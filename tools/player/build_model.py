#!/usr/bin/env python3
"""GBL27 — pembuat model pemain 3D (GLB) dari aset MakeHuman (CC0).

Input (folder --src): base.obj, default.mhskel, default_weights.mhw, *.target (macrodetails),
high-poly.mhclo/obj + brown_eye.png (mata).
Output: player.glb (skinned mesh + morph target etnis/otot + pakaian + mata + rambut) + tekstur.
Animasi ditambahkan oleh retarget.py (data mocap CMU).
"""
import json, math, os, sys, struct
import numpy as np
from PIL import Image, ImageFilter

SRC = sys.argv[1]
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(27)

# ------------------------------------------------------------------ OBJ
def load_obj(path):
    V, VT, faces = [], [], []
    group = None
    for line in open(path):
        if line.startswith('v '):
            V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('vt '):
            VT.append([float(x) for x in line.split()[1:3]])
        elif line.startswith('g '):
            group = line.split()[1]
        elif line.startswith('f '):
            idx = []
            for tok in line.split()[1:]:
                p = tok.split('/')
                idx.append((int(p[0]) - 1, int(p[1]) - 1 if len(p) > 1 and p[1] else -1))
            faces.append((group, idx))
    return np.array(V), np.array(VT) if VT else None, faces

V0, VT, F = load_obj(f'{SRC}/base.obj')
NV = len(V0)
print('base verts', NV, 'faces', len(F))

def load_target(name):
    d = np.zeros_like(V0)
    for line in open(f'{SRC}/{name}.target'):
        p = line.split()
        if len(p) == 4 and p[0].isdigit():
            d[int(p[0])] = [float(p[1]), float(p[2]), float(p[3])]
    return d

T = {n: load_target(n) for n in ['universal-male-young-averagemuscle-averageweight', 'universal-male-young-maxmuscle-averageweight',
                                 'universal-male-young-averagemuscle-minweight', 'african-male-young', 'asian-male-young', 'caucasian-male-young']}
RACES = ['african-male-young', 'asian-male-young', 'caucasian-male-young']
race_mean = sum(T[r] for r in RACES) / 3
# bentuk dasar: pria muda atletis (campuran otot & ramping sedikit, khas pesepakbola)
muscle_d = T['universal-male-young-maxmuscle-averageweight'] - T['universal-male-young-averagemuscle-averageweight']
slim_d = T['universal-male-young-averagemuscle-minweight'] - T['universal-male-young-averagemuscle-averageweight']
VB = V0 + T['universal-male-young-averagemuscle-averageweight'] + race_mean + 0.45 * muscle_d + 0.35 * slim_d
MORPHS = {  # delta relatif bentuk dasar (dipakai sebagai morph target glTF)
    'afr': T['african-male-young'] - race_mean,
    'asi': T['asian-male-young'] - race_mean,
    'cau': T['caucasian-male-young'] - race_mean,
    'muscle': 0.55 * muscle_d,
    'slim': 0.5 * slim_d,
}
MORPH_NAMES = list(MORPHS)

# ------------------------------------------------------------------ skeleton
sk = json.load(open(f'{SRC}/default.mhskel'))
joints = {k: np.array(v) for k, v in sk['joints'].items()}
def jpos(name, V=VB):
    return V[joints[name]].mean(axis=0)

KEEP = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'head',
        'clavicle.L', 'upperarm01.L', 'lowerarm01.L', 'wrist.L', 'clavicle.R', 'upperarm01.R', 'lowerarm01.R', 'wrist.R',
        'upperleg01.L', 'lowerleg01.L', 'foot.L', 'upperleg01.R', 'lowerleg01.R', 'foot.R']
B = sk['bones']
def kept_ancestor(b):
    while b not in KEEP:
        b = B[b]['parent']
    return b
PARENT = {}
for b in KEEP:
    p = B[b]['parent']
    PARENT[b] = kept_ancestor(p) if p else None
HEAD = {b: jpos(B[b]['head']) for b in KEEP}
TAIL = {b: jpos(B[b]['tail']) for b in KEEP}
# ujung tulang yang digabung: pakai tail dari tulang lanjutan
for b, chain in {'upperarm01.L': 'upperarm02.L', 'upperarm01.R': 'upperarm02.R', 'lowerarm01.L': 'lowerarm02.L', 'lowerarm01.R': 'lowerarm02.R',
                 'upperleg01.L': 'upperleg02.L', 'upperleg01.R': 'upperleg02.R', 'lowerleg01.L': 'lowerleg02.L', 'lowerleg01.R': 'lowerleg02.R', 'neck01': 'neck03'}.items():
    TAIL[b] = jpos(B[chain]['tail'])
print('height (dm):', VB[:, 1].max() - VB[:, 1].min())

# ------------------------------------------------------------------ weights (gabung ke tulang yang disimpan)
W = json.load(open(f'{SRC}/default_weights.mhw'))['weights']
JI = {b: i for i, b in enumerate(KEEP)}
wmat = np.zeros((NV, len(KEEP)), np.float32)
for bone, lst in W.items():
    k = JI[kept_ancestor(bone)] if bone in B else JI['head']
    for vi, w in lst:
        wmat[vi, k] += w
# root hanya untuk translasi: pindahkan ke spine05
wmat[:, JI['spine05']] += wmat[:, JI['root']]; wmat[:, JI['root']] = 0

def top4(rows):
    idx = np.argsort(-rows, axis=1)[:, :4]
    ws = np.take_along_axis(rows, idx, axis=1)
    s = ws.sum(axis=1, keepdims=True); s[s == 0] = 1
    ws = ws / s
    idx[ws == 0] = 0
    return idx.astype(np.uint16), ws.astype(np.float32)

# ------------------------------------------------------------------ mesh body (pisah vertex per UV)
body_faces = [f for g, f in F if g == 'body']
def tris(faces):
    out = []
    for f in faces:
        for i in range(1, len(f) - 1):
            out.append((f[0], f[i], f[i + 1]))
    return out
BT = tris(body_faces)

def normals_for(V, tri_idx):
    n = np.zeros_like(V)
    a, b, c = V[tri_idx[:, 0]], V[tri_idx[:, 1]], V[tri_idx[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(n, tri_idx[:, k], fn)
    l = np.linalg.norm(n, axis=1, keepdims=True); l[l == 0] = 1
    return n / l

base_tri = np.array([[t[0][0], t[1][0], t[2][0]] for t in BT])
NB = normals_for(VB, base_tri)  # normal per vertex asli

# ------------------------------------------------------------------ util: buat primitive dari daftar segitiga (pasangan v/vt)
class Prim:
    def __init__(self, name):
        self.name = name; self.key = {}; self.src = []; self.uv = []; self.idx = []; self.off = []
    def vert(self, vi, uv, off=0.0):
        k = (vi, round(float(uv[0]), 5), round(float(uv[1]), 5), round(off, 4))
        if k not in self.key:
            self.key[k] = len(self.src); self.src.append(vi); self.uv.append(uv); self.off.append(off)
        return self.key[k]
    def tri(self, a, b, c):
        self.idx.append((a, b, c))

def build_arrays(prim, offset_fn=None):
    src = np.array(prim.src)
    off = np.array(prim.off, dtype=np.float64)[:, None]
    P = VB[src] + NB[src] * off
    morph = {m: MORPHS[m][src] for m in MORPH_NAMES}
    j, w = top4(wmat[src])
    return dict(pos=P, uv=np.array(prim.uv, np.float32), idx=np.array(prim.idx, np.uint32), joints=j, weights=w, morph=morph, src=src)

# ------------------------------------------------------------------ pakaian berbasis medan (field) halus: >0 = tertutup (satuan dm)
dom = np.array(KEEP)[np.argmax(wmat, axis=1)]
KI = {b: i for i, b in enumerate(KEEP)}
P_ = VB
SIDE_L = P_[:, 0] >= 0
def wsum(names): return wmat[:, [KI[n] for n in names]].sum(1)
def along(b, P):
    h, t = HEAD[b], TAIL[b]; d = t - h
    return ((P - h) @ d) / (d @ d)
def along_side(bone):
    aL = along(bone + '.L', P_); aR = along(bone + '.R', P_)
    ln = np.linalg.norm(TAIL[bone + '.L'] - HEAD[bone + '.L'])
    return np.where(SIDE_L, aL, aR), ln
arm_w = wsum([f'{b}.{s}' for b in ('upperarm01', 'lowerarm01', 'wrist') for s in 'LR'])
leg_w = wsum([f'{b}.{s}' for b in ('upperleg01', 'lowerleg01', 'foot') for s in 'LR'])
low_w = wsum([f'{b}.{s}' for b in ('lowerleg01', 'foot') for s in 'LR'])
head_w = wsum(['head', 'neck01'])
a_arm, len_arm = along_side('upperarm01')
a_up, len_up = along_side('upperleg01')
a_low, len_low = along_side('lowerleg01')
hip_y = HEAD['upperleg01.L'][1]
neck_y = HEAD['neck01'][1]
neck_z = HEAD['neck01'][2]
F_SHIRT = np.minimum.reduce([
    P_[:, 1] - (hip_y - 0.55),                                                      # ujung bawah baju
    (neck_y - 0.12 - 0.45 * np.clip((P_[:, 2] - neck_z) / 0.9, 0, 1)) - P_[:, 1],   # kerah (depan lebih rendah)
    (0.5 - a_arm) * len_arm + (1 - arm_w) * 12,                                     # lengan pendek
    (0.6 - leg_w) * 12 + 4 * (P_[:, 1] > hip_y - 0.3),                              # bukan kaki
    (0.5 - head_w) * 12,
])
F_SHORTS = np.minimum.reduce([
    (hip_y + 0.9) - P_[:, 1],
    (0.47 - a_up) * len_up + (1 - leg_w) * 12 * (P_[:, 1] < hip_y - 0.5),
    (0.5 - arm_w) * 12,
    (0.5 - low_w) * 12,
])
F_SOCK = np.minimum.reduce([(a_low - 0.12) * len_low, (low_w - 0.5) * 12, P_[:, 1] - (HEAD['foot.L'][1] + 0.02)])
ankle_y = HEAD['foot.L'][1]
F_BOOT = np.minimum((ankle_y + 0.18) - P_[:, 1], (low_w - 0.5) * 12)

adj = [set() for _ in range(NV)]
for t in BT:
    vs = [v for v, _ in t]
    for a in vs:
        adj[a].update(vs)

def garment(name, f, off_fn, smooth=2, uvmode='cyl', sole=False, split=None):
    sel = [t for t in BT if max(f[v] for v, _ in t) > 0]
    vs = sorted({v for t in sel for v, _ in t})
    gid = {v: i for i, v in enumerate(vs)}
    sel_adj = {v: set() for v in vs}
    for t in sel:
        for a, _ in t:
            sel_adj[a].update(v for v, _ in t)
    # koefisien interpolasi (vertex di luar dipindah ke garis batas f=0)
    coef = []
    for v in vs:
        if f[v] > 0:
            coef.append({v: 1.0}); continue
        c = {}; n = 0
        for u in sel_adj[v]:
            if f[u] > 0:
                t_ = f[u] / (f[u] - f[v])
                c[u] = c.get(u, 0) + (1 - t_); c[v] = c.get(v, 0) + t_; n += 1
        coef.append({k: x / n for k, x in c.items()})
    nv = len(vs)
    rows = np.repeat(np.arange(nv), [len(c) for c in coef])
    cols = np.array([k for c in coef for k in c]); vals = np.array([x for c in coef for x in c.values()])
    def interp(A):
        out = np.zeros((nv,) + A.shape[1:]); np.add.at(out, rows, A[cols] * vals.reshape((-1,) + (1,) * (A.ndim - 1))); return out
    P = interp(VB); Nn = interp(NB); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
    W_ = interp(wmat.astype(np.float64))
    morph = {m: interp(MORPHS[m]) for m in MORPH_NAMES}
    off = np.array([off_fn(P[i]) for i in range(nv)])
    P = P + Nn * off[:, None]
    for m in MORPH_NAMES:  # morph juga mengikuti offset (cukup sama dengan kulit)
        pass
    # penghalusan Laplacian (hilangkan detail otot/jari kaki di permukaan kain)
    lad = [[gid[u] for u in sel_adj[v] if u != v] for v in vs]
    bnd = np.array([f[v] <= 0 for v in vs])
    for it in range(smooth * 2):  # Taubin (tanpa menyusut)
        avg = np.array([P[l].mean(0) if l else P[i] for i, l in enumerate(lad)])
        k = (0.5 if it % 2 == 0 else -0.53) * np.where(bnd[:, None], 0.3, 1.0)
        P = P + (avg - P) * k
    if sole:
        floor = VB[:, 1].min() - 0.02
        P[:, 1] = np.maximum(P[:, 1], floor)
    # pisah lengan baju (sleeve) dari badan → UV & material sendiri
    armv = np.array([sum(c_ * arm_w[k] for k, c_ in coef[i].items()) for i in range(nv)])
    parts = {}
    groups = {name: sel}
    if split:
        groups = {name: [], split: []}
        for t in sel:
            groups[split if np.mean([armv[gid[v]] for v, _ in t]) > 0.5 else name].append(t)
    for gname, tris_ in groups.items():
        ids_all = sorted({gid[v] for t in tris_ for v, _ in t})
        Q = P[ids_all]
        if uvmode == 'cyl' and gname == name:
            cy = Q[:, 1]; ymin, ymax = cy.min(), cy.max()
            ang = np.arctan2(-P[:, 0], -(P[:, 2] - HEAD['spine03'][2])) / (2 * np.pi) + 0.5
            UV = np.stack([ang, 1 - (P[:, 1] - ymin) / (ymax - ymin)], 1)
            cyl = True
        else:
            UV = np.stack([P[:, 0] * 0.35 + P[:, 2] * 0.2, P[:, 1] * 0.35 + P[:, 2] * 0.2], 1)
            cyl = False
        out_uv, out_idx, key, src_i = [], [], {}, []
        for t in tris_:
            ids = [gid[v] for v, _ in t]
            us = [UV[i, 0] for i in ids]
            wrap = cyl and max(us) - min(us) > 0.5
            tri = []
            for i in ids:
                u = UV[i, 0] + (1.0 if wrap and UV[i, 0] < 0.5 else 0.0)
                k = (i, round(u, 5))
                if k not in key:
                    key[k] = len(src_i); src_i.append(i); out_uv.append((u, UV[i, 1]))
                tri.append(key[k])
            out_idx.append(tri)
        src_i = np.array(src_i)
        j, w = top4(W_[src_i].astype(np.float32))
        print(f'  {gname}: {len(src_i)} v, {len(out_idx)} tri')
        parts[gname] = dict(pos=P[src_i], uv=np.array(out_uv, np.float32), idx=np.array(out_idx, np.uint32), joints=j, weights=w,
                            morph={m: d[src_i] for m, d in morph.items()}, src=None)
    return parts if split else parts[name]

def shirt_off(p):
    loose = np.clip(1.0 - (p[1] - (hip_y - 0.55)) / 2.6, 0, 1) * 0.14
    return 0.1 + loose
def shorts_off(p):
    a = along('upperleg01.L' if p[0] >= 0 else 'upperleg01.R', p[None])[0]
    return 0.12 + max(0.0, a) * 0.28
G_SHIRT = garment('shirt', F_SHIRT, shirt_off, smooth=4, split='sleeves')
G_SHORTS = garment('shorts', F_SHORTS, shorts_off, smooth=4)
G_SOCKS = garment('socks', F_SOCK, lambda p: 0.045, smooth=1)
G_BOOTS = garment('boots', F_BOOT, lambda p: 0.13, smooth=45, uvmode='flat', sole=True)

# --- body: buang segitiga yang tertutup penuh pakaian (dengan margin agar tepi kain tidak tembus)
F_COVER = np.maximum.reduce([F_SHIRT, F_SHORTS, F_SOCK, F_BOOT])
body = Prim('body')
for t in BT:
    if min(F_COVER[v] for v, _ in t) > 0.18:
        continue
    body.tri(*[body.vert(v, (VT[u][0], 1 - VT[u][1])) for v, u in t])


# ------------------------------------------------------------------ mata (mhclo fitting)
def load_mhclo(path):
    refs, scales = [], {}
    started = False
    for line in open(path):
        p = line.split()
        if not p or p[0].startswith('#'): continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'):
            scales[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        if p[0] == 'verts': started = True; continue
        if started:
            if len(p) == 9:
                refs.append((int(p[0]), int(p[1]), int(p[2]), float(p[3]), float(p[4]), float(p[5]), float(p[6]), float(p[7]), float(p[8])))
            elif len(p) == 1 and p[0].isdigit():
                refs.append((int(p[0]), 0, 0, 1.0, 0, 0, 0, 0, 0))
            elif p[0] in ('delete_verts',): break
    return refs, scales
eref, escale = load_mhclo(f'{SRC}/high-poly.mhclo')
EV, EVT, EF = load_obj(f'{SRC}/high-poly.obj')
def fit(refs, scales, V):
    sc = np.array([abs(V[scales[a][0]][i] - V[scales[a][1]][i]) / scales[a][2] for i, a in enumerate('xyz')])
    out = []
    for r in refs:
        a, b, c, wa, wb, wc, ox, oy, oz = r
        out.append(V[a] * wa + V[b] * wb + V[c] * wc + np.array([ox, oy, oz]) * sc)
    return np.array(out)
eyesP = fit(eref, escale, VB)
eyesM = {m: fit(eref, escale, VB + MORPHS[m]) - eyesP for m in MORPH_NAMES}
eyes = dict(pos=eyesP, uv=np.array([[EVT[u][0], 1 - EVT[u][1]] for _ in [0] for u in range(len(EVT))], np.float32))
# eyes obj: pakai pasangan v/vt
ep = Prim('eyes'); e_map = []
for g, f in EF:
    if all(EVT[u][0] > 0.85 and EVT[u][1] < 0.15 for _, u in f):
        continue  # lapisan kornea transparan → dibuang (kilau dari material)
    for i in range(1, len(f) - 1):
        ep.tri(*[ep.vert(v, (EVT[u][0], 1 - EVT[u][1])) for v, u in (f[0], f[i], f[i + 1])])
src = np.array(ep.src)
eye_arr = dict(pos=eyesP[src], uv=np.array(ep.uv, np.float32), idx=np.array(ep.idx, np.uint32),
               joints=np.tile(np.array([JI['head'], 0, 0, 0], np.uint16), (len(src), 1)),
               weights=np.tile(np.array([1, 0, 0, 0], np.float32), (len(src), 1)), morph={m: eyesM[m][src] for m in MORPH_NAMES})

# ------------------------------------------------------------------ rambut (dibangun dari kulit kepala)
eyeL, eyeR = jpos('eye.L____head') if 'eye.L____head' in joints else HEAD['head'], None
head_c = HEAD['head']
head_top = VB[dom == 'head', 1].max()
eye_y = np.mean([jpos(B['eye.L']['head'])[1], jpos(B['eye.R']['head'])[1]])
eye_z = np.mean([jpos(B['eye.L']['head'])[2], jpos(B['eye.R']['head'])[2]])
print('eye y/z', eye_y, eye_z, 'head top', head_top)

def scalp_score(P, hairline=0.55, back=0.0, side=0.25):
    """>0 = area rambut. hairline dalam dm di atas mata (depan)."""
    rel = P - np.array([0, eye_y, 0])
    front = P[:, 2] - (eye_z - 1.2)            # makin ke depan makin positif
    hl = hairline + np.clip(front, 0, 2) * 0.0
    s_front = rel[:, 1] - hl - np.clip(-(P[:, 2] - eye_z + 0.4), 0, 9) * -0.0
    # di samping & belakang, garis rambut turun ke dekat telinga/tengkuk
    depth = np.clip((eye_z - P[:, 2]) / 1.6, 0, 1)        # 0 depan, 1 belakang
    limit = hl - depth * (hl + 0.6 + back) - np.clip(np.abs(P[:, 0]) - 0.6, 0, 9) * side
    return rel[:, 1] - limit

def hair_prim(name, off_fn, hairline=0.55, back=0.0, extra=None):
    pr = Prim(name)
    head_vs = np.where(np.isin(dom, ['head', 'neck01']))[0]
    sc = np.full(NV, -9.0); sc[head_vs] = scalp_score(VB[head_vs], hairline, back)
    for t in BT:
        vs = [v for v, _ in t]
        if min(sc[v] for v in vs) > -0.06:
            ids = []
            for v in vs:
                fade = np.clip(sc[v] / 0.35, 0, 1)
                ang = math.atan2(VB[v, 0], VB[v, 2] - head_c[2])
                ids.append(pr.vert(v, (ang / (2 * math.pi) * 4, VB[v, 1] * 0.6), float(off_fn(v) * (0.25 + 0.75 * fade))))
            pr.tri(*ids)
    return pr

def noise3(P, f=6.0):
    return np.sin(P[:, 0] * f * 1.7 + np.sin(P[:, 1] * f)) * np.cos(P[:, 2] * f * 1.3 + P[:, 1] * 2.1)

def hair_g(name, off_fn, hairline=0.55, back=0.0):
    head_vs = np.where(np.isin(dom, ['head', 'neck01']))[0]
    f = np.full(NV, -9.0); f[head_vs] = scalp_score(VB[head_vs], hairline, back)
    def off(p):
        fade = float(np.clip(scalp_score(p[None], hairline, back)[0] / 0.35, 0, 1))
        return off_fn(p) * (0.2 + 0.8 * fade)
    return garment(name, f, off, smooth=3, uvmode='flat')
HAIRS = {
    'short': hair_g('hair_short', lambda p: 0.09 + 0.05 * max(0, p[1] - eye_y) / 1.2),
    'medium': hair_g('hair_medium', lambda p: 0.12 + 0.22 * max(0, p[1] - eye_y) / 1.4, hairline=0.5),
    'afro': hair_g('hair_afro', lambda p: 0.25 + 0.65 * max(0, p[1] - eye_y + 0.3) / 1.6, hairline=0.48),
    'curly': hair_g('hair_curly', lambda p: 0.14 + 0.2 * max(0, p[1] - eye_y) / 1.4 + 0.05 * math.sin(p[0] * 31) * math.cos(p[2] * 29), hairline=0.5),
    'long': hair_g('hair_long', lambda p: 0.13 + 0.12 * max(0, p[1] - eye_y) / 1.4, hairline=0.5, back=0.9),
    'mohawk': hair_g('hair_mohawk', lambda p: 0.06 + (0.55 * max(0, 1 - abs(p[0]) / 0.28) if p[1] > eye_y + 0.3 else 0.0), hairline=0.6),
}

# ------------------------------------------------------------------ tekstur kulit (masker wajah) via bake UV
TEX = 2048
def bake(prim_tris, fn, size=TEX, channels=4):
    img = np.zeros((size, size, channels), np.float32)
    cover = np.zeros((size, size), bool)
    for (va, ua), (vb, ub), (vc, uc) in prim_tris:
        A = np.array([VT[ua][0], 1 - VT[ua][1]]) * size
        Bp = np.array([VT[ub][0], 1 - VT[ub][1]]) * size
        C = np.array([VT[uc][0], 1 - VT[uc][1]]) * size
        x0, x1 = int(max(0, min(A[0], Bp[0], C[0]) - 1)), int(min(size - 1, max(A[0], Bp[0], C[0]) + 1))
        y0, y1 = int(max(0, min(A[1], Bp[1], C[1]) - 1)), int(min(size - 1, max(A[1], Bp[1], C[1]) + 1))
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        v0, v1 = Bp - A, C - A
        den = v0[0] * v1[1] - v1[0] * v0[1]
        if abs(den) < 1e-9: continue
        px, py = xs - A[0], ys - A[1]
        l1 = (px * v1[1] - v1[0] * py) / den
        l2 = (v0[0] * py - px * v0[1]) / den
        l0 = 1 - l1 - l2
        m = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
        if not m.any(): continue
        P = l0[m, None] * VB[va] + l1[m, None] * VB[vb] + l2[m, None] * VB[vc]
        Nn = l0[m, None] * NB[va] + l1[m, None] * NB[vb] + l2[m, None] * NB[vc]
        val = fn(P, Nn)
        yy, xx = (ys[m] - 0.5).astype(int), (xs[m] - 0.5).astype(int)
        img[yy, xx] = val; cover[yy, xx] = True
    return img, cover

eyeLp = jpos(B['eye.L']['head']); eyeRp = jpos(B['eye.R']['head'])
mouth = (jpos(B['oris05']['head']) + jpos(B['oris01']['head'])) / 2
mouth[0] = 0.0
chin_y = mouth[1] - 0.45
print('mouth', mouth)
def face_masks(P, Nn):
    out = np.zeros((len(P), 4), np.float32)
    # R: bibir
    d = (P - mouth) / np.array([0.21, 0.12, 0.3])
    out[:, 0] = np.clip(1 - (np.linalg.norm(d, axis=1) - 0.75) / 0.3, 0, 1) * (P[:, 2] > mouth[2] - 0.2)
    # G: alis
    for e in (eyeLp, eyeRp):
        rel = P - (e + np.array([np.sign(e[0]) * 0.05, 0.16, 0.0]))
        arch = rel[:, 1] + (rel[:, 0] ** 2) * 0.9
        band = np.clip(1.4 - np.abs(arch) / 0.05, 0, 1) * np.clip(1 - (np.abs(rel[:, 0]) - 0.28) / 0.06, 0, 1) * (P[:, 2] > e[2] - 0.15)
        out[:, 1] = np.maximum(out[:, 1], band * (0.85 + 0.15 * np.sin(P[:, 0] * 400)))
        # garis bulu mata (kelopak atas)
        rl = P - (e + np.array([0, 0.03, 0.04]))
        lid = np.clip(1 - np.abs(rl[:, 1] + rl[:, 0] ** 2 * 1.6 - 0.07) / 0.022, 0, 1) * np.clip(1 - (np.abs(rl[:, 0]) - 0.16) / 0.03, 0, 1) * (P[:, 2] > e[2] - 0.05)
        out[:, 1] = np.maximum(out[:, 1], lid * 0.9)
    # B: jenggot/kumis (area rahang & bibir atas)
    jaw = (P[:, 1] < mouth[1] + 0.22) & (P[:, 1] > chin_y - 0.25 + np.clip(mouth[2] - P[:, 2] - 0.4, 0, 9) * 0.5) & (P[:, 2] > HEAD['head'][2] - 0.1)
    cheek = np.clip((mouth[1] + 0.22 - P[:, 1]) / 0.25, 0, 1)
    lipz = np.linalg.norm((P - mouth) / np.array([0.21, 0.12, 0.3]), axis=1)
    beard = jaw * cheek * np.clip((lipz - 1.0) / 0.3, 0, 1)
    out[:, 2] = beard * (0.6 + 0.4 * (np.sin(P[:, 0] * 300) * np.sin(P[:, 1] * 280) > -0.3))
    # A: kulit kepala (rambut cepak dicat)
    s = scalp_score(P, 0.58)
    out[:, 3] = np.clip(s / 0.12, 0, 1)
    return out

body_bake_tris = [t for t in BT]
masks, cov = bake(body_bake_tris, face_masks)
def dilate(img, cover, n=6):
    img = img.copy(); cover = cover.copy()
    for _ in range(n):
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sh = np.roll(np.roll(img, dy, 0), dx, 1); sc_ = np.roll(np.roll(cover, dy, 0), dx, 1)
            m = (~cover) & sc_
            img[m] = sh[m]; cover = cover | m
    return img
masks = dilate(masks, cov)
Image.fromarray((np.clip(masks, 0, 1) * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/skin_mask.png', optimize=True)

# detail kulit (pori, kerutan halus) → normal map
def skin_detail(P, Nn):
    n1 = np.sin(P[:, 0] * 410 + P[:, 1] * 37) * np.sin(P[:, 1] * 395 + P[:, 2] * 41) * np.sin(P[:, 2] * 420 + P[:, 0] * 29)
    n2 = np.sin(P[:, 0] * 90 + np.sin(P[:, 1] * 60)) * np.cos(P[:, 2] * 85 + P[:, 1] * 40)
    h = 0.5 + 0.25 * n1 + 0.12 * n2
    return np.stack([h, h, h, np.ones_like(h)], 1)
hmap, cov2 = bake(body_bake_tris, skin_detail)
hmap = dilate(hmap, cov2)[:, :, 0]
gy, gx = np.gradient(hmap)
nrm = np.stack([-gx * 6, -gy * 6, np.ones_like(hmap)], 2)
nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
Image.fromarray(((nrm * 0.5 + 0.5) * 255).astype(np.uint8), 'RGB').save(f'{OUT}/skin_normal.png', optimize=True)

# tekstur rambut (helai) & kain
def hair_tex(size=1024):
    img = np.zeros((size, size), np.float32)
    xs = np.arange(size)
    for _ in range(2600):
        x = rng.integers(0, size); w = rng.uniform(0.5, 2.0); l = rng.integers(size // 8, size // 2); y0 = rng.integers(0, size)
        ys = (y0 + np.arange(l)) % size
        xx = (x + (np.sin(np.arange(l) / rng.uniform(20, 60)) * rng.uniform(2, 8)).astype(int)) % size
        img[ys, xx] += rng.uniform(0.2, 0.6)
    img = np.array(Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))) / 255
    v = 0.55 + 0.45 * img
    return Image.fromarray((v * 255).astype(np.uint8), 'L')
hair_tex().save(f'{OUT}/hair.png', optimize=True)

def fabric(size=512):
    x, y_ = np.meshgrid(np.arange(size), np.arange(size))
    weave = (np.sin(x * 1.6) * np.sin(y_ * 1.6)) * 0.5 + 0.5
    mesh_holes = ((x % 6 < 2) & (y_ % 6 < 2)).astype(np.float32)
    h = 0.6 * weave - 0.4 * mesh_holes
    gy, gx = np.gradient(h)
    n = np.stack([-gx * 1.5, -gy * 1.5, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8), 'RGB')
fabric().save(f'{OUT}/fabric_normal.png', optimize=True)

# ------------------------------------------------------------------ simpan data perantara untuk retarget + GLB
SCALE = 0.1  # dm → m
ground = VB[:, 1].min()
def to_m(P): return (P - np.array([0, ground, 0])) * SCALE
prims = {'body': build_arrays(body), 'shirt': G_SHIRT['shirt'], 'sleeves': G_SHIRT['sleeves'], 'shorts': G_SHORTS, 'socks': G_SOCKS, 'boots': G_BOOTS, 'eyes': eye_arr}
for k, h in HAIRS.items():
    a = h
    a['joints'][:] = 0; a['joints'][:, 0] = JI['head']; a['weights'][:] = 0; a['weights'][:, 0] = 1  # rambut kaku ikut kepala
    prims['hair_' + k] = a
for k, p in prims.items():
    p['pos'] = to_m(p['pos'])
    p['morph'] = {m: d * SCALE for m, d in p['morph'].items()}
    print(f'{k:12s} verts {len(p["pos"]):6d} tris {len(p["idx"]):6d}')
# ------------------------------------------------------------------ penonton low-poly (clustering verteks, badan atas)
def fan_mesh(cell=1.3):
    head_vs = np.where(np.isin(dom, ['head', 'neck01']))[0]
    scal = np.full(NV, -9.0); scal[head_vs] = scalp_score(VB[head_vs], 0.5, 0.0)
    keep_y = hip_y - 1.2
    P = VB.copy()
    # sedikit "pakaian": badan mengembang di area baju
    P = P + NB * (np.where(F_SHIRT > 0, 0.12, 0.0) + np.where(scal > 0, 0.12, 0.0))[:, None]
    key = np.floor(P / cell).astype(np.int64)
    _, cl = np.unique(key, axis=0, return_inverse=True); cl = cl.ravel()
    nc = cl.max() + 1
    cp = np.zeros((nc, 3)); cnt = np.zeros(nc)
    np.add.at(cp, cl, P); np.add.at(cnt, cl, 1); cp /= np.maximum(cnt, 1)[:, None]
    tris = set()
    for t in BT:
        vs = [v for v, _ in t]
        if min(VB[v, 1] for v in vs) < keep_y: continue
        c = tuple(cl[v] for v in vs)
        if len(set(c)) < 3: continue
        tris.add(c)
    tris = np.array(sorted(tris))
    used = np.unique(tris)
    remap = -np.ones(nc, np.int64); remap[used] = np.arange(len(used))
    part = np.zeros(nc); arm = np.zeros(nc); a_n = np.zeros(nc)
    armL = wsum([f'{b}.L' for b in ('upperarm01', 'lowerarm01', 'wrist')]); armR = wsum([f'{b}.R' for b in ('upperarm01', 'lowerarm01', 'wrist')])
    pv = np.where(scal > 0, 2.0, np.where(F_SHIRT > 0, 0.0, np.where(F_SHORTS > 0, 3.0, 1.0)))
    psum = np.zeros((nc, 4)); np.add.at(psum, (cl, pv.astype(int)), 1)
    np.add.at(arm, cl, armL - armR)
    part = np.argmax(psum, 1).astype(np.float32); arm = arm / np.maximum(cnt, 1)
    pos = to_m(cp[used]).astype(np.float32)
    print(f'  fan: {len(used)} v, {len(tris)} tri')
    return dict(pos=pos, idx=remap[tris].astype(np.uint16), part=part[used], arm=arm[used].astype(np.float32))
FAN = fan_mesh()

np.savez_compressed(f'{OUT}/model.npz', fan__pos=FAN['pos'], fan__idx=FAN['idx'], fan__part=FAN['part'], fan__arm=FAN['arm'],
                    bones=np.array(KEEP), parents=np.array([KEEP.index(PARENT[b]) if PARENT[b] else -1 for b in KEEP]),
                    heads=np.array([to_m(HEAD[b][None])[0] for b in KEEP]), tails=np.array([to_m(TAIL[b][None])[0] for b in KEEP]),
                    morph_names=np.array(MORPH_NAMES),
                    **{f'{k}__{f}': v for k, p in prims.items() for f, v in p.items() if f not in ('morph', 'src')},
                    **{f'{k}__m_{m}': d for k, p in prims.items() for m, d in p['morph'].items()})
import shutil
shutil.copy(f'{SRC}/brown_eye.png', f'{OUT}/eye.png')
print('done')
