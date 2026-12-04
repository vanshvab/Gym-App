from gen import *

def anchor(f, joint, p):
    q = f.j[joint]; f.shift(p[0]-q[0], p[1]-q[1])

def std(f, eq, back=(), front=(), behind=(), held='grip'):
    """Side view figure → parts. held='sh' puts the bar on the back."""
    e = eq
    extra_b = list(back)
    if eq in ('barbell', 'smith') and held == 'sh':
        front = list(front) + [plate(pt(f.j['sh'], f.a['front'], -6))]; e = None
    if eq == 'barbell' and held == 'hip':
        e = None; front = list(front) + [plate(pt(f.j['hip'], f.a['front'], 12))]
    if eq in ('dumbbell', 'kettlebell', 'plate') and held == 'chest':
        e = None; front = list(front) + [kettlebell(pt(f.j['sh'], f.a['front'], 12)) if eq == 'kettlebell' else dumbbell(pt(pt(f.j['sh'], f.a['torso'], -14), f.a['front'], 12), 8)]
    if eq in ('cable', 'machine', 'band', 'smith', 'bodyweight', 'other', None): e = None
    if eq == 'smith': e = 'barbell'
    return render(f, e, behind=behind, front_props=front, back_props=extra_b)

LY = 128  # bench pad top for lying patterns

def lying(t, armup, armfore, torso=0, eq='barbell', bench_kind='flat'):
    hip = (70, LY-9) if torso == 0 else None
    f = Fig((70, LY-9), dict(torso=torso, front=torso-90, neck=torso, uppern=armup, foren=armfore,
                             upperf=armup+2, foref=armfore+2, thighn=140, shinn=95, thighf=142, shinf=97))
    ground_fig(f)
    hy = f.j['hip'][1]
    if bench_kind == 'flat':
        b = bench(hy+10, 40, 158)
    else:
        sh = f.j['sh']; hp = f.j['hip']
        b = pad((hp[0]-6, hp[1]+10), (sh[0]+12*math.cos(rad(torso))+math.sin(rad(torso))*-10, sh[1]+12*math.sin(rad(torso))+10), 10) + strut((hp[0], hp[1]+14), (hp[0], GROUND-2)) + strut((sh[0], sh[1]+14), (sh[0]-10, GROUND-2)) + strut((hp[0]-14, GROUND-2), (sh[0]+6, GROUND-2))
    return f, [b]

def P_bench(i, eq, kind='flat'):
    torso = {'flat': 0, 'incline': -32, 'decline': 18}[kind]
    if eq == 'machine':
        return P_chestpress(i, eq)
    if i == 0: up, fo = -90 + torso*.0, -90
    else: up, fo = 155, -70
    f, b = lying(None, up, fo, torso, eq, 'flat' if kind == 'flat' else 'angle')
    return std(f, eq, back=b)

def P_fly(i, eq):
    up, fo = (-88, -92) if i == 0 else (96, 70)
    f, b = lying(None, up, fo, 0, eq)
    fr = []
    return std(f, 'dumbbell' if eq in ('dumbbell', 'other', None) else eq, back=b)

def seat(f, back=True):
    hp = f.j['hip']; o = [pad((hp[0]-14, hp[1]+10), (hp[0]+20, hp[1]+10), 10), strut((hp[0]+2, hp[1]+14), (hp[0]+2, GROUND-2)), strut((hp[0]-14, GROUND-2), (hp[0]+18, GROUND-2))]
    if back: o.append(pad((hp[0]-15, hp[1]+4), (pt(hp, f.a['torso'], 50)[0]-15, pt(hp, f.a['torso'], 50)[1]), 10))
    return o

def seated(a, hip=(88, 128)):
    d = dict(torso=-90, thighn=0, shinn=90, thighf=2, shinf=92); d.update(a)
    f = Fig(hip, d); ground_fig(f); return f

def P_chestpress(i, eq):
    f = seated(dict(uppern=0 if i == 0 else 150, foren=0 if i == 0 else 10, upperf=2 if i == 0 else 152, foref=2 if i == 0 else 12))
    h = f.j['grn']
    m = [strut((h[0]+6, h[1]-26), (h[0]+6, h[1]+4), 4), rect(150, 40, 26, GROUND-40, 4)] if eq == 'machine' else []
    if eq == 'cable': m = [cable((180, f.j['sh'][1]), h)]
    if eq == 'band': m = [band((185, f.j['sh'][1]), h)]
    return std(f, eq, back=seat(f) + m[1:2], front=m[:1] + m[2:])

def P_pushup(i, eq):
    if i == 0: a = dict(torso=-8, uppern=88, foren=92, upperf=90, foref=94)
    else: a = dict(torso=-3, uppern=-165, foren=62, upperf=-163, foref=64)
    a.update(thighn=178, shinn=178, footn=100, thighf=179, shinf=179, footf=100)
    f = Fig((70, 140), a)
    # hands and toes on the floor
    toe = f.j['toen']; anchor(f, 'toen', (toe[0], GROUND-1))
    dy = GROUND - 2 - f.j['grn'][1]
    if abs(dy) > .5:
        # tilt the body until the hand reaches the floor
        best = None
        for t in [x/2 for x in range(-60, 30)]:
            a2 = dict(a, torso=t); g = Fig((70, 140), a2); anchor(g, 'toen', (g.j['toen'][0], GROUND-1))
            e = abs(g.j['grn'][1] - (GROUND-3))
            if best is None or e < best[0]: best = (e, g)
        f = best[1]
    anchor(f, 'toen', (30, f.j['toen'][1]))
    return std(f, eq)

def P_dip(i, eq):
    a = dict(torso=-78, thighn=100, shinn=155, thighf=102, shinf=157, footn=40, footf=40)
    if i == 0: a.update(uppern=92, foren=90, upperf=94, foref=92)
    else: a.update(uppern=168, foren=58, upperf=170, foref=60)
    f = Fig((100, 100), a); anchor(f, 'grn', (104, 112))
    g = f.j['grn']
    bars = [strut((g[0], g[1]+4), (g[0], GROUND-2), 5), '<rect x="%.1f" y="%.1f" width="14" height="7" rx="3" fill="url(#gm)" stroke="%s"/>' % (g[0]-7, g[1]-2, EDGE)]
    return std(f, eq, back=bars[:1], front=bars[1:])

def P_ohp(i, eq, sit=False):
    a = dict(uppern=-87, foren=-90, upperf=-85, foref=-88) if i == 1 else dict(uppern=62, foren=-102, upperf=64, foref=-100)
    if sit:
        f = seated(a); return std(f, eq, back=seat(f))
    f = Fig((100, 110), a); ground_fig(f); return std(f, eq)

def front_fig(a, eq, props=(), back=()):
    f = Front((100, 112), a)
    low = max(f.j['toeR'][1], f.j['anR'][1] + 4); f.shift(0, GROUND - 2 - low)
    return f

def P_lateral(i, eq):
    a = dict(arm=72, fore=76) if i == 0 else dict(arm=-6, fore=-4)
    f = front_fig(a, eq)
    pr = []
    if eq == 'cable': pr = [cable((60, GROUND-6), f.j['grR'])]
    return [DEFS] + pr + f.parts('dumbbell' if eq in ('dumbbell', None, 'other') else eq)

def P_frontraise(i, eq):
    a = dict(uppern=88, foren=86, upperf=90, foref=88) if i == 0 else dict(uppern=-4, foren=-6, upperf=-2, foref=-4)
    f = Fig((100, 110), a); ground_fig(f)
    pr = [cable((60, GROUND-6), f.j['grn'])] if eq == 'cable' else []
    return std(f, eq, back=pr)

def P_shrug(i, eq):
    f = Fig((100, 110), dict(uppern=88, foren=90, upperf=90, foref=92))
    ground_fig(f)
    if i == 1:
        for k in list(f.j):
            if k not in ('hip',) and not k.startswith(('kn', 'an', 'toe', 'heel')): f.j[k] = (f.j[k][0], f.j[k][1]-6)
    return std(f, eq)

def P_uprightrow(i, eq):
    a = dict(arm=100, fore=80) if i == 0 else dict(arm=-12, fore=128)
    f = front_fig(a, eq)
    o = [DEFS] + f.parts('dumbbell' if eq == 'dumbbell' else None)
    if eq in ('barbell', 'cable', 'smith', 'other', None, 'machine'):
        gl, gr = f.j['grL'], f.j['grR']
        o.append(strut(gl, gr, 3))
    return o

def P_row(i, eq):
    a = dict(torso=-28, thighn=68, shinn=102, thighf=70, shinf=104)
    if i == 0: a.update(uppern=92, foren=92, upperf=94, foref=94)
    else: a.update(uppern=-168, foren=82, upperf=-166, foref=84)
    f = Fig((90, 110), a); ground_fig(f); return std(f, eq)

def P_cablerow(i, eq):
    if i == 0: a = dict(torso=-62, uppern=8, foren=4, upperf=10, foref=6)
    else: a = dict(torso=-96, uppern=150, foren=2, upperf=152, foref=4)
    a.update(thighn=-6, shinn=8, footn=-80, thighf=-4, shinf=10, footf=-80)
    f = Fig((60, 150), a); anchor(f, 'hip', (58, GROUND-22))
    hp = f.j['hip']
    b = [pad((hp[0]-18, hp[1]+10), (hp[0]+22, hp[1]+10), 10), strut((hp[0]+2, hp[1]+14), (hp[0]+2, GROUND-2))]
    fp = [rect(f.j['toen'][0]+2, f.j['toen'][1]-24, 7, 30, 3)]
    an = (184, f.j['ann'][1]-14)
    fr = [cable(an, f.j['grn'])] if eq != 'machine' else [strut(an, f.j['grn'], 2)]
    return std(f, eq, back=b + fp + [rect(178, 40, 16, GROUND-40, 3)], front=fr)

def P_pulldown(i, eq, hang=False):
    if hang:
        a = dict(arm=-62, fore=-80, thigh=95, shin=96) if i == 0 else dict(arm=40, fore=-118, thigh=95, shin=96)
        f = Front((100, 112), a); anchor(f, 'grR', (126 if i == 0 else 128, 26))
        g = f.j['grR']
        bar = [strut((40, 26), (160, 26), 5)]
        return [DEFS, strut((40, 20), (40, GROUND)), strut((160, 20), (160, GROUND))] + f.parts() + bar
    a = dict(arm=-62, fore=-80, thigh=0, shin=90, lift=0) if i == 0 else dict(arm=50, fore=-112, thigh=0, shin=90)
    f = Front((100, 128), a)
    # seated: thighs come at the viewer, draw them short
    f.j['knR'] = (f.j['hpR'][0]+4, f.j['hip'][1]+16); f.j['knL'] = (f.j['hpL'][0]-4, f.j['hip'][1]+16)
    f.j['anR'] = (f.j['knR'][0]+2, GROUND-6); f.j['anL'] = (f.j['knL'][0]-2, GROUND-6)
    f.j['toeR'] = (f.j['anR'][0]+5, GROUND-1); f.j['toeL'] = (f.j['anL'][0]-5, GROUND-1)
    gl, gr = f.j['grL'], f.j['grR']
    pr = [strut((100, 6), (100, gr[1]), 1.6)] if eq != 'machine' else []
    return [DEFS] + pr + [pad((70, f.j['hip'][1]+12), (130, f.j['hip'][1]+12), 9)] + f.parts() + [strut((gl[0]-10, gl[1]), (gr[0]+10, gr[1]), 3.5)]

def P_curl(i, eq):
    a = dict(uppern=90, foren=88, upperf=92, foref=90) if i == 0 else dict(uppern=84, foren=-72, upperf=86, foref=-70)
    f = Fig((100, 110), a); ground_fig(f)
    pr = [cable((150, GROUND-6), f.j['grn'])] if eq == 'cable' else []
    if eq == 'band': pr = [band((f.j['toen'][0], GROUND-2), f.j['grn'])]
    return std(f, eq, back=pr)

def P_pushdown(i, eq):
    a = dict(uppern=96, foren=-24, upperf=98, foref=-22, torso=-84) if i == 0 else dict(uppern=94, foren=86, upperf=96, foref=88, torso=-84)
    f = Fig((96, 110), a); ground_fig(f)
    an = (150, 14)
    return std(f, eq, back=[rect(146, 6, 16, GROUND-6, 3)], front=[cable(an, f.j['grn'])] if eq != 'band' else [band(an, f.j['grn'])])

def P_ohext(i, eq):
    a = dict(uppern=-100, foren=118, upperf=-98, foref=120) if i == 0 else dict(uppern=-96, foren=-92, upperf=-94, foref=-90)
    f = Fig((100, 110), a); ground_fig(f)
    pr = [cable((30, GROUND-6), f.j['grn'])] if eq == 'cable' else []
    return std(f, 'dumbbell' if eq in (None, 'other') else eq, back=pr)

def P_skull(i, eq):
    up, fo = (-76, 28) if i == 0 else (-80, -82)
    f, b = lying(None, up, fo, 0, eq)
    return std(f, eq, back=b)

def P_squat(i, eq, kind='back'):
    if i == 0: a = dict(torso=-86, thighn=90, shinn=90, thighf=92, shinf=92)
    else: a = dict(torso=-52, thighn=12, shinn=118, thighf=14, shinf=120)
    held = 'sh'
    if kind == 'goblet' or eq in ('dumbbell', 'kettlebell'):
        a.update(uppern=70, foren=-120, upperf=72, foref=-118); held = 'chest'
    else:
        a.update(uppern=128, foren=-30, upperf=130, foref=-28)
    if eq == 'bodyweight': a.update(uppern=a['torso']+90, foren=a['torso']+90, upperf=a['torso']+92, foref=a['torso']+92); held = None
    f = Fig((96, 110), a); ground_fig(f)
    anchor(f, 'ann', (100, f.j['ann'][1]))
    pr = []
    if eq == 'smith': pr = [strut((f.j['sh'][0]+12, 6), (f.j['sh'][0]+12, GROUND), 3)]
    return std(f, eq, back=pr, held=held)

def P_legpress(i, eq):
    a = dict(torso=-145, thighn=-62 if i == 0 else -36, shinn=28 if i == 0 else -40, footn=-60 if i == 0 else -40)
    a.update(thighf=a['thighn']+2, shinf=a['shinn']+2, footf=a['footn'], uppern=110, foren=60, upperf=112, foref=62)
    f = Fig((84, 150), a); anchor(f, 'hip', (84, 154))
    hp = f.j['hip']; sh = f.j['sh']
    bk = [pad((hp[0]+4, hp[1]+10), pt((sh[0], sh[1]+6), -145, -0), 11), strut((hp[0], hp[1]+14), (hp[0], GROUND-2)), strut((hp[0]-36, GROUND-2), (hp[0]+20, GROUND-2))]
    an = f.j['ann']; ang = -40
    plate_ = pad(pt(an, 50, 16), pt(an, 50, -18), 7)
    rail = strut((120, GROUND-2), (186, 40), 4)
    return std(f, None, back=bk + [rail], front=[plate_])

def P_lunge(i, eq):
    if i == 0: a = dict(thighn=96, shinn=92, thighf=86, shinf=90)
    else: a = dict(torso=-88, thighn=2, shinn=94, thighf=112, shinf=174, footf=150)
    a.update(uppern=90, foren=90, upperf=92, foref=92)
    f = Fig((100, 110), a)
    if i == 0:
        ground_fig(f)
    else:
        anchor(f, 'ann', (f.j['ann'][0], GROUND-4))
    return std(f, eq, held='sh' if eq in ('barbell', 'smith') else 'grip')

def P_deadlift(i, eq, kind='conv'):
    if kind == 'rdl':
        a = dict(torso=-12, thighn=80, shinn=94, thighf=82, shinf=96) if i == 0 else dict(torso=-88, thighn=90, shinn=90, thighf=92, shinf=92)
    else:
        a = dict(torso=-32, thighn=28, shinn=106, thighf=30, shinf=108) if i == 0 else dict(torso=-88, thighn=90, shinn=90, thighf=92, shinf=92)
    a.update(uppern=a['torso']+180-90+90 - 90 + 90 if False else 90, foren=90, upperf=92, foref=92)
    f = Fig((96, 110), a); ground_fig(f); anchor(f, 'ann', (98, f.j['ann'][1]))
    return std(f, eq)

def P_hipthrust(i, eq, bridge=False):
    tor = 196 if i == 0 else 178
    a = dict(torso=tor, front=tor+90, neck=tor-10, thighn=-30 if i == 0 else -4, shinn=94 if i == 0 else 96, footn=0)
    a.update(thighf=a['thighn']+2, shinf=a['shinn']+2, footf=0, uppern=tor-90+180+20, foren=tor-90+200, upperf=tor+110, foref=tor+110)
    a['uppern'] = 14; a['foren'] = -12; a['upperf'] = 16; a['foref'] = -10
    f = Fig((110, 140), a); ground_fig(f)
    b = []
    if not bridge:
        sh = f.j['sh']; b = [pad((sh[0]-24, sh[1]+12), (sh[0]+10, sh[1]+12), 11), strut((sh[0]-8, sh[1]+16), (sh[0]-8, GROUND-2))]
    return std(f, eq, back=b, held='hip')

def P_legext(i, eq):
    f = Fig((88, 128), dict(torso=-90, thighn=0, thighf=2, shinn=92 if i == 0 else 4, shinf=94 if i == 0 else 6, uppern=96, foren=70, upperf=98, foref=72, footn=0 if i else 60, footf=0 if i else 60)); f.shift(0, Fig((88,128),dict(torso=-90,thighn=0,shinn=92,footn=60)).j['ann'][1]*0 + (GROUND-4) - (128+46*0+44+ (19*math.sin(rad(60)))))
    an = f.j['ann']
    return std(f, None, back=seat(f), front=[pad(pt(an, 0, -4), pt(an, 0, 6), 9)])

def P_legcurl(i, eq):
    a = dict(torso=0, front=90, neck=-20, thighn=180, shinn=180 if i == 0 else -98, thighf=181, shinf=181 if i == 0 else -96, footn=90 if i == 0 else 180, footf=90 if i == 0 else 180, uppern=100, foren=80, upperf=102, foref=82)
    f = Fig((88, 110), a); anchor(f, 'hip', (88, 122))
    b = bench(133, 30, 160)
    an = f.j['ann']
    return std(f, None, back=[b], front=[pad(pt(an, -90, -4), pt(an, -90, 4), 9)])

def P_calf(i, eq):
    a = dict(uppern=90, foren=90, upperf=92, foref=92)
    if i == 1: a.update(footn=32, footf=32)
    f = Fig((100, 110), a); ground_fig(f)
    return std(f, eq, held='sh' if eq in ('barbell', 'smith', 'machine') else 'grip', back=[rect(f.j['toen'][0]-18, GROUND-5, 26, 6, 2)] if False else [])

def P_hinge(i, eq):
    a = dict(torso=-88) if i == 0 else dict(torso=-12, thighn=82, shinn=92, thighf=84, shinf=94)
    a.update(uppern=128, foren=-30, upperf=130, foref=-28)
    if eq not in ('barbell', 'smith'): a.update(uppern=40, foren=150, upperf=42, foref=152)
    f = Fig((96, 110), a); ground_fig(f); anchor(f, 'ann', (98, f.j['ann'][1]))
    return std(f, eq, held='sh')

def P_backext(i, eq):
    tor = 20 if i == 0 else -8
    a = dict(torso=tor + (0 if i else 50), thighn=150, shinn=150, thighf=151, shinf=151, footn=60, footf=60, uppern=40, foren=150, upperf=42, foref=152)
    a['torso'] = 60 if i == 0 else -26
    f = Fig((100, 100), a); anchor(f, 'hip', (100, 112))
    hp = f.j['hip']
    b = [pad((hp[0]-4, hp[1]+8), (hp[0]+10, hp[1]-4), 10), strut((hp[0], hp[1]+10), (hp[0]-40, GROUND-2)), strut((hp[0]-60, GROUND-2), (hp[0]+10, GROUND-2))]
    return std(f, None, back=b)

def P_swing(i, eq):
    a = dict(torso=-24, thighn=74, shinn=100, thighf=76, shinf=102, uppern=100, foren=104, upperf=102, foref=106) if i == 0 else dict(torso=-90, uppern=-4, foren=-6, upperf=-2, foref=-4)
    f = Fig((96, 110), a); ground_fig(f); anchor(f, 'ann', (98, f.j['ann'][1]))
    return std(f, 'kettlebell' if eq in (None, 'other', 'kettlebell') else eq)

def P_crunch(i, eq):
    tor = 0 if i == 0 else -36
    a = dict(torso=tor, front=tor-90, neck=tor-10 if i else tor, thighn=-122, shinn=118, footn=180, thighf=-120, shinf=120, footf=180,
             uppern=tor-160, foren=tor-170, upperf=tor-158, foref=tor-168)
    a.update(footn=0, footf=0, thighn=-58, shinn=58, thighf=-56, shinf=60)
    # head on the right: mirror by building the figure to the left
    a = dict(torso=180-tor if True else 0, front=None, neck=None, thighn=-58, shinn=58, footn=0, thighf=-56, shinf=60, footf=0)
    a['torso'] = 180 + (0 if i == 0 else 34); a['front'] = a['torso'] + 90; a['neck'] = a['torso'] + (0 if i == 0 else 10)
    a.update(uppern=a['torso'] + 160, foren=a['torso'] + 170, upperf=a['torso'] + 162, foref=a['torso'] + 172)
    f = Fig((112, 150), a); ground_fig(f)
    lo = max(f.j['hip'][1] + 11, f.j['ann'][1] + 4); f.shift(0, GROUND - 1 - lo + (0 if True else 0))
    if f.j['ann'][1] + 4 < GROUND - 1:
        pass
    return std(f, None, back=[rect(14, GROUND-4, 172, 5, 2, '#3f4046')])

def P_legraise(i, eq):
    a = dict(uppern=-92, foren=-90, upperf=-90, foref=-88, thighn=90 if i == 0 else 4, shinn=90 if i == 0 else 4, thighf=92 if i == 0 else 6, shinf=92 if i == 0 else 6, footn=0 if i == 0 else -80, footf=0 if i == 0 else -80)
    f = Fig((100, 110), a); anchor(f, 'grn', (100, 18))
    bar = '<circle cx="100" cy="18" r="4" fill="url(#gm)" stroke="%s"/>' % EDGE
    return std(f, None, back=[strut((70, 18), (70, GROUND), 4)], front=[bar])

def P_plank(i, eq):
    a = dict(torso=-4 + (0 if i == 0 else -2), uppern=90, foren=0, upperf=92, foref=2, thighn=178, shinn=178, footn=100, thighf=179, shinf=179, footf=100)
    best = None
    for t in [x/2 for x in range(-40, 20)]:
        g = Fig((70, 140), dict(a, torso=t)); anchor(g, 'toen', (30, GROUND-1))
        e = abs(g.j['wrn'][1] - (GROUND-5))
        if best is None or e < best[0]: best = (e, g)
    return std(best[1], None)

def P_carry(i, eq):
    a = dict(thighn=78, shinn=96, thighf=104, shinf=98, uppern=94, foren=90, upperf=86, foref=90) if i == 0 else dict(thighn=104, shinn=98, thighf=78, shinf=96, uppern=86, foren=90, upperf=94, foref=90)
    f = Fig((100, 110), a); ground_fig(f)
    return std(f, eq if eq in ('dumbbell', 'kettlebell') else 'dumbbell')

def P_stand(i, eq):
    a = dict(neck=-90 if i == 0 else -70, uppern=90, foren=90, upperf=92, foref=92)
    f = Fig((100, 110), a); ground_fig(f); return std(f, None)

def P_cablefly(i, eq):
    a = dict(arm=-28, fore=-24) if i == 0 else dict(arm=58, fore=112)
    f = front_fig(a, eq)
    pr = []
    if eq in ('cable', None, 'other'):
        pr = [cable((16, 10), f.j['grL']), cable((184, 10), f.j['grR'])]
    if eq == 'machine':
        pr = [rect(10, 20, 14, GROUND-20, 3), rect(176, 20, 14, GROUND-20, 3)]
    return [DEFS] + pr + f.parts()

def P_abduct(i, eq, inward=False):
    spread = (114, 112) if (i == 1) != inward else (96, 92)
    a = dict(arm=96, fore=92, thigh=spread[0] - 22 if False else (70 if (i == 1) != inward else 92), shin=(70 if (i == 1) != inward else 90))
    f = front_fig(a, eq)
    return [DEFS] + f.parts()

def P_sidebend(i, eq):
    f = Front((100, 112), dict(arm=92, fore=92))
    low = max(f.j['toeR'][1], f.j['anR'][1] + 4); f.shift(0, GROUND - 2 - low)
    o = [DEFS] + f.parts('dumbbell' if eq in ('dumbbell', 'kettlebell', None, 'other') else None)
    if i == 1:
        hp = f.j['hip']
        return [DEFS, '<g transform="rotate(-12 %.1f %.1f)">' % hp] + o[1:] + ['</g>']
    return o

def P_facepull(i, eq):
    a = dict(uppern=-6, foren=-4, upperf=-4, foref=-2) if i == 0 else dict(uppern=-170, foren=-20, upperf=-168, foref=-18)
    f = Fig((90, 110), a); ground_fig(f)
    an = (184, f.j['head'][1])
    return std(f, eq, back=[rect(178, 6, 16, GROUND-6, 3)], front=[cable(an, f.j['grn'])])

def P_reardelt(i, eq):
    a = dict(torso=-22, thighn=80, shinn=96, thighf=82, shinf=98)
    if i == 0: a.update(uppern=86, foren=88, upperf=88, foref=90)
    else: a.update(uppern=-178, foren=-176, upperf=-176, foref=-174)
    f = Fig((96, 110), a); ground_fig(f)
    return std(f, 'dumbbell' if eq in (None, 'other') else eq)

def P_pullover(i, eq):
    up, fo = (-88, -90) if i == 0 else (178, 176)
    f, b = lying(None, up, fo, 0, eq)
    return std(f, 'dumbbell' if eq in (None, 'other') else eq, back=b)

def P_cardio(i, eq):
    return P_carry(i, None)[:0] + P_run(i)

def P_run(i):
    a = dict(torso=-80, thighn=40, shinn=120, thighf=118, shinf=150, uppern=150, foren=-60, upperf=40, foref=-40) if i == 0 else dict(torso=-80, thighn=118, shinn=150, thighf=40, shinf=120, uppern=40, foren=-40, upperf=150, foref=-60)
    f = Fig((100, 110), a); ground_fig(f)
    return render(f, None)

PATTERNS = {
 'bench': lambda i, e: P_bench(i, e, 'flat'), 'bench_incline': lambda i, e: P_bench(i, e, 'incline'),
 'bench_decline': lambda i, e: P_bench(i, e, 'decline'), 'chestpress': P_chestpress, 'fly': P_fly, 'cablefly': P_cablefly,
 'pushup': P_pushup, 'dip': P_dip, 'ohp': P_ohp, 'ohp_seated': lambda i, e: P_ohp(i, e, True), 'lateral': P_lateral,
 'frontraise': P_frontraise, 'shrug': P_shrug, 'uprightrow': P_uprightrow, 'row': P_row, 'cablerow': P_cablerow,
 'pulldown': P_pulldown, 'pullup': lambda i, e: P_pulldown(i, e, True), 'curl': P_curl, 'pushdown': P_pushdown,
 'ohext': P_ohext, 'skull': P_skull, 'squat': P_squat, 'legpress': P_legpress, 'lunge': P_lunge, 'deadlift': P_deadlift,
 'rdl': lambda i, e: P_deadlift(i, e, 'rdl'), 'hipthrust': P_hipthrust, 'bridge': lambda i, e: P_hipthrust(i, e, True),
 'legext': P_legext, 'legcurl': P_legcurl, 'calf': P_calf, 'hinge': P_hinge, 'backext': P_backext, 'swing': P_swing,
 'crunch': P_crunch, 'legraise': P_legraise, 'plank': P_plank, 'carry': P_carry, 'stand': P_stand, 'abduct': P_abduct,
 'adduct': lambda i, e: P_abduct(i, e, True), 'sidebend': P_sidebend, 'facepull': P_facepull, 'reardelt': P_reardelt,
 'pullover': P_pullover, 'run': lambda i, e: P_run(i),
}

def P_neck(i, eq, kind='flex'):
    if kind == 'lat':
        f = Front((100, 112), dict(arm=92, fore=92)); low = max(f.j['toeR'][1], f.j['anR'][1] + 4); f.shift(0, GROUND - 2 - low)
        o = [DEFS] + f.parts()
        if i == 1:
            h = f.j['head']; c = (h[0], h[1] + 14)
            o[-11:] = o[-11:]
            o = [x if 'ellipse' not in x else '<g transform="rotate(18 %.1f %.1f)">%s</g>' % (c[0], c[1], x) for x in o]
        return o
    n = {'flex': -52, 'ext': -122}[kind]
    a = dict(neck=-90 if i == 0 else n, uppern=90, foren=90, upperf=92, foref=92)
    f = Fig((100, 110), a); ground_fig(f); return std(f, None)

def P_kickback_g(i, eq):
    a = dict(torso=-4, front=86, neck=-14, uppern=90, foren=90, upperf=92, foref=92, thighn=92, shinn=180, footn=180, thighf=90, shinf=178, footf=180)
    if i == 1: a.update(thighn=192, shinn=186, footn=100)
    f = Fig((80, 130), a); anchor(f, 'knf', (f.j['knf'][0], GROUND-6))
    return std(f, None, back=[cable((20, GROUND-8), f.j['ann'])] if eq == 'cable' else [])

def P_kickback_t(i, eq):
    a = dict(torso=-24, thighn=76, shinn=98, thighf=78, shinf=100, uppern=168, foren=96 if i == 0 else 172, upperf=166, foref=94 if i == 0 else 170)
    f = Fig((96, 110), a); ground_fig(f)
    pr = [cable((184, GROUND-10), f.j['grn'])] if eq == 'cable' else []
    return std(f, 'dumbbell' if eq in (None, 'other') else eq, back=pr)

def P_straightarm(i, eq):
    a = dict(torso=-76, uppern=-34, foren=-30, upperf=-32, foref=-28) if i == 0 else dict(torso=-82, uppern=96, foren=94, upperf=98, foref=96)
    f = Fig((92, 110), a); ground_fig(f)
    an = (178, 12)
    return std(f, eq, back=[rect(172, 4, 16, GROUND-4, 3)], front=[cable(an, f.j['grn']) if eq != 'band' else band(an, f.j['grn'])])

def P_invrow(i, eq):
    best = None
    for t in [x/2 for x in range(-80, 0)]:
        a = dict(torso=t, front=t-90, neck=t, thighn=180+t*.15, shinn=180+t*.15, footn=-80, thighf=180+t*.15, shinf=180+t*.15, footf=-80)
        if i == 0: a.update(uppern=-92, foren=-90, upperf=-90, foref=-88)
        else: a.update(uppern=t+150, foren=-80, upperf=t+152, foref=-78)
        g = Fig((90, 140), a); anchor(g, 'grn', (122, 70))
        e = abs(max(g.j['heeln'][1], g.j['toen'][1]) - (GROUND - 4))
        if best is None or e < best[0]: best = (e, g)
    f = best[1]
    return std(f, None, back=[strut((150, 66), (150, GROUND), 4)], front=['<circle cx="122" cy="70" r="4" fill="url(#gm)" stroke="%s"/>' % EDGE])

def P_tib(i, eq):
    a = dict(uppern=90, foren=90, upperf=92, foref=92, torso=-94)
    if i == 1: a.update(footn=-30, footf=-30)
    f = Fig((100, 110), a); ground_fig(f); return std(f, None, back=[rect(f.j['hip'][0]-40, 40, 12, GROUND-40, 3)])

def P_twist(i, eq):
    a = dict(arm=-28, fore=-26, armL=206, foreL=204) if i == 0 else dict(arm=128, fore=124, armL=56, foreL=60)
    f = front_fig(a, eq)
    pr = [cable((186, 10), f.j['grR'])] if eq == 'cable' else []
    return [DEFS] + pr + f.parts()

def P_jack(i, eq):
    a = dict(arm=88, fore=90, thigh=93, shin=91) if i == 0 else dict(arm=-52, fore=-62, thigh=72, shin=74)
    f = front_fig(a, eq); return [DEFS] + f.parts()

def P_extrot(i, eq):
    a = dict(arm=92, fore=178 if i == 0 else 4)
    f = front_fig(a, eq)
    pr = [cable((14, f.j['grR'][1]), f.j['grR'])] if eq == 'cable' else []
    return [DEFS] + pr + f.parts('dumbbell' if eq == 'dumbbell' else None)

def P_wrist(i, eq):
    f = seated(dict(torso=-70, uppern=68, foren=4, upperf=70, foref=6, handn=34 if i == 0 else -40, handf=36 if i == 0 else -38))
    return std(f, eq, back=seat(f, False))

PATTERNS.update({'neck': P_neck, 'neck_ext': lambda i, e: P_neck(i, e, 'ext'), 'neck_lat': lambda i, e: P_neck(i, e, 'lat'),
 'kickback_g': P_kickback_g, 'kickback_t': P_kickback_t, 'straightarm': P_straightarm, 'invrow': P_invrow, 'tib': P_tib,
 'twist': P_twist, 'jack': P_jack, 'extrot': P_extrot, 'wrist': P_wrist})

import re
NUM = re.compile(r'(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)')
def bbox(parts):
    xs, ys = [], []
    for s in parts:
        s2 = re.sub(r'transform="[^"]*"', '', s)
        for m in re.finditer(r' d="([^"]*)"', s2):
            for x, y in NUM.findall(m.group(1)): xs.append(float(x)); ys.append(float(y))
        for m in re.finditer(r'cx="([-\d.]+)" cy="([-\d.]+)" r[x]?="([\d.]+)"', s2):
            x, y, r = map(float, m.groups()); xs += [x-r, x+r]; ys += [y-r, y+r]
        for m in re.finditer(r'<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"', s2):
            x, y, w, h = map(float, m.groups()); xs += [x, x+w]; ys += [y, y+h]
    return min(xs), min(ys), max(xs), max(ys)

def build_pair(name, eq):
    fr = [PATTERNS[name](i, eq) for i in (0, 1)]
    bs = [bbox(p) for p in fr]
    x0 = min(b[0] for b in bs); y0 = min(b[1] for b in bs); x1 = max(b[2] for b in bs); y1 = max(b[3] for b in bs)
    w = x1 - x0
    if y1 <= GROUND + 1.5:
        s = min(1.0, 188 / w, (GROUND - 8) / (GROUND - y0))
        cx = (x0 + x1) / 2
        tf = 'translate(%.2f %.2f) scale(%.4f) translate(%.2f %.2f)' % (100, GROUND, s, -cx, -GROUND)
    else:
        s = min(1.0, 188 / w, (GROUND - 8) / (y1 - y0))
        cx = (x0 + x1) / 2
        tf = 'translate(%.2f %.2f) scale(%.4f) translate(%.2f %.2f)' % (100, GROUND - (y1 - y0) * s, s, -cx, -y0)
    out = []
    for p in fr:
        defs = [x for x in p if x == DEFS]; rest = [x for x in p if x != DEFS]
        out.append(frame_svg([DEFS, floor(), '<g transform="%s">' % tf] + rest + ['</g>']))
    return out

def build(name, eq, i):
    parts = PATTERNS[name](i, eq)
    # centre horizontally using the drawing's joints is fiddly across props; parts are authored centred.
    return frame_svg([floor()] + parts) if name not in () else None
