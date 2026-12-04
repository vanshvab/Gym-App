import json, os, re
from patterns import *
combos = json.load(open('combos.json'))
combos.setdefault('stand', ['x'])
out = '/home/claude/gym-app/public/img/fig'; os.makedirs(out, exist_ok=True)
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
print(n, 'files')
js = '/home/claude/gym-app/public/js/data/ex-fig.js'
t = open(js).read()
t = re.sub(r'const FIG_VAR=\{.*?\};', 'const FIG_VAR=' + json.dumps(var, separators=(',', ':')) + ';', t, flags=re.S)
open(js, 'w').write(t)
