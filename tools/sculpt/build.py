"""
The cast's models, built without a window (see art-3d/README.md):

    blender --background --factory-startup --python tools/sculpt/build.py -- ruler vance [--render dir] [--look high|low|far|pose] [--face] [--no-write] [--only head,hair]
"""
import math, os, sys, time, traceback
import bpy, numpy as np
from mathutils import Euler, Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(n, d=None):
    if n not in argv: return d
    i = argv.index(n); v = argv[i + 1]; del argv[i:i + 2]; return v
def flag(n):
    if n in argv: argv.remove(n); return True
    return False
out_dir, look, only = opt('--render'), (opt('--look') or 'high,low').split(','), opt('--only')
face, no_write = flag('--face'), flag('--no-write')
try:
    for f in ('solid', 'parts', 'forms', 'finish', 'cast', 'shot', 'horse'): exec(compile(open(os.path.join(HERE, f + '.py'), encoding='utf8').read(), f + '.py', 'exec'))
    for name in argv:
        t0 = time.time(); make, hi, lo, fa = CAST[name]; F = make()
        if only: F.pieces = [q for q in F.pieces if q['name'] in only.split(',')]
        H = sculpt(F, hi); print('HIGH', name, count(H), '%.0f s' % (time.time() - t0), flush=True)
        done = {'high': H}
        if not no_write or set(look) - {'high'}:
            for kind, n in (('low', lo), ('far', fa)):
                if kind == 'far' and no_write and 'far' not in look: continue
                done[kind] = thin(F, H, n, kind); print(kind.upper(), name, count(done[kind]), '%.0f s' % (time.time() - t0), flush=True)
        if not no_write: write(F, done)
        if out_dir: show(F, done, look, out_dir, face)
except Exception:
    traceback.print_exc(); sys.exit(1)
