#!/usr/bin/env python3
"""The roads, cycle paths and trails a phone needs to lay a route by itself (route planning, Ivan 29 Dec: «завчасно
підготувати якийсь маршрут»). Nothing is asked of a server while planning: the phone fetches the squares it needs once.

    python3 scripts/maps/overture_extract.py --bbox W,S,E,N --types segment --out DIR      # needs access_restrictions
    python3 scripts/maps/build_route_graph.py --segments DIR/segment.parquet --out OUT

Writes OUT/route/<lat>_<lon>.json, one per square of SQ_LAT x SQ_LON degrees (south-west corner, two decimals), and
OUT/route/index.json with the squares and the release. A segment belongs to the square its first point is in; an edge
that leaves the square still joins, because the nodes are named by their connector's place, not by the square.

One square: {v, sq, names: [..], n: [lat, lon, lat, lon ...]  (1e-5 degrees, delta from the previous),
             e: [[a, b, kind, surface, name, one, dlat, dlon, ...], ...]}
  a, b      node numbers inside the square; a node shared with another square is written in both, at the same place, and the
            phone joins them by place
  kind      KINDS below (the class of the way); surface 0 paved, 1 unpaved, 2 unknown
  name      index in names, -1 none
  one       0 both ways, 1 only a -> b, 2 only b -> a, for a bicycle
  dlat ...  the points between a and b, delta from a

Left out: motorways, trunk roads (bicycles are mostly banned there), rail, ferries, private ways and those closed to bicycles
and to people on foot. Data: Overture transportation (ODbL, from OpenStreetMap): credit "© OpenStreetMap contributors".
Needs: pip install pyarrow shapely.
"""
import argparse, json, math, os, collections
import pyarrow.parquet as pq, shapely

SQ_LAT, SQ_LON = 0.25, 0.5   # the squares the phone fetches: about 28 x 28 km in southern Norway
KINDS = ['cycleway', 'residential', 'living_street', 'unclassified', 'tertiary', 'secondary', 'primary', 'service', 'track',
         'path', 'footway', 'pedestrian', 'steps', 'bridleway', 'unknown']
SKIP = {'motorway', 'trunk'}
SKIP_SUB = {'driveway', 'parking_aisle', 'drive_through'}   # service ways to a house or a car park lead nowhere
FLAT = 1.5e-5                # degrees a line may move when thinned, about 1.5 m
UNPAVED = {'unpaved', 'gravel', 'dirt', 'grass', 'ground', 'sand', 'compacted', 'fine_gravel', 'pebblestone', 'mud', 'wood'}
PAVED = {'paved', 'asphalt', 'concrete', 'paving_stones', 'sett', 'cobblestone', 'metal'}


def closed(r, mode):
    """Shut for this mode (bicycle or foot) everywhere along it, or private."""
    for a in r['access_restrictions'] or []:
        w = a['when'] or {}; m = w.get('mode') or []
        if w.get('heading') or w.get('during') or w.get('using'): continue
        if a['access_type'] == 'denied' and (not m or mode in m): return True
        if a['access_type'] == 'allowed' and not m and set(w.get('recognized') or ()) & {'as_private', 'as_employee'}: return True
    return False


def oneway(r):
    """0 both ways, 1 forward only, 2 backward only, for a bicycle."""
    for a in r['access_restrictions'] or []:
        w = a['when'] or {}; m = w.get('mode') or []
        if a['access_type'] == 'denied' and w.get('heading') and (not m or 'bicycle' in m or 'vehicle' in m):
            if a.get('between'): continue
            return 1 if w['heading'] == 'backward' else 2
    return 0


def surface(r):
    s = {x['value'] for x in (r['road_surface'] or []) if not x.get('between')}
    if s & UNPAVED: return 1
    if s & PAVED: return 0
    return 1 if r['class'] in ('track', 'path', 'bridleway') else 0 if r['class'] in ('primary', 'secondary', 'tertiary', 'residential') else 2


def cut(line, a, b):
    """The part of a line between two fractions of its length."""
    return shapely.ops.substring(line, a, b, normalized=True)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--segments', required=True); p.add_argument('--out', required=True); p.add_argument('--release', default='')
    p.add_argument('--only', help='a directory of build_addresses.py: keep only the squares that hold addresses (Norway)')
    o = p.parse_args()
    import shapely.ops  # noqa
    only = {f[:-5] for f in os.listdir(o.only) if f[0].isdigit()} if o.only else None
    tmp = os.path.join(o.out, 'route-tmp'); os.makedirs(tmp, exist_ok=True)
    nx, nodes, names, ni, outs = {}, {}, {}, {}, {}
    cols = ['names', 'subtype', 'class', 'subclass', 'road_surface', 'access_restrictions', 'connectors', 'geometry']
    for batch in pq.ParquetFile(o.segments).iter_batches(batch_size=20000, columns=cols):   # a country does not fit in memory at once
        for r in batch.to_pylist():
            if r['subtype'] != 'road' or r['class'] in SKIP or r['subclass'] in SKIP_SUB: continue
            if closed(r, 'bicycle') and closed(r, 'foot'): continue
            line = shapely.from_wkb(r['geometry'])
            if line.geom_type != 'LineString' or line.length == 0: continue
            cons = sorted((c['at'], c['connector_id']) for c in (r['connectors'] or []))
            if len(cons) < 2: continue
            x0, y0 = line.coords[0]
            key = '%.2f_%.2f' % (math.floor(y0 / SQ_LAT) * SQ_LAT, math.floor(x0 / SQ_LON) * SQ_LON)
            if only is not None and key not in only: continue
            if key not in outs:
                outs[key] = open(os.path.join(tmp, key), 'w'); nx[key] = {}; nodes[key] = []; names[key] = []; ni[key] = {}
            nm = (r['names'] or {}).get('primary')
            if nm and nm not in ni[key]: ni[key][nm] = len(names[key]); names[key].append(nm)
            kind = KINDS.index(r['class']) if r['class'] in KINDS else KINDS.index('unknown')
            sf, one = surface(r), oneway(r)
            for (fa, ca), (fb, cb) in zip(cons, cons[1:]):
                if fb <= fa: continue
                pts = [(round(y * 1e5), round(x * 1e5)) for x, y in cut(line, fa, fb).simplify(FLAT).coords]
                ends = []
                for cid, pt in ((ca, pts[0]), (cb, pts[-1])):
                    if cid not in nx[key]: nx[key][cid] = len(nodes[key]); nodes[key].append(pt)
                    ends.append(nx[key][cid])
                mid = []
                for y, x in pts[1:-1]: mid += [y - pts[0][0], x - pts[0][1]]
                outs[key].write(json.dumps([ends[0], ends[1], kind, sf, ni[key].get(nm, -1), one] + mid, separators=(',', ':')) + '\n')
    os.makedirs(os.path.join(o.out, 'route'), exist_ok=True)
    idx = {'v': 1, 'release': o.release, 'sq': [SQ_LAT, SQ_LON], 'kinds': KINDS, 'by': 'osm', 'files': {}}
    for key in sorted(outs):
        outs[key].close()
        flat, py, px = [], 0, 0
        for y, x in nodes[key]: flat += [y - py, x - px]; py, px = y, x
        edges = '[' + ','.join(l.strip() for l in open(os.path.join(tmp, key))) + ']'
        body = '{"v":1,"sq":"%s","names":%s,"n":%s,"e":%s}' % (key, json.dumps(names[key], ensure_ascii=False, separators=(',', ':')),
                                                              json.dumps(flat, separators=(',', ':')), edges)
        open(os.path.join(o.out, 'route', key + '.json'), 'w').write(body)
        os.remove(os.path.join(tmp, key)); idx['files'][key] = len(body)
        del nodes[key], nx[key]
    os.rmdir(tmp)
    json.dump(idx, open(os.path.join(o.out, 'route', 'index.json'), 'w'), separators=(',', ':'))
    print(len(idx['files']), 'squares,', sum(idx['files'].values()) // 1024, 'KB')


if __name__ == '__main__':
    main()
