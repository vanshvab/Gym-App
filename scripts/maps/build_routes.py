#!/usr/bin/env python3
"""Real, marked routes with their line, length, climb and heights, ready for the phone.

    python3 scripts/maps/build_routes.py --out DIR --dem CACHE [--bbox W,S,E,N]
        --osm relations.jsonl --segments DIR/segment.parquet,…     OpenStreetMap (osm_relations.py + overture_extract.py)
        --kv kv.jsonl                                              Kartverket (kartverket_routes.py)
        --geonames NO.zip,alternatenames/NO.zip                    which places have a Wikipedia article

Writes DIR/<src>/<cell>.json, one file per source and square of 1° by 0.5° (named by its south-west corner,
so the phone asks for a square and never says where in it the person stands), and DIR/names.json for the search.
The two sources stay in files of their own: the OpenStreetMap ones are offered under ODbL, Kartverket's under CC BY 4.0.

What is NOT made up here:
  name, network, official grade   as the source wrote them; a route with no name is left out
  the line                        the source's own ways, put end to end; a route that branches or has a hole over HOLE is
                                  left out (the counts are printed); a smaller hole is closed with a straight line
  the same name twice             a path kept as several numbers is joined where the pieces touch; what is left with one
                                  name also carries the nearest place (GeoNames)
  heights                         read from the terrain model every 25 m; climb counted from CLIMB_M up. In a tunnel, on a bridge
                                  and on a ferry a straight line between its two ends (stretches.py)
  length                          without the ferries, which are kept apart as `boat`: [[from km, to km]] along the line
  a loop                          its ends meet, or OpenStreetMap says roundtrip=yes
  fame                            the route passes a mountain, cliff, waterfall or lake that has a Wikipedia article
                                  (GeoNames). It is said on the screen in those words. Nobody's rating, no visitor numbers.
Needs: pip install numpy shapely pyarrow pillow.
"""
import argparse, collections, heapq, json, math, os, re, sys, zipfile
import numpy as np, shapely
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dem import Dem
from stretches import km, marked, parts, level, boats, is_loop

STEP = 25            # metres between two readings of the terrain
CLIMB_M = 10         # metres up before it counts as climb: the terrain model wavers by a few metres along a slope
GAP = 60             # metres two pieces may stand apart and still be one line (a square, a bridge, a road crossed)
HOLE = 200           # the same between two loose ends (one short way redrawn since), HOLES of the length in all at most
HOLES = .02
WHOLE = .9           # the share of a branching route its longest line must hold to stand for it
LOWER = 50           # metres one end stands lower than the other: the route then begins at the lower end, unless its source
                     # gives an order (OpenStreetMap) and the high end is not the top itself (Romsdalseggen starts high)
NEAR = 200           # metres from a named place that still count as passing it
MIN_KM, MAX_KM = 1, 400
KIND = {'hiking': 'hike', 'foot': 'hike', 'walking': 'hike', 'running': 'run', 'fitness_trail': 'run', 'bicycle': 'bike', 'mtb': 'bike'}
LEVEL = {'i': 4, 'n': 3, 'r': 2, 'l': 1}
KVGRADE = {'G': 'green', 'B': 'blue', 'R': 'red', 'S': 'black'}
EASY = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'pedestrian', 'track', 'cycleway', 'footway'}


def length(c): return sum(km(a, b) for a, b in zip(c, c[1:]))


def one_line(pieces):
    """The pieces of a route as ONE walk, or None. [(coords)] → [coords], share of the whole it holds"""
    seen, ps = set(), []
    for c in pieces:
        k = (tuple(c[0]), tuple(c[-1]), len(c)); r = (k[1], k[0], k[2])
        if len(c) > 1 and k not in seen and r not in seen: seen.add(k); ps.append(c)
    if not ps: return None, 0
    node = {}; at = []                                         # ends that stand within GAP are one node
    grid = collections.defaultdict(list)
    def nid(p):
        gx, gy = int(p[0] / .0012), int(p[1] / .0006); best = None
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for n in grid[gx + i, gy + j]:
                    d = km(at[n], p) * 1000
                    if d < 3 and (best is None or d < best[0]): best = (d, n)
        if best: return best[1]
        at.append(p); grid[gx, gy].append(len(at) - 1); return len(at) - 1
    edges = [(nid(c[0]), nid(c[-1]), length(c), c) for c in ps]
    # bridges over small holes between loose ends
    deg = collections.Counter(n for e in edges for n in e[:2]); par = list(range(len(at)))
    def top(n):
        while par[n] != n: par[n] = par[par[n]]; n = par[n]
        return n
    for e in edges: par[top(e[0])] = top(e[1])
    comps = collections.defaultdict(list)
    for n in range(len(at)): comps[top(n)].append(n)
    if len(comps) > 1:
        if len(comps) > 60: return None, 0
        cand = []; left = HOLES * sum(e[2] for e in edges)
        loose = [(n, c) for c, ns in comps.items() for n in ns]
        for i, (a, ca) in enumerate(loose):
            for b, cb in loose[i + 1:]:
                if ca != cb and abs(at[a][1] - at[b][1]) < .002:
                    d = km(at[a], at[b]) * 1000
                    loose2 = deg[a] == 1 and deg[b] == 1
                    if d <= (HOLE if loose2 else GAP): cand.append((d - (30 if loose2 else 0), a, b))
        for d, a, b in sorted(cand):
            if top(a) != top(b) and d <= GAP or top(a) != top(b) and (left := left - d / 1000) >= 0: par[top(a)] = top(b); edges.append((a, b, km(at[a], at[b]), [at[a], at[b]]))
    whole = sum(e[2] for e in edges)
    parts = collections.defaultdict(float)
    for e in edges: parts[top(e[0])] += e[2]
    main = max(parts, key=parts.get)
    if parts[main] < WHOLE * whole: return None, parts[main] / whole
    edges = [e for e in edges if top(e[0]) == main]
    adj = collections.defaultdict(list)
    for i, e in enumerate(edges): adj[e[0]].append((e[1], i)); adj[e[1]].append((e[0], i))
    odd = [n for n in adj if len(adj[n]) % 2]
    def put(ids):
        out = []
        for n, i in ids:
            e = edges[i]; c = e[3] if e[0] == n and (e[0] != e[1] or not out or km(out[-1], e[3][0]) <= km(out[-1], e[3][-1])) else e[3][::-1]
            out += [tuple(p) for p in (c[1:] if out else c)]
        return out
    if len(odd) <= 2:                                          # one stroke of the pen draws all of it
        start = odd[0] if odd else edges[0][0]; used = set(); it = {n: 0 for n in adj}
        st, walk = [(start, None, None)], []
        while st:
            n, frm, ei = st[-1]
            while it[n] < len(adj[n]) and adj[n][it[n]][1] in used: it[n] += 1
            if it[n] == len(adj[n]): walk.append(st.pop())
            else: m, i = adj[n][it[n]]; used.add(i); st.append((m, n, i))
        walk = [(w[1], w[2]) for w in walk[::-1] if w[2] is not None]
        return put(walk), 1
    ends = [n for n in odd if len(adj[n]) == 1] or odd         # the longest way through, end to end
    if len(ends) > 40: return None, 0
    best = (0, None)
    for s in ends:
        dist, prev, q = {s: 0}, {}, [(0, s)]
        while q:
            d, n = heapq.heappop(q)
            if d > dist[n]: continue
            for m, i in adj[n]:
                if d + edges[i][2] < dist.get(m, 1e9): dist[m] = d + edges[i][2]; prev[m] = (n, i); heapq.heappush(q, (dist[m], m))
        for t in ends:
            if dist.get(t, 0) > best[0]:
                w, n = [], t
                while n != s: w.append(prev[n]); n = prev[n][0]
                best = (dist[t], w[::-1])
    share = best[0] / whole
    return (put(best[1]) if best[1] and share >= WHOLE else None), share


def even(c, step):
    """points every `step` metres along the line, both ends kept"""
    d = [0]
    for a, b in zip(c, c[1:]): d.append(d[-1] + km(a, b) * 1000)
    n = max(2, round(d[-1] / step) + 1); s = np.linspace(0, d[-1], n)
    return np.column_stack([np.interp(s, d, [p[0] for p in c]), np.interp(s, d, [p[1] for p in c])])


def spot(c, m):
    """the point m metres along the line"""
    d = [0]
    for a, b in zip(c, c[1:]): d.append(d[-1] + km(a, b) * 1000)
    return np.interp(m, d, [p[0] for p in c]), np.interp(m, d, [p[1] for p in c])


def ground(c, dem, spans, step):
    """heights every `step` metres, level through tunnels, bridges and ferries"""
    p = even(c, step); h = [dem.at(*q) for q in p]; L = length(c) * 1000
    return np.array(level(np.linspace(0, L, len(h)), h, spans, lambda m: dem.at(*spot(c, m)), L))


def heights(c, dem, spans=()):
    h = ground(c, dem, spans, STEP)
    h = np.convolve(np.pad(h, 2, mode='edge'), np.ones(5) / 5, 'valid') if len(h) > 5 else h
    # a climb is closed when the way turns down by CLIMB_M, so its last metres are not lost
    def turn(v):
        up = 0; lo = hi = v[0]; rising = None
        for x in v:
            if rising is not False and x > hi: hi = x
            if rising is not True and x < lo: lo = x
            if rising is not True and x - lo >= CLIMB_M: rising = True; hi = x
            elif rising is not False and hi - x >= CLIMB_M:
                if rising: up += hi - lo
                rising = False; lo = x
        return round(up + (hi - lo if rising else 0))
    n = min(160, len(h)); prof = np.interp(np.linspace(0, len(h) - 1, n), np.arange(len(h)), h)
    return turn(h), turn(-h), round(h.max()), round(h.min()), [int(round(v)) for v in prof]


def shape(c, n=24):
    """the line as a small picture for the search's row: n points in a square of 0…99, north up, xxyyxxyy…"""
    f = math.cos(math.radians(c[0][1])); q = even(c, length(c) * 1000 / (n - 1)); x, y = q[:, 0] * f, -q[:, 1]
    k = 99 / (max(np.ptp(x), np.ptp(y)) or 1); x, y = (x - (x.min() + x.max()) / 2) * k + 49.5, (y - (y.min() + y.max()) / 2) * k + 49.5
    return ''.join('%02d%02d' % (min(99, max(0, round(a))), min(99, max(0, round(b)))) for a, b in zip(x, y))


def pack(c):
    """every point of the source line, as whole steps of 0.00001° (0.6 m at most): [lat, lon, dlat, dlon, …].
    Not thinned: a person follows this line in the mountains, and is told how far from it they are."""
    q = [(round(y * 1e5), round(x * 1e5)) for x, y in c]; out = list(q[0])
    for a, b in zip(q, q[1:]):
        if a != b: out += [b[0] - a[0], b[1] - a[1]]
    return out


class Fame:
    """places with an article of their own: mountains, cliffs, falls, lakes, parks"""
    def __init__(self, files, langs=None):
        self.grid, self.called = collections.defaultdict(list), []; self.towns = collections.defaultdict(list)
        if not files: return
        links, words = set(), collections.defaultdict(set)
        with zipfile.ZipFile(files[1]) as z, z.open([n for n in z.namelist() if 'readme' not in n.lower()][0]) as f:
            for l in f:
                c = l.decode().rstrip('\n').split('\t')
                if c[2] == 'link' and 'wikipedia.org' in c[3]: links.add(c[1])
                elif len(c[2]) in (2, 3): words[c[1]].add(c[2])
        with zipfile.ZipFile(files[0]) as z, z.open([n for n in z.namelist() if 'readme' not in n.lower()][0]) as f:
            for l in f:
                c = l.decode().rstrip('\n').split('\t')
                if c[6] == 'P': self.towns[int(float(c[5]) / .1), int(float(c[4]) / .05)].append((c[1], (float(c[5]), float(c[4]))))
                if c[0] in links and c[6] in 'TH':
                    p = (float(c[5]), float(c[4])); one = (c[1], p, len(words[c[0]]))
                    if c[7] in ('MT', 'PK', 'HLL', 'CLF', 'VLC', 'FLLS', 'LK', 'GLCR'): self.grid[int(p[0] / .02), int(p[1] / .01)].append(one)
                    self.called.append(one)
    def town(self, p):
        """the nearest named place where people live, within 5 km"""
        c = [(km(p, q), n) for i in (-1, 0, 1) for j in (-1, 0, 1) for n, q in self.towns.get((int(p[0] / .1) + i, int(p[1] / .05) + j), ())]
        return min(c)[1] if c and min(c)[0] <= 5 else None
    def on(self, pts, name):
        """the best known place the way passes; or the river, island… the route is itself named after, within 5 km"""
        x, y = pts[len(pts) // 2]; best = None
        for n, p, w in self.called:
            if abs(p[1] - y) < .1 and len(n) > 4 and re.search(r'(^|\W)' + re.escape(n) + r'(\W|s\b|$)', name) and km((x, y), p) <= 5 and (best is None or w > best[1]): best = (n, w)
        for x, y in pts:
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    for n, p, w in self.grid.get((int(x / .02) + i, int(y / .01) + j), ()):
                        if km((x, y), p) * 1000 <= NEAR and (best is None or w > best[1]): best = (n, w)
        return best


def off_ground(r):
    """[(from, to, kind)] of one segment, in shares of its length"""
    if r['subtype'] == 'water': return [(0, 1, 'boat')]
    return [(*(x['between'] or (0, 1)), k) for x in r['road_flags'] or [] for f, k in (('is_tunnel', 'tunnel'), ('is_bridge', 'bridge')) if f in x['values']]


def osm_ways(files, want):
    """{way: [(class, points)]}, {(point, point): kind} for its parts off the ground, and the points added to mark their ends"""
    out, kind, extra = collections.defaultdict(list), {}, set(); import pyarrow.parquet as pq
    for f in files:
        t = pq.read_table(f, columns=['subtype', 'class', 'subclass', 'road_flags', 'sources', 'geometry']).to_pylist()
        for r in t:
            mine = [(int(m[1]), s['between'] or (0, 1)) for s in r['sources'] for m in [re.match(r'w(\d+)@', s['record_id'] or '')] if m and s['dataset'] == 'OpenStreetMap' and not s['property'] and int(m[1]) in want]
            if not mine: continue
            g = shapely.from_wkb(r['geometry'])
            if g.geom_type != 'LineString' or not g.length: continue
            off = off_ground(r); c, at, new = marked(g.coords, [v for a, b, _ in off for v in (a, b)] + [v for _, b in mine for v in b]); extra |= new
            for a, b, k in off:
                for i in range(at[a], at[b]): kind[c[i], c[i + 1]] = k
            for w, (a, b) in mine:
                if at[b] > at[a]: out[w].append((r['class'], c[at[a]:at[b] + 1]))
    return out, kind, extra


class OffGround:
    """tunnels, bridges and ferries for lines of a source that does not mark them (Kartverket): one belongs to a line that
    follows it, within ASIDE and in its direction, along four fifths of it or more; a path that only crosses does not"""
    ASIDE = 12
    def __init__(self, files, box):
        import pyarrow.parquet as pq; self.g, self.k = [], []; self.f = math.cos(math.radians((box[1] + box[3]) / 2 if box else 62)) * 111195
        for f in files:
            for r in pq.read_table(f, columns=['subtype', 'road_flags', 'geometry']).to_pylist():
                if r['subtype'] == 'rail' or not (off := off_ground(r)): continue
                g = shapely.from_wkb(r['geometry'])
                if g.geom_type != 'LineString' or not g.length: continue
                c, at, _ = marked(g.coords, [v for a, b, _ in off for v in (a, b)])
                for a, b, k in off:
                    if at[b] > at[a]: self.g.append(shapely.LineString(self.flat(c[at[a]:at[b] + 1]))); self.k.append(k)
        self.tree = shapely.STRtree(self.g)
    def flat(self, c): return [(p[0] * self.f, p[1] * 111195) for p in c]
    def on(self, line):
        l = shapely.LineString(self.flat(line)); L = length(line) * 1000; out = []
        for j in self.tree.query(l, predicate='dwithin', distance=self.ASIDE):
            g = self.g[j]; n = max(2, int(g.length // 10) + 1); q = [g.interpolate(i / (n - 1), normalized=True) for i in range(n)]
            if sum(l.distance(p) <= self.ASIDE for p in q) < .8 * n: continue
            s = [l.project(p, normalized=True) * L for p in (q[0], q[-1])]; a, b = min(s), max(s)
            if .8 * g.length <= b - a <= 1.25 * g.length + 5: out.append([a, b, self.k[j]])
        one = []
        for s in sorted(out):                                                  # a tunnel kept as two halves is one
            if one and one[-1][2] == s[2] and s[0] - one[-1][1] <= 5: one[-1][1] = max(one[-1][1], s[1])
            elif not one or s[0] >= one[-1][1] - 1: one.append(s)
        return one


def from_osm(o, count):
    rel = [json.loads(l) for l in open(o.osm)]; box = o.box
    want = {m[1] for r in rel for m in r['m'] if m[0] == 'w'}; ways, kind, extra = osm_ways(o.segments.split(','), want)
    for r in rel:
        t = r['t']; k = next((KIND[x] for x in t['route'].split(';') if x in KIND), None); mem = [m for m in r['m'] if m[0] == 'w']
        if not k or not t.get('name') or not mem: continue
        have = [m for m in mem if m[1] in ways]
        if not have: continue
        if t.get('state') in ('proposed', 'abandoned', 'construction') or t.get('disused') == 'yes': continue
        count['osm: named routes that touch the area'] += 1
        if len(have) < len(mem) * .97: count['osm: left out, part of it lies outside the area'] += 1; continue
        main = [m for m in have if m[2] in ('', 'main', 'forward')] or have
        ps = [(c, p) for m in main for c, p in ways[m[1]]]
        line, share = one_line([p for _, p in ps])
        if not line: count['osm: left out, branches or has a hole'] += 1; continue
        easy = sum(length(p) for c, p in ps if c in EASY) / max(.001, sum(length(p) for _, p in ps))
        net = t.get('network') or ''; lvl = LEVEL.get(net[:1], 0) if re.fullmatch(r'[inrl][wchs]n', net) else 0
        g = {'sac': t['sac_scale']} if t.get('sac_scale') else {'mtb': t['mtb:scale']} if t.get('mtb:scale') else None
        mid = lambda m: (lambda q: q[len(q) // 2])(ways[m[1]][0][1]); at = lambda p: min(range(len(line)), key=lambda i: km(line[i], p))
        a, z = at(mid(main[0])), at(mid(main[-1])); line = line[::-1] if a > z else line      # the way round the relation lists it
        yield {'id': 'osm:%d' % r['id'], 'k': k, 'n': t['name'], 'lvl': lvl, 'easy': round(easy, 2), 'g': g, 'op': t.get('operator'), 'wiki': 1 if t.get('wikipedia') or t.get('wikidata') else None, 'tag': t}, [p for i, p in enumerate(line) if p not in extra or i in (0, len(line) - 1)], parts(line, kind)


def from_kv(o, count):
    by = {}; off = OffGround(o.segments.split(','), o.box) if o.segments else None
    for l in open(o.kv):
        x = json.loads(l)
        if x['k'] == 'AnnenRute': continue
        for r in x['r']:
            n = (r.get('name') or '').strip()
            if not n or n.lower().startswith('ukjent'): continue
            b = by.setdefault((x['k'], n, r.get('no'), r.get('keep')), {'p': [], 'g': collections.Counter(), 'rank': set(), 'keep': r.get('keep')})
            b['p'].append(x['p'])
            if r.get('grade') in KVGRADE: b['g'][r['grade']] += length(x['p'])
            if r.get('rank'): b['rank'].add(r['rank'])
    got = collections.defaultdict(list)
    for (k, n, no, keep), b in by.items():
        x, y = b['p'][0][0]
        if o.box and not (o.box[0] <= x <= o.box[2] and o.box[1] <= y <= o.box[3]): continue
        count['kv: named routes that touch the area'] += 1
        line, share = one_line(b['p'])
        if not line: count['kv: left out, branches or has a hole'] += 1; continue
        tot = sum(b['g'].values()); g = max(b['g'], key=b['g'].get) if tot else None
        got[k, plain(n), keep].append([line, {'id': 'kv:' + re.sub(r'[^A-Za-z0-9_-]', '', no or '') + ':' + format(abs(hash_(n + (keep or ''))) % 0xffffff, 'x'), 'k': 'hike' if k == 'Fotrute' else 'bike', 'n': n,
               'lvl': {'1': 3, '2': 2, '3': 1}.get(min(b['rank']) if b['rank'] else '', 0), 'g': {'no': KVGRADE[g]} if g else None, 'op': keep}])
    for rs in got.values():
        rs.sort(key=lambda r: r[1]['id'])
        while True:                                                            # one path kept as several numbers: joined where they touch
            hit = next(((i, j, l) for i in range(len(rs)) for j in range(i + 1, len(rs)) if rs[i][1]['g'] == rs[j][1]['g'] for l in [join(rs[i][0], rs[j][0])] if l), None)
            if not hit: break
            i, j, l = hit; rs[i][0] = l; rs[i][1]['lvl'] = max(rs[i][1]['lvl'], rs[j][1]['lvl']); del rs[j]; count['kv: joined to the piece it touches'] += 1
        for line, r in rs: yield r, line, off.on(line) if off else []


def plain(n):
    """a name without its spelling: 'Kyststi_Oslo' and 'KyststiOslo' are one"""
    return re.sub(r'[\W_]+', '', n.lower())


def join(a, b):
    """two lines that touch end to end, as one; None when they do not"""
    d, x, y = min(((km(p[-1], q[0]) * 1000, p, q) for p in (a, a[::-1]) for q in (b, b[::-1])), key=lambda t: t[0])
    return list(x) + list(y) if d <= GAP else None


def hash_(s):
    h = 2166136261
    for c in s.encode(): h = (h ^ c) * 16777619 & 0xffffffff
    return h


def main(o):
    o.box = [float(v) for v in o.bbox.split(',')] if o.bbox else None
    dem, fame, count, cells, names = Dem(o.dem, o.z), Fame(o.geonames.split(',') if o.geonames else None), collections.Counter(), {}, []
    check = open(os.path.join(o.out, 'check.jsonl'), 'w') if os.makedirs(o.out, exist_ok=True) is None else None
    seen = set()
    todo = []
    for src, it in (('osm', from_osm(o, count) if o.osm else ()), ('kv', from_kv(o, count) if o.kv else ())):
        for r, line, spans in it:
            L = length(line)
            if not MIN_KM <= L <= MAX_KM: count[src + ': left out, shorter than %d km or longer than %d' % (MIN_KM, MAX_KM)] += 1; continue
            if r['id'] in seen: continue
            seen.add(r['id']); todo.append((src, r, line, L, spans))
    same = collections.defaultdict(list)                                       # one name for several routes: each is told by a place
    for src, r, line, L, _ in todo: same[r['k'], plain(r['n'])].append((r, line))
    for rs in same.values():
        if len(rs) < 2: continue
        for r, line in rs: r['at'] = fame.town(line[len(line) // 2])
        for r, line in rs:
            if sum(q['at'] == r['at'] for q, _ in rs) > 1: r['at2'] = ' – '.join(dict.fromkeys(x for x in (fame.town(line[0]), fame.town(line[-1])) if x))
        for r, _ in rs: r['at'] = r.pop('at2', None) or r['at']
    print(len(todo), 'routes to measure', flush=True)
    todo.sort(key=lambda t: (int(t[2][0][0] * 4), t[2][0][1]))              # neighbours together: the same terrain tiles serve them
    for a in range(0, len(todo), 300):
        part = todo[a:a + 300]; dem.fetch(sorted(set().union(*(dem.tiles_of(even(t[2], 300)) for t in part))))
        for src, r, line, L, spans in part:
            tag = r.pop('tag', None) or {}; g = ground(line, dem, spans, 100)
            e0, e1, high = g[0], g[-1], g.max()
            if e0 - e1 > LOWER and (src == 'kv' or high - e0 < LOWER): line = line[::-1]; spans = [[max(0, L * 1000 - b), L * 1000 - a, k] for a, b, k in spans[::-1]]
            up, down, top, low, prof = heights(line, dem, spans); boat = boats(spans); ride = L - sum(b - a for a, b in boat); f = fame.on(even(line, 60), r['n'])
            if (tag.get('distance') or tag.get('ascent')): check.write(json.dumps({'id': r['id'], 'n': r['n'], 'k': r['k'], 'km': round(L, 2), 'up': up, 'distance': tag.get('distance'), 'ascent': tag.get('ascent')}, ensure_ascii=False) + '\n')
            if ride < MIN_KM: count[src + ': left out, almost all of it is a ferry'] += 1; continue
            if top - low <= 1 and L > 2: count[src + ': left out, lies on the water (a boat)'] += 1; continue
            r.update(km=round(ride, 2), boat=boat or None, up=up, down=down, top=top, low=low, h=prof, p=pack(line), loop=1 if is_loop(km(line[0], line[-1]), L, tag.get('roundtrip')) else None, f=[f[0], f[1]] if f else None)
            r = {k: v for k, v in r.items() if v is not None}
            box = np.array(line); on = {'%d_%d' % (math.floor(x), math.floor(y * 2)) for x, y in even(line, 400)}
            for c in on: cells.setdefault((src, c), []).append(r)
            x, y = line[0]; names.append([r['id'], r['n'], r['k'], '%d_%d' % (math.floor(x), math.floor(y * 2)), r['km'], up, r['lvl'], (f[1] + 1) if f else 0, f[0] if f else '', r.get('easy', 0), round(x, 2), round(y, 2), down, r.get('at') or '', shape(line)])
            count[src + ': kept, ' + r['k']] += 1
        if o.lean:                                                             # a whole country: do not keep the terrain
            for t in list(dem.mem): pass
            import shutil; shutil.rmtree(os.path.join(dem.cache, str(dem.z)), ignore_errors=True); dem.mem.clear()
        print(a + len(part), end=' ', flush=True)
    for (src, c), rs in cells.items():
        os.makedirs(os.path.join(o.out, src), exist_ok=True)
        json.dump({'by': {'osm': '© OpenStreetMap contributors', 'kv': '© Kartverket'}[src], 'lic': {'osm': 'ODbL 1.0', 'kv': 'CC BY 4.0'}[src], 'rows': rs}, open(os.path.join(o.out, src, c + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump({'v': 1, 'rows': names}, open(os.path.join(o.out, 'names.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(sorted({'%s/%s' % k for k in cells}), open(os.path.join(o.out, 'cells.json'), 'w'))
    print(); [print('%7d  %s' % (v, k)) for k, v in sorted(count.items())]


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for k in ('osm', 'segments', 'kv', 'geonames', 'bbox'): a.add_argument('--' + k)
    a.add_argument('--out', required=True); a.add_argument('--dem', required=True); a.add_argument('--z', type=int, default=13); a.add_argument('--lean', action='store_true')
    main(a.parse_args())
