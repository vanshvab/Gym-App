"""Write every movement figure, both builds of it.

    python3 emit.py            # the male set, into img/fig
    python3 emit.py f          # the female set, into img/fig/f

The male and female sets carry the SAME file names, so the app picks between
them with a directory and nothing else. Run from this directory: combos.json
(pattern -> the equipment variants it is drawn for) sits beside this file.

Afterwards the SVGs are minified, which is how the committed ones were made:

    npx svgo@3 -q --config svgo.config.mjs -f ../../public/img/fig/f -o ../../public/img/fig/f

Only the male run rewrites FIG_VAR in ex-fig.js: both sets share it."""
import json, os, re, sys
import gen
from patterns import *
fem = len(sys.argv) > 1 and sys.argv[1] == 'f'
gen.set_fem(fem)
here = os.path.dirname(os.path.abspath(__file__))
combos = json.load(open(os.path.join(here, 'combos.json')))
combos.setdefault('stand', ['x'])
out = os.path.join(here, '../../public/img/fig', 'f' if fem else '')
out = os.path.normpath(out); os.makedirs(out, exist_ok=True)
EQ = {'x': None}
var = {}
n = 0
for p, vs in sorted(combos.items()):
    order = sorted(set(vs) | {'x'}, key=lambda v: (v != 'x', v))
    var[p] = {}
    seen = {}
    for v in order:
        a, b = build_pair(p, EQ.get(v, v))
        key = a + b
        if key in seen:
            var[p][v] = seen[key]; continue  # same drawing as another variant
        seen[key] = v
        var[p][v] = v
        for i, s in enumerate((a, b)):
            s = re.sub(r'(\d+\.\d)\d+', r'\1', s)
            open('%s/%s-%s-%d.svg' % (out, p, v, i), 'w').write(s); n += 1
print(n, 'files ->', out)
if fem:
    raise SystemExit(0)   # the variant map is the same for both sets
js = os.path.normpath(os.path.join(here, '../../public/js/data/ex-fig.js'))
t = open(js).read()
t = re.sub(r'const FIG_VAR=\{.*?\};', 'const FIG_VAR=' + json.dumps(var, separators=(',', ':')) + ';', t, flags=re.S)
open(js, 'w').write(t)
