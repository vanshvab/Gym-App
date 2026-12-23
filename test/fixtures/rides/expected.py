"""The numbers test/ride-files.test.js holds the app to, worked out without the app: python-fitparse
reads the FIT files, the standard library the XML, and the best efforts are found by the slow search
(every start, every length). Run: python expected.py > expected.json (pip install fitparse)."""
import gzip,io,json,math,os,sys,datetime as D,xml.etree.ElementTree as E
import fitparse
H=os.path.dirname(os.path.abspath(__file__)); B=[5,15,30,60,120,300,600,1200,1800,3600]; EP=D.datetime(1970,1,1)
def seconds(ts,vs,gap=10):
    out=[]
    for i in range(1,len(ts)):
        dt=round(ts[i]-ts[i-1])
        if dt<=0: continue
        out+= [None] if dt>gap or vs[i] is None else [vs[i]]*dt
    return out
def bests(s):
    r={}
    for n in B:
        top=None; pre=[0]; bad=[0]
        for x in s: pre.append(pre[-1]+(x or 0)); bad.append(bad[-1]+(x is None))
        for i in range(0,len(s)-n+1):
            if bad[i+n]==bad[i]:
                w=pre[i+n]-pre[i]; top=w if top is None or w>top else top
        if top: r[str(n)]=top/n
    return r
def np(s):
    s=[x for x in s if x is not None]
    if len(s)<30: return None
    m=[(sum(s[i-29:i+1])/30)**4 for i in range(29,len(s))]
    return (sum(m)/len(m))**.25
out={}
for f in sorted(os.listdir(H)):
    if not f.endswith('.fit.gz') or f.startswith('planned'): continue
    try: ms=list(fitparse.FitFile(io.BytesIO(gzip.open(os.path.join(H,f)).read()),check_crc=True).get_messages())
    except Exception as e: out[f]={'err':str(e)}; continue
    g=lambda n:[m.get_values() for m in ms if m.name==n]
    sec=lambda t:(t-EP).total_seconds() if isinstance(t,D.datetime) else t
    r=g('record'); t=[sec(x['timestamp']) for x in r]
    o=out[f]={'sessions':[{k:(sec(s[k]) if k=='start_time' else s[k]) for k in('sport','sub_sport','start_time','total_timer_time','total_distance','avg_heart_rate','max_heart_rate','avg_power','normalized_power','avg_cadence','total_ascent','total_calories','pool_length') if s.get(k) is not None} for s in [dict(s,avg_cadence=s.get('avg_cadence') or s.get('avg_running_cadence')) for s in g('session')]],'laps':len(g('lap')),
      'local':[str(a.get('local_timestamp')) for a in g('activity')],'utc':[str(a.get('timestamp')) for a in g('activity')],'records':len(r)}
    lp=g('lap')[:3]; o['lap3']=[[l.get('total_timer_time'),l.get('total_distance'),l.get('avg_heart_rate'),l.get('avg_power')] for l in lp]
    p=[x.get('power') for x in r]
    if any(p): s=seconds(t,p); o['best']=bests(s); o['np']=np(s); q=[x for x in s if x is not None]; o['pw']=sum(q)/len(q)
    h=[x.get('heart_rate') or None for x in r]
    if any(h):
        s=[x for x in seconds(t,h) if x is not None]; o['hrSecs']=len(s); o['hrMean']=sum(s)/len(s)
        o['z190']=[sum(1 for x in s if a<=x/190<b) for a,b in((0,.6),(.6,.7),(.7,.8),(.8,.9),(.9,9))]
root=E.fromstring(gzip.open(H+'/track.gpx.gz').read()); ns=root.tag.split('}')[0]+'}'; m=0; secs=0; n=0; first=None
for seg in root.iter(ns+'trkseg'):
    pts=[(math.radians(float(p.get('lat'))),math.radians(float(p.get('lon'))),p.findtext(ns+'time')) for p in seg.iter(ns+'trkpt')]
    # spherical law of cosines in vector form: another formula than the app's haversine
    v=[(math.cos(a)*math.cos(b),math.cos(a)*math.sin(b),math.sin(a)) for a,b,_ in pts]
    for a,b in zip(v,v[1:]):
        c=(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
        m+=6371008.8*math.atan2(math.sqrt(sum(x*x for x in c)),sum(x*y for x,y in zip(a,b)))
    tt=[D.datetime.strptime(p[2],'%Y-%m-%dT%H:%M:%SZ') for p in pts if p[2]]
    if tt: secs+=(tt[-1]-tt[0]).total_seconds(); first=first or str(tt[0]); n+=len(pts)
out['track.gpx.gz']={'m':m,'secs':secs,'first':first,'points':n}
for f in('run.tcx.gz','other.tcx.gz'):
    root=E.fromstring(gzip.open(H+'/'+f).read()); ns=root.tag.split('}')[0]+'}'; laps=list(root.iter(ns+'Lap')); num=lambda k:sum(float(l.findtext(ns+k) or 0) for l in laps)
    out[f]={'laps':len(laps),'secs':num('TotalTimeSeconds'),'m':num('DistanceMeters'),'kcal':num('Calories'),'start':laps[0].get('StartTime'),'hrMax':max(int(l.find(ns+'MaximumHeartRateBpm')[0].text) for l in laps),'sport':next(root.iter(ns+'Activity')).get('Sport')}
json.dump(out,sys.stdout,indent=1,default=str)
