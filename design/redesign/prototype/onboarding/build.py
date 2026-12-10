# Builds index.html: the app's own fonts inlined, the three logic files and the catalogue's names inlined.
#   python3 build.py [path-to-repo]
import base64,re,os,sys,json
REPO=sys.argv[1] if len(sys.argv)>1 else '../../../..'
src=open(os.path.join(REPO,'public/index.html')).read()
out=[]
for f in re.findall(r"@font-face\{[^}]*\}",src):
    m=re.search(r"font-family:'(\w+)';font-style:normal;font-weight:(\d+)",f); u=re.search(r"url\('fonts/([^']+)'\)",f)
    if not m or not u: continue
    fam,w=m.group(1),int(m.group(2))
    if (fam=='Onest' and w in (400,500,600,700)) or (fam=='Unbounded' and w==800):
        p=os.path.join(REPO,'public/fonts',u.group(1))
        if os.path.exists(p):
            out.append(f.replace("url('fonts/"+u.group(1)+"')","url(data:font/woff2;base64,"+base64.b64encode(open(p,'rb').read()).decode()+")"))
cat=open(os.path.join(REPO,'public/js/domain/catalog.js')).read()
a=cat.index('const CAT=['); b=cat.index('\n];',a)
CAT=[[m.group(1),m.group(2) or 'barbell'] for m in re.finditer(r"X\('([^']+)',\[[^\]]*\],(?:\[[^\]]*\]|null|undefined|0)?,?(?:'([a-z]*)')?",cat[a:b])]
h=open('proto.head.html').read()+open('proto.body.html').read()
h=h.replace('/*FONTS*/','\n'.join(out))
for tag,f in (('/*STATIONS*/','stations.js'),('/*WEEK*/','week.js'),('/*FLOW*/','flow.js')): h=h.replace(tag,open(f).read())
h=h.replace('/*CAT*/[]',json.dumps(CAT,separators=(',',':')))
# what each emphasis does to the week, computed by the app's own program logic (focus-table.js)
import subprocess
FT=subprocess.run(['node','focus-table.js','--repo',os.path.abspath(REPO),'--json'],capture_output=True,text=True,check=True).stdout.strip()
assert '/*FOCUS*/null' in h; h=h.replace('/*FOCUS*/null',FT)
open('index.html','w').write(h); print(len(out),'faces ·',len(CAT),'movements ·',len(h)//1024,'KB')
