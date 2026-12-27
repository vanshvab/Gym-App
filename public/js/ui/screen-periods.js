/* OVERHUMAN — comparing two periods (Ivan, 25 Dec, of the picture: «Супер», «Дуже кайфово»)

     periodsOpen(k)   opens the screen; k, when given, is the line of the chart to open on: gym, run, bike, weight, sleep
     the way in: a tile of the strip in Statistics (ui/progress-strip.js)

   What may be said is domain/compare-periods.js, what is shown is the person's set (domain/compare-sets.js, its screens
   in ui/screen-periods-set.js); here it is only drawn. Redrawn 27 Dec («зручнішою, стильовішою і професійнішою»; of the
   picture: «Виглядає гарно і професійно… публікуй»): the first period is the area's blue everywhere and the second grey;
   both are named on top with "a year ago" and "previous" at one tap; then the sets, the totals, what changed most, one
   chart, and a card an area. A change is a number in the text's own colour: less weight or fewer calories is not good or
   bad here. */

const PP_NAME={gym:'periods.gym',run:'periods.run',bike:'periods.bike',other:'periods.other',body:'periods.body',food:'periods.food',weight:'periods.weight',sleep:'periods.sleep',rhr:'periods.rhr'};
const ppHue=k=>k==='food'?'var(--acc-food)':k==='body'?'var(--acc-health)':sportHue(k);
/* Four corners: the whole screen. */
ICON.scanFull='<path d="M4 9V6.5A2.5 2.5 0 0 1 6.5 4H9" /><path d="M15 4h2.5A2.5 2.5 0 0 1 20 6.5V9" /><path d="M20 15v2.5a2.5 2.5 0 0 1-2.5 2.5H15" /><path d="M9 20H6.5A2.5 2.5 0 0 1 4 17.5V15" />';
const PP_ICON={gym:'gym',run:'run',bike:'bike',other:'other',body:'heart',food:'food'};
const ppIc=k=>'<span class="pp-ic" style="--pp:'+ppHue(k)+'" aria-hidden="true">'+icon(PP_ICON[k],18)+'</span>';
const ppPair=()=>duoPair(viewOf('periods.a',''),viewOf('periods.b',''));

function periodsOpen(k){if(!proHas('periods')){proOpen('periods');return}if(k)viewSet('periods.chart',k);go('periods')}
/* The screen reached another way (the app opened again on it, a draft of dates) while the plan has it closed. */
const ppShut=()=>uiScreen({title:t('periods.title'),compact:true,body:uiList([uiRow({label:esc(t('pro.whyPer')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('periods')"})])});

/* ---------- the names of the periods ---------- */
/* The season of a month by the calendar, the other way round south of the equator. */
const PP_SEASON=[['periods.winter','periods.sWinter'],['periods.spring','periods.sSpring'],['periods.summer','periods.sSummer'],['periods.autumn','periods.sAutumn']];
const ppSeason=x=>PP_SEASON[(+x.from.slice(5,7)%12/3+(smoSouth([],ST)?2:0))%4];
const ppYears=x=>x.from.slice(0,4)===x.to.slice(0,4)?x.from.slice(0,4):x.from.slice(0,4)+'/'+x.to.slice(2,4);
const ppStage=e=>e.k==='m'?e.name||t('periods.stage'):DIET_KIND_N[e.kind];
function ppName(x){
  if(x.k==='e'){const e=duoStages().find(s=>s.id===x.id);if(e)return ppStage(e)}
  if(x.k==='w')return t('periods.wk',{date:calDate(x.from)});
  if(x.k==='h')return t(x.from.slice(5,7)==='01'?'periods.h1':'periods.h2',{y:x.from.slice(0,4)});
  return x.k==='m'?calMonthName(x.from):x.k==='s'?t(ppSeason(x)[0],{y:ppYears(x)}):x.k==='y'?x.from.slice(0,4):t('periods.own',{y:ppYears(x)});
}
/* The days really compared; the year is in the name. */
const ppDates=(x,to)=>t('periods.span',{a:calDate(x.from),b:calDate(to||x.end)});
/* The heads of the columns: the years when the same time of the year is compared, else what tells the two apart. */
function ppHeads(P){
  const a=P.a, b=P.b, f=x=>x.k==='y'||a.from.slice(5)===b.from.slice(5)?(x.k==='s'?ppYears(x):x.from.slice(0,4)):
    x.k==='m'?fmtDate(x.from,{month:'short'}).replace('.',''):x.k==='s'?t(ppSeason(x)[1]):calDate(x.from);
  return[f(a),f(b)];
}

/* ---------- a number ---------- */
/* What is written, and the value it stands for: the change is worked out from the two written numbers, so anyone can
   check it. */
const PP_FMT={
  n:v=>[Math.round(v),fmtNum(Math.round(v))], h0:v=>v<10?PP_FMT.d1(v):PP_FMT.n(v), d1:v=>{const r=Math.round(v*10)/10;return[r,fmtNum(r)]},
  kg:v=>PP_FMT.d1(v), km:v=>PP_FMT.d1(v), h:v=>PP_FMT.d1(v), bw:v=>{const r=Math.round(v*10)/10;return[r,fmtFix(r,1)]}, w:v=>PP_FMT.n(v), bpm:v=>PP_FMT.n(v), ms:v=>PP_FMT.n(v),
  min:v=>[Math.round(v),fmtDur(Math.round(v))], pace:v=>[Math.round(v),fmtDur(Math.round(v))]
};
const PP_LEVEL=['bw','bpm','min','pace'];                      // always said in its own unit: 3 % of a pulse tells nobody anything
function ppUnits(f,d){
  if(f==='pace')return d?t('periods.dSec',{n:fmtSigned(d)}):'0';
  if(f==='min')return d?t('periods.dMin',{n:fmtSigned(d)}):'0';
  return f==='bw'?fmtSigned(d,1):fmtSigned(d);
}
function ppPct(a,b){const p=Math.round((a/b-1)*100);return p>999?t('periods.times',{n:fmtNum(Math.round(a/b))}):fmtSigned(p)+'%'}
function ppChange(f,a,b){
  const d=Math.round((a-b)*10)/10;
  return PP_LEVEL.indexOf(f)>=0||!(b>0)?ppUnits(f,d):ppPct(a,b);
}
/* The change as the person asked for it: percent, the number, or both (the second one small, under the first). */
const ppDiffAs=()=>{const v=viewOf('periods.diff','p');return v==='n'||v==='b'?v:'p'};
function ppDiff(f,a,b){
  const as=ppDiffAs(), d=Math.round((a-b)*10)/10, lvl=PP_LEVEL.indexOf(f)>=0||!(b>0);
  return as==='n'?[ppUnits(f,d),'']:[ppChange(f,a,b),as==='b'&&b>0?lvl?ppPct(a,b):ppUnits(f,d):''];
}
const ppDiffHtml=(f,a,b)=>{const d=ppDiff(f,a,b);return'<b>'+esc(d[0])+'</b>'+(d[1]?'<small>'+esc(d[1])+'</small>':'')};
const PP_ROW={sets:['periods.sets','periods.perWeek'],dist:['periods.dist','periods.kmWeek'],easy:['periods.pace','periods.paceEasy'],pace:['periods.pace','periods.paceAll'],
  far:['periods.far','periods.kmSub'],w20:['periods.w20','periods.w20Sub'],weight:['periods.weight','periods.weightSub'],sleep:['periods.sleep','periods.sleepSub'],
  rhr:['periods.rhr','periods.rhrSub'],hrv:['periods.hrv','periods.hrvSub'],steps:['periods.steps','periods.stepsSub'],kcal:['periods.kcal','periods.kcalSub'],prot:['periods.prot','periods.protSub'],
  grec:['periods.grec','periods.whole'],lift:[null,'periods.liftSub'],ltop:[null,'periods.ltopSub'],lvol:[null,'periods.lvolSub'],mus:[null,'periods.musSub'],sport:[null,'periods.hWeek']};
/* A mean week over the whole period loses its "a week". */
const PP_WHOLE={sets:'periods.whole',dist:'periods.kmWhole',lvol:'periods.lvolWhole',mus:'periods.musWhole',sport:'periods.hWhole'};
const ppRowName=r=>r.k==='lift'||r.k==='ltop'||r.k==='lvol'?exTitle(r.id):r.k==='sport'?smoName(r.id):r.k==='mus'?tr(MUS[r.id].n):t(PP_ROW[r.k][0]);
const ppWhole=()=>viewOf('periods.vol','w')==='a';
const ppRowSub=r=>t(r.w&&ppWhole()?PP_WHOLE[r.k]:PP_ROW[r.k][1]);
const ppRead=(P,r)=>ppWhole()?duoAll(P,r):r;

/* ---------- a row, three ways ---------- */
const PP_LOOKS=['bars','table','lines'], PP_LOOK_N={bars:'periods.look_bars',table:'periods.look_table',lines:'periods.look_lines'};
const ppLook=()=>{const v=viewOf('periods.look','bars');return PP_LOOKS.indexOf(v)>=0?v:'bars'};
/* An amount is two bars from zero. A level (weight, sleep, pulse, pace) is two marks on one line: from zero their bars
   would always look the same. */
function ppBars(r,a,b){
  if(PP_LEVEL.indexOf(r.f)>=0){
    const mid=(r.a+r.b)/2, w=Math.max(Math.abs(r.a-r.b)*1.5,Math.abs(mid)*.06)||1, x=v=>(50+(v-mid)/w*70), xa=x(r.a), xb=x(r.b), up=r.a<r.b;
    return'<span class="pp-db"><span'+(up?' class="hi"':'')+'>'+esc(up?a:b)+'</span><span class="pp-dt"><u style="left:'+Math.min(xa,xb).toFixed(1)+'%;width:'+Math.abs(xa-xb).toFixed(1)+'%"></u><i class="b" style="left:'+xb.toFixed(1)+'%"></i><i class="a" style="left:'+xa.toFixed(1)+'%"></i></span><span'+(up?'':' class="hi"')+'>'+esc(up?b:a)+'</span></span>';
  }
  const m=Math.max(r.a,r.b)||1, bar=(v,c)=>'<span class="pp-br"><i class="'+c+'" style="width:'+(v>0?Math.max(1,v/m*100):0).toFixed(1)+'%"></i></span>';
  return'<span class="pp-bs">'+bar(r.a,'a')+'<span class="hi">'+esc(a)+'</span>'+bar(r.b,'b')+'<span>'+esc(b)+'</span></span>';
}
function ppSpark(P,r,rid,a,b){
  const L=duoLine(P,rid); if(!L)return ppBars(r,a,b);
  const v=L.a.concat(L.b).filter(x=>x!=null), lo=L.sum?0:Math.min(...v), hi=Math.max(...v), W=200, H=44, X=i=>4+i/(L.a.length-1)*(W-8), Y=x=>hi>lo?H-4-(x-lo)/(hi-lo)*(H-8):H/2;
  return'<span class="pp-sp"><svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true">'+ppPath(L.b,X,Y,'b',2)+ppPath(L.a,X,Y,'a',2.6)+'</svg><span class="hi">'+esc(a)+'</span><span>'+esc(b)+'</span></span>';
}
function ppRow(P,A,r0,H){
  const r=ppRead(P,r0), rid=duoRid(A,r0), a=PP_FMT[r.f](r.a), b=PP_FMT[r.f](r.b), name=ppRowName(r), sub=ppRowSub(r), on="periodsChartOpen('"+ppJs(rid)+"')", look=ppLook();
  if(look==='table')return'<tr data-r="'+r.k+'"><th scope="row"><button type="button" onclick="'+on+'"><b>'+esc(name)+'</b><small>'+esc(sub)+'</small></button></th><td><b>'+esc(a[1])+'</b></td><td>'+esc(b[1])+'</td><td class="pp-d">'+ppDiffHtml(r.f,a[0],b[0])+'</td></tr>';
  return'<button type="button" class="pp-r" data-r="'+r.k+'" aria-label="'+esc(t('periods.rowAria',{name:name+', '+sub,pa:H[0],a:a[1],pb:H[1],b:b[1],d:ppDiff(r.f,a[0],b[0]).filter(Boolean).join(', ')}))+'" onclick="'+on+'"><span class="pp-rl"><span><b>'+esc(name)+'</b> <small>'+esc(sub)+'</small></span><span class="pp-d">'+ppDiffHtml(r.f,a[0],b[0])+'</span></span>'+
    (look==='lines'?ppSpark(P,r,rid,a[1],b[1]):ppBars(r,a[1],b[1]))+'</button>';
}
/* The same row on its own page, where it leads nowhere further. */
function ppRowStill(P,r0,H){
  const r=ppRead(P,r0), a=PP_FMT[r.f](r.a), b=PP_FMT[r.f](r.b);
  return'<div class="pp-r"><span class="pp-rl"><small>'+esc(ppRowSub(r))+'</small><span class="pp-d">'+ppDiffHtml(r.f,a[0],b[0])+'</span></span>'+ppBars(r,a[1],b[1])+'</div>';
}
const ppFolds=()=>viewOf('periods.fold','').split(',').filter(Boolean);
function periodsFold(k){const l=ppFolds(), i=l.indexOf(k);if(i<0)l.push(k);else l.splice(i,1);viewSet('periods.fold',l.join(','));render()}
function ppArea(P,A,H){
  const shut=ppFolds().indexOf(A.k)>=0, rows=()=>A.rows.map(r=>ppRow(P,A.k,r,H)).join('');
  return'<div class="card pp-area" data-a="'+A.k+'"><h3 class="pp-ah"><button type="button" aria-expanded="'+(!shut)+'" onclick="periodsFold(\''+A.k+'\')">'+ppIc(A.k)+'<span>'+esc(t(PP_NAME[A.k]))+'</span>'+icon(shut?'down':'up',16)+'</button></h3>'+
    (shut?'':ppLook()==='table'?'<table class="pp-t"><thead><tr><td></td><th scope="col">'+esc(H[0])+'</th><th scope="col">'+esc(H[1])+'</th><th scope="col">'+esc(t('periods.diff'))+'</th></tr></thead><tbody>'+rows()+'</tbody></table>':rows())+'</div>';
}
const PP_TOT={work:'periods.work',hours:'periods.hours',rec:'periods.rec',km:'periods.km'};
function ppTotals(l){
  const bar=(v,r,c)=>'<i class="'+c+'" style="width:'+(v/(Math.max(r.a,r.b)||1)*100).toFixed(1)+'%"></i>';
  return'<div class="card pp-tot" style="--n:'+l.length+'">'+l.map(r=>'<div data-r="'+r.k+'"><small>'+esc(t(PP_TOT[r.k]))+'</small><b>'+esc(PP_FMT[r.f](r.a)[1])+'</b><span class="pp-tb" aria-hidden="true">'+bar(r.a,r,'a')+bar(r.b,r,'b')+'</span><small>'+esc(t('periods.was',{n:PP_FMT[r.f](r.b)[1]}))+'</small></div>').join('')+'</div>';
}
function ppTop(P,areas){
  const l=viewOf('periods.top',1)?duoTop(areas):[]; if(!l.length)return'';
  return'<div class="card pp-top"><h3>'+esc(t('periods.top'))+'</h3>'+l.map(function(x){
    const r=ppRead(P,x.row), a=PP_FMT[r.f](r.a), b=PP_FMT[r.f](r.b);
    return'<button type="button" class="pp-r" onclick="periodsChartOpen(\''+ppJs(duoRid(x.k,x.row))+'\')">'+ppIc(x.k)+'<span class="g"><b>'+esc(x.k==='gym'||x.k==='other'||x.k==='food'||x.k==='body'?ppRowName(r):t('periods.topName',{area:t(PP_NAME[x.k]),name:ppRowName(r).toLowerCase()}))+'</b><small>'+esc(t('periods.vs',{a:a[1],b:b[1],u:r.k==='dist'&&!ppWhole()?t('periods.kmWk'):ppRowSub(r)}))+'</small></span><span class="pp-d">'+ppDiffHtml(r.f,a[0],b[0])+'</span></button>'}).join('')+'</div>';
}

/* ---------- the chart ---------- */
/* The least a scale spans when it does not start from zero, so that a change of nothing does not look like a climb, and
   the steps it may take. */
const PP_SPAN={bw:[4,[1,2,5,10,20]],min:[120,[30,60,120,240]],pace:[60,[15,30,60,120,240]],bpm:[10,[2,5,10,20,50]],ms:[20,[5,10,20,50]],kg:[20,[5,10,20,50,100]],w:[40,[10,20,50,100,200]]};
const PP_STEP=[.5,1,2,5,10,15,20,25,50,100,150,200,250,500,1000,2000,2500,5000,10000,20000,50000,100000];
const PP_LMODES=['w','c','d'];
const ppW=()=>Math.max(220,Math.min(500,(document.documentElement.clientWidth||390)-76));
const ppVal=(f,v)=>v==null?t('periods.none'):PP_FMT[f](v)[1];
let PPNOW=null;
function ppScale(f,all,zero){
  const hi=Math.max(...all), lo=Math.min(...all), c=!zero&&PP_SPAN[f];
  if(!c){const top=Math.max(hi,1), s=PP_STEP.find(x=>top/x<=3.4)||Math.ceil(top/3);return{lo:0,hi:Math.ceil(top/s-1e-9)*s,s}}
  const mid=(hi+lo)/2, w=Math.max(hi-lo,c[0])/2, s=c[1].find(x=>w*2/x<=3)||c[1][c[1].length-1];
  return{lo:Math.max(0,Math.floor((mid-w)/s)*s),hi:Math.ceil((mid+w)/s)*s,s};
}
/* A week with no value breaks the line; a week alone between two such is a dot. */
function ppPath(l,X,Y,c,w){
  const o=[], q=v=>v.toFixed(1);let r=null;
  l.forEach((v,i)=>{if(v==null)r=null;else{if(!r)o.push(r=[]);r.push([X(i),Y(v)])}});
  return o.map(p=>p.length>1?'<path class="pp-ln '+c+'" d="M'+p.map(z=>q(z[0])+' '+q(z[1])).join('L')+'" stroke-width="'+w+'"/>':'<rect class="pp-dot '+c+'" x="'+q(p[0][0]-3)+'" y="'+q(p[0][1]-3)+'" width="6" height="6" rx="2"/>').join('');
}
/* The row a line stands for, among those on the screen; the one chosen, or the first with a line. */
function ppLines(P,areas){return areas.reduce((o,A)=>o.concat(A.rows.map(r=>({area:A.k,r,rid:duoRid(A.k,r)}))),[])}
function ppChosen(P,areas){
  const l=ppLines(P,areas), want=viewOf('periods.chart',''), at=l.find(x=>x.rid===want&&duoLine(P,x.rid));
  return at||l.find(x=>duoLine(P,x.rid))||null;
}
const ppModes=L=>L.sum?PP_LMODES:['w','d'];
const ppMode=L=>{const m=viewOf('periods.mode','w');return ppModes(L).indexOf(m)>=0?m:'w'};
function ppPlot(P,x,H,HT){
  const L=duoLine(P,x.rid), f=x.r.f, mode=ppMode(L), a=mode==='c'?duoGrow(L.a):L.a, b=mode==='c'?duoGrow(L.b):L.b, n=a.length, W=ppW(), dif=mode==='d';
  const d=dif?a.map((v,i)=>v==null||b[i]==null?null:v-b[i]):null, x0=f==='min'||f==='pace'||f==='n'?44:36, y0=HT-30, top=12, q=v=>v.toFixed(1), X=i=>x0+6+i/(n-1)*(W-x0-14);
  let S;
  if(dif){const m=Math.max(...d.filter(v=>v!=null).map(Math.abs),f==='pace'||f==='min'?15:1), s=PP_STEP.find(z=>m/z<=2)||Math.ceil(m/2);S={lo:d.some(v=>v<0)?-Math.ceil(m/s)*s:0,hi:d.some(v=>v>0)||!d.some(v=>v<0)?Math.ceil(m/s)*s:0,s}}
  else S=ppScale(f,a.concat(b).filter(v=>v!=null),L.sum);
  const Y=v=>y0-(v-S.lo)/(S.hi-S.lo)*(y0-top), lab=v=>f==='min'||f==='pace'?(v<0?'−':dif&&v>0?'+':'')+fmtDur(Math.abs(v)):dif?fmtSigned(v):fmtNum(v);
  let g='';
  for(let v=S.lo;v<=S.hi+1e-9;v+=S.s)g+='<path d="M'+x0+' '+q(Y(v))+'H'+W+'" stroke="var(--line)"/><text x="'+(x0-8)+'" y="'+q(Y(v)+4)+'" text-anchor="end">'+esc(lab(v))+'</text>';
  g+=ppTicks(P,n,X,W,HT-8,L.step);
  if(dif){const w=Math.max(3,Math.min(26,(W-x0)/n*.6));d.forEach((v,i)=>{if(v)g+='<rect class="pp-dot '+(v>0?'a':'b')+'" x="'+q(Math.max(x0,Math.min(W-w,X(i)-w/2)))+'" y="'+q(Math.min(Y(v),Y(0)))+'" width="'+q(w)+'" height="'+q(Math.max(1,Math.abs(Y(v)-Y(0))))+'" rx="'+q(Math.min(3,w/3))+'"/>'})}
  else{
    if(L.sum)g+='<path class="pp-fill" d="M'+q(X(0))+' '+y0+a.map((v,i)=>'L'+q(X(i))+' '+q(Y(v))).join('')+'L'+q(X(n-1))+' '+y0+'z"/>';
    g+=ppPath(b,X,Y,'b',2.4)+ppPath(a,X,Y,'a',3);
  }
  let i=n-1;while(i>0&&(a[i]==null||b[i]==null))i--;
  PPNOW={f,mode,step:L.step,a,b,H,x0:X(0),x1:X(n-1),W,Y,i};
  g+='<path class="pp-cur" d="M0 '+(top-6)+'V'+y0+'" transform="translate('+q(X(i))+' 0)"/>'+(dif?'':['b','a'].map(c=>{const v=(c==='a'?a:b)[i];return'<rect class="pp-at '+c+'" x="-5.5" y="-5.5" width="11" height="11" rx="3.8"'+(v==null?' visibility="hidden"':' transform="translate('+q(X(i))+' '+q(Y(v))+')"')+'/>'}).join(''));
  const r0=l=>{const v=l.filter(z=>z!=null);return[ppVal(f,Math.min(...v)),ppVal(f,Math.max(...v))]}, ra=r0(a), rb=r0(b), name=ppChName(x);
  return'<div class="pp-read" role="status" aria-live="polite">'+ppReadHtml(i)+'</div><svg class="pp-svg" viewBox="0 0 '+W+' '+HT+'" role="img" aria-label="'+esc(t('periods.aria',{t:name,pa:H[0],pb:H[1],a0:ra[0],a1:ra[1],b0:rb[0],b1:rb[1]}))+'" onpointerdown="ppTouch(event)" onpointermove="ppTouch(event)">'+g+'</svg>'+
    uiSeg({items:ppModes(L).map(m=>[m,t(m==='w'?L.step>1?'periods.modeW':'periods.modeD':m==='c'?'periods.modeC':'periods.modeX')]),cur:mode,act:'periodsMode({v})',id:'periodmode',label:t('periods.mode')});
}
/* The numbers under the finger. In a line that adds up they are the sums from the first day on. */
function ppReadHtml(i){
  const N=PPNOW, a=N.a[i], b=N.b[i], at=N.mode==='c'?t(N.step>1?'periods.sinceW':'periods.sinceD',{n:i+1}):t(N.step>1?'periods.atW':'periods.atD',{n:i+1});
  const A=a==null?null:PP_FMT[N.f](a), B=b==null?null:PP_FMT[N.f](b), cell=(c,h,v)=>'<span class="'+c+'"><small><i></i>'+esc(h)+'</small><b'+(v==null?' class="no"':'')+'>'+esc(v==null?t('periods.none'):v[1])+'</b></span>';
  return cell('a',N.H[0],A)+cell('b',N.H[1],B)+'<span class="d"><small>'+esc(at)+'</small><b>'+esc(A&&B?ppDiff(N.f,A[0],B[0])[0]:'–')+'</b></span>';
}
/* What a line shows is a week of it, whatever the row under it says of the whole period. */
const PP_CNAME={gym:'periods.cGym',run:'periods.cRun',bike:'periods.cBike',weight:'periods.cWeight',sleep:'periods.cSleep'};
const PP_CSUB={sets:'periods.uSets',mus:'periods.uSets',lvol:'periods.uKg',dist:'periods.uKm',sport:'periods.uHours',grec:'periods.uRec'};
function ppChName(x){
  if(PP_CNAME[x.rid])return t(PP_CNAME[x.rid]);
  const area=x.area==='run'||x.area==='bike'?t('periods.topName',{area:t(PP_NAME[x.area]),name:ppRowName(x.r).toLowerCase()}):ppRowName(x.r);
  return t('periods.chName',{name:area,u:t(PP_CSUB[x.r.k]||PP_ROW[x.r.k][1])});
}
function ppChart(P,areas,H){
  const x=ppChosen(P,areas); if(!x)return'';
  return'<div class="card pp-ch"><div class="pp-hd"><h3><button type="button" class="pp-what" aria-haspopup="dialog" aria-label="'+esc(t('periods.chartWhat',{name:ppChName(x)}))+'" onclick="periodsWhat()"><span>'+esc(ppChName(x))+'</span>'+icon('down',16)+'</button></h3>'+
    '<button type="button" class="iconbtn" aria-label="'+esc(t('periods.big'))+'" onclick="periodsChartOpen(\''+ppJs(x.rid)+'\')">'+icon('scanFull',18)+'</button></div>'+ppPlot(P,x,H,200)+'</div>';
}
/* Months under a chart whose two sides begin on the same day of the year, the number of the week (or the day) under any other. */
function ppTicks(P,n,X,W,y,step){
  const out=[]; let end=-99;
  const put=(x,s,w,first)=>{const from=first?x:x-w/2; if(from<end+10||from+w>W)return;end=from+w;out.push('<text x="'+x.toFixed(1)+'" y="'+y+'"'+(first?'':' text-anchor="middle"')+'>'+esc(s)+'</text>')};
  if(P.n>45&&P.a.from.slice(5)===P.b.from.slice(5)){
    const many=P.n>130;
    for(let d=P.a.from;d<=P.a.end;d=cmpColStep(d,'m',1)){const f=d.slice(8)==='01'?d:cmpColStep(d,'m',1);if(f>P.a.end)break;
      const i=dayGap(P.a.from,f)/7, s=fmtDate(f,{month:many?'short':'long'}).replace('.','');if(i>n-1)break;put(X(i),s,s.length*7,true);d=f}
  }else for(let i=0;i<n;i++){const s=i?String(i+1):t(step>1?'periods.week':'periods.day',{n:1});put(X(i),s,s.length*7,!i)}
  return out.join('');
}
/* A finger over the chart reads the week under it in the numbers above it, so nothing moves. */
function ppTouch(e){
  const svg=e.currentTarget, N=PPNOW;if(!N||(e.type==='pointermove'&&e.pointerType==='mouse'&&!e.buttons))return;
  const r=svg.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*N.W, n=N.a.length, i=Math.max(0,Math.min(n-1,Math.round((x-N.x0)/(N.x1-N.x0)*(n-1))));
  if(i===N.i)return;N.i=i;
  const X=(N.x0+i/(n-1)*(N.x1-N.x0)).toFixed(1);svg.querySelector('.pp-cur').setAttribute('transform','translate('+X+' 0)');
  ['a','b'].forEach(c=>{const m=svg.querySelector('.pp-at.'+c), v=N[c][i];if(!m)return;m.setAttribute('visibility',v==null?'hidden':'visible');if(v!=null)m.setAttribute('transform','translate('+X+' '+N.Y(v).toFixed(1)+')')});
  svg.parentNode.querySelector('.pp-read').innerHTML=ppReadHtml(i);
}
function periodsChart(v){viewSet('periods.chart',v);if(SHEET)closeSheet();render()}
function periodsMode(v){viewSet('periods.mode',v);render()}
function periodsChartOpen(rid){viewSet('periods.chart',rid);go('periodChart')}
/* What the chart shows: a short choice, so a sheet. */
function periodsWhat(){
  const P=ppPair(), D=duoShown(P,duoSetNow()), cur=ppChosen(P,D.areas);
  sheet('<h3>'+esc(t('periods.chart'))+'</h3>'+D.areas.map(A=>{const l=ppLines(P,[A]).filter(x=>duoLine(P,x.rid));
    return l.length?uiList(l.map(x=>uiRow({raw:true,cls:'wk-wrap',label:esc(ppRowName(x.r)),sub:esc(ppRowSub(x.r)),end:ppTick(cur&&cur.rid===x.rid),attr:cur&&cur.rid===x.rid?'aria-current="true"':'',onclick:"periodsChart('"+ppJs(x.rid)+"')"})),t(PP_NAME[A.k])):''}).join(''));
}
/* One figure on the whole screen: the chart taller, and every week of it in a table. */
function viewPeriodChart(){
  if(!proHas('periods'))return ppShut();
  const P=ppPair(), H=ppHeads(P), D=duoShown(P,duoSetNow()), want=viewOf('periods.chart',''), x=ppLines(P,D.areas).find(z=>z.rid===want)||ppChosen(P,D.areas), L=x&&duoLine(P,x.rid), out=[];
  if(x){
    out.push('<div class="pp-one"><h3>'+esc(ppRowName(x.r))+'</h3><small>'+esc(ppName(P.a)+' · '+ppName(P.b))+'</small></div><div class="card pp-area">'+ppRowStill(P,x.r,H)+'</div>');
    if(L){
      out.push('<div class="card pp-ch">'+ppPlot(P,x,H,300)+'</div>');
      const c=ppMode(L)==='c', a=c?duoGrow(L.a):L.a, b=c?duoGrow(L.b):L.b, f=x.r.f;
      out.push('<div class="card pp-area"><table class="pp-t pp-wk"><thead><tr><th scope="col">'+esc(t(L.step>1?'periods.colW':'periods.colD'))+'</th><th scope="col">'+esc(H[0])+'</th><th scope="col">'+esc(H[1])+'</th><th scope="col">'+esc(t('periods.diff'))+'</th></tr></thead><tbody>'+
        a.map((v,i)=>{const A=v==null?null:PP_FMT[f](v), B=b[i]==null?null:PP_FMT[f](b[i]);return'<tr><th scope="row">'+(i+1)+'</th><td><b>'+esc(A?A[1]:'–')+'</b></td><td>'+esc(B?B[1]:'–')+'</td><td class="pp-d">'+(A&&B?ppDiffHtml(f,A[0],B[0]):'<b>–</b>')+'</td></tr>'}).join('')+'</tbody></table></div>');
    }else out.push('<p class="pp-note">'+esc(t('periods.noLine'))+'</p>');
  }else out.push('<div class="card pp-no"><h3>'+esc(t('periods.emptyT'))+'</h3></div>');
  return'<div class="pp">'+uiScreen({title:x?t(PP_NAME[x.area]):t('periods.title'),compact:true,body:out.join('')})+'</div>';
}

/* ---------- what is missing ---------- */
const PP_WHY={work:'periods.mWork',weigh:'periods.mWeigh',night:'periods.mNight',day:'periods.mDay',food:'periods.mFood'};
function ppMiss(D){
  const out=[];
  D.miss.forEach(function(m){
    const s=m.why==='late'?t('periods.mLate',{x:t(m.x==='gym'?'periods.gym':'periods.anySport'),date:dateY(m.date)}):t(PP_WHY[m.why],{x:m.x==='lift'?exTitle(m.id):t(PP_NAME[m.x]||'periods.'+m.x),a:fmtNum(m.a),b:fmtNum(m.b),n:fmtNum(m.need)});
    if(out.indexOf(s)<0)out.push(s);
  });
  return out;
}
const ppMissList=l=>'<ul class="pp-miss">'+l.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';

/* ---------- the screen ---------- */
function ppCard(w,x){
  const name=ppName(x);
  return'<button type="button" class="pp-per" id="pp_'+w+'" aria-label="'+esc(t(w==='a'?'periods.change':'periods.changeB',{p:name+', '+ppDates(x)}))+'" onclick="periodsPick(\''+w+'\')"><i class="'+w+'"></i><b>'+esc(name)+'</b><small>'+esc(ppDates(x))+'</small></button>';
}
/* The two periods, and what the first is held against, at one tap. */
function ppPairCard(P){
  const yb=duoYearBack(P.a), bf=duoBefore(P.a), at=P.auto||(P.b.id===yb?'year':P.b.id===bf?'before':'');
  const vs=(k,l,js)=>'<button type="button" aria-pressed="'+(at===k)+'" onclick="'+js+'">'+esc(t(l))+'</button>';
  return'<div class="card pp-pair"><div class="pp-two">'+ppCard('a',P.a)+'<button type="button" class="pp-swap" aria-label="'+esc(t('periods.swap'))+'" onclick="periodsSwap()">'+icon('repeat',18)+'</button>'+ppCard('b',P.b)+'</div>'+
    '<div class="pp-vs" role="group" aria-label="'+esc(t('periods.against'))+'">'+vs('year','periods.vsYear',"periodsVs('year')")+vs('before','periods.vsBefore',"periodsVs('before')")+vs('','periods.vsOther',"periodsPick('b')")+'</div></div>';
}
function periodsVs(k){viewSet('periods.a',ppPair().a.id);viewSet('periods.b',k);haptic('tap');render()}
function viewPeriods(){
  if(!proHas('periods'))return ppShut();
  const P=ppPair(), D=duoShown(P,duoSetNow()), H=ppHeads(P), miss=ppMiss(D), out=[];
  out.push(ppPairCard(P),ppSetStrip());
  if(P.n<DUO_DAYS)out.push('<div class="card pp-no"><h3>'+esc(t('periods.soonT'))+'</h3><p>'+esc(t('periods.soon',{n:DUO_DAYS,date:fmtDate(addDays(P.a.to>P.b.to?P.a.from:P.b.from,DUO_DAYS-1),{day:'numeric',month:'long'})}))+'</p></div>');
  else{
    if(P.going||P.cut&&D.areas.length)out.push('<p class="pp-note">'+esc(t(P.going?'periods.going':'periods.cut',{n:P.n}))+'</p>');
    if(!D.areas.length)out.push('<div class="card pp-no"><h3>'+esc(t('periods.emptyT'))+'</h3>'+(miss.length?ppMissList(miss):'')+'<p>'+esc(t(duoSetNow().id==='all'?'periods.empty':'periods.emptySet'))+'</p></div>');
    else{
      if(D.tot.length)out.push(ppTotals(D.tot));
      out.push(ppTop(P,D.areas),ppChart(P,D.areas,H));
      D.areas.forEach(A=>out.push(ppArea(P,A,H)));
      if(miss.length)out.push('<div class="card pp-no"><h3>'+esc(t('periods.missT'))+'</h3>'+ppMissList(miss)+'</div>');
    }
  }
  return'<div class="pp">'+uiScreen({title:t('periods.title'),compact:true,
    right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('periods.tune'))+'" onclick="go(\'periodTune\')">'+icon('sliders',20)+'</button><button type="button" class="iconbtn plain" aria-label="'+esc(t('periods.more'))+'" onclick="periodsMore()">'+icon('more',20)+'</button>',body:out.join('')})+'</div>';
}
function periodsMore(){
  sheet('<h3>'+esc(t('periods.title'))+'</h3>'+uiStack(uiBtn(t('periods.swap'),'periodsSwap()'),uiBtn(t('periods.how'),'periodsHow()')));
}
function periodsHow(){sheet('<h3>'+esc(t('periods.how'))+'</h3>'+['periods.how1','periods.how2','periods.how3','periods.how4','periods.how6','periods.how5'].map(k=>'<p class="anp">'+esc(t(k,{n:DUO_TOP_N,d:DUO_TOP_DAYS,p:DUO_TOP_PCT}))+'</p>').join(''))}
function periodsSwap(){const P=ppPair();viewSet('periods.a',P.b.id);viewSet('periods.b',P.a.id);if(SHEET)closeSheet();haptic('tap');render()}

/* ---------- choosing a period ----------
   A year is a card: a column a month, as tall as the days with a record in it, and under them the periods of the kind
   chosen. So it is seen where there is something to compare before it is chosen. */
const ppGroup=k=>k==='e'?'d':k;
function periodsPick(w){viewSet('periods.kind',ppGroup(ppPair().a.k));go('periodPick',{w})}
/* The other of the two, on the same page. */
function periodsSide(w){const n=NAV[NAV.length-1];if(n&&n.screen==='periodPick')n.params={w};viewSet('periods.kind',ppGroup(ppPair().a.k));render()}
const ppKind=()=>{const k=viewOf('periods.kind','s');return DUO_KINDS.indexOf(k)>=0?k:'s'};
function periodsKind(k){viewSet('periods.kind',k);render()}
/* The first one chosen takes the second along: one of another kind cannot stand beside it, and is chosen anew by itself. */
function periodsSet(w,id){
  const P=ppPair(), same=(x,y)=>ppGroup(x[0])===ppGroup(y[0]);
  if(w==='a'){viewSet('periods.a',id);const b=viewOf('periods.b','');if(duoSpan(b)&&(!same(b,id)||b===id))viewSet('periods.b','')}
  else{viewSet('periods.a',P.a.id);viewSet('periods.b',id)}
  haptic('tap');navBack();
}
const ppTick=on=>on?'<span class="pp-ck" aria-hidden="true">'+icon('check',18)+'</span>':'';
const ppPickRow=(w,id,cur,label,sub)=>uiRow({raw:true,label:esc(label),sub:sub?esc(sub):'',end:ppTick(id===cur),attr:id===cur?'aria-current="true"':'',onclick:"periodsSet('"+w+"','"+ppJs(id)+"')"});
const ppYearsOf=ids=>[...new Set(ids.map(id=>duoSpan(id).from.slice(0,4)))].sort().reverse();
/* One year. A column takes the colour of the period it is in. */
function ppYear(w,k,y,ids,P,not){
  const M=duoMonths(), T=today(), inn=(x,m)=>x.from.slice(0,7)<=m&&x.to.slice(0,7)>=m;
  const cols=Array.from({length:12},function(_,i){
    const m=y+'-'+pad2(i+1), n=M[m]||0, days=dayGap(m+'-01',cmpColStep(m+'-01','m',1)), c=inn(P.a,m)?' class="a"':inn(P.b,m)?' class="b"':'';
    return'<span><em><i'+c+' style="height:'+Math.max(5,n/days*100).toFixed(0)+'%"></i></em>'+esc(fmtDate(m+'-15',{month:'narrow'}).toUpperCase())+'</span>'}).join('');
  const all=k==='m'?Array.from({length:12},(_,i)=>'m:'+y+'-'+pad2(i+1)):k==='s'?['03','06','09','12'].map(m=>'s:'+y+'-'+m):k==='h'?['h:'+y+'-01','h:'+y+'-07']:['y:'+y];
  const label=x=>k==='m'?fmtDate(x.from,{month:'short'}).replace('.',''):k==='s'?t(PP_SEASON_UP[ppSeason(x)[1]]):k==='h'?t(x.from.slice(5,7)==='01'?'periods.h1s':'periods.h2s'):t('periods.yAll',{y});
  return'<div class="card pp-yr" data-y="'+y+'"><div class="pp-yh"><h3>'+y+'</h3><small>'+esc(t('periods.colHint'))+'</small></div><div class="pp-mo" aria-hidden="true">'+cols+'</div><div class="pp-pk '+k+'">'+all.map(function(id){
    const x=duoSpan(id), on=id===P.a.id?'a':id===P.b.id?'b':'', off=ids.indexOf(id)<0||id===not;
    return'<button type="button"'+(on?' class="'+on+'"':'')+(id===P[w].id?' aria-current="true"':'')+(off?' disabled':'')+' aria-label="'+esc(ppName(x))+'" onclick="periodsSet(\''+w+'\',\''+id+'\')">'+esc(label(x))+'</button>'}).join('')+'</div></div>';
}
const PP_SEASON_UP={'periods.sWinter':'periods.uWinter','periods.sSpring':'periods.uSpring','periods.sSummer':'periods.uSummer','periods.sAutumn':'periods.uAutumn'};
function ppMap(w,k,P){
  const not=w==='b'?P.a.id:null, ids=duoList(k);
  if(!ids.some(id=>id!==not))return'<div class="card pp-no"><p>'+esc(t(not?'periods.noOther':'periods.noList'))+'</p></div>';
  return ppYearsOf(ids).map(y=>ppYear(w,k,y,ids,P,not)).join('');
}
/* Weeks: fifty-two a year are a list, one year at a time. */
function periodsWkYear(y){viewSet('periods.wy',y);render()}
function ppWeeks(w,P){
  const not=w==='b'?P.a.id:null, T=today(), ids=duoList('w').filter(id=>id!==not);
  if(!ids.length)return'<div class="card pp-no"><p>'+esc(t(not?'periods.noOther':'periods.noList'))+'</p></div>';
  const ys=ppYearsOf(ids), want=viewOf('periods.wy',''), y=ys.indexOf(want)>=0?want:ys[0], i=ys.indexOf(y), cur=w==='a'||viewOf('periods.b','')?P[w].id:null;
  const step=(to,l,ic)=>'<button type="button" class="iconbtn plain" aria-label="'+esc(t(l))+'"'+(to?' onclick="periodsWkYear(\''+to+'\')"':' disabled')+'>'+icon(ic,18)+'</button>';
  return'<div class="pp-wy">'+step(ys[i+1],'periods.yPrev','back')+'<b>'+y+'</b>'+step(ys[i-1],'periods.yNext','fwd')+'</div>'+
    uiList(ids.filter(id=>id.slice(2,6)===y).map(id=>{const x=duoSpan(id);return ppPickRow(w,id,cur,ppName(x),ppDates(x,x.to>T?T:x.to))}));
}
function ppStageList(w,P){
  const l=duoStages().filter(e=>w==='a'||e.id!==P.a.id); if(!l.length)return'';
  return uiList(l.map(e=>uiRow({pic:ppIc(e.k==='m'?'gym':'food'),raw:true,cls:'wk-wrap',label:esc(ppStage(e)),sub:esc(t('periods.stageSub',{d:t('periods.span',{a:dateY(e.from),b:dateY(e.to)}),n:dayGap(e.from,e.to)+1})),end:ppTick(e.id===P[w].id),attr:e.id===P[w].id?'aria-current="true"':'',onclick:"periodsSet('"+w+"','"+ppJs(e.id)+"')"})),t('periods.stages'));
}
const ppField=(id,label,v)=>'<label class="k-field"><span class="k-flabel">'+esc(label)+'</span><input type="date" id="'+id+'" value="'+v+'" max="'+today()+'" oninput="uiDirty(this)"></label>';
function viewPeriodPick(p){
  if(!proHas('periods'))return ppShut();
  const w=p&&p.w==='b'?'b':'a', P=ppPair(), k=w==='a'?ppKind():ppGroup(P.a.k), out=[];
  const side=s=>'<button type="button" class="'+s+'" aria-pressed="'+(s===w)+'" onclick="periodsSide(\''+s+'\')"><small><i></i>'+esc(t(s==='a'?'periods.sideA':'periods.sideB'))+'</small><b>'+esc(ppName(P[s]))+'</b></button>';
  out.push('<div class="pp-sides">'+side('a')+side('b')+'</div>');
  if(w==='a')out.push('<div class="pp-kinds" role="group" aria-label="'+esc(t('periods.kind'))+'">'+[['w','periods.kW'],['m','periods.kM'],['s','periods.kS'],['h','periods.kH'],['y','periods.kY'],['d','periods.kD']].map(x=>'<button type="button" data-v="'+x[0]+'" aria-pressed="'+(x[0]===k)+'" onclick="periodsKind(\''+x[0]+'\')">'+esc(t(x[1]))+'</button>').join('')+'</div>');
  else out.push(uiList([ppPickRow('b','',viewOf('periods.b','')?P.b.id:'',t('periods.auto'),t('periods.autoSub'))]));
  if(k==='d'){
    const x=w==='a'?P.a:P.b;
    out.push('<div class="card pp-form" id="ppform">'+(w==='a'?'<div class="pp-2f">'+ppField('pp_from',t('periods.from'),x.from)+ppField('pp_to',t('periods.to'),x.to<today()?x.to:today())+'</div><p>'+esc(t('periods.minLen',{n:DUO_DAYS}))+'</p>':
      ppField('pp_from',t('periods.from'),x.from)+'<p>'+esc(t('periods.sameLen',{n:P.a.days}))+'</p>')+'</div>');
  }else out.push(k==='w'?ppWeeks(w,P):ppMap(w,k,P));
  if(w==='a'||k==='d')out.push(ppStageList(w,P));
  return'<div class="pp">'+uiScreen({title:t(w==='a'?'periods.pickA':'periods.pickB'),compact:true,body:out.join(''),bar:k==='d'?uiBtn(t('periods.save'),"periodsSave('"+w+"')",'primary grow k-idle',' data-save'):''})+'</div>';
}
const ppFormId=()=>{const n=NAV[NAV.length-1];return'periods:'+(n&&n.params&&n.params.w==='b'?'b':'a')};
function periodsSave(w){
  const T=today(), v=id=>(document.getElementById(id)||{}).value||'', from=v('pp_from'), P=ppPair(), to=w==='a'?v('pp_to'):calDay(from)?addDays(from,P.a.days-1):'';
  const x=duoSpan('d:'+from+':'+to);
  if(!x||x.from>T||(w==='a'?x.to>T:x.from===P.a.from)){toast(t(w==='a'?'periods.badDates':'periods.badStart',{n:DUO_DAYS}),{kind:'warn'});return}
  uiFormDone(ppFormId());periodsSet(w,x.id);
}
/* The dates being typed survive the page going to the background (ui/form-draft.js). Called after every draw (app.js). */
function periodsAfterRender(now){
  if(now==='periodPick'&&document.getElementById('ppform'))uiFormDraft(ppFormId(),'#ppform');
  if(now==='periodSet'&&document.getElementById('psform'))uiFormDraft(ppSetForm(),'#psform');
}
if(typeof uiFormDef==='function')uiFormDef('periods',{get title(){return t('periods.kD')},open:function(f,id){viewSet('periods.kind','d');go('periodPick',{w:String(id).split(':')[1]==='b'?'b':'a'})}});
