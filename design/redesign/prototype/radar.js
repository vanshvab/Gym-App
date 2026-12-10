/* Concept 2 (Ivan, 10 Dec: "another style of the existing picture, a tap away; the radar itself needs a better design").
   The weekly volume card keeps everything it has; its picture gains a second style — the radar — beside the body.
   Positions and states come from the app's own domain/distribution.js; the sets per muscle are invented for the picture. */
const {boot}=require('/home/claude/gym-app/test/probe.js');const path=require('path'),fs=require('fs');const SEED=require('./seed.js');
const CSS=fs.readFileSync(path.join(__dirname,'full.js'),'utf8').match(/const CSS=`([\s\S]*?)`;/)[1]+`
 .pvsw{display:flex;justify-content:center;margin:18px 0 6px}
  .pvsw{padding:0 4px}.pvsw .seg{display:flex;width:100%}.pvsw .seg button{flex:1;min-height:40px;display:flex;align-items:center;justify-content:center;text-align:center}
 .prd{display:flex;flex-direction:column;align-items:center;gap:10px;padding:6px 0 4px}
 .prd h4{margin:6px 0 0;font:600 17px/1.25 var(--font-ui);color:var(--fg);text-align:center}
 .prd p{margin:0;font-size:13px;color:var(--fg-3);text-align:center}
 .prd svg{display:block;width:100%;max-width:360px;height:auto;overflow:visible}
 .prd .band{fill:color-mix(in srgb,var(--hi) 9%,transparent)}
 .prd .ring{fill:none;stroke:var(--line);stroke-width:1}
 .prd .ring.mid{stroke-dasharray:2 4}
 .prd .ring.edge{stroke:color-mix(in srgb,var(--fg-3) 75%,transparent);stroke-width:1.2}
 .prd .spoke{stroke:var(--line);stroke-width:1}
 .prd .was{fill:color-mix(in srgb,var(--fg-3) 26%,transparent);stroke:var(--fg-3);stroke-width:1.3;stroke-linejoin:round}
 .prd .now{stroke:var(--hi);stroke-width:2.6;stroke-linejoin:round;filter:drop-shadow(0 0 10px color-mix(in srgb,var(--hi) 55%,transparent))}
 .prd .dot{fill:var(--card,var(--tile));stroke:var(--hi);stroke-width:2.6}
 .prd .dot.none,.prd .dot.below{stroke:var(--warn)} .prd .dot.above{stroke:var(--bad)}
 .prd .nm{fill:var(--fg);font:600 13px var(--font-ui)}
 .prd .vl{fill:var(--fg-3);font:500 11.5px var(--font-ui);font-variant-numeric:tabular-nums}
 .prd .vl .w{fill:var(--warn)}
 .prd .rl{fill:var(--fg-3);font:500 11px var(--font-ui)}
 .pper{margin:10px 4px 2px}.pper>*{display:flex;flex-wrap:nowrap;gap:6px;margin:0}.pper button{flex:1 1 0;padding:0 6px;min-width:0;white-space:nowrap;text-align:center;justify-content:center}.ptl{margin-top:16px}
 .pleg{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:center;font-size:13px;color:var(--fg-2)}
 .pleg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
 .pleg .n{background:var(--hi)} .pleg .p{background:var(--fg-3)} .pleg .z{background:color-mix(in srgb,var(--hi) 22%,transparent);outline:1px solid color-mix(in srgb,var(--fg-3) 75%,transparent)}`;
function draw(view){
  const dir={chest:12,back:14,traps:5,fdelt:4,sdelt:12,rdelt:6,biceps:12,triceps:10,forearm:8,quads:5,hams:6,calves:6,abs:6};
  const prev={chest:8,back:11,traps:4,fdelt:3,sdelt:16,rdelt:8,biceps:10,triceps:7,forearm:8,quads:10,hams:8,calves:10,abs:8};
  const cur=distShape(dir,{},'group').filter(a=>a.k!=='neck'), was={};
  distShape(prev,{},'group').forEach(a=>was[a.k]=a);
  const n=cur.length, W=360, H=318, cx=W/2, cy=158, R=104;
  const pt=(i,r)=>{const a=-Math.PI/2+i*2*Math.PI/n;return[cx+Math.cos(a)*r,cy+Math.sin(a)*r]};
  const f=x=>Math.round(x*10)/10;
  /* A polygon with its corners eased: each corner is cut `d` back along both edges and joined by a curve. */
  const soft=(ps,d)=>{let h='';const m=ps.length;for(let i=0;i<m;i++){const p=ps[i],a=ps[(i+m-1)%m],b=ps[(i+1)%m];
    const cut=(q)=>{const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1,k=Math.min(d,l/2)/l;return[p[0]+dx*k,p[1]+dy*k]};
    const s=cut(a),e=cut(b);h+=(i?'L':'M')+f(s[0])+' '+f(s[1])+' Q'+f(p[0])+' '+f(p[1])+' '+f(e[0])+' '+f(e[1])+' '}return h+'Z'};
  const ring=i=>soft(cur.map((_,j)=>pt(j,R*i/3)),10*i/3+3);
  const sc=p=>R*Math.min(p,DIST_MAX)/3;
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Розподіл обсягу за групами мʼязів: грудень проти листопада">'+
    '<defs><radialGradient id="prg" gradientUnits="userSpaceOnUse" cx="'+cx+'" cy="'+cy+'" r="'+R+'">'+
    '<stop offset="0" style="stop-color:var(--hi);stop-opacity:.5"/><stop offset="1" style="stop-color:var(--hi);stop-opacity:.16"/></radialGradient></defs>';
  s+='<path class="band" fill-rule="evenodd" d="'+ring(3)+' '+ring(1)+'"/>';
  s+='<path class="ring" d="'+ring(1)+'"/><path class="ring mid" d="'+ring(2)+'"/><path class="ring edge" d="'+ring(3)+'"/>';
  cur.forEach((_,j)=>{const p=pt(j,R);s+='<line class="spoke" x1="'+cx+'" y1="'+cy+'" x2="'+f(p[0])+'" y2="'+f(p[1])+'"/>'});
  s+='<path class="was" d="'+soft(cur.map((a,j)=>pt(j,sc(was[a.k]?was[a.k].pos:0))),4)+'"/>';
  const ps=cur.map((a,j)=>pt(j,sc(a.pos)));
  s+='<path class="now" fill="url(#prg)" d="'+soft(ps,4)+'"/>';
  cur.forEach((a,j)=>{s+='<circle class="dot '+a.state+'" cx="'+f(ps[j][0])+'" cy="'+f(ps[j][1])+'" r="4.6"/>'});
  cur.forEach((a,j)=>{const p=pt(j,R+16),dx=p[0]-cx,top=p[1]<cy-R*0.6,bot=p[1]>cy+R*0.6;
    const anc=Math.abs(dx)<6?'middle':(dx>0?'start':'end'), y=top?p[1]-12:bot?p[1]+12:p[1]-2;
    const b=was[a.k]?was[a.k].n:0, d=Math.round((a.n-b)*10)/10;
    const dl=d>0?'↑ '+d:d<0?'↓ '+String(-d):'=';
    s+='<text class="nm" x="'+f(p[0])+'" y="'+f(y)+'" text-anchor="'+anc+'">'+esc(MUS_GROUPS.find(g=>g.k===a.k).n)+'</text>'+
       '<text class="vl" x="'+f(p[0])+'" y="'+f(y+15)+'" text-anchor="'+anc+'">'+(a.state==='below'||a.state==='none'?'<tspan class="w">':'<tspan>')+a.n+'</tspan> · '+dl+'</text>'});
  s+='</svg>';
  const low=cur.filter(a=>a.state==='below'||a.state==='none').map(a=>MUS_GROUPS.find(g=>g.k===a.k).n);
  const head=low.length?low.join(', ')+' — нижче мінімуму. Решта в зоні росту.':'Усі групи в зоні росту.';
  const seg='<div class="pvsw"><div class="seg" role="group" aria-label="Вигляд">'+
    '<button aria-pressed="'+(view==='body')+'">Тіло</button><button aria-pressed="'+(view==='radar')+'">Радар</button></div></div>';
  const vb=document.querySelector('#progvol .vcbody');
  const per=uiChips([['w','Тиждень'],['m','Місяць'],['q','3 місяці'],['y','Рік']],'m','void');
  const tiles=uiTiles([{label:'Тренувань',value:'11',sub:'↓ 2 · було 13'},{label:'Тривалість, год:хв',value:'12:40',sub:'↓ 1:50 · було 14:30'},
    {label:'Тоннаж',value:'64 т',sub:'↑ 3 т · було 61'},{label:'Робочі сети',value:'142',sub:'↓ 9 · було 151'}]);
  if(view==='radar')vb.innerHTML=seg+'<div class="pper">'+per+'</div><div class="prd"><h4>'+esc(head)+'</h4>'+s+
    '<div class="pleg"><span><i class="n"></i>Грудень</span><span><i class="p"></i>Листопад</span><span><i class="z"></i>Зона росту</span></div>'+
    '<p>Число — сети за тиждень у середньому, стрілка — зміна проти листопада. Зона росту — від MEV до MRV кожного мʼяза.</p></div><div class="ptl">'+tiles+'</div>';
  else vb.insertAdjacentHTML('afterbegin',seg);
}
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',state:SEED,clock:'2026-12-10T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  const pg=P.page;
  await pg.addScriptTag({path:path.join(__dirname,'inject.js')});await pg.addStyleTag({content:CSS});
  await pg.addStyleTag({content:'nav.tabbar{background:var(--bg) !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important}'});
  fs.mkdirSync('radar',{recursive:true});
  for(const th of ['dark','light'])for(const view of ['radar','body']){
    if(view==='body'&&th==='light')continue;
    await pg.evaluate(function(a){ST.settings.theme=a.th;applyTheme();NAV=[];TAB='prog';PS.stats='gym';render();pAfter();(0,eval)('('+a.draw+')')(a.view);},{th:th,view:view,draw:draw.toString()});
    await pg.waitForTimeout(400);
    await pg.evaluate(()=>{const e=document.querySelector('#progvol .pvsw');const r=e.getBoundingClientRect();window.scrollTo(0,window.scrollY+r.top-150)});
    await pg.waitForTimeout(300);
    await pg.screenshot({path:path.join('radar','v2-'+view+'-'+th+'.png')});
    if(view==='radar'){await pg.setViewportSize({width:390,height:2400});await pg.waitForTimeout(200);await pg.evaluate(()=>{document.querySelector('nav.tabbar').style.display='none'});await (await pg.$('#progvol .vcbody')).screenshot({path:path.join('radar','v3-'+th+'.png')});await pg.evaluate(()=>{document.querySelector('nav.tabbar').style.display=''});await pg.setViewportSize({width:390,height:844})}
    console.log('shot',view,th);
  }
  console.log('errors',P.errors.slice(0,3));await P.close();
})().catch(e=>{console.error(String(e.stack||e).slice(0,600));process.exit(1)});
