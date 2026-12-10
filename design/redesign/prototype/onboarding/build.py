import base64,re,os
F='../../../../public/fonts/'
src=open('../../../../public/index.html').read()
faces=re.findall(r"@font-face\{[^}]*\}",src)
out=[]
for f in faces:
    m=re.search(r"font-family:'(\w+)';font-style:normal;font-weight:(\d+)",f); u=re.search(r"url\('fonts/([^']+)'\)",f)
    if not m or not u: continue
    fam,w=m.group(1),int(m.group(2))
    if (fam=='Onest' and w in (400,500,600,700)) or (fam=='Unbounded' and w==800):
        p=F+u.group(1)
        if not os.path.exists(p): continue
        b=base64.b64encode(open(p,'rb').read()).decode()
        out.append(f.replace("url('fonts/"+u.group(1)+"')","url(data:font/woff2;base64,"+b+")"))
h=open('proto.src.html').read().replace('/*FONTS*/','\n'.join(out)).replace('/*FLOW*/',open('flow.js').read())
open('index.html','w').write(h); print(len(out),'faces',len(h)//1024,'KB')
