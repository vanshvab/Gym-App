"""Heights: the open terrain tiles on AWS (Mapzen/Tilezen "terrarium"), read by the tile and kept on disk.

Norway's part is Kartverket's own height model, so the credit is "© Kartverket"; the other countries'
credits are in LICENSES.md, "Maps". Needs: pip install numpy pillow.
"""
import io, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png'


def world(lon, lat):
    s = math.sin(math.radians(lat))
    return (lon + 180) / 360, .5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)


class Dem:
    def __init__(self, cache, z=13):
        self.cache, self.z, self.n, self.mem = cache, z, 1 << z, {}

    def file(self, z, x, y):
        p = os.path.join(self.cache, str(z), str(x), '%d.png' % y)
        if not os.path.exists(p):
            os.makedirs(os.path.dirname(p), exist_ok=True)
            for n in range(4):
                try:
                    with urllib.request.urlopen(URL % (z, x, y), timeout=60) as r: b = r.read()
                    break
                except Exception:
                    if n == 3: raise
            with open(p + '.part', 'wb') as f: f.write(b)
            os.replace(p + '.part', p)
        return p

    def fetch(self, tiles):
        """[(z, x, y)] onto the disk, twelve at a time"""
        with ThreadPoolExecutor(12) as ex: list(ex.map(lambda t: self.file(*t), tiles))

    def tile(self, x, y, z=None):
        z = self.z if z is None else z; k = (z, x, y)
        if k not in self.mem:
            if len(self.mem) > 600: self.mem.clear()
            a = np.asarray(Image.open(self.file(z, x, y)).convert('RGB')).astype(np.float32)
            self.mem[k] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        return self.mem[k]

    def tiles_of(self, pts):
        return {(self.z, int(wx * self.n), int(wy * self.n)) for wx, wy in (world(*p[:2]) for p in pts)}

    def at(self, lon, lat):
        """metres above the sea, between the four nearest cells"""
        wx, wy = world(lon, lat); px, py = wx * self.n * 256 - .5, wy * self.n * 256 - .5
        x0, y0 = math.floor(px), math.floor(py); fx, fy = px - x0, py - y0
        g = lambda i, j: float(self.tile(i // 256, j // 256)[j % 256, i % 256])
        return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy
