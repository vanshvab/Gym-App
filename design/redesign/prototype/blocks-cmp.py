"""Compares two PNGs of the same block. A block that sits at a fractional CSS position is rasterised up to a device
pixel apart, so the pictures are aligned first (shifts of up to 3 device px either way, height within 4 px), then
counted: a pixel differs when a channel moves by more than 24. 'same' = under 0.2 % of the area differs after the
best alignment. Prints JSON {same, size, changed, ratio, dy}; writes <new>-diff.png (changed pixels in red)."""
import json, sys
from PIL import Image, ImageChops

a, b = Image.open(sys.argv[1]).convert('RGB'), Image.open(sys.argv[2]).convert('RGB')
size = '%dx%d' % a.size if a.size == b.size else '%dx%d vs %dx%d' % (a.size + b.size)
if a.width != b.width or abs(a.height - b.height) > 4:
    print(json.dumps({'same': False, 'size': size, 'changed': -1}))
    sys.exit(0)
h = min(a.height, b.height) - 6
best = None
for dy in range(-3, 4):
    ca = a.crop((0, 3, a.width, 3 + h))
    cb = b.crop((0, 3 + dy, b.width, 3 + dy + h))
    d = ImageChops.difference(ca, cb).convert('L').point(lambda v: 255 if v > 24 else 0)
    n = d.histogram()[255]
    if best is None or n < best[0]:
        best = (n, dy, d, cb)
n, dy, d, cb = best
ratio = n / float(a.width * h)
if n:
    Image.composite(Image.new('RGB', cb.size, (255, 0, 0)), cb, d).save(sys.argv[2].replace('.png', '-diff.png'))
print(json.dumps({'same': ratio < 0.002, 'size': size, 'changed': n, 'ratio': round(ratio, 5), 'dy': dy}))
