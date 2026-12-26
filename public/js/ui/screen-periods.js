/* OVERHUMAN — comparing two periods (Ivan, 25 Dec, of the picture: «Супер», «Дуже кайфово»)

     periodsOpen(k)   opens the screen; k, when given, is the line of the chart to open on: gym, run, bike, weight, sleep
     periodsRow(sc)   the way in: one row in Statistics

   What may be said is domain/compare-periods.js; here it is only drawn. Two cards on top name the periods and each opens
   its own choice; below them the totals, one chart, and a table an area. A change is a number in the text's own colour:
   less weight or fewer calories is not good or bad here. */

const PP_NAME={gym:'periods.gym',run:'periods.run',bike:'periods.bike',other:'periods.other',body:'periods.body',food:'periods.food',weight:'periods.weight',sleep:'periods.sleep',rhr:'periods.rhr'};
const ppHue=k=>k==='food'?'var(--acc-food)':k==='body'?'var(--fg-3)':k==='weight'||k==='sleep'?'var(--fg)':sportHue(k);
const ppPair=()=>duoPair(viewOf('periods.a',''),viewOf('periods.b',''));

function periodsOpen(k){if(!proHas('periods')){proOpen('periods');return}if(k)viewSet('periods.chart',k);go('periods')}
/* The screen reached another way (the app opened again on it, a draft of dates) while the plan has it closed. */
const ppShut=()=>uiScreen({title:t('periods.title'),compact:true,body:uiList([uiRow({label:esc(t('pro.whyPer')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('periods')"})])});
function periodsRow(sc){
  if(!duoDays().length)return'';
  return'<button type="button" class="card wkopen" onclick="periodsOpen('+(sc==='run'||sc==='bike'?"'"+sc+"'":'')+')">'+icon('lookCols',20)+
    '<span class="grow"><b>'+esc(t('periods.row'))+'</b><small>'+esc(t('periods.rowSub'))+'</small></span>'+(proHas('periods')?'':uiPro({in:true}))+icon('fwd',16)+'</button>';
}

/* ---------- the names of the periods ---------- */
/* The season of a month by the calendar, the other way round south of the equator. */
const PP_SEASON=[['periods.winter','periods.sWinter'],['periods.spring','periods.sSpring'],['periods.summer','periods.sSummer'],['periods.autumn','periods.sAutumn']];
const ppSeason=x=>PP_SEASON[(+x.from.slice(5,7)%12/3+(smoSouth([],ST)?2:0))%4];
const ppYears=x=>x.from.slice(0,4)===x.to.slice(0,4)?x.from.slice(0,4):x.from.slice(0,4)+'/'+x.to.slice(2,4);
function ppName(x){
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
  kg:v=>PP_FMT.d1(v), km:v=>PP_FMT.d1(v), h:v=>PP_FMT.d1(v), bw:v=>{const r=Math.round(v*10)/10;return[r,fmtFix(r,1)]}, w:v=>PP_FMT.n(v), bpm:v=>PP_FMT.n(v),
  min:v=>[Math.round(v),fmtDur(Math.round(v))], pace:v=>[Math.round(v),fmtDur(Math.round(v))]
};
function ppChange(f,a,b){
  const d=Math.round((a-b)*10)/10;
  if(f==='pace')return d?t('periods.dSec',{n:fmtSigned(d)}):'0';
  if(f==='min')return d?t('periods.dMin',{n:fmtSigned(d)}):'0';
  if(f==='bw')return fmtSigned(d,1);
  if(f==='bpm'||!(b>0))return fmtSigned(d);
  const p=Math.round((a/b-1)*100);
  return p>999?t('periods.times',{n:fmtNum(Math.round(a/b))}):fmtSigned(p)+'%';
}
const PP_ROW={sets:['periods.sets','periods.perWeek'],dist:['periods.dist','periods.kmWeek'],easy:['periods.pace','periods.paceEasy'],pace:['periods.pace','periods.paceAll'],
  far:['periods.far','periods.kmSub'],w20:['periods.w20','periods.w20Sub'],weight:['periods.weight','periods.weightSub'],sleep:['periods.sleep','periods.sleepSub'],
  rhr:['periods.rhr','periods.rhrSub'],kcal:['periods.kcal','periods.kcalSub'],prot:['periods.prot','periods.protSub']};
function ppRow(r){
  const a=PP_FMT[r.f](r.a), b=PP_FMT[r.f](r.b), k=PP_ROW[r.k], name=r.k==='lift'?exTitle(r.id):r.k==='sport'?smoName(r.id):t(k[0]), sub=t(r.k==='lift'?'periods.liftSub':r.k==='sport'?'periods.hWeek':k[1]);
  return'<tr data-r="'+r.k+'"><th scope="row"><b>'+esc(name)+'</b><small>'+esc(sub)+'</small></th><td><b>'+esc(a[1])+'</b></td><td>'+esc(b[1])+'</td><td><b>'+esc(ppChange(r.f,a[0],b[0]))+'</b></td></tr>';
}
function ppArea(A,H){
  return'<div class="card pp-area" data-a="'+A.k+'" style="--pp:'+ppHue(A.k)+'"><table class="pp-t"><thead><tr><th scope="col"><h3>'+esc(t(PP_NAME[A.k]))+'</h3></th><th scope="col">'+esc(H[0])+'</th><th scope="col">'+esc(H[1])+'</th><th scope="col">'+esc(t('periods.diff'))+'</th></tr></thead><tbody>'+
    A.rows.map(ppRow).join('')+'</tbody></table></div>';
}
const PP_TOT={work:'periods.work',hours:'periods.hours',rec:'periods.rec',km:'periods.km'};
function ppTotals(l){
  return'<div class="card pp-tot" style="--n:'+l.length+'">'+l.map(r=>'<div data-r="'+r.k+'"><small>'+esc(t(PP_TOT[r.k]))+'</small><b>'+esc(PP_FMT[r.f](r.a)[1])+'</b><small>'+esc(t('periods.was',{n:PP_FMT[r.f](r.b)[1]}))+'</small></div>').join('')+'</div>';
}

/* ---------- the chart ---------- */
/* seg: the name on the switch; t: the title; u: the unit; f: how a value is written; min: the least the scale spans when
   it does not start from zero, so that a change of nothing does not look like a climb. */
const PP_CH={gym:{seg:'periods.gym',t:'periods.cGym',u:'periods.uSets',f:'n'},run:{seg:'periods.run',t:'periods.cRun',u:'periods.uKm',f:'km'},bike:{seg:'periods.bike',t:'periods.cBike',u:'periods.uKm',f:'km'},
  weight:{seg:'periods.weight',t:'periods.cWeight',u:'periods.uKg',f:'bw',min:4,st:[1,2,5,10,20]},sleep:{seg:'periods.sleep',t:'periods.cSleep',u:'periods.uH',f:'min',min:120,st:[30,60,120,240]}};
const PP_STEP=[1,2,5,10,15,20,25,50,100,150,200,250,500,1000];
const ppW=()=>Math.max(220,Math.min(500,(document.documentElement.clientWidth||390)-76));
const ppVal=(c,v)=>v==null?t('periods.none'):PP_FMT[c.f](v)[1];
let PPNOW=null;
function ppScale(c,all){
  const hi=Math.max(...all), lo=Math.min(...all);
  if(!c.min){const top=Math.max(hi,1), s=PP_STEP.find(x=>top/x<=3)||Math.ceil(top/3);return{lo:0,hi:Math.ceil(top/s)*s,s}}
  const mid=(hi+lo)/2, w=Math.max(hi-lo,c.min)/2, s=c.st.find(x=>w*2/x<=3)||c.st[c.st.length-1];
  return{lo:Math.floor((mid-w)/s)*s,hi:Math.ceil((mid+w)/s)*s,s};
}
function ppChart(P,D,H){
  const kinds=D.charts.map(x=>x.k), want=viewOf('periods.chart',''), k=kinds.indexOf(want)>=0?want:kinds[0], L=D.charts.find(x=>x.k===k), c=PP_CH[k], u=t(c.u);
  const n=L.a.length, W=ppW(), HT=220, x0=c.f==='min'?40:34, y0=HT-30, top=34, S=ppScale(c,L.a.concat(L.b).filter(v=>v!=null));
  const X=i=>x0+6+i/(n-1)*(W-x0-12), Y=v=>y0-(v-S.lo)/(S.hi-S.lo)*(y0-top), q=v=>v.toFixed(1), hue=ppHue(k);
  PPNOW={k,a:L.a,b:L.b,x0:X(0),x1:X(n-1),W};
  let g='';
  for(let v=S.lo;v<=S.hi+1e-9;v+=S.s)g+='<path d="M'+x0+' '+q(Y(v))+'H'+W+'" stroke="var(--line)"/><text x="'+(x0-8)+'" y="'+q(Y(v)+4)+'" text-anchor="end">'+esc(c.f==='min'?fmtDur(v):fmtNum(v))+'</text>';
  g+=ppTicks(P,n,X,W,HT-8);
  /* a week with no value breaks the line; a week alone between two such is a dot */
  const runs=l=>{const o=[];let r=null;l.forEach((v,i)=>{if(v==null)r=null;else{if(!r)o.push(r=[]);r.push([X(i),Y(v)])}});return o};
  const line=(l,col,w)=>runs(l).map(r=>r.length>1?'<path d="M'+r.map(p=>q(p[0])+' '+q(p[1])).join('L')+'" fill="none" stroke="'+col+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>':'<rect x="'+q(r[0][0]-3)+'" y="'+q(r[0][1]-3)+'" width="6" height="6" rx="2" fill="'+col+'"/>').join('');
  if(!c.min)g+='<path d="M'+q(X(0))+' '+y0+L.a.map((v,i)=>'L'+q(X(i))+' '+q(Y(v))).join('')+'L'+q(X(n-1))+' '+y0+'z" fill="'+hue+'" opacity=".16"/>';
  g+=line(L.b,'var(--pp-was)',2.6)+line(L.a,hue,3.2)+'<path class="pp-cur" d="M0 '+(top-6)+'V'+y0+'" stroke="var(--fg)" stroke-opacity=".5" visibility="hidden"/>';
  /* the last values: each over its own line, or apart where the lines end close together (one above and one below, where there is room below) */
  const last=l=>{for(let i=n-1;i>=0;i--)if(l[i]!=null)return{i,x:X(i),y:Y(l[i]),v:l[i]};return null}, a=last(L.a), b=last(L.b);
  const lab=(p,y,cls)=>'<text x="'+q(p.x+3)+'" y="'+q(y)+'" text-anchor="end" class="pp-l '+cls+'">'+esc(k==='gym'?t('periods.endSets',{n:p.v}):t('periods.end',{v:ppVal(c,p.v),u:c.f==='min'?'':u}).trim())+'</text>';
  let ya=a.y-13, yb=b.y-9;
  if(Math.abs(a.y-b.y)<30&&Math.max(a.y,b.y)+22<y0-4){if(a.y<=b.y)yb=b.y+20;else{ya=a.y+22;yb=b.y-9}}
  else if(Math.abs(a.y-b.y)<30){const m=Math.min(a.y,b.y)-13;if(a.y<=b.y){yb=m;ya=m-18}else{ya=m;yb=m-18}
    if(Math.min(ya,yb)<12){const dn=12-Math.min(ya,yb);ya+=dn;yb+=dn}}
  g+='<rect x="'+q(a.x-5)+'" y="'+q(a.y-5)+'" width="10" height="10" rx="3.4" fill="var(--fg)"/>'+lab(b,yb,'')+lab(a,ya,'hi');
  const r0=l=>{const v=l.filter(x=>x!=null);return[ppVal(c,Math.min(...v)),ppVal(c,Math.max(...v))]}, ra=r0(L.a), rb=r0(L.b);
  return'<div class="card pp-ch">'+(kinds.length>1?uiSeg({items:kinds.map(x=>[x,t(PP_CH[x].seg)]),cur:k,act:'periodsChart({v})',id:'periods',label:t('periods.chart')}):'')+
    '<div class="pp-hd"><h3>'+esc(t(c.t))+'</h3><span class="pp-read" role="status" aria-live="polite">'+esc(u)+'</span></div>'+
    '<svg class="pp-svg" viewBox="0 0 '+W+' '+HT+'" role="img" aria-label="'+esc(t('periods.aria',{t:t(c.t)+', '+u,pa:H[0],pb:H[1],a0:ra[0],a1:ra[1],b0:rb[0],b1:rb[1]}))+'" onpointerdown="ppTouch(event)" onpointermove="ppTouch(event)">'+g+'</svg>'+
    '<div class="pp-lg"><span><i style="background:'+hue+'"></i>'+esc(H[0])+'</span><span><i style="background:var(--pp-was)"></i>'+esc(H[1])+'</span></div></div>';
}
/* Months under a chart whose two sides begin on the same day of the year, the number of the week under any other. */
function ppTicks(P,n,X,W,y){
  const out=[]; let end=-99;
  const put=(x,s,w,first)=>{const from=first?x:x-w/2; if(from<end+10||from+w>W)return;end=from+w;out.push('<text x="'+x.toFixed(1)+'" y="'+y+'"'+(first?'':' text-anchor="middle"')+'>'+esc(s)+'</text>')};
  if(P.n>45&&P.a.from.slice(5)===P.b.from.slice(5)){
    const many=P.n>130;
    for(let d=P.a.from;d<=P.a.end;d=cmpColStep(d,'m',1)){const f=d.slice(8)==='01'?d:cmpColStep(d,'m',1);if(f>P.a.end)break;
      const i=dayGap(P.a.from,f)/7, s=fmtDate(f,{month:many?'short':'long'}).replace('.','');if(i>n-1)break;put(X(i),s,s.length*7,true);d=f}
  }else for(let i=0;i<n;i++){const s=i?String(i+1):t('periods.week',{n:1});put(X(i),s,s.length*7,!i)}
  return out.join('');
}
/* A finger over the chart reads the week under it in the unit's own place, so nothing moves. */
function ppTouch(e){
  const svg=e.currentTarget, N=PPNOW;if(!N||(e.type==='pointermove'&&e.pointerType==='mouse'&&!e.buttons))return;
  const r=svg.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*N.W, n=N.a.length, i=Math.max(0,Math.min(n-1,Math.round((x-N.x0)/(N.x1-N.x0)*(n-1)))), c=PP_CH[N.k], l=svg.querySelector('.pp-cur');
  l.setAttribute('transform','translate('+(N.x0+i/(n-1)*(N.x1-N.x0)).toFixed(1)+' 0)');l.setAttribute('visibility','visible');
  const o=svg.closest('.pp-ch').querySelector('.pp-read');o.textContent=t('periods.read',{n:i+1,a:ppVal(c,N.a[i]),b:ppVal(c,N.b[i])});
}
function periodsChart(v){viewSet('periods.chart',v);render()}

/* ---------- what is missing ---------- */
const PP_WHY={work:'periods.mWork',weigh:'periods.mWeigh',night:'periods.mNight',day:'periods.mDay',food:'periods.mFood'};
function ppMiss(D){
  const out=[];
  D.miss.forEach(function(m){
    const s=m.why==='late'?t('periods.mLate',{x:t(m.x==='gym'?'periods.gym':'periods.anySport'),date:dateY(m.date)}):t(PP_WHY[m.why],{x:t(PP_NAME[m.x]),a:fmtNum(m.a),b:fmtNum(m.b),n:fmtNum(m.need)});
    if(out.indexOf(s)<0)out.push(s);
  });
  return out;
}
const ppMissList=l=>'<ul class="pp-miss">'+l.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';

/* ---------- the screen ---------- */
function ppCard(w,x){
  const name=ppName(x);
  return'<button type="button" class="card pp-per" id="pp_'+w+'" aria-label="'+esc(t(w==='a'?'periods.change':'periods.changeB',{p:name+', '+ppDates(x)}))+'" onclick="periodsPick(\''+w+'\')"><span class="pp-nm'+(name.length>11?' long':'')+'"><i class="'+w+'"></i><b>'+esc(name)+'</b></span><small>'+esc(ppDates(x))+'</small></button>';
}
function viewPeriods(){
  if(!proHas('periods'))return ppShut();
  const P=ppPair(), D=duoData(P), H=ppHeads(P), miss=ppMiss(D), out=[];
  out.push('<div class="pp-two">'+ppCard('a',P.a)+ppCard('b',P.b)+'</div>');
  if(P.n<DUO_DAYS)out.push('<div class="card pp-no"><h3>'+esc(t('periods.soonT'))+'</h3><p>'+esc(t('periods.soon',{n:DUO_DAYS,date:fmtDate(addDays(P.a.to>P.b.to?P.a.from:P.b.from,DUO_DAYS-1),{day:'numeric',month:'long'})}))+'</p></div>');
  else{
    if(P.going||P.cut&&D.areas.length)out.push('<p class="pp-note">'+esc(t(P.going?'periods.going':'periods.cut',{n:P.n}))+'</p>');
    if(!D.areas.length)out.push('<div class="card pp-no"><h3>'+esc(t('periods.emptyT'))+'</h3>'+(miss.length?ppMissList(miss):'')+'<p>'+esc(t('periods.empty'))+'</p></div>');
    else{
      if(D.tot.length)out.push(ppTotals(D.tot));
      if(D.charts.length)out.push(ppChart(P,D,H));
      D.areas.forEach(A=>out.push(ppArea(A,H)));
      if(miss.length)out.push('<div class="card pp-no"><h3>'+esc(t('periods.missT'))+'</h3>'+ppMissList(miss)+'</div>');
    }
  }
  return'<div class="pp">'+uiScreen({title:t('periods.title'),compact:true,
    right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('periods.more'))+'" onclick="periodsMore()">'+icon('more',20)+'</button>',body:out.join('')})+'</div>';
}
function periodsMore(){
  sheet('<h3>'+esc(t('periods.title'))+'</h3>'+uiStack(uiBtn(t('periods.swap'),'periodsSwap()'),uiBtn(t('periods.how'),'periodsHow()')));
}
function periodsHow(){sheet('<h3>'+esc(t('periods.how'))+'</h3>'+['periods.how1','periods.how2','periods.how3','periods.how4','periods.how5'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}
function periodsSwap(){const P=ppPair();viewSet('periods.a',P.b.id);viewSet('periods.b',P.a.id);closeSheet();haptic('tap');render()}

/* ---------- choosing a period ---------- */
function periodsPick(w){viewSet('periods.kind',ppPair().a.k);go('periodPick',{w})}
const ppKind=()=>{const k=viewOf('periods.kind','s');return DUO_KINDS.indexOf(k)>=0?k:'s'};
function periodsKind(k){viewSet('periods.kind',k);render()}
/* The first one chosen takes the second along: one of another kind cannot stand beside it, and is chosen anew by itself. */
function periodsSet(w,id){
  const P=ppPair();
  if(w==='a'){viewSet('periods.a',id);const b=viewOf('periods.b','');if(b&&(b[0]!==id[0]||b===id))viewSet('periods.b','')}
  else{viewSet('periods.a',P.a.id);viewSet('periods.b',id)}
  haptic('tap');navBack();
}
const ppTick=on=>on?'<span class="pp-ck" aria-hidden="true">'+icon('check',18)+'</span>':'';
const ppPickRow=(w,id,cur,label,sub)=>uiRow({raw:true,label:esc(label),sub:sub?esc(sub):'',end:ppTick(id===cur),attr:id===cur?'aria-current="true"':'',onclick:"periodsSet('"+w+"','"+id+"')"});
function ppList(w,k,cur,not){
  const by={}, T=today(), ids=duoList(k).filter(id=>id!==not);
  ids.forEach(id=>{const x=duoSpan(id), y=k==='y'?'':x.from.slice(0,4);(by[y]=by[y]||[]).push(ppPickRow(w,id,cur,ppName(x),k==='y'?'':ppDates(x,x.to>T?T:x.to)))});
  return ids.length?Object.keys(by).sort().reverse().map(y=>uiList(by[y],y||undefined)):['<div class="card pp-no"><p>'+esc(t(not?'periods.noOther':'periods.noList'))+'</p></div>'];
}
const ppField=(id,label,v)=>'<label class="k-field"><span class="k-flabel">'+esc(label)+'</span><input type="date" id="'+id+'" value="'+v+'" max="'+today()+'" oninput="uiDirty(this)"></label>';
function viewPeriodPick(p){
  if(!proHas('periods'))return ppShut();
  const w=p&&p.w==='b'?'b':'a', P=ppPair(), k=w==='a'?ppKind():P.a.k, out=[];
  if(w==='a')out.push(uiSeg({items:[['m',t('periods.kM')],['s',t('periods.kS')],['y',t('periods.kY')],['d',t('periods.kD')]],cur:k,act:'periodsKind({v})',id:'periodkind',label:t('periods.kind')}));
  else out.push(uiList([ppPickRow('b','',viewOf('periods.b','')?P.b.id:'',t('periods.auto'),t('periods.autoSub'))]));
  if(k==='d'){
    const x=w==='a'?P.a:P.b;
    out.push('<div class="card pp-form" id="ppform">'+(w==='a'?'<div class="pp-two">'+ppField('pp_from',t('periods.from'),x.from)+ppField('pp_to',t('periods.to'),x.to<today()?x.to:today())+'</div><p>'+esc(t('periods.minLen',{n:DUO_DAYS}))+'</p>':
      ppField('pp_from',t('periods.from'),x.from)+'<p>'+esc(t('periods.sameLen',{n:P.a.days}))+'</p>')+'</div>');
  }else out.push.apply(out,ppList(w,k,w==='a'?P.a.id:viewOf('periods.b','')?P.b.id:null,w==='b'?P.a.id:null));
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
function periodsAfterRender(now){if(now==='periodPick'&&document.getElementById('ppform'))uiFormDraft(ppFormId(),'#ppform')}
if(typeof uiFormDef==='function')uiFormDef('periods',{get title(){return t('periods.kD')},open:function(f,id){viewSet('periods.kind','d');go('periodPick',{w:String(id).split(':')[1]==='b'?'b':'a'})}});
