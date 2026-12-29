#!/usr/bin/env python3
"""Heights for the route squares (build_route_graph.py), so a planned route has its profile and its climb on the phone
with nothing asked of a server. Each square's file gains "h": the height of every node in whole metres, as a difference
from the node before (the first from 0), in the order of "n". The points between two nodes take their height on the
phone, in proportion along the way: a way between two joins is short, and the climb counts only what both ends say.

Heights: the open terrain tiles (dem.py; Norway's part is Kartverket's height model, credit "© Kartverket"). Zoom 11 is
cells of about 35 m in Norway, closer than a road's own climb is worth telling.

  python3 scripts/maps/add_heights.py ROUTE_DIR [--z 11] [--cache DIR]
"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dem import Dem

def main():
    a = argparse.ArgumentParser(); a.add_argument('route'); a.add_argument('--z', type=int, default=11); a.add_argument('--cache', default='/tmp/demcache')
    o = a.parse_args(); d = Dem(o.cache, o.z); n = 0
    for f in sorted(os.listdir(o.route)):
        if not f[0].isdigit() or not f.endswith('.json'): continue
        p = os.path.join(o.route, f); sq = json.load(open(p))
        pts, y, x = [], 0, 0
        for i in range(0, len(sq['n']), 2): y += sq['n'][i]; x += sq['n'][i + 1]; pts.append((x / 1e5, y / 1e5))
        d.fetch(d.tiles_of(pts))
        hs, h, last = [], 0, 0
        for lon, lat in pts: h = max(0, round(d.at(lon, lat))); hs.append(h - last); last = h
        sq['h'] = hs
        body = json.dumps(sq, ensure_ascii=False, separators=(',', ':'))
        open(p + '.part', 'w').write(body); os.replace(p + '.part', p); n += 1
    print(n, 'squares with heights')

if __name__ == '__main__': main()
