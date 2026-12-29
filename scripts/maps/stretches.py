"""The parts of a line that are not on the ground: tunnels, bridges and ferries, read by the metre.

The source marks them by a share of a road's length ("from .23 to .80 it is a tunnel"), never for the whole road, and that
share is of METRES: taken as a share of degrees it misses by up to hundreds of metres in Norway. The terrain model knows only
the ground, so inside such a part the height is a straight line between its two ends: the mountain over a tunnel is not climbed.
A tunnel under a fjord goes lower than its ends and up again; nobody's open data says how deep, so its climb is NOT counted.
Nothing but Python itself is needed here: test/maps-stretches.test.js runs it.
"""
import math

SNAP = .5            # metres: a mark this near a point of the line is that point


def km(a, b):
    p = math.pi / 180; la, lb = a[1] * p, b[1] * p
    h = math.sin((lb - la) / 2) ** 2 + math.cos(la) * math.cos(lb) * math.sin((b[0] - a[0]) * p / 2) ** 2
    return 2 * 6371.0088 * math.asin(min(1, math.sqrt(h)))


def along(c):
    d = [0]
    for a, b in zip(c, c[1:]): d.append(d[-1] + km(a, b) * 1000)
    return d


def marked(c, shares):
    """the line with a point at every share [0…1] of its length → (points, {share: its place in them}, the points added)"""
    c = [tuple(p) for p in c]; d = along(c); new = {}
    for s in sorted(set(shares)):
        m = s * d[-1]; i = min(range(len(d)), key=lambda i: abs(d[i] - m))
        if abs(d[i] - m) <= SNAP: new[s] = c[i]; continue
        j = next(j for j in range(1, len(d)) if d[j] > m); f = (m - d[j - 1]) / (d[j] - d[j - 1])
        new[s] = tuple(a + (b - a) * f for a, b in zip(c[j - 1], c[j]))
    out, at, extra, todo = [c[0]], {}, set(), sorted(new)
    for j in range(1, len(c)):
        for s in todo:
            if d[j - 1] < s * d[-1] < d[j] and new[s] != c[j - 1] and new[s] != c[j]: out.append(new[s]); extra.add(new[s])
        out.append(c[j])
    e = along(out)
    for s in todo: at[s] = min((i for i in range(len(out)) if out[i] == new[s]), key=lambda i: abs(e[i] - s * e[-1]))
    return out, at, extra


def parts(line, kind):
    """where along the line its marked pieces lie: {(point, point): 'tunnel'|'bridge'|'boat'} → [[from m, to m, kind]].
    Pieces of one kind that touch are one: the join of two halves of a tunnel is inside the mountain too."""
    out, d = [], along(line)
    for i in range(1, len(line)):
        k = kind.get((line[i - 1], line[i])) or kind.get((line[i], line[i - 1]))
        if not k: continue
        if out and out[-1][2] == k and d[i - 1] - out[-1][1] <= 1: out[-1][1] = d[i]
        else: out.append([d[i - 1], d[i], k])
    return out


def level(at, h, spans, ground, total):
    """heights h read at distances `at`, with each span a straight line between the ground at its two ends.
    ground(metres along) → height. A line that begins or ends inside a tunnel keeps the height of the end it does have."""
    out = list(h)
    for a, b, k in spans:
        if b <= a: continue
        ha, hb = ground(a), ground(b)
        if k == 'tunnel':
            if a <= 1 and b < total - 1: ha = hb
            elif b >= total - 1 and a > 1: hb = ha
        for i, s in enumerate(at):
            if a <= s <= b: out[i] = ha + (hb - ha) * (s - a) / (b - a)
    return out


def boats(spans):
    """the ferries alone, in km along the line: a boat is not ridden or walked"""
    return [[round(a / 1000, 2), round(b / 1000, 2)] for a, b, k in spans if k == 'boat']


def is_loop(ends_km, length_km, roundtrip):
    """the way ends where it began: its ends meet, or its source says so (a round tour drawn from one side of a town to the other)"""
    return (ends_km < .15 and length_km > .6) or roundtrip == 'yes'
