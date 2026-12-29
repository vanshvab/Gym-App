#!/usr/bin/env python3
"""One area of Overture Maps, read straight from its public files.

Overture publishes a release as GeoParquet on AWS. Every row group carries the box
its rows lie in, so only the groups that touch our box are read: a city costs tens
of megabytes, not the 600 GB of the whole release.

    python3 scripts/maps/overture_extract.py --bbox 10.35,59.78,11.05,60.20 --out DIR

Writes DIR/<type>.parquet for each type below. Needs: pip install pyarrow.
Licences per theme: LICENSES.md, "Maps". Nothing about a person is sent or read.
"""
import argparse, json, os, sys
from concurrent.futures import ThreadPoolExecutor
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq

RELEASE = '2026-12-16.0'
ROOT = 'overturemaps-us-west-2/release/%s/theme=%s/type=%s'
TYPES = {  # type: (theme, columns)
    'segment': ('transportation', ['id', 'names', 'subtype', 'class', 'subclass', 'road_surface', 'road_flags', 'connectors', 'routes', 'access_restrictions', 'sources', 'geometry']),
    'water': ('base', ['id', 'names', 'subtype', 'class', 'is_intermittent', 'sources', 'geometry']),
    'land': ('base', ['id', 'names', 'subtype', 'class', 'elevation', 'wikidata', 'sources', 'geometry']),
    'land_cover': ('base', ['id', 'subtype', 'cartography', 'geometry']),
    'land_use': ('base', ['id', 'names', 'subtype', 'class', 'sources', 'geometry']),
    'infrastructure': ('base', ['id', 'names', 'subtype', 'class', 'sources', 'geometry']),
    'division': ('divisions', ['id', 'names', 'subtype', 'class', 'population', 'cartography', 'sources', 'geometry']),
    'division_area': ('divisions', ['id', 'names', 'subtype', 'class', 'is_land', 'region', 'sources', 'geometry']),   # a city's districts (build_explore.py)
    'place': ('places', ['id', 'names', 'basic_category', 'taxonomy', 'confidence', 'sources', 'geometry']),
}


def store():
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    kw = dict(anonymous=True, region='us-west-2')
    if proxy: kw['proxy_options'] = proxy
    ca = os.environ.get('SSL_CERT_FILE') or os.environ.get('REQUESTS_CA_BUNDLE')
    if ca: kw['tls_ca_file_path'] = ca
    return fs.S3FileSystem(**kw)


def boxes(md):
    """The box of every row group, from the file's own statistics."""
    out = []
    for g in range(md.num_row_groups):
        rg, b = md.row_group(g), {}
        for i in range(rg.num_columns):
            c = rg.column(i)
            if c.path_in_schema.startswith('bbox.') and c.statistics:
                b[c.path_in_schema[5:]] = (c.statistics.min, c.statistics.max)
        out.append([b['xmin'][0], b['ymin'][0], b['xmax'][1], b['ymax'][1]] if len(b) == 4 else [-180, -90, 180, 90])
    return out


def index(s3, theme, typ, cache):
    """{file: [box of each row group]} of one type; kept, since the footers are most of the waiting."""
    p = os.path.join(cache, '%s-%s.json' % (RELEASE, typ))
    if os.path.exists(p): return json.load(open(p))
    files = [f.path for f in s3.get_file_info(fs.FileSelector(ROOT % (RELEASE, theme, typ))) if f.path.endswith('.parquet')]
    with ThreadPoolExecutor(12) as ex:
        out = dict(zip(files, ex.map(lambda f: boxes(pq.ParquetFile(f, filesystem=s3).metadata), files)))
    json.dump(out, open(p, 'w'))
    return out


def of_ways(t, ways):
    """only the segments made from one of these OpenStreetMap ways, a country's routes without its streets, and every tunnel,
    bridge and ferry, which the other source's routes may run through"""
    import numpy as np
    l = t['sources'].combine_chunks(); rec = pc.struct_field(pc.list_flatten(l), 'record_id'); at = pc.list_parent_indices(l).to_numpy()
    w = pc.fill_null(pc.match_substring_regex(rec, r'^w[0-9]+@'), False)
    n = pc.replace_substring_regex(rec.filter(w), r'^w([0-9]+)@.*', r'\1').cast(pa.int64()).to_numpy(zero_copy_only=False)
    f = t['road_flags'].combine_chunks(); v = pc.struct_field(pc.list_flatten(f), 'values'); own = pc.list_parent_indices(f).to_numpy()[pc.list_parent_indices(v).to_numpy()]
    off = own[np.isin(np.array(pc.list_flatten(v).to_pylist(), dtype=object), ['is_tunnel', 'is_bridge'])]
    return t.take(pa.array(np.unique(np.concatenate([at[w.to_numpy(zero_copy_only=False)][np.isin(n, ways)], off, np.flatnonzero(np.array(t['subtype'].to_pylist()) == 'water')]))))


def extract(s3, typ, box, out, cache, ways=None):
    theme, cols = TYPES[typ]
    if ways is not None: cols = ['id', 'subtype', 'class', 'subclass', 'road_flags', 'sources', 'geometry']
    hit = [(f, [i for i, b in enumerate(bs) if b[0] <= box[2] and b[2] >= box[0] and b[1] <= box[3] and b[3] >= box[1]])
           for f, bs in index(s3, theme, typ, cache).items()]
    hit = [(f, [g]) for f, gs in hit for g in gs]

    def read(job):
        f, gs = job
        pf = pq.ParquetFile(f, filesystem=s3)
        have = set(pf.schema_arrow.names)
        t = pf.read_row_groups(gs, columns=[c for c in cols if c in have] + ['bbox'])
        b = t['bbox'].combine_chunks()
        m = pc.and_(pc.and_(pc.less_equal(b.field('xmin'), box[2]), pc.greater_equal(b.field('xmax'), box[0])),
                    pc.and_(pc.less_equal(b.field('ymin'), box[3]), pc.greater_equal(b.field('ymax'), box[1])))
        t = t.filter(m).drop_columns(['bbox'])
        return of_ways(t, ways) if ways is not None and t.num_rows else t
    with ThreadPoolExecutor(4) as ex:
        parts = [t for t in ex.map(read, hit) if t.num_rows]
    if not parts: print(typ, 'nothing here', file=sys.stderr); return
    t = pa.concat_tables(parts, promote_options='default')
    pq.write_table(t, os.path.join(out, typ + '.parquet'), compression='zstd')
    print('%-15s %7d rows from %d row groups' % (typ, t.num_rows, len(hit)), flush=True)


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('--bbox', required=True, help='west,south,east,north')
    a.add_argument('--out', required=True)
    a.add_argument('--types', default=','.join(t for t in TYPES if t != 'division_area'))
    a.add_argument('--cache', default=None, help='where the index of the release is kept (default: --out)')
    a.add_argument('--ways', help='relations.jsonl (osm_relations.py): keep only the roads and paths its routes run along')
    o = a.parse_args()
    os.makedirs(o.out, exist_ok=True)
    cache = o.cache or o.out; os.makedirs(cache, exist_ok=True)
    s3, box = store(), [float(v) for v in o.bbox.split(',')]
    ways = None
    if o.ways:
        import numpy as np
        ways = np.unique(np.array([m[1] for l in open(o.ways) for m in json.loads(l)['m'] if m[0] == 'w'], dtype=np.int64))
    for typ in o.types.split(','): extract(s3, typ, box, o.out, cache, ways)
