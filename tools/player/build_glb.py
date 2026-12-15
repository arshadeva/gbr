#!/usr/bin/env python3
"""GBL27 — retarget mocap CMU (BVH) ke kerangka pemain + tulis player.glb.

python3 build_glb.py <out_dir_dari_build_model> <folder_cmu_data> <player.glb>
"""
import json, struct, sys, math
import numpy as np
from scipy.spatial.transform import Rotation as R

OUT, CMU, GLB = sys.argv[1], sys.argv[2], sys.argv[3]
M = np.load(f'{OUT}/model.npz')
BONES = [str(b) for b in M['bones']]
PAR = [int(p) for p in M['parents']]
HEADS, TAILS = M['heads'], M['tails']
BI = {b: i for i, b in enumerate(BONES)}

# ------------------------------------------------------------------ BVH
class BVH:
    def __init__(self, path):
        txt = open(path).read().split()
        self.names, self.parent, self.offset, self.chan = [], [], [], []
        self.ends = {}
        i, stack = 0, []
        while txt[i] != 'MOTION':
            t = txt[i]
            if t in ('ROOT', 'JOINT'):
                self.names.append(txt[i + 1]); self.parent.append(stack[-1] if stack else -1)
                self.offset.append(None); self.chan.append([]); cur = len(self.names) - 1; i += 2; continue
            if t == 'End':
                j = i + 2  # '{'
                off = [float(x) for x in txt[j + 2:j + 5]]
                self.ends[stack[-1]] = np.array(off)
                i = j + 6; continue
            if t == '{':
                stack.append(len(self.names) - 1); i += 1; continue
            if t == '}':
                stack.pop(); i += 1; continue
            if t == 'OFFSET':
                self.offset[stack[-1]] = np.array([float(x) for x in txt[i + 1:i + 4]]); i += 4; continue
            if t == 'CHANNELS':
                n = int(txt[i + 1]); self.chan[stack[-1]] = txt[i + 2:i + 2 + n]; i += 2 + n; continue
            i += 1
        nf = int(txt[i + 2]); self.dt = float(txt[i + 5])
        vals = np.array(txt[i + 6:], dtype=float)
        nc = sum(len(c) for c in self.chan)
        vals = vals[:nf * nc].reshape(nf, nc)
        self.nf = nf
        self.idx = {n: k for k, n in enumerate(self.names)}
        # FK
        J = len(self.names)
        self.rot = [None] * J; self.pos = np.zeros((nf, J, 3))
        col = 0
        local = []
        rootpos = np.zeros((nf, 3))
        for j in range(J):
            ch = self.chan[j]
            rots = [c for c in ch if c.endswith('rotation')]
            data = {c: vals[:, col + k] for k, c in enumerate(ch)}
            col += len(ch)
            if 'Xposition' in data:
                rootpos = np.stack([data['Xposition'], data['Yposition'], data['Zposition']], 1)
            if rots:
                order = ''.join(c[0] for c in rots)
                local.append(R.from_euler(order, np.stack([data[c] for c in rots], 1), degrees=True))
            else:
                local.append(R.identity(nf))
        for j in range(J):
            p = self.parent[j]
            if p < 0:
                self.rot[j] = local[j]; self.pos[:, j] = rootpos + self.offset[j]
            else:
                self.rot[j] = self.rot[p] * local[j]
                self.pos[:, j] = self.pos[:, p] + self.rot[p].apply(self.offset[j])
        self.rest = np.zeros((J, 3))
        for j in range(J):
            p = self.parent[j]
            self.rest[j] = self.offset[j] + (self.rest[p] if p >= 0 else 0)
    def child_dir(self, name, child):
        if child is None:
            return self.ends[self.idx[name]]
        return self.rest[self.idx[child]] - self.rest[self.idx[name]]

# peta tulang game → (sendi BVH sumber rotasi, sendi anak untuk arah)
MAP = {
    'root': ('Hips', None), 'spine05': ('LowerBack', 'Spine'), 'spine04': ('LowerBack', 'Spine'),
    'spine03': ('Spine', 'Spine1'), 'spine02': ('Spine', 'Spine1'), 'spine01': ('Spine1', 'Neck1'),
    'neck01': ('Neck1', 'Head'), 'head': ('Head', '__end'),
    'clavicle.L': ('LeftShoulder', 'LeftArm'), 'upperarm01.L': ('LeftArm', 'LeftForeArm'), 'lowerarm01.L': ('LeftForeArm', 'LeftHand'), 'wrist.L': ('LeftHand', 'LeftHandIndex1'),
    'clavicle.R': ('RightShoulder', 'RightArm'), 'upperarm01.R': ('RightArm', 'RightForeArm'), 'lowerarm01.R': ('RightForeArm', 'RightHand'), 'wrist.R': ('RightHand', 'RightHandIndex1'),
    'upperleg01.L': ('LeftUpLeg', 'LeftLeg'), 'lowerleg01.L': ('LeftLeg', 'LeftFoot'), 'foot.L': ('LeftFoot', 'LeftToeBase'),
    'upperleg01.R': ('RightUpLeg', 'RightLeg'), 'lowerleg01.R': ('RightLeg', 'RightFoot'), 'foot.R': ('RightFoot', 'RightToeBase'),
}

def align(a, b):
    """rotasi minimal yang membawa arah a ke arah b"""
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    v = np.cross(a, b); c = float(np.dot(a, b))
    if np.linalg.norm(v) < 1e-8:
        return R.identity() if c > 0 else R.from_rotvec(np.array([1, 0, 0]) * math.pi)
    ang = math.atan2(np.linalg.norm(v), c)
    return R.from_rotvec(v / np.linalg.norm(v) * ang)

def game_leg_len():
    return np.linalg.norm(HEADS[BI['lowerleg01.L']] - HEADS[BI['upperleg01.L']]) + np.linalg.norm(HEADS[BI['foot.L']] - HEADS[BI['lowerleg01.L']])

def retarget(bvh, f0, f1, step):
    frames = np.arange(f0, f1 + 1, step)
    W = {}
    for b in BONES:
        src, ch = MAP[b]
        rj = bvh.rot[bvh.idx[src]][frames]
        if ch is None:
            C = R.identity()
        else:
            d_b = bvh.child_dir(src, None if ch == '__end' else ch)
            d_g = TAILS[BI[b]] - HEADS[BI[b]]
            C = align(d_g, d_b)
        W[b] = rj * C
    # posisi pinggul
    bl = bvh.idx
    leg_b = np.linalg.norm(bvh.offset[bl['LeftLeg']]) + np.linalg.norm(bvh.offset[bl['LeftFoot']])
    scale = game_leg_len() / leg_b
    hips = bvh.pos[frames, bl['Hips']] * scale
    return frames, W, hips

def facing_yaw(Wroot):
    fwd = Wroot.apply(np.array([0, 0, 1.0]))
    return np.arctan2(fwd[:, 0], fwd[:, 2])

def local_from_world(W):
    L = {}
    for i, b in enumerate(BONES):
        L[b] = W[b] if PAR[i] < 0 else W[BONES[PAR[i]]].inv() * W[b]
    return L

def game_fk(L, rootT):
    """kembalikan posisi dunia head tiap tulang (n, B, 3)"""
    n = len(rootT)
    P = np.zeros((n, len(BONES), 3)); Wr = [None] * len(BONES)
    for i, b in enumerate(BONES):
        p = PAR[i]
        if p < 0:
            Wr[i] = L[b]; P[:, i] = rootT
        else:
            Wr[i] = Wr[p] * L[b]
            P[:, i] = P[:, p] + Wr[p].apply(HEADS[i] - HEADS[p])
    return P, Wr

def make_clip(name, file, t0, t1, loop=False, fps=30, inplace=True, search=None, yaw_fix=True, ground=True, mirror=False):
    bvh = BVH(f'{CMU}/{file}')
    rate = round(1 / bvh.dt)
    step = max(1, round(rate / fps))
    f0, f1 = int(t0 * rate), min(bvh.nf - 1, int(t1 * rate))
    if loop and search:
        # cari siklus: frame i (sekitar f0) dan j (panjang search) dengan pose paling mirip
        lo, hi = search
        rel = bvh.pos - bvh.pos[:, bvh.idx['Hips']][:, None]
        yaw = facing_yaw(bvh.rot[bvh.idx['Hips']])
        best = (1e9, f0, f1)
        for i in range(f0, f1, 2):
            ci, si = math.cos(-yaw[i]), math.sin(-yaw[i])
            Ri = np.array([[ci, 0, si], [0, 1, 0], [-si, 0, ci]])
            A = rel[i] @ Ri.T
            for j in range(i + int(lo * rate), min(bvh.nf - 1, i + int(hi * rate)), 1):
                cj, sj = math.cos(-yaw[j]), math.sin(-yaw[j])
                Rj = np.array([[cj, 0, sj], [0, 1, 0], [-sj, 0, cj]])
                Bm = rel[j] @ Rj.T
                d = np.sum((A - Bm) ** 2)
                if d < best[0]: best = (d, i, j)
        _, f0, f1 = best
        print(f'  {name}: siklus {f0}->{f1} ({(f1 - f0) / rate:.2f}s) err {best[0]:.2f}')
        step = max(1, round((f1 - f0) / round((f1 - f0) / rate * fps)))
        # sesuaikan supaya f1 jatuh tepat di frame sampel
        n = round((f1 - f0) / (rate / fps))
        frames = np.linspace(f0, f1, n + 1)
    else:
        frames = np.arange(f0, f1 + 1, step).astype(float)
    # interpolasi frame pecahan → ambil terdekat (cukup halus pada 120fps)
    fr = np.round(frames).astype(int)
    _, W, hips = retarget(bvh, fr[0], fr[-1], 1)
    sel = fr - fr[0]
    W = {b: W[b][sel] for b in W}; hips = hips[sel]
    # luruskan arah hadap → +Z
    yaw = facing_yaw(W['root'])
    if yaw_fix:
        if loop:
            yref = np.unwrap(yaw)
            drift = yref[-1] - yref[0]
            base = yref[0]
            corr = -(base + drift * np.linspace(0, 1, len(yaw)))
            # rata-rata hadap sepanjang klip tetap ke depan
            corr -= np.mean(np.unwrap(yaw) + corr) - 0
        else:
            corr = np.full(len(yaw), -np.mean(np.unwrap(yaw[: max(3, len(yaw) // 3)])))
        Ry = R.from_rotvec(np.stack([np.zeros_like(corr), corr, np.zeros_like(corr)], 1))
        W = {b: Ry * W[b] for b in W}
        h0 = hips[0].copy()
        hips = Ry.apply(hips - h0) + h0
    L = local_from_world(W)
    dur = (len(hips) - 1) / fps
    speed = float(np.linalg.norm(hips[-1, [0, 2]] - hips[0, [0, 2]]) / dur) if dur > 0 else 0.0
    peak = float(np.argmax(hips[:, 1]) / fps)
    # translasi akar
    rootT = np.zeros((len(hips), 3))
    if inplace:
        rootT[:, 0] = HEADS[0][0]; rootT[:, 2] = HEADS[0][2]
        if not loop:
            # sisakan sedikit gerak horizontal relatif awal (biar tendangan punya ayunan badan)
            d = hips[:, [0, 2]] - hips[0, [0, 2]]
            d -= np.linspace(0, 1, len(d))[:, None] * d[-1]
            rootT[:, 0] += d[:, 0] * 0.5; rootT[:, 2] += d[:, 1] * 0.5
    else:
        rootT = hips - hips[0] + HEADS[0]
    rootT[:, 1] = hips[:, 1]
    # tanah: atur tinggi supaya kaki menapak (min tinggi pergelangan kaki = rest)
    P, _ = game_fk(L, rootT)
    ank = np.minimum(P[:, BI['foot.L'], 1], P[:, BI['foot.R'], 1])
    rest_ank = HEADS[BI['foot.L']][1]
    if ground:
        rootT[:, 1] += rest_ank - np.percentile(ank, 3 if loop else 1)
    else:
        rootT[:, 1] += rest_ank - ank[0]
    Q = {b: L[b].as_quat() for b in BONES}  # x y z w
    for b in BONES:  # kontinuitas tanda kuaternion
        q = Q[b]
        for k in range(1, len(q)):
            if np.dot(q[k], q[k - 1]) < 0: q[k] = -q[k]
    if loop:
        # rapatkan sambungan: frame terakhir == frame pertama
        n = len(rootT) - 1
        for b in BONES:
            q = R.from_quat(Q[b])
            diff = q[0] * q[n].inv()
            rv = diff.as_rotvec()
            corr = R.from_rotvec(rv[None] * (np.arange(n + 1) / n)[:, None])
            Q[b] = (corr * q).as_quat()
            for k in range(1, len(Q[b])):
                if np.dot(Q[b][k], Q[b][k - 1]) < 0: Q[b][k] = -Q[b][k]
        rootT[:, 1] += (rootT[0, 1] - rootT[-1, 1]) * (np.arange(n + 1) / n)
        # samakan fase: frame 0 = kaki kiri paling depan (supaya blend jalan/lari sinkron)
        Pf, _ = game_fk({b: R.from_quat(Q[b]) for b in BONES}, rootT)
        k = int(np.argmax(Pf[:-1, BI['foot.L'], 2] - Pf[:-1, 0, 2]))
        roll = lambda A: np.concatenate([np.roll(A[:-1], -k, axis=0), np.roll(A[:-1], -k, axis=0)[:1]], 0)
        Q = {b: roll(Q[b]) for b in BONES}; rootT = roll(rootT)
        for b in BONES:
            for kk in range(1, len(Q[b])):
                if np.dot(Q[b][kk], Q[b][kk - 1]) < 0: Q[b][kk] = -Q[b][kk]
    if mirror:
        swap = lambda b: b[:-1] + ('R' if b.endswith('L') else 'L') if b[-2:] in ('.L', '.R') else b
        Q = {b: Q[swap(b)] * np.array([1, -1, -1, 1]) for b in BONES}
        rootT[:, 0] = 2 * HEADS[0][0] - rootT[:, 0]
    times = np.arange(len(rootT)) / fps
    return dict(name=name, speed=speed, peak=peak, times=times.astype(np.float32), rot={b: Q[b].astype(np.float32) for b in BONES}, root=rootT.astype(np.float32))

def kick_window(file, before=0.9, after=0.8):
    bvh = BVH(f'{CMU}/{file}')
    rate = round(1 / bvh.dt)
    sp = lambda f: (np.linalg.norm(np.diff(bvh.pos[:, bvh.idx[f]], axis=0), axis=1) * rate)[rate // 2:].max()
    foot = 'RightFoot' if sp('RightFoot') >= sp('LeftFoot') else 'LeftFoot'
    p = bvh.pos[:, bvh.idx[foot]]
    v = np.linalg.norm(np.diff(p, axis=0), axis=1) * rate
    k = int(np.argmax(v[rate // 2:])) + rate // 2
    other = bvh.pos[:, bvh.idx['LeftFoot' if foot == 'RightFoot' else 'RightFoot']]
    vo = np.linalg.norm(np.diff(other, axis=0), axis=1) * rate
    print(f'  {file}: puncak {foot} t={k / rate:.2f}s v={v[k]:.1f} (kaki lain max {vo.max():.1f})')
    return max(0, k / rate - before), k / rate + after, before, foot == 'LeftFoot'

CLIPS = []
print('klip:')
CLIPS.append(make_clip('gkidle', 'data/140/140_06.bvh', 1.0, 9.0, loop=True, search=(2.0, 4.0)))
CLIPS.append(make_clip('walk', 'data/016/16_15.bvh', 0.3, 2.5, loop=True, search=(0.9, 1.3)))
CLIPS.append(make_clip('jog', 'data/035/35_17.bvh', 0.4, 1.8, loop=True, search=(0.6, 0.85)))
CLIPS.append(make_clip('run', 'data/009/09_01.bvh', 0.1, 1.2, loop=True, search=(0.55, 0.8)))
CLIPS.append(make_clip('sprint', 'data/078/78_06.bvh', 0.0, 0.9, loop=True, search=(0.45, 0.75)))
CLIPS.append(make_clip('side', 'data/078/78_29.bvh', 0.0, 1.42, loop=False, ground=True))
CLIPS.append(make_clip('idle', 'data/137/137_41.bvh', 0.5, 6.0, loop=True, search=(1.5, 3.0)))
for nm, f in [('kick', 'data/010/10_01.bvh'), ('pass', 'data/010/10_05.bvh'), ('kick2', 'data/011/11_01.bvh')]:
    a, b, hit, mir = kick_window(f)
    c = make_clip(nm, f, a, b, fps=60, mirror=mir)
    c['hit'] = hit
    CLIPS.append(c)
CLIPS.append(make_clip('jump', 'data/013/13_39.bvh', 0.3, 2.3, fps=30, ground=False))
CLIPS.append(make_clip('celebrate', 'data/118/118_01.bvh', 0.0, 3.0, fps=30, ground=False))
CLIPS.append(make_clip('stumble', 'data/022/22_12.bvh', 0.5, 3.5, fps=30, ground=False))

CLIPS.append(make_clip('wave', 'data/141/141_16.bvh', 0.0, 2.45, fps=30, ground=True))
CLIPS.append(make_clip('highfive', 'data/141/141_22.bvh', 0.0, 1.6, fps=30, ground=True))

def variant(src, name, over, root_dy=0.0, t0=None, t1=None):
    """turunan klip: rotasi tambahan (lokal) per tulang; over[b] = fungsi(u 0..1) -> (x,y,z) radian"""
    c = next(k for k in CLIPS if k['name'] == src)
    n = len(c['times'])
    i0 = 0 if t0 is None else int(t0 * 30); i1 = n if t1 is None else min(n, int(t1 * 30))
    sl = slice(i0, i1)
    rot = {b: c['rot'][b][sl].copy() for b in BONES}
    u = np.linspace(0, 1, i1 - i0)
    for b, f in over.items():
        e = np.array([f(x) for x in u])
        q = (R.from_quat(rot[b]) * R.from_euler('xyz', e)).as_quat()
        for k in range(1, len(q)):
            if np.dot(q[k], q[k - 1]) < 0: q[k] = -q[k]
        rot[b] = q.astype(np.float32)
    root = c['root'][sl].copy(); root[:, 1] += root_dy
    times = (np.arange(i1 - i0) / 30).astype(np.float32)
    d = dict(name=name, speed=c['speed'], peak=c['peak'] - i0 / 30, times=times, rot=rot, root=root)
    CLIPS.append(d)
    return d

# dribel: badan condong, kepala menunduk ke bola, lengan lebih lebar untuk keseimbangan
DRIB = {'spine04': lambda u: (0.16, 0, 0), 'spine02': lambda u: (0.12, 0, 0), 'neck01': lambda u: (0.22, 0, 0), 'head': lambda u: (0.18, 0, 0),
        'upperarm01.L': lambda u: (0, 0, 0.22), 'upperarm01.R': lambda u: (0, 0, -0.22),
        'upperleg01.L': lambda u: (-0.06, 0, 0), 'upperleg01.R': lambda u: (-0.06, 0, 0),
        'lowerleg01.L': lambda u: (0.12, 0, 0), 'lowerleg01.R': lambda u: (0.12, 0, 0)}
variant('jog', 'dribble', DRIB, root_dy=-0.03)
variant('run', 'dribblefast', {k: (lambda f: (lambda u: tuple(0.8 * x for x in f(u))))(f) for k, f in DRIB.items()}, root_dy=-0.025)
# sundulan: lompat + sentakan leher/badan ke depan di puncak
jp = next(k for k in CLIPS if k['name'] == 'jump')['peak']
def flick(a, c=0.5, w=0.12):
    return lambda u: (a * (-0.6 * np.exp(-((u - c + 0.12) / w) ** 2) + np.exp(-((u - c) / (w * 0.7)) ** 2)), 0, 0)
variant('jump', 'header', {'neck01': flick(0.55), 'head': flick(0.45), 'spine02': flick(0.35), 'spine04': flick(0.2),
                           'upperarm01.L': lambda u: (0, 0, 0.6 * np.sin(np.pi * u)), 'upperarm01.R': lambda u: (0, 0, -0.6 * np.sin(np.pi * u))},
        t0=max(0, jp - 0.75), t1=jp + 0.65)

# ------------------------------------------------------------------ GLB writer
class GLTF:
    def __init__(self):
        self.j = dict(asset=dict(version='2.0', generator='GBL27 tools by OSCAR'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[],
                      accessors=[], bufferViews=[], buffers=[], skins=[], animations=[], images=[], textures=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)])
        self.bin = bytearray()
    def view(self, data, target=None):
        while len(self.bin) % 4: self.bin.append(0)
        off = len(self.bin); self.bin += data
        v = dict(buffer=0, byteOffset=off, byteLength=len(data))
        if target: v['target'] = target
        self.j['bufferViews'].append(v); return len(self.j['bufferViews']) - 1
    def acc(self, arr, typ, target=None, minmax=False, normalized=False):
        arr = np.ascontiguousarray(arr)
        ct = {np.dtype('float32'): 5126, np.dtype('uint16'): 5123, np.dtype('uint32'): 5125, np.dtype('uint8'): 5121}[arr.dtype]
        n = arr.shape[0]
        a = dict(bufferView=self.view(arr.tobytes(), target), componentType=ct, count=n, type=typ)
        if normalized: a['normalized'] = True
        if minmax:
            flat = arr.reshape(n, -1)
            a['min'] = flat.min(0).tolist(); a['max'] = flat.max(0).tolist()
        self.j['accessors'].append(a); return len(self.j['accessors']) - 1
    def image(self, path, mime='image/png'):
        bv = self.view(open(path, 'rb').read())
        self.j['images'].append(dict(bufferView=bv, mimeType=mime))
        self.j['textures'].append(dict(source=len(self.j['images']) - 1, sampler=0))
        return len(self.j['textures']) - 1
    def write(self, path):
        while len(self.bin) % 4: self.bin.append(0)
        self.j['buffers'] = [dict(byteLength=len(self.bin))]
        js = json.dumps(self.j, separators=(',', ':')).encode()
        while len(js) % 4: js += b' '
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.bin)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(self.bin), 0x004E4942)); f.write(self.bin)

def vnormals(P, I):
    n = np.zeros_like(P, dtype=np.float64)
    a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3): np.add.at(n, I[:, k], fn)
    # samakan normal untuk posisi yang sama (jahitan UV)
    key = np.round(P * 1e4).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    acc = np.zeros((inv.max() + 1, 3)); np.add.at(acc, inv.ravel(), n)
    n = acc[inv.ravel()]
    l = np.linalg.norm(n, axis=1, keepdims=True); l[l == 0] = 1
    return (n / l).astype(np.float32)

g = GLTF()
# kerangka: node per tulang, rotasi rest = identitas
bone_nodes = []
for i, b in enumerate(BONES):
    t = HEADS[i] - (HEADS[PAR[i]] if PAR[i] >= 0 else 0)
    g.j['nodes'].append(dict(name=b, translation=[float(x) for x in t]))
    bone_nodes.append(len(g.j['nodes']) - 1)
for i, b in enumerate(BONES):
    kids = [bone_nodes[k] for k in range(len(BONES)) if PAR[k] == i]
    if kids: g.j['nodes'][bone_nodes[i]]['children'] = kids
ibm = np.zeros((len(BONES), 16), np.float32)
for i in range(len(BONES)):
    m = np.eye(4); m[:3, 3] = -HEADS[i]
    ibm[i] = m.T.reshape(-1)
g.j['skins'].append(dict(joints=bone_nodes, inverseBindMatrices=g.acc(ibm, 'MAT4'), skeleton=bone_nodes[0]))

tex = {k: g.image(f'{OUT}/{f}') for k, f in [('mask', 'skin_mask.png'), ('skinN', 'skin_normal.png'), ('hair', 'hair.png'), ('fabricN', 'fabric_normal.png'), ('eye', 'eye.png')]}
def material(name, **kw):
    m = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=kw.pop('rough', 0.7)))
    if 'color' in kw: m['pbrMetallicRoughness']['baseColorTexture'] = dict(index=tex[kw.pop('color')])
    if 'normal' in kw: m['normalTexture'] = dict(index=tex[kw.pop('normal')], scale=kw.pop('nscale', 1.0))
    m.update(kw)
    g.j['materials'].append(m); return len(g.j['materials']) - 1
MAT = {
    'body': material('skin', color='mask', normal='skinN', nscale=0.35, rough=0.55),
    'shirt': material('shirt', normal='fabricN', nscale=0.4, rough=0.8),
    'sleeves': material('sleeves', normal='fabricN', nscale=0.4, rough=0.8),
    'shorts': material('shorts', normal='fabricN', nscale=0.4, rough=0.8),
    'socks': material('socks', normal='fabricN', nscale=0.6, rough=0.9),
    'boots': material('boots', rough=0.35),
    'eyes': material('eyes', color='eye', rough=0.1),
    'hair': material('hair', color='hair', rough=0.6),
}
MORPH = [str(m) for m in M['morph_names']]
parts = ['body', 'shirt', 'sleeves', 'shorts', 'socks', 'boots', 'eyes'] + [k[:-5] for k in M.files if k.startswith('hair_') and k.endswith('__pos')]
root_children = [bone_nodes[0]]
for p in parts:
    P = M[f'{p}__pos'].astype(np.float32); I = M[f'{p}__idx'].astype(np.uint32)
    N = vnormals(P, I)
    attrs = dict(POSITION=g.acc(P, 'VEC3', 34962, minmax=True), NORMAL=g.acc(N, 'VEC3', 34962),
                 TEXCOORD_0=g.acc(M[f'{p}__uv'].astype(np.float32), 'VEC2', 34962),
                 JOINTS_0=g.acc(M[f'{p}__joints'].astype(np.uint8), 'VEC4', 34962), WEIGHTS_0=g.acc(M[f'{p}__weights'].astype(np.float32), 'VEC4', 34962))
    targets = []
    for m in MORPH:
        d = M[f'{p}__m_{m}'].astype(np.float32)
        targets.append(dict(POSITION=g.acc(d, 'VEC3', 34962, minmax=True)))
    idx_arr = I.astype(np.uint16) if P.shape[0] < 65535 else I
    prim = dict(attributes=attrs, indices=g.acc(idx_arr.reshape(-1), 'SCALAR', 34963), material=MAT['hair' if p.startswith('hair') else p], targets=targets)
    g.j['meshes'].append(dict(name=p, primitives=[prim], weights=[0.0] * len(MORPH), extras=dict(targetNames=MORPH)))
    g.j['nodes'].append(dict(name=p, mesh=len(g.j['meshes']) - 1, skin=0))
    root_children.append(len(g.j['nodes']) - 1)
g.j['nodes'].append(dict(name='Player', children=root_children))
g.j['scenes'][0]['nodes'] = [len(g.j['nodes']) - 1]
# penonton low-poly (scene kedua)
FP = M['fan__pos'].astype(np.float32); FI = M['fan__idx'].astype(np.uint16)
fan_prim = dict(attributes=dict(POSITION=g.acc(FP, 'VEC3', 34962, minmax=True), NORMAL=g.acc(vnormals(FP, FI.astype(np.int64)), 'VEC3', 34962),
                                _PART=g.acc(M['fan__part'].astype(np.float32), 'SCALAR', 34962), _ARM=g.acc(M['fan__arm'].astype(np.float32), 'SCALAR', 34962)),
                indices=g.acc(FI.reshape(-1), 'SCALAR', 34963))
g.j['meshes'].append(dict(name='fan', primitives=[fan_prim]))
g.j['nodes'].append(dict(name='fan', mesh=len(g.j['meshes']) - 1))
g.j['scenes'].append(dict(nodes=[len(g.j['nodes']) - 1]))

for c in CLIPS:
    tacc = g.acc(c['times'], 'SCALAR', minmax=True)
    samplers, channels = [], []
    for i, b in enumerate(BONES):
        samplers.append(dict(input=tacc, output=g.acc(c['rot'][b], 'VEC4'), interpolation='LINEAR'))
        channels.append(dict(sampler=len(samplers) - 1, target=dict(node=bone_nodes[i], path='rotation')))
    samplers.append(dict(input=tacc, output=g.acc(c['root'], 'VEC3'), interpolation='LINEAR'))
    channels.append(dict(sampler=len(samplers) - 1, target=dict(node=bone_nodes[0], path='translation')))
    anim = dict(name=c['name'], samplers=samplers, channels=channels, extras=dict(speed=c['speed'], peak=c['peak']))
    if 'hit' in c: anim['extras']['hit'] = c['hit']
    g.j['animations'].append(anim)
    print(f'  anim {c["name"]:10s} {len(c["times"])} frame, {c["times"][-1]:.2f}s speed {c["speed"]:.2f} peak {c["peak"]:.2f}')
g.write(GLB)
import os
print('GLB', GLB, os.path.getsize(GLB) // 1024, 'KB')
