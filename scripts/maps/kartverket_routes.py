#!/usr/bin/env python3
"""Kartverket's "Tur- og friluftsruter" (Norway's foot, ski and cycle routes) as one line a stretch.

    python3 scripts/maps/kartverket_routes.py --zip Friluftsliv_0000_Norge_25833_TurOgFriluftsruter_GML.zip --out kv.jsonl

The file is ordered from https://nedlasting.geonorge.no/api/order (dataset d1422d17-6d95-4ef1-96ab-8af31744dd63,
UTM 33, GML). Licence CC BY 4.0, credit "© Kartverket" (kartkatalog.geonorge.no, read 22 Dec 2026).
Each line: {k: Fotrute|Sykkelrute|AnnenRute, id, marked, sign, r: [{name, no, keep, grade, rank, special, info}], p: [[lon, lat]…]}
"""
import argparse, json, math, zipfile
import xml.etree.ElementTree as E

APP = '{http://skjema.geonorge.no/SOSI/produktspesifikasjon/TurOgFriluftsruter/20171210}'
GML = '{http://www.opengis.net/gml/3.2}'
FACT = {'rutenavn': 'name', 'rutenummer': 'no', 'vedlikeholdsansvarlig': 'keep', 'gradering': 'grade', 'rutebetydning': 'rank',
        'spesialFotrutetype': 'special', 'spesialSykkelrutetype': 'special', 'spesialAnnenrutetype': 'special', 'ruteinformasjon': 'info'}


def utm33(x, y):
    """EUREF89 / UTM 33 to degrees (Karney's series to n^4, below a millimetre here)."""
    a, f = 6378137.0, 1 / 298.257222101; n = f / (2 - f); k0 = .9996
    A = a / (1 + n) * (1 + n**2 / 4 + n**4 / 64)
    b = (n / 2 - 2 * n**2 / 3 + 37 * n**3 / 96, n**2 / 48 + n**3 / 15, 17 * n**3 / 480)
    d = (2 * n - 2 * n**2 / 3 - 2 * n**3, 7 * n**2 / 3 - 8 * n**3 / 5, 56 * n**3 / 15)
    xi, et = y / (k0 * A), (x - 500000) / (k0 * A)
    xp = xi - sum(b[j] * math.sin(2 * (j + 1) * xi) * math.cosh(2 * (j + 1) * et) for j in range(3))
    ep = et - sum(b[j] * math.cos(2 * (j + 1) * xi) * math.sinh(2 * (j + 1) * et) for j in range(3))
    chi = math.asin(math.sin(xp) / math.cosh(ep))
    lat = chi + sum(d[j] * math.sin(2 * (j + 1) * chi) for j in range(3))
    return 15 + math.degrees(math.atan2(math.sinh(ep), math.cos(xp))), math.degrees(lat)


def main(src, out):
    z = zipfile.ZipFile(src); n = 0
    with z.open(z.namelist()[0]) as f, open(out, 'w') as w:
        for _, el in E.iterparse(f):
            if el.tag != GML + 'featureMember': continue
            o = el[0]; k = o.tag[len(APP):]
            pos = o.find('.//' + GML + 'posList')
            if pos is not None and k.endswith('ute'):
                v = [float(q) for q in pos.text.split()]
                rec = {'k': k, 'id': o.findtext('.//' + APP + 'lokalId'), 'marked': o.findtext(APP + 'merking'), 'sign': o.findtext(APP + 'skilting'),
                       'r': [], 'p': [[round(c, 6) for c in utm33(v[i], v[i + 1])] for i in range(0, len(v), 2)]}
                for info in o.iter():
                    if info.tag.endswith('ruteInfo') or info.tag.endswith('RuteInfo'):
                        d = {FACT[c.tag[len(APP):]]: c.text for c in info if c.tag[len(APP):] in FACT}
                        if d: rec['r'].append(d)
                w.write(json.dumps(rec, ensure_ascii=False) + '\n'); n += 1
            el.clear()
    print(n, 'stretches')


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('--zip', required=True); a.add_argument('--out', required=True); o = a.parse_args(); main(o.zip, o.out)
