"""OVERHUMAN movement figures: one posable figure, drawn in the grey of the
body map, posed by segment angles. Angles are absolute, in SVG degrees:
0 = right, 90 = down, -90 = up. Each pattern has two frames: start, finish."""
import math, os, json

GROUND = 186
L = dict(torso=54, neck=8, upper=31, fore=28, hand=9, thigh=46, shin=44, foot=19)

# Two builds of the same figure. The SKELETON never changes: segment lengths
# above, joint positions, and every pose angle in patterns.py are shared, so
# both figures stand on the same floor, grip the same bar and lie on the same
# bench. Only the outline drawn over that skeleton differs — shoulders, chest,
# waist, hips, limb thickness, hair. Change a length here and every pattern
# would have to be re-posed against the props, which is why none of them move.
FEM = False
def set_fem(v):
    global FEM
    FEM = bool(v)
def fm(m, f):
    """The male measurement, or the female one when drawing her."""
    return f if FEM else m
EDGE = '#2b2c31'; DET = '#4a4b52'
DEFS = ('<defs>'
 '<linearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c2c2ca"/><stop offset="1" stop-color="#83838c"/></linearGradient>'
 '<linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7e7e86"/><stop offset="1" stop-color="#57575e"/></linearGradient>'
 '<linearGradient id="gm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eceef1"/><stop offset=".5" stop-color="#9ea2aa"/><stop offset="1" stop-color="#d6d8dd"/></linearGradient>'
 '<linearGradient id="gk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4b52"/><stop offset=".5" stop-color="#5f6067"/><stop offset="1" stop-color="#303136"/></linearGradient>'
 '<linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46474e"/><stop offset="1" stop-color="#2a2b30"/></linearGradient>'
 '</defs>')

def rad(a): return math.radians(a)
def pt(p, ang, l): return (p[0] + l*math.cos(rad(ang)), p[1] + l*math.sin(rad(ang)))
def mid(a, b, t=.5): return (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t)

def smooth(pts):
    n = len(pts); d = 'M%.1f %.1f' % pts[0]
    for i in range(n):
        p0, p1, p2, p3 = pts[i-1], pts[i], pts[(i+1) % n], pts[(i+2) % n]
        c1 = (p1[0]+(p2[0]-p0[0])/6, p1[1]+(p2[1]-p0[1])/6)
        c2 = (p2[0]-(p3[0]-p1[0])/6, p2[1]-(p3[1]-p1[1])/6)
        d += 'C%.1f %.1f %.1f %.1f %.1f %.1f' % (c1+c2+p2)
    return d + 'Z'

def limb(p1, p2, r1, r2, bt=.4, br=None, bs=0):
    a = math.atan2(p2[1]-p1[1], p2[0]-p1[0])
    br = br or (r1+r2)/2*1.12
    m = mid(p1, p2, bt)
    nx, ny = math.cos(a-math.pi/2), math.sin(a-math.pi/2)
    left = [(p1[0]+nx*r1, p1[1]+ny*r1), (m[0]+nx*(br+bs), m[1]+ny*(br+bs)), (p2[0]+nx*r2, p2[1]+ny*r2)]
    right = [(p2[0]-nx*r2, p2[1]-ny*r2), (m[0]-nx*(br-bs*.6), m[1]-ny*(br-bs*.6)), (p1[0]-nx*r1, p1[1]-ny*r1)]
    cap2 = [(p2[0]+r2*math.cos(a+t), p2[1]+r2*math.sin(a+t)) for t in (-math.pi/3, 0, math.pi/3)]
    cap1 = [(p1[0]+r1*math.cos(a+math.pi+t), p1[1]+r1*math.sin(a+math.pi+t)) for t in (-math.pi/3, 0, math.pi/3)]
    return smooth(left + cap2 + right + cap1)

def P(d, fill, sw=1.3, stroke=EDGE, extra=''):
    return '<path d="%s" fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round"%s/>' % (d, fill, stroke, sw, extra)
def D(pts): return '<path d="M%s" fill="none" stroke="%s" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>' % (' L'.join('%.1f %.1f' % p for p in pts), DET)

BASE = dict(torso=-90, front=None, neck=None, uppern=90, foren=90, upperf=92, foref=92,
            thighn=90, shinn=90, footn=0, thighf=90, shinf=90, footf=0, head=None)

class Fig:
    def __init__(s, hip, a):
        a = dict(BASE, **a)
        if a['front'] is None: a['front'] = a['torso'] + 90   # chest faces clockwise of the spine
        if a['neck'] is None: a['neck'] = a['torso']
        s.a = a; j = s.j = {'hip': hip}
        j['sh'] = pt(hip, a['torso'], L['torso'])
        for k in 'nf':
            j['el'+k] = pt(j['sh'], a['upper'+k], L['upper']); j['wr'+k] = pt(j['el'+k], a['fore'+k], L['fore'])
            j['gr'+k] = pt(j['wr'+k], a.get('hand'+k, a['fore'+k]), L['hand']*.6)
            j['kn'+k] = pt(hip, a['thigh'+k], L['thigh']); j['an'+k] = pt(j['kn'+k], a['shin'+k], L['shin'])
            j['toe'+k] = pt(j['an'+k], a['foot'+k], L['foot'])
            j['heel'+k] = pt(j['an'+k], a['foot'+k], -4)
        j['neck'] = pt(j['sh'], a['neck'], L['neck']); j['head'] = pt(j['sh'], a['neck'], L['neck']+10)

    def shift(s, dx, dy):
        for k, v in s.j.items(): s.j[k] = (v[0]+dx, v[1]+dy)

    def torso(s):
        hip, sh = s.j['hip'], s.j['sh']; t = s.a['torso']; f = s.a['front']; b = f+180
        q = lambda d: pt(sh, t, -d)
        Pp = [pt(sh, b, fm(9, 8)), pt(q(-3), f, 3), pt(q(-1), f, fm(12.5, 11.5)),
              pt(q(13), f, fm(15.5, 16.5)), pt(q(26), f, fm(11.5, 9.6)),
              pt(q(41), f, fm(11, 10.2)), pt(hip, f, fm(11, 12)),
              pt(pt(hip, t, -7), f, fm(8, 9)), pt(pt(hip, t, -9), b, fm(7, 8)),
              pt(hip, b, fm(13, 15)), pt(q(37), b, fm(10, 11.5)), pt(q(15), b, fm(12.5, 11.5))]
        det = [D([pt(q(6), f, 6), pt(q(19), f, 10), pt(q(25), f, 6)]), D([pt(q(30), f, 8), pt(q(46), f, 8)]),
               D([pt(q(10), b, 4), pt(q(30), b, 6)])]
        return [P(smooth(Pp), 'url(#gb)')] + det

    def leg(s, k, fill):
        j = s.j; a = s.a
        return [P(limb(j['hip'], j['kn'+k], fm(11, 12), 6.8, .35, fm(12.5, 13.4), 2.5), fill),
                P(limb(j['kn'+k], j['an'+k], 6.6, 3.8, .3, 7.6, -2.4), fill),
                P(limb(j['heel'+k], j['toe'+k], 4.4, 2.6, .3, 4.6, 0), fill)] + \
               ([D([pt(j['hip'], a['thighn'], 12), pt(j['hip'], a['thighn'], 36)])] if k == 'n' else [])

    def arm(s, k, fill):
        j = s.j; a = s.a
        o = [P(limb(j['sh'], j['el'+k], fm(7.4, 6.6), fm(5.2, 4.8), .45, fm(7.8, 7.0), 1.8), fill),
             P(limb(j['el'+k], j['wr'+k], fm(5.6, 5.0), 3.4, .25, fm(6.4, 5.8), 0), fill),
             P(limb(j['wr'+k], pt(j['wr'+k], a.get('hand'+k, a['fore'+k]), L['hand']), 3.6, 3.0, .5, 3.9, 0), fill)]
        if k == 'n':
            o.append(P(limb(pt(j['sh'], a['uppern'], -3), pt(j['sh'], a['uppern'], 14), fm(8.6, 7.6), fm(5.5, 5.0), .35, fm(9.4, 8.3), 0), fill))
        return o

    def headparts(s):
        j = s.j; a = s.a
        o = [P(limb(j['sh'], j['neck'], fm(5, 4.6), fm(5.4, 5.0), .5, fm(5.6, 5.2), 0), 'url(#gb)')]
        h = j['head']; ang = a['neck']
        if FEM:
            # Gathered hair, behind the skull and following the body's own
            # frame rather than the screen, so it still hangs the right way
            # when she is lying on a bench or hanging from a bar.
            back = a['front'] + 180
            base = pt(h, back, 6)
            o.append(P(limb(base, pt(pt(h, back, 10), a['neck'] + 180, 11), 7.2, 4.4, .4, 7.4, 0), 'url(#gb)'))
        o.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" transform="rotate(%.0f %.1f %.1f)" fill="url(#gb)" stroke="%s" stroke-width="1.3"/>' % (h[0], h[1], fm(10.5, 10.0), fm(9, 8.6), ang, h[0], h[1], EDGE))
        return o

# ---------------- props ----------------
def plate(c, r=17):
    return ('<circle cx="%.1f" cy="%.1f" r="%s" fill="url(#gk)" stroke="%s" stroke-width="1.3"/>'
            '<circle cx="%.1f" cy="%.1f" r="%.1f" fill="none" stroke="#6c6d74" stroke-width="1.1"/>'
            '<circle cx="%.1f" cy="%.1f" r="3.6" fill="url(#gm)" stroke="%s"/>') % (c[0], c[1], r, EDGE, c[0], c[1], r*.72, c[0], c[1], EDGE)
def dumbbell(c, r=7):
    pts = [(c[0]+r*math.cos(rad(30+60*i)), c[1]+r*math.sin(rad(30+60*i))) for i in range(6)]
    return '<path d="M%s Z" fill="url(#gk)" stroke="%s" stroke-width="1.2"/><circle cx="%.1f" cy="%.1f" r="2" fill="url(#gm)"/>' % (' L'.join('%.1f %.1f' % p for p in pts), EDGE, c[0], c[1])
def kettlebell(c):
    x, y = c
    return ('<path d="M%.1f %.1f a6 6 0 0 1 12 0" fill="none" stroke="#3a3b41" stroke-width="3"/>'
            '<circle cx="%.1f" cy="%.1f" r="9.5" fill="url(#gk)" stroke="%s" stroke-width="1.2"/>') % (x-6, y+3, x, y+12, EDGE)
def cable(anchor, grip):
    return ('<path d="M%.1f %.1f L%.1f %.1f" stroke="#9ea2aa" stroke-width="1.4"/>'
            '<circle cx="%.1f" cy="%.1f" r="5" fill="url(#gp)" stroke="%s" stroke-width="1.2"/>'
            '<circle cx="%.1f" cy="%.1f" r="3.2" fill="none" stroke="#d6d8dd" stroke-width="1.6"/>') % (anchor + grip + anchor + (EDGE,) + grip)
def band(anchor, grip):
    return '<path d="M%.1f %.1f L%.1f %.1f" stroke="#8a8c94" stroke-width="3" stroke-linecap="round"/>' % (anchor + grip)
def rect(x, y, w, h, rx=3, fill='url(#gp)', rot=None):
    t = ' transform="rotate(%.1f %.1f %.1f)"' % rot if rot else ''
    return '<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%s" fill="%s" stroke="%s" stroke-width="1.2"%s/>' % (x, y, w, h, rx, fill, EDGE, t)
def strut(a, b, w=5): return '<path d="M%.1f %.1f L%.1f %.1f" stroke="#3c3d43" stroke-width="%s" stroke-linecap="round"/>' % (a + b + (w,))
def pad(a, b, w=9): return '<path d="M%.1f %.1f L%.1f %.1f" stroke="%s" stroke-width="%s" stroke-linecap="round"/><path d="M%.1f %.1f L%.1f %.1f" stroke="#43444b" stroke-width="%s" stroke-linecap="round"/>' % (a+b+(EDGE, w+2.4)+a+b+(w,))
def bench(y=118, x0=40, x1=150):
    return pad((x0, y), (x1, y), 10) + strut((x0+14, y+5), (x0+14, GROUND-2)) + strut((x1-14, y+5), (x1-14, GROUND-2)) + strut((x0+4, GROUND-2), (x0+24, GROUND-2)) + strut((x1-24, GROUND-2), (x1-4, GROUND-2))
def floor(): return '<path d="M8 %d H192" stroke="#3a3b41" stroke-width="2" stroke-linecap="round"/>' % (GROUND+1)
def bar_overhead(c): return strut((c[0]-30, c[1]), (c[0]+30, c[1]), 3) + '<circle cx="%.1f" cy="%.1f" r="3.4" fill="url(#gm)" stroke="%s"/>' % (c[0], c[1], EDGE)

# ---------------- compose ----------------
def ground_fig(f, extra=0):
    low = max(f.j['ann'][1], f.j['anf'][1], f.j['toen'][1], f.j['toef'][1], f.j['heeln'][1], f.j['heelf'][1])
    f.shift(0, GROUND - 4 - low - extra)

def center(svg_parts, figs):
    return svg_parts

def render(f, eq, behind=(), front_props=(), back_props=(), head_after_arm=True, far=True):
    o = [DEFS]
    o += list(back_props)
    # equipment held: barbell plate behind everything so the body reads
    j = f.j
    if far:
        o += f.leg('f', 'url(#gf)')
        if eq == 'dumbbell': o.append(dumbbell(j['grf']))
        if eq == 'kettlebell': o.append(kettlebell(j['grf']))
        o += f.arm('f', 'url(#gf)')
    o += list(behind)
    o += f.torso()
    o += f.headparts()
    o += f.leg('n', 'url(#gb)')
    o += f.arm('n', 'url(#gb)')
    if eq == 'dumbbell': o.append(dumbbell(j['grn']))
    if eq == 'kettlebell': o.append(kettlebell(j['grn']))
    if eq == 'barbell': o.append(plate(j['grn']))
    if eq == 'plate': o.append(plate(j['grn'], 12))
    o += list(front_props)
    return o

def frame_svg(parts):
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">' + ''.join(parts) + '</svg>'

# ---------------- front view ----------------
class Front:
    """Facing the viewer. a: armR/foreR (viewer's right side arm, screen angles), legs mirrored."""
    def __init__(s, hip, a):
        d = dict(arm=95, fore=95, armL=None, foreL=None, thigh=95, shin=90, thighL=None, shinL=None, lift=0)
        d.update(a); s.a = d; j = s.j = {'hip': hip}
        cx, cy = hip
        j['shc'] = (cx, cy - L['torso'] - d['lift'])
        for side, sg in (('R', 1), ('L', -1)):
            ar = d['arm'] if side == 'R' or d['armL'] is None else d['armL']
            fo = d['fore'] if side == 'R' or d['foreL'] is None else d['foreL']
            th = d['thigh'] if side == 'R' or d['thighL'] is None else d['thighL']
            sh_ = d['shin'] if side == 'R' or d['shinL'] is None else d['shinL']
            mir = lambda x: x if sg == 1 else 180 - x
            j['sh'+side] = (cx + 17*sg, j['shc'][1] + 3)
            j['el'+side] = pt(j['sh'+side], mir(ar), L['upper']); j['wr'+side] = pt(j['el'+side], mir(fo), L['fore'])
            j['gr'+side] = pt(j['wr'+side], mir(fo), L['hand']*.6)
            j['hp'+side] = (cx + 9*sg, cy)
            j['kn'+side] = pt(j['hp'+side], mir(th), L['thigh']); j['an'+side] = pt(j['kn'+side], mir(sh_), L['shin'])
            j['toe'+side] = (j['an'+side][0] + 5*sg, j['an'+side][1] + 5)
        j['head'] = (cx, j['shc'][1] - 17)

    def shift(s, dx, dy):
        for k, v in s.j.items(): s.j[k] = (v[0]+dx, v[1]+dy)

    def parts(s, eq=None):
        j = s.j; o = []
        for side in 'RL':
            o.append(P(limb(j['hp'+side], j['kn'+side], fm(10.5, 11.5), 6.6, .35, fm(11.5, 12.3), 0), 'url(#gb)'))
            o.append(P(limb(j['kn'+side], j['an'+side], 6.4, 3.8, .3, 7.2, 0), 'url(#gb)'))
            o.append(P(limb(j['an'+side], j['toe'+side], 4, 3, .5, 4.2, 0), 'url(#gb)'))
        cx = j['hip'][0]; hy = j['hip'][1]; sy = j['shc'][1]
        sw_, ch, wa, hu, hl = (21, 19, 14, 13, 15) if not FEM else (18.5, 17.6, 12.2, 16.4, 17.6)
        tor = [(cx-sw_, sy+1), (cx-10, sy-3), (cx+10, sy-3), (cx+sw_, sy+1), (cx+ch, sy+16), (cx+wa, sy+33),
               (cx+hu, hy-6), (cx+hl, hy+4), (cx, hy+8), (cx-hl, hy+4), (cx-hu, hy-6), (cx-wa, sy+33), (cx-ch, sy+16)]
        o.append(P(limb((cx, sy-2), (cx, sy-12), 5, 5.5, .5, 5.6, 0), 'url(#gb)'))
        o.append(P(smooth(tor), 'url(#gb)'))
        o += [D([(cx, sy+4), (cx, hy-4)]), D([(cx-15, sy+19), (cx-3, sy+22)]), D([(cx+15, sy+19), (cx+3, sy+22)]),
              D([(cx-9, sy+33), (cx+9, sy+33)])]
        if FEM:
            hx, hy_ = j['head']
            o.append(P(limb((hx, hy_ - 1), (hx, hy_ + 15), 10.0, 5.2, .35, 9.6, 0), 'url(#gb)'))
        o.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="url(#gb)" stroke="%s" stroke-width="1.3"/>' % (j['head'] + (fm(9, 8.6), fm(10.5, 10.2), EDGE)))
        for side in 'RL':
            sg = 1 if side == 'R' else -1; a = s.a
            o.append(P(limb(j['sh'+side], j['el'+side], fm(7, 6.4), fm(5, 4.6), .45, fm(7.4, 6.7), 0), 'url(#gb)'))
            o.append(P(limb(j['el'+side], j['wr'+side], fm(5.4, 4.9), 3.4, .25, fm(6.2, 5.6), 0), 'url(#gb)'))
            o.append(P(limb(j['wr'+side], j['gr'+side], 3.6, 3.2, .5, 3.9, 0), 'url(#gb)'))
            o.append(P(limb((j['sh'+side][0]-2*sg, j['sh'+side][1]-2), (j['sh'+side][0]+4*sg, j['sh'+side][1]+9), fm(8.4, 7.5), fm(6, 5.4), .4, fm(8.8, 7.9), 0), 'url(#gb)'))
            if eq == 'dumbbell': o.append(dumbbell(j['gr'+side], 6.5))
            if eq == 'kettlebell': o.append(kettlebell(j['gr'+side]))
        return o
