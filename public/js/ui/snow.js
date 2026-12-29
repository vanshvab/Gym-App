/* OVERHUMAN — snow: the line of the day, the runs, the season, and what the player shows between two runs (domain/snow-runs.js).
   The pictures Ivan was shown on 28 Dec; the player, the finished workout and the season page are the ones every sport has
   («екрани мають бути подібні до бігу, велосипеда, плавання»), these are the pieces only snow needs. What a record does not
   know is not drawn. */

const snowHas=a=>snowIs(a)&&(a.down>0||a.vmax>0||snowN(a)>0);
const snowM=v=>fmtNum(Math.round(v));
const snowMin=s=>s>=3600?fmtClock(s):thrMS(Math.round(s));
/* The day as a line: going up and standing quiet, the runs in the colour of the sport. runs carry their height at the top. */
function snowLineSvg(prof,runs,H){
  const p=(prof&&prof.h||[]).map((h,i)=>[prof.at+i*prof.st,h]).filter(x=>x[1]!=null); if(p.length<3)return'';
  const at=s=>{let i=p.findIndex(x=>x[0]>=s);if(i<0)return p[p.length-1][1];if(!i||p[i][0]===s)return p[i][1];const a=p[i-1],b=p[i];return a[1]+(b[1]-a[1])*(s-a[0])/(b[0]-a[0])};
  const R=(runs||[]).map(r=>({a:r.at,b:r.at+r.s,h0:r.h!=null?r.h:at(r.at),h1:r.h!=null?r.h-r.down:at(r.at+r.s)}));
  const all=p.concat(...R.map(r=>[[r.a,r.h0],[r.b,r.h1]])).sort((x,y)=>x[0]-y[0]), W=1000, x0=all[0][0], x1=all[all.length-1][0], hs=all.map(x=>x[1]), lo=Math.min(...hs), hi=Math.max(...hs);
  const X=s=>((s-x0)/Math.max(1,x1-x0)*W).toFixed(1), Y=h=>(H-3-(h-lo)/Math.max(1,hi-lo)*(H-6)).toFixed(1), d=l=>'M'+l.map(x=>X(x[0])+' '+Y(x[1])).join('L');
  return'<svg class="sn-svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><path class="sn-q" d="'+d(all)+'"/><path class="sn-r" d="'+R.map(r=>d([[r.a,r.h0]].concat(p.filter(x=>x[0]>r.a&&x[0]<r.b),[[r.b,r.h1]]))).join('')+'"/></svg>';
}
/* ---------- after the day ---------- */
function snowDayCard(a){
  if(!snowIs(a)||!(a.down>0))return'';
  const g=a.prof?snowLineSvg(a.prof,a.runs,70):'', pr=a.prof, end=pr?pr.at+(pr.h.length-1)*pr.st:0, clock=s=>{const m=+a.t.slice(0,2)*60+ +a.t.slice(3,5)+Math.round(s/60);return pad2(Math.floor(m/60)%24)+':'+pad2(m%60)};
  const real=a.t&&!(pr&&pr.x);                          // with a pause in it the clock of the end is not known: the length is said
  return'<div class="card fm-card sn-h" id="sn_day"><div class="sn-l"><span>'+esc(t('act.snDay'))+'</span></div><b class="sn-v num">'+esc(snowM(a.down))+'<small>'+esc(t('nd.m'))+'</small></b>'+
    (g?g+'<div class="sn-ax"><span>'+esc(real?clock(pr.at):'0:00')+'</span>'+(snowN(a)?'<span>'+esc(t('act.snMark'))+'</span>':'')+'<span>'+esc(real?clock(end):snowMin(end))+'</span></div>':'')+'</div>';
}
/* The figures of the day, before the ones every workout has. */
function snowCells(a,cell){
  if(!snowIs(a))return''; const n=snowN(a), hm=s=>actTime(s/60,1);
  return(n?cell(t('act.snRuns'),fmtNum(n)):'')+(a.rideT>0?cell(t('act.snRide'),hm(a.rideT)):'')+(a.vmax>0?cell(t('act.snMax'),t('acts.kmh',{v:fmtNum(Math.round(a.vmax))})):'')+(a.liftT>0?cell(t('act.snLift'),hm(a.liftT)):'');
}
/* The same figures as any workout has, each a tile of its own (Ivan, 28 Dec: «Робиш це плитками, тобто де кожен блок це окремий блок,
   два-три в рядок»). Runs and top speed are the day and stand large; the rest go two in a row, and an odd number of them puts the three
   short ones in one row, so no tile is ever left alone. What is not known has no tile. */
function snowDayTiles(a){
  const by={}, all=[], big=['act.snRuns','act.snMax'], trio=['acts.time','acts.dist','acts.kcal'];
  const IC={'act.snRuns':'trendDown','act.snMax':'plPace','act.snRide':'ski','act.snLift':'plUp','acts.time':'timer','acts.dist':'plRoad','acts.kcal':'flame','acts.akcal':'flame','acts.elev':'plHill','garmin.loadCell':'effort','acts.hrAvg':'heart','act.hrMax':'pulse'};
  const name={}; Object.keys(IC).forEach(k=>{name[t(k)]=k});
  actCells(a,(l,v,info)=>{const k=name[l]||l;by[k]={k:k,l:l,v:actFig(v),info:info||''};all.push(k);return''});
  if(by['garmin.loadCell'])Object.assign(by['garmin.loadCell'],{l:t('act.snLoad'),v:by['garmin.loadCell'].v+'<i>Garmin</i>'});
  [['acts.hrAvg','act.snHr'],['act.hrMax','act.snHrMax']].forEach(x=>{if(by[x[0]])by[x[0]].l=t(x[1])});
  const has=l=>l.filter(k=>by[k]), first=['act.snRide','act.snLift'], last=['acts.elev','garmin.loadCell','acts.hrAvg','act.hrMax'];
  const known=big.concat(first,trio,last), two=has(first).concat(has(last),all.filter(k=>known.indexOf(k)<0)), three=has(trio), top=has(big), odd=(two.length+three.length)%2===1&&three.length===3, h=has(first).length;
  const tile=(k,c)=>'<div class="sn-tile'+c+'"><span class="sn-tl">'+icon(IC[k]||'plAvg',17)+'<span>'+esc(by[k].l)+'</span></span><span class="sn-tv"><b class="num">'+by[k].v+'</b>'+by[k].info+'</span></div>';
  const mins=Math.round(a.dur||0); if(odd&&mins>=60)by['acts.time'].v=Math.floor(mins/60)+':'+pad2(mins%60)+'<i>'+esc(t('nd.h'))+'</i>';      // a third of the row is short of room for two units
  const pairs=l=>l.map((k,i)=>tile(k,l.length%2&&i===l.length-1?' w':'')).join('');
  return'<div class="sn-tiles" id="sn_tiles">'+top.map(k=>tile(k,' big'+(top.length<2?' w':''))).join('')+
    (odd?pairs(two.slice(0,h-h%2))+three.map(k=>tile(k,' t')).join('')+pairs(two.slice(h-h%2)):pairs(two.slice(0,h).concat(three,two.slice(h))))+'</div>';
}
const SNOW_ROWS=5;
function snowRunsCard(a,open){
  const l=snowN(a)?a.runs:[]; if(!l.length)return'';
  const v=l.some(r=>r.v>0), top=v?l.reduce((m,r)=>r.v>m?r.v:m,0):0, h=k=>'<th scope="col">'+esc(t(k))+'</th>';
  return'<div class="card fm-card sn-tc" id="sn_runs"><table class="sn-t"><thead><tr>'+h('act.snRun')+h('act.snDownM')+h('act.time')+(v?h('act.snMaxK'):'')+'</tr></thead><tbody>'+
    l.slice(0,open?l.length:SNOW_ROWS).map((r,i)=>'<tr'+(v&&r.v===top?' data-b':'')+'><th scope="row">'+(i+1)+'</th><td>'+esc(snowM(r.down))+'</td><td>'+esc(snowMin(r.s))+'</td>'+(v?'<td>'+esc(r.v>0?fmtNum(Math.round(r.v)):'—')+'</td>':'')+'</tr>').join('')+'</tbody></table>'+
    (l.length>SNOW_ROWS?'<button type="button" class="exmore" id="sn_all" aria-expanded="'+!!open+'" onclick="snowAll()">'+esc(open?t('act.snLess'):t('act.snAll',{n:snowN(a)}))+'</button>':'')+
    (a.runsN>l.length&&open?'<p class="tiny muted">'+esc(t('act.lapsMore',{n:l.length,all:a.runsN}))+'</p>':'')+'</div>';
}
function snowAll(){const p=NAV.length&&NAV[NAV.length-1].params;if(!p)return;p.runs=!p.runs;haptic('tap');render()}

/* ---------- the season ---------- */
/* {top, tiles, soon} for the season page. S, P: this season and the one before (snowSeason), pid: its name. A total that is known on
   some of the days says on how many, and is held against another season only when both are known whole. */
function snowSeasonParts(S,P,pid){
  const of=n=>n<S.nDays?t('smode.snOf',{n:n,all:S.nDays}):'', dd=x=>fmtD(x).replace(/ /g,'\u00a0');
  const vs=(k,d,u)=>of(S[d])||(P&&P[k]>0&&P[d]===P.nDays?t('smode.vs',{d:fmtSigned(Math.round(S[k]-P[k]),0)+(u?' '+u:''),s:pid}):''), tiles=[];
  if(S.n)tiles.push({label:t('smode.snRuns'),value:fmtNum(S.n),sub:vs('n','dRuns')});
  if(S.vmax)tiles.push({label:t('smode.snMax'),value:fmtNum(Math.round(S.vmax))+' '+t('smode.snKmh'),sub:dd(S.fast.date)});
  if(S.most)tiles.push({label:t('smode.snMost'),value:fmtNum(S.most.n),sub:dd(S.most.date)});
  const mx=S.best?S.best.down:0, d=S.days;
  const top=!S.down?'':'<div class="card fm-card sn-h" id="sn_season"><div class="sn-l"><span>'+esc(t('smode.snDown'))+'</span><span>'+esc(vs('down','dDown',t('nd.m')))+'</span></div><b class="sn-v num">'+esc(snowM(S.down))+'<small>'+esc(t('nd.m'))+'</small></b>'+
    (d.length>1?'<div class="sn-bars" aria-hidden="true">'+d.map(x=>'<i'+(x===S.best?' class="b"':x.down>0?'':' class="n"')+' style="height:'+(x.down>0?Math.max(6,x.down/mx*100):3).toFixed(1)+'%"></i>').join('')+'</div>':'')+
    '<p class="sn-ax sn-best">'+esc(t('smode.snBest',{d:dd(S.best.date),m:snowM(mx)}))+'</p></div>';
  return{top:top,tiles:tiles,soon:S.dRuns?'':'<div class="card sn-ask">'+uiStack('<b class="sm">'+esc(t('smode.snFileT'))+'</b><p class="sm muted">'+esc(t('smode.snFile'))+'</p>',uiBtn(t('smode.byFile'),'importFilesSheet()','',' id="sn_file"'))+'</div>'};
}

/* ---------- the player ---------- */
/* The phone says where it is: the runs count themselves. Without it the session has its clock and its pulse, as any other. */
const snowGps=()=>!!gpsState()&&gpsState()!=='denied';
const snowOn=r=>!!r&&!!r.c&&cardioDef(r.c.k).mode==='snow';
/* Between two runs the last one is the news: what it was stands large, how long it took beside it. */
const SNOW_SWAP={spd:'runDown',runDown:'runT'};
function snowTiles(l,s){const x=s.snow;return x&&x.runs.length&&(x.now.k!=='run'||x.now.end)?l.map(y=>SNOW_SWAP[y.id]?Object.assign({},y,{id:SNOW_SWAP[y.id],st:'on'}):y):l}
function snowWords(s){
  const x=s.snow, n=x?x.runs.length:0, on=x&&x.now.k==='run'&&!x.now.end; if(!n)return[t('ptile.snFirst'),''];
  return on?[t('ptile.snRun',{n:n}),fmtClock(x.now.s)]:[t('ptile.snDone',{n:n}),x.now.k==='lift'&&!x.now.end?t('ptile.snLift'):''];
}
function snowHead(s){
  if(!snowGps())return''; const w=snowWords(s);           // before the first height the line's place is kept, so nothing jumps
  return'<div class="sn-g" id="sn_line" aria-hidden="true">'+(s.snow?snowLineSvg(s.snow.prof,s.snow.runs,58):'')+'</div><div class="plr-n"><b id="sn_w">'+esc(w[0])+'</b><span class="num" id="sn_s">'+esc(w[1])+'</span></div>';
}
/* What the day came to, on the page after Finish. */
function snowDoneRows(r){
  const x=snowOn(r)?trnMeans(r).x:null; if(!x||!(x.down>0))return'';
  const row=(k,l,v)=>'<div class="cd-line" id="'+k+'"><span class="cd-what"><span>'+esc(t(l))+'</span></span><b class="num">'+esc(v)+'</b></div>';
  return row('sn_ddown','act.snDay',snowM(x.down)+' '+t('nd.m'))+(snowN(x)?row('sn_dn','act.snRuns',fmtNum(snowN(x))):'')+(x.vmax>0?row('sn_dmax','act.snMax',t('acts.kmh',{v:fmtNum(Math.round(x.vmax))})):'');
}
let SNOWDRAWN=0;
function snowDraw(s){
  const l=document.getElementById('sn_line'); if(!l||!s.snow)return; const w=snowWords(s), n=s.rows.length; pltPut('sn_w',w[0]);pltPut('sn_s',w[1]);
  if(Math.abs(n-SNOWDRAWN)>=5){SNOWDRAWN=n;l.innerHTML=snowLineSvg(s.snow.prof,s.snow.runs,58)}
}
/* The runs so far, the newest first. */
function snowRunsPage(s){
  const x=s.snow, l=x?x.runs:[]; if(!l.length)return'<p class="sm muted">'+esc(t('ptile.snNone'))+'</p>';
  return'<div class="plt-top"><span>'+esc(snowWords(s)[0])+'</span></div><table class="plt-laps"><thead><tr><th scope="col">'+esc(t('act.snRun'))+'</th><th scope="col">'+esc(t('act.snDownM'))+'</th><th scope="col">'+esc(t('act.time'))+'</th><th scope="col">'+esc(t('act.snMaxK'))+'</th></tr></thead><tbody>'+
    l.map((r,i)=>'<tr><th scope="row">'+(i+1)+'</th><td class="num">'+esc(snowM(r.down))+'</td><td class="num">'+esc(fmtClock(r.s))+'</td><td class="num">'+esc(r.v>0?fmtNum(Math.round(r.v)):'—')+'</td></tr>').reverse().join('')+'</tbody></table>';
}
/* A run that ended is said aloud, for a phone in the pocket with the screen on or a headset. Off until the person wants it. */
const snowSays=()=>viewOf('snow.say','0')==='1', snowVoice=()=>typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined';
function snowSaySet(v){viewSet('snow.say',v);haptic('tap');render()}
const snowSayRow=()=>snowGps()&&snowVoice()?uiList([switchRow(t('ptile.snSay'),snowSays(),'snowSaySet',{sub:t('ptile.snSaySub')})]):'';
let SNOWSAID={id:0,n:0};
function snowBeat(r,s){
  const x=s.snow; if(!x)return; const id=r.c.s0||r.t0, n=x.runs.length-(x.now.k==='run'&&!x.now.end?1:0), last=x.runs[n-1];
  if(SNOWSAID.id!==id){SNOWSAID={id:id,n:n};return}      // opened again in the middle of a day: nothing old is said
  if(n<=SNOWSAID.n)return; SNOWSAID.n=n; if(!snowSays()||!snowVoice()||!last)return;
  const said=last.v>0?t('ptile.snSaid',{n:n,m:snowM(last.down),v:Math.round(last.v)}):t('ptile.snSaid0',{n:n,m:snowM(last.down)});
  if(typeof voiceSay==='function'){voiceSay(said,{prio:5,kind:'snow'});return}       // the one voice of the app (ui/voice-say.js)
  const u=new SpeechSynthesisUtterance(said); u.lang=LOC(); speechSynthesis.speak(u);
}
/* Finish is held, not tapped: in a pocket and in gloves a tap comes by itself. Enter, Space and a screen reader press it once. */
let SNOWHOLD=0;
function snowHold(on,el){clearTimeout(SNOWHOLD);SNOWHOLD=0;if(el)el.classList.toggle('on',!!on);if(on)SNOWHOLD=setTimeout(smoStopNow,800)}
const snowBar=(r,d)=>cardioRunBar(r,d)+'<button type="button" class="k-btn grow sn-hold" id="sr_stop" aria-label="'+esc(t('cardio.finish'))+'" onpointerdown="snowHold(true,this)" onpointerup="snowHold(false,this)" onpointercancel="snowHold(false,this)" onpointerleave="snowHold(false,this)" oncontextmenu="return false" onclick="if(!event.detail)smoStopNow()"><span>'+esc(t('cardio.finish'))+'</span><small>'+esc(t('ptile.snHold'))+'</small></button>';
