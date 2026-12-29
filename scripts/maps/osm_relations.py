#!/usr/bin/env python3
"""Every marked walking, running and cycling route of OpenStreetMap, without the planet.

A route relation is a list of ways with tags (name, network, sac_scale, wikidata…). In the
planet file the relations stand last, so only that end of it is read (about 2 GB of 96),
from OpenStreetMap's own bucket in the AWS open data programme. The lines themselves come
from Overture, whose road segments name the OSM way they were made from (build_routes.py).

    python3 scripts/maps/osm_relations.py --out relations.jsonl            # from the planet
    python3 scripts/maps/osm_relations.py --pbf norway.osm.pbf --out …     # any extract

One JSON object a line: {id, t: tags, m: [[type, ref, role]…]}. Needs: pip install osmium.
(c) OpenStreetMap contributors, ODbL: a file made from this is offered under ODbL.
"""
import argparse, json, os, re, struct, sys, tempfile, urllib.request, zlib
from concurrent.futures import ThreadPoolExecutor

BUCKET = 'https://osm-planet-us-west-2.s3.us-west-2.amazonaws.com/'
KINDS = {'hiking', 'foot', 'walking', 'running', 'fitness_trail', 'bicycle', 'mtb', 'ski'}
AT = re.compile(rb'\x00\x00\x00.\x0a\x07OSMData', re.S)


def get(url, a=None, b=None):
    q = urllib.request.Request(url, headers={'Range': 'bytes=%d-%d' % (a, b)} if a is not None else {})
    for n in range(4):
        try:
            with urllib.request.urlopen(q, timeout=120) as r: return r.read()
        except Exception:
            if n == 3: raise


def newest():
    from datetime import date
    y, keys = date.today().year, []
    while not keys:
        x = get(BUCKET + '?list-type=2&prefix=planet/pbf/%d/' % y).decode()
        keys = re.findall(r'<Key>(planet/pbf/\d+/planet-\d+\.osm\.pbf)</Key><.*?<Size>(\d+)', x); y -= 1
    return keys[-1][0], int(keys[-1][1])


def varint(b, i):
    v = s = 0
    while True:
        c = b[i]; i += 1; v |= (c & 127) << s; s += 7
        if c < 128: return v, i


def fields(b):
    i = 0
    while i < len(b):
        k, i = varint(b, i)
        if k & 7 == 2: n, i = varint(b, i); yield k >> 3, b[i:i + n]; i += n
        elif k & 7 == 0: v, i = varint(b, i); yield k >> 3, v
        else: return


def group_at(url, pos, size):
    """(offset of the first whole block after pos, what it holds: 2 nodes, 3 ways, 4 relations)"""
    buf = get(url, pos, min(size - 1, pos + 40_000_000)); m = AT.search(buf)
    if not m: return None, None
    i = m.start(); n = struct.unpack('>I', buf[i:i + 4])[0]
    head = dict(fields(buf[i + 4:i + 4 + n])); body = dict(fields(buf[i + 4 + n:i + 4 + n + head[3]]))
    raw = zlib.decompress(body[3]) if 3 in body else body.get(1)
    if raw is None: raise SystemExit('a block packed in a way this script does not read')
    for f, v in fields(raw):
        if f == 2: return pos + i, next(k for k, _ in fields(v))
    return pos + i, None


def tail(out):
    key, size = newest(); url = BUCKET + key
    lo, hi = int(size * .9), size - 1000
    while hi - lo > 8_000_000:
        mid = (lo + hi) // 2; at, kind = group_at(url, mid, size)
        if kind is None or kind == 4: hi = mid
        else: lo = mid
    start, kind = group_at(url, lo, size)
    head = get(url, 0, 4_000_000); n = struct.unpack('>I', head[:4])[0]; h = dict(fields(head[4:4 + n])); end = 4 + n + h[3]
    print('%s: relations are the last %.2f GB of %.1f' % (key, (size - start) / 1e9, size / 1e9), flush=True)
    step = 32 << 20
    with open(out, 'wb') as f, ThreadPoolExecutor(6) as ex:
        f.write(head[:end])
        for part in ex.map(lambda a: get(url, a, min(size - 1, a + step - 1)), range(start, size, step)): f.write(part)
    return key


def routes(pbf, out):
    import osmium
    n = 0
    fp = osmium.FileProcessor(pbf, osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter('route'))
    with open(out, 'w') as f:
        for r in fp:
            t = dict(r.tags)
            if t.get('type') not in ('route', 'superroute') or not KINDS & set(t['route'].split(';')): continue
            f.write(json.dumps({'id': r.id, 't': t, 'm': [[m.type, m.ref, m.role] for m in r.members]}, ensure_ascii=False) + '\n'); n += 1
    print(n, 'routes', flush=True)


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('--pbf'); a.add_argument('--out', required=True); o = a.parse_args()
    if o.pbf: routes(o.pbf, o.out)
    else:
        tmp = o.out + '.tail.osm.pbf'
        try: tail(tmp); routes(tmp, o.out)
        finally:
            if os.path.exists(tmp): os.remove(tmp)
