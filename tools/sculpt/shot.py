"""Files, and pictures to judge a figure by: from four sides, its face, and in the poses the game puts it in."""
GAME, HIGH = os.path.join(ROOT, 'art-3d', 'game'), os.path.join(ROOT, 'art-3d', 'high')

def to_object(name, hs, move=None):
    P, F_, C, G, N_, n = [], [], [], [], [], 0
    for h in hs:
        Q = h['P'] if move is None else move(h)
        P.append(Q[h['src']]); F_ += (h['F'] + n).tolist(); C.append(h['col']); G += [1.0 if h['q']['mat'] in ('glow', 'lit') else 0.0] * len(h['src']); n += len(h['src'])
        N_.append(h['N'] if move is None else corner_normals(Q[h['src']], h['F'], h['src']))
    P = np.concatenate(P); C = _lin(np.clip(np.concatenate(C), 0, 1)); Nn = np.concatenate(N_)
    me = bpy.data.meshes.new(name); me.from_pydata([(p[0], -p[2], p[1]) for p in P.tolist()], [], F_); me.update()
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.array(G)[:, None]], axis=1).ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices([(q[0], -q[2], q[1]) for q in Nn.tolist()])
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(material()); return ob

def corner_normals(P, F_, src):
    fn = np.cross(P[F_[:, 1]] - P[F_[:, 0]], P[F_[:, 2]] - P[F_[:, 0]]); N = np.zeros((len(P), 3))
    for k in range(3): np.add.at(N, F_[:, k], fn)
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]

def material():
    m = bpy.data.materials.get('paint')
    if m: return m
    m = bpy.data.materials.new('paint'); m.use_nodes = True; m.use_backface_culling = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    out, em, vc, geo, dot, mr = N('ShaderNodeOutputMaterial'), N('ShaderNodeEmission'), N('ShaderNodeVertexColor'), N('ShaderNodeNewGeometry'), N('ShaderNodeVectorMath'), N('ShaderNodeMapRange')
    vc.layer_name = 'Col'; dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = Vector((-0.45, -0.60, 0.66)).normalized()
    for i, v in ((1, -0.7), (2, 0.95), (3, 0.62), (4, 1.22)): mr.inputs[i].default_value = v
    hole = N('ShaderNodeEmission'); hole.inputs[0].default_value = (1, 0, 1, 1); mix_ = N('ShaderNodeMixShader')                              # what is seen from within is a hole: pink
    L(geo.outputs['Normal'], dot.inputs[0]); L(dot.outputs['Value'], mr.inputs[0]); L(mr.outputs[0], em.inputs[1]); L(vc.outputs[0], em.inputs[0])
    L(geo.outputs['Backfacing'], mix_.inputs[0]); L(em.outputs[0], mix_.inputs[1]); L(hole.outputs[0], mix_.inputs[2]); L(mix_.outputs[0], out.inputs[0]); return m

def picture(path, hs_list, views, w, h, scale, centre=0.62, step=1.05, lift=0.10, moves=None):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene; i = 0
    for r, hs in enumerate(hs_list):
        for v in views:
            ob = to_object('v%d' % i, hs, moves[i] if moves else None); ob.location = (i * step, 0, 0); ob.rotation_euler = (0, 0, -v); i += 1
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = scale
    cam.location = ((i - 1) * step / 2, -8 * math.cos(lift), centre + 8 * math.sin(lift)); cam.rotation_euler = (math.radians(90) - lift, 0, 0)
    sc.render.resolution_x, sc.render.resolution_y = w, h
    wo = sc.world or bpy.data.worlds.new('w'); sc.world = wo; wo.use_nodes = True; next(n for n in wo.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (0.42, 0.40, 0.40, 1)
    sc.view_settings.view_transform = 'Standard'; sc.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True); print('RENDERED', path, flush=True)

# ─── Poses: the rig's bones turned, the corners carried by their weights ────

def Rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def Ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def about(axis, a):
    k = np.array(axis, float); k /= np.linalg.norm(k); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
def skeleton(turn, lift=(0, 0, 0)):
    M = {}
    for b in BONES:
        R = turn.get(b, np.eye(3)); par = PARENT.get(b); o = PIVOT[b]
        if par is None: M[b] = (R, np.array(lift, float)); continue
        PR, Pt = M[par]; M[b] = (PR @ R, PR @ o + Pt - PR @ R @ o)
    return M
def posed(turn, lift=(0, 0, 0)):
    M = skeleton(turn, lift); A = np.array([M[b][0] for b in BONES]); t = np.array([M[b][1] for b in BONES]); A[0], t[0] = M['handR']
    def move(h):
        if 'W' not in h: W = weights(h); h['Wi'] = np.array([[b for b, _ in w] for w in W]); h['W'] = np.array([[v for _, v in w] for w in W])
        X = np.einsum('vkij,vj->vki', A[h['Wi']], h['P']) + t[h['Wi']]; return (X * h['W'][:, :, None]).sum(1)
    return move
D = {'L': np.array(RIG['armDir'], float), 'R': np.array(RIG['armDir'], float) * (-1, 1, 1)}
def curl(s, a=1.35, b=1.55, th=0.9):
    k = 1 if s == 'L' else -1; return {'fing' + s: Rz(-k * a), 'tip' + s: Rz(-k * b), 'thumb' + s: about(D[s], k * -th * 0.6) @ Rz(-k * th)}
def poses():
    hang = lambda s, k=0.62: {'arm' + s: Rz((-1 if s == 'L' else 1) * k)}
    up = lambda s: {'clav' + s: Rz((1 if s == 'L' else -1) * 0.35), 'arm' + s: Rz((1 if s == 'L' else -1) * 1.55)}
    bend = lambda s, a: {'fore' + s: about(np.cross(D[s], (0, 0, 1)), a)}                                       # towards the front
    rel = {**curl('L', 0.35, 0.45, 0.2), **curl('R', 0.35, 0.45, 0.2)}
    return [
        ('hanging', {**hang('L'), **hang('R'), **rel}, (0, 0, 0)),
        ('raised', {**up('L'), **up('R'), **curl('R')}, (0, 0, 0)),
        ('grip', {**hang('L', 0.3), **hang('R', 0.35), **bend('R', 1.35), **bend('L', 1.92), **curl('R'), **curl('L')}, (0, 0, 0)),
        ('lunge', {**hang('L', 0.2), 'legL': Rx(-1.25), 'shinL': Rx(1.20), 'legR': Rx(0.75), 'shinR': Rx(0.35), 'footR': Rx(-0.35), 'toeR': Rx(-0.6), 'spine': Rx(0.18), 'chest': Rx(0.12) @ Ry(0.35), 'head': Rx(-0.2), **up('R'), **bend('R', 1.0), **curl('R'), 'cape': Rx(0.25), 'cape2': Rx(0.2)}, (0, -0.12, 0)),
        ('sitting', {**hang('L', 0.35), **hang('R', 0.35), **bend('L', 1.1), **bend('R', 1.1), **curl('R'), 'legL': Rx(-1.50), 'shinL': Rx(1.50), 'legR': Rx(-1.50), 'shinR': Rx(1.50), 'cape2': Rx(0.3), 'cape3': Rx(0.5)}, (0, -0.05, 0)),
        ('bent', {'legL': Rx(-1.92), 'shinL': Rx(1.92), 'legR': Rx(0.0), **bend('L', 1.92), **up('R'), 'neck': Rx(0.3), 'head': Ry(0.7), 'chest': Rz(0.2), 'spine': Rz(0.2)}, (0, 0, 0)),
    ]

def show(F, done, look, out, close):
    os.makedirs(out, exist_ok=True); R = math.radians
    for k in look:
        if k == 'pose':
            ps = poses(); mv = [posed(t, l) for _, t, l in ps]
            for tag, v in (('front', 0.55), ('back', math.pi - 0.6)): picture(os.path.join(out, '%s-pose-%s.png' % (F.name, tag)), [done['low']] * len(ps), [v], 2400, 640, 7.3, 0.66, 1.22, 0.12, mv)
            continue
        if k not in done: continue
        if F.name.startswith('horse'): picture(os.path.join(out, '%s-%s.png' % (F.name, k)), [done[k]], [R(90), R(40), R(0), R(145)], 2400, 700, 6.8, 0.68, 1.62, 0.14); continue
        picture(os.path.join(out, '%s-%s.png' % (F.name, k)), [done[k]], [0, R(42), R(90), R(180)], 2000, 760, 4.7, 0.68, 1.17)
        if close: picture(os.path.join(out, '%s-%s-face.png' % (F.name, k)), [[h for h in done[k] if h['q']['space'] != 'weapon']], [0, R(42), R(90)], 1800, 700, 1.80, 1.04, 0.60, 0.06)

def write(F, done):
    os.makedirs(GAME, exist_ok=True); os.makedirs(HIGH, exist_ok=True)
    for kind, tag in (('low', ''), ('far', '-far')):
        if kind in done: json.dump(gather(done[kind]), open(os.path.join(GAME, F.name + tag + '.json'), 'w'), separators=(',', ':'))
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    ob = to_object(F.name, done['high']); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(HIGH, F.name + '.glb'), use_selection=True, export_format='GLB', export_vertex_color='ACTIVE', export_yup=True)
    print('WROTE', F.name, flush=True)
