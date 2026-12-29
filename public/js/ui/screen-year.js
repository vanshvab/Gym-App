/* OVERHUMAN — the year plan (Ivan, 25 Dec, of the picture: «Дуже кайфово»)

     yearPlanOpen()   the one way in: every place that opens the screen calls it
     yearRow()        one row on Strategy
     yearDueCard()    on Food and on the plan: a period begins today and the running phase is another one

   What is planned, what is refused and why is domain/year-plan.js; here it is only drawn. A weight in the future is always
   «за планом» / "by the plan", with a band that widens: never a promise of a weight on a date. */
function yearPlanOpen(){if(yearShut()){proOpen('year');return}go('yearplan')}
/* Closed by the plan: only a new plan for the year is Pro. One already made stays the person's: it opens, changes and
   asks at each period as before. */
const yearShut=()=>!proHas('year')&&!yearOn();
const ypShut=()=>uiScreen({title:t('year.title'),compact:true,body:uiList([uiRow({label:esc(t('pro.whyYear')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('year')"})])});
const YP_KIND={cut:'year.k_cut',maintain:'year.k_maintain',recomp:'year.k_recomp',bulk:'year.k_bulk'}, YP_IN={cut:'year.in_cut',maintain:'year.in_maintain',recomp:'year.in_recomp',bulk:'year.in_bulk'};
const YP_BAD={many:'year.b_many',goal:'year.b_goal',under:'year.b_under',over:'year.b_over',weeks:'year.b_weeks',gone:'year.b_gone',noroom:'year.b_noroom',minor:'year.b_minor',age:'year.b_age',preg:'year.b_preg',pregb:'year.b_pregb',fast:'year.b_fast',height:'year.b_height',bmi:'year.b_bmi',lean:'year.b_lean',fat:'year.b_fat',long:'year.b_long',soon:'year.b_soon',year:'year.b_year'};
const ypKind=k=>t(YP_KIND[k]);
const ypN=v=>fmtNum(Math.round(v*10)/10);
/* A number and its word stay on one line. */
const ypTie=s=>s.replace(/(\d) (?=\p{L})/gu,'$1\u00a0');
const ypDay=d=>ypTie(fmtDate(d,{day:'numeric',month:'long'}));
function ypSpan(a,b){
  const D=s=>{const p=s.split('-');return new Date(+p[0],+p[1]-1,+p[2],12)};
  if(a===b)return ypDay(a);
  return a.slice(0,7)===b.slice(0,7)?fmtDateOf(LOC(),{day:'numeric',month:'long'}).formatRange(D(a),D(b)).replace(/ (?=\p{L})/u,'\u00a0'):t('year.span',{a:ypDay(a),b:ypDay(b)});
}
const ypWk=n=>ypTie(t('year.weeks',{n:n}));
const ypWeeks=p=>ypWk(p.weeks);
/* The weights the plan turns at: 84 → 78 → 82. */
function ypTurns(y){
  const out=[y.w]; let dir=0;
  y.list.forEach(p=>{const s=Math.sign(yrKg(p.w1-p.w0));if(!s)return;if(s===dir)out[out.length-1]=p.w1;else out.push(p.w1);dir=s});
  return out.map(ypN).filter((v,i,l)=>v!==l[i-1]).join(' → ');
}
function yearRow(){
  const y=yearOn(), on=y&&yearEnd(y)>today();
  return'<button type="button" class="card wkopen" onclick="yearPlanOpen()">'+icon('calendar',20)+'<span class="grow"><b>'+esc(t('year.title'))+'</b><small>'+
    esc(on?t('year.rowOn',{w:t('year.kg',{n:ypTurns(y)}),date:ypDay(addDays(yearEnd(y),-1))}):t('year.rowNone'))+'</small></span>'+(yearShut()?uiPro({in:true}):'')+icon('fwd',16)+'</button>';
}
/* Why a chain is refused, in one line. i: the period being edited, whose name is not repeated. */
function ypWhy(b,i,list){
  const o={n:b.n,max:b.max,need:b.need,kg:b.kg==null?'':ypN(b.kg)}, s=t(YP_BAD[b.code],o);
  return b.i===i||!list[b.i]||b.code==='many'||b.code==='year'?s:t('year.badAt',{p:ypKind(list[b.i].kind),why:s});
}
const ypBad=(r,i)=>r&&r.bad.length?ypWhy(r.bad.find(b=>b.i===i)||r.bad[0],i,r.list):'';

/* ---------- the chart ---------- */
const YP_STEP=[1,2,4,5,10,20];
const ypW=()=>Math.max(220,Math.min(500,(document.documentElement.clientWidth||390)-68));
const YP_X=36;
function ypChart(y){
  const W=ypW(), H=168, top=30, y0=H-14, T=today(), end=yearEnd(y), all=dayGap(y.from,end), X=d=>YP_X+dayGap(y.from,d)/all*(W-YP_X-4), q=v=>v.toFixed(1);
  const line=yearLine(y), band=yearBand(y), now=yearNow();
  const real=trendSeries(dayGap(y.from,T)+30).filter(p=>p[0]>=y.from&&p[0]<=T), vs=line.map(p=>p[1]).concat(band.map(p=>p[1]),band.map(p=>p[2]),real.map(p=>p[1]),now?[now]:[]);
  const lo=Math.min(...vs), hi=Math.max(...vs), s=YP_STEP.find(x=>Math.ceil(hi/x)-Math.floor(lo/x)<=3)||20, a=Math.floor(lo/s)*s, b=Math.max(a+s*2,Math.ceil(hi/s)*s), Y=v=>y0-(v-a)/(b-a)*(y0-top);
  let g='';
  for(let v=a;v<=b+1e-9;v+=s)g+='<path d="M'+(YP_X-6)+' '+q(Y(v))+'H'+W+'" stroke="var(--line)"/><text x="'+(YP_X-12)+'" y="'+q(Y(v)+4)+'" text-anchor="end">'+esc(fmtNum(v))+'</text>';
  const pts=l=>l.map(p=>q(X(p[0]))+' '+q(Y(p[1]))).join('L');
  if(band.length>1)g+='<path class="yp-band" d="M'+pts(band)+'L'+pts(band.map(p=>[p[0],p[2]]).reverse())+'z"/>';
  g+='<path class="yp-pl" d="M'+pts(line.filter(p=>p[0]>=band[0][0]))+'"/>';
  if(real.length>1)g+='<path class="yp-rl" d="M'+pts(real)+'"/>';
  /* the numbers: now, the end, then the turns; one that would lie on another is left out, the periods below name them all */
  const boxes=[], put=(x,yy,txt,an)=>{const w=txt.length*8.2, x0=an==='end'?x-w:an==='middle'?x-w/2:x, bx=[x0,yy-14,x0+w,yy+4];
    if(x0<YP_X-8||bx[2]>W+2||boxes.some(z=>bx[0]<z[2]+4&&bx[2]>z[0]-4&&bx[1]<z[3]&&bx[3]>z[1]))return;boxes.push(bx);
    g+='<text class="yp-l" x="'+q(x)+'" y="'+q(yy)+'"'+(an?' text-anchor="'+an+'"':'')+'>'+esc(txt)+'</text>'};
  const hiAt=d=>{for(let i=1;i<band.length;i++)if(d<=band[i][0]){const n=dayGap(band[i-1][0],band[i][0]);return band[i-1][1]+(band[i][1]-band[i-1][1])*(n?Math.max(0,dayGap(band[i-1][0],d))/n:0)}return band[band.length-1][1]};
  if(now&&T<end){
    const nx=X(T<y.from?y.from:T), ny=Y(now), far=nx>W*.6;
    put(far?nx-4:nx+10,Math.min(ny,Y(hiAt(T)))-13,t('year.chartNow',{n:ypN(now)}),far?'end':'');
    g+='<rect x="'+q(nx-5.5)+'" y="'+q(ny-5.5)+'" width="11" height="11" rx="3.8" fill="var(--fg)"/>';
  }
  const last=y.list[y.list.length-1];
  const near=(d,v,an,dn)=>put(d,Y(v)+(dn?20:-10),ypN(v),an);
  near(W-2,last.w1,'end',last.w1<last.w0);
  y.list.forEach(function(p,i){
    const n=y.list[i+1]; if(!n||!yearMoves(p.kind)||p.b<=T||(yearMoves(n.kind)&&dietSign(n.kind)===dietSign(p.kind)))return;
    const m=yearMoves(n.kind)?p.b:addDays(n.a,Math.floor(dayGap(n.a,n.b)/2));
    near(X(m),p.w1,'middle');
  });
  const pc=d=>(X(d)/W*100).toFixed(2)+'%', wd=(d1,d2)=>((X(d2)-X(d1))/W*100).toFixed(2)+'%', px=(d1,d2)=>X(d2)-X(d1);
  let h='<div class="card yp-ch"><div class="yp-hd"><h3>'+esc(t('year.chart'))+'</h3><span>'+esc(t('year.kgU'))+'</span></div>'+
    '<svg class="yp-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(t('year.aria',{w:t('year.kg',{n:ypTurns(y)}),d:t('year.span',{a:ypDay(y.from),b:ypDay(addDays(end,-1))}),n:now?ypN(now):'–'}))+'">'+g+'</svg>';
  /* the food periods */
  h+='<div class="yp-cap" style="margin-left:'+pc(y.from)+'">'+esc(t('year.food'))+'</div><div class="yp-lane"><span style="width:'+pc(y.from)+'"></span>'+
    y.list.map(p=>{const s=ypKind(p.kind);return'<span class="yp-b '+p.kind+'" role="img" aria-label="'+esc(s+', '+ypSpan(p.a,addDays(p.b,-1)))+'" style="width:'+wd(p.a,p.b)+'"><i>'+(px(p.a,p.b)>s.length*8+14?esc(s):'')+'</i></span>'}).join('')+'</div>';
  /* the strength cycles whose days are known */
  const C=yearCycles(y);
  if(C.length){
    let at=y.from;
    h+='<div class="yp-cap" style="margin-left:'+pc(y.from)+'">'+esc(C.length>1?t('year.cycles'):C[0].name?t('year.cycle1',{name:C[0].name}):t('year.cycle0'))+'</div><div class="yp-lane"><span style="width:'+pc(y.from)+'"></span>'+
      C.map((c,i)=>{const from=c.a<at?at:c.a, gap=from>at?'<span style="width:'+wd(at,from)+'"></span>':'';if(c.b<=from)return'';at=c.b;
        return gap+'<span class="yp-b gym'+(c.on?' on':'')+'" role="img" aria-label="'+esc((c.name||t('year.cycle0'))+', '+ypSpan(c.a,addDays(c.b,-1)))+'" style="width:'+wd(from,c.b)+'"><i>'+(C.length>1&&px(from,c.b)>18?i+1:'')+'</i></span>'}).join('')+'</div>';
  }
  /* the starts: a mark in its place on the scale, the name on the side with more room */
  const S=yearStarts(y);
  S.slice(0,4).forEach(function(x){
    const f=X(x.date)/W, l=f>.5, m='<i style="background:'+sportHue(x.sport)+'"></i>', s='<b>'+esc(t('year.start',{name:calName(x),date:ypDay(x.date)}))+'</b>';
    h+='<div class="yp-st'+(l?' l':'')+'" style="'+(l?'padding-right:calc('+((1-f)*100).toFixed(2)+'% - 5px)':'padding-left:calc('+(f*100).toFixed(2)+'% - 5px)')+'">'+(l?s+m:m+s)+'</div>';
  });
  if(S.length>4)h+='<div class="yp-cap">'+esc(t('year.moreStarts',{n:S.length-4}))+'</div>';
  /* the months, every one or every second or third, so that none touches another; the first only when there is room for it */
  const M=[]; for(let d=y.from;d<end;){M.push(d);const c=d.split('-');d=+c[1]===12?(+c[0]+1)+'-01-01':c[0]+'-'+String(+c[1]+1).padStart(2,'0')+'-01'}
  const one=31/all*(W-YP_X-4), st=Math.max(1,Math.ceil(29/one));
  const mt=M.map((d,i)=>(i?(i-1)%st===0&&X(d)+26<=W:M.length<2||X(M[1])-X(d)>28)?'<text x="'+q(X(d))+'" y="13">'+esc(fmtDate(d,{month:'short'}).slice(0,3))+'</text>':'').join('');
  return h+'<svg class="yp-svg yp-mo" viewBox="0 0 '+W+' 18" aria-hidden="true">'+mt+'</svg></div>';
}

/* ---------- the cards ---------- */
function ypThree(y){
  const T=today(), now=yearNow(), pl=yearAt(y,T), d=now?yrKg(now)-yrKg(pl):0, i=yearIdx(y,T), n=y.list[i+1], to=n?n.a:addDays(yearEnd(y),-1), left=dayGap(T,to);
  const c=(a,b,s)=>'<div><small>'+esc(a)+'</small><b>'+esc(b)+'</b><small>'+esc(s)+'</small></div>';
  return'<div class="card yp-3">'+c(t('year.now'),now?t('year.kg',{n:ypN(now)}):'–',t('year.week',{n:Math.floor(dayGap(y.from,T)/7)+1}))+
    c(t('year.byPlan'),t('year.kg',{n:ypN(pl)}),!now?'':Math.abs(d)<.05?t('year.same'):t(d>0?'year.above':'year.below',{n:ypN(Math.abs(d))}))+
    c(n?ypKind(n.kind):t('year.end'),ypDay(to),left<7?t('year.inDays',{n:left}):t('year.inWeeks',{n:Math.floor(left/7)}))+'</div>';
}
/* The periods. One that is still ahead or runs opens its own screen; one that is behind is only read. */
function ypPeriods(y){
  let mine=false;
  const rows=y.list.map(function(p,i){
    const f=yearFood(y,i), mv=yrKg(p.w1-p.w0), past=p.b<=today(), r=yearRate(p), tag=past?'div':'button';
    if(dietStyle()==='manual'&&!f.now)mine=true;
    const c=(a,b)=>'<span><b>'+esc(a)+'</b><small>'+esc(b)+'</small></span>', nm=ypKind(p.kind);
    return'<'+tag+' class="yp-p"'+(past?'':' type="button" aria-label="'+esc(t('year.change',{p:nm+', '+ypWeeks(p)}))+'" onclick="yearPer(\''+p.id+'\')"')+'><span class="yp-ph"><i class="'+p.kind+'"></i><span><b>'+esc(nm)+'</b><small>'+
      esc(t('year.spanW',{d:ypSpan(p.a,addDays(p.b,-1)),w:ypWeeks(p)}))+'</small></span>'+(past?'':icon('fwd',16))+'</span><span class="yp-pn">'+
      c(t('year.kg',{n:mv?ypN(p.w0)+' → '+ypN(p.w1):ypN(p.w0)}),mv?t('year.rate',{n:fmtSigned(Math.round((past?mv/p.weeks:r)*100)/100)}):t('year.still'))+
      (past?'':c(fmtNum(f.kcal),t('year.kcal'))+c(t('year.g',{n:fmtNum(f.p)}),t('year.prot')))+'</span></'+tag+'>';
  });
  return'<div class="card yp-ps"><h3>'+esc(t('year.periods'))+'</h3>'+rows.join('')+(mine?'<p class="yp-note">'+esc(t('year.mine'))+'</p>':'')+'</div>';
}
function ypFit(y){
  const l=yearFit(y).slice(0,5); if(!l.length)return'';
  const row=r=>r.k==='after'?[t('year.fAfter',{name:calName(r.x)}),r.days<7?t('year.days',{n:r.days}):t('year.weeks',{n:Math.floor(r.days/7)})]:
    r.k==='in'?[t('year.fIn',{name:calName(r.x)}),t(YP_IN[r.p.kind])]:r.k==='run'?[t('year.fRun'),t(YP_IN[r.p.kind])]:[t('year.fLight',{name:calName(r.x)}),ypSpan(r.a,r.b)];
  return'<div class="card yp-fit"><h3>'+esc(t('year.fitT'))+'</h3>'+l.map(row).map(r=>'<div><span>'+esc(r[0])+'</span><b>'+esc(r[1])+'</b></div>').join('')+'</div>';
}

/* ---------- a period begins and the running phase is another one ---------- */
/* Asked once, on Food and on the plan; after "Not now" the plan alone keeps one quiet line with the same button. */
function yearDueCard(on){
  const d=yearDue(); if(!d||(d.asked&&!on))return'';
  const p=d.p, k=yrKind(p), v=goalPreview(k,p.preset), nm=ypKind(k==='maintain'&&p.kind==='cut'?'maintain':p.kind);
  if(d.asked)return'<div class="card yp-due"><p>'+esc(k===curPhase().kind?t('year.dueTPace',{p:dietPreset(k,p.preset).n}):t('year.dueQuiet',{a:ypKind(curPhase().kind),b:nm}))+'</p>'+uiBtn(t('year.dueGo'),'yearDueGo()')+'</div>';
  return'<div class="card yp-due"><h3>'+esc(k===curPhase().kind?t('year.dueTPace',{p:dietPreset(k,p.preset).n}):t('year.dueT',{p:nm}))+'</h3><p>'+esc((v.mine?t('year.dueMine')+' ':v.kcalFrom&&v.kcalTo&&v.kcalFrom!==v.kcalTo?t('year.dueKcal',{a:fmtNum(v.kcalFrom),b:fmtNum(v.kcalTo)})+' ':'')+t('year.dueP'))+'</p>'+
    '<div class="yp-two">'+uiBtn(t('year.dueNo'),'yearDueNo()')+uiBtn(t('year.dueGo'),'yearDueGo()','primary')+'</div></div>';
}
function yearDueNo(){const d=yearDue();if(d)yearAnswer(d.i,'no');render()}
/* The app's own question about a change of goal (goalConfirm) stands between the tap and the change. */
function yearDueGo(){
  const d=yearDue(); if(!d)return;
  goalConfirm(yrKind(d.p),function(){const r=yearGo(d.i);render();if(r)toast(t('year.dueDone',{p:ypKind(curPhase().kind)}),{kind:'info'})},d.p.preset);
}

/* ---------- the plan ---------- */
function viewYearPlan(){
  if(yearShut())return ypShut();
  const y=yearOn(), T=today(), out=[]; let bar='', more=true;
  const head=p=>'<div class="yp-top"><h2>'+esc(t('year.kg',{n:ypTurns(p)}))+'</h2><p>'+esc(t('year.about',{d:t('year.span',{a:ypDay(p.from),b:ypDay(addDays(yearEnd(p),-1))}),w:ypWk(Math.round(dayGap(p.from,yearEnd(p))/7))}))+'</p></div>';
  const box=(h,p,b)=>'<div class="card yp-no"><h3>'+esc(h)+'</h3><p>'+esc(p)+'</p>'+(b||'')+'</div>';
  if(y&&yearEnd(y)<=T){
    more=false;out.push(head(y),box(t('year.over'),t('year.overP',{date:ypDay(addDays(yearEnd(y),-1))}),uiBtn(t('year.overGo'),'yearNew()','primary')),ypPeriods(y));
  }else if(y)out.push(head(y),yearDueCard(true),ypThree(y),ypChart(y),ypPeriods(y),ypFit(y));
  else if(!yearNow()){more=false;out.push(box(t('year.noWT'),t('year.noW'),uiBtn(t('year.noWgo'),"go('checkin')",'primary')))}
  else{
    const s=yearSpec(), b=s&&yearBuild(s,null);
    if(!b){more=false;out.push(box(t('year.title'),t('year.noSug'),uiBtn(t('year.add'),"yearPer('')",'primary')))}
    else{
      const bad=ypBad(b,-1);
      out.push(head(b),'<div class="yp-say"><h3>'+esc(t(yearRec()?'year.draftT':'year.sugT'))+'</h3><p>'+esc(t('year.sugP'))+'</p></div>',ypPeriods(b));
      const sg=yearRec()?null:yearSuggest();
      if(sg&&sg.note)out.push('<p class="yp-bad">'+esc(ypBad(sg.note,-1))+'</p>');
      if(bad)out.push('<p class="yp-bad" role="status">'+esc(bad)+'</p>');
      if(b.list.length<YR.MAX)out.push(uiBtn(t('year.add'),"yearPer('')"));
      if(!bad)bar=uiBtn(t('year.make'),'yearMake()','primary grow');
    }
  }
  return'<div class="yp">'+uiScreen({title:t('year.title'),compact:true,body:out.join(''),bar:bar,
    right:more?'<button type="button" class="iconbtn plain" aria-label="'+esc(t('year.more'))+'" onclick="yearMore()">'+icon('more',20)+'</button>':''})+'</div>';
}
function yearMake(){
  const s=yearSpec(), r=s&&yearSave(s,'on'); if(!r)return;
  if(r.bad.length){toast(ypBad(r,-1),{kind:'warn'});return}
  haptic('ok');render();window.scrollTo(0,0);toast(t('year.made'));
}
function yearNew(){yearDrop();render()}
function yearMore(){
  const y=yearRec(), n=(yearSpec()||{list:[]}).list.length, b=(k,f)=>uiBtn(t(k),f);
  sheet('<h3>'+esc(t('year.title'))+'</h3>'+uiStack(n<YR.MAX?b('year.add',"closeSheet();yearPer('')"):'',n>1?b('year.order',"closeSheet();go('yearorder')"):'',yearOn()?b('year.again','yearAgainDo()'):'',
    b('year.how','yearHow()'),y?uiBtn(t('year.drop'),'yearDropAsk()','danger'):''));
}
function yearHow(){sheet('<h3>'+esc(t('year.how'))+'</h3>'+['year.how1','year.how2','year.how3','year.how4','year.how5'].map(k=>'<p class="anp">'+esc(t(k,{cut:DIET.LEN.cutMax,fast:DIET.LEN.fastCutMax}))+'</p>').join(''))}
function yearAgainDo(){
  closeSheet();const r=yearAgain(); if(!r)return;
  if(r.bad.length)toast(ypBad(r,-1),{kind:'warn'});else{render();toast(t('year.againDone'))}
}
function yearDropAsk(){confirmSheet(t('year.dropT'),t('year.dropP'),t('year.dropOk'),function(){yearDrop();render();toast(t('year.dropped'))})}

/* ---------- one period ---------- */
function yearPer(id){go('yearper',{id:id||''})}
/* The chain without the days that are already behind, and which of it may still be changed. */
const ypFree=()=>{const y=yearOn();return y?Math.max(0,yearIdx(y,today())):0};
/* A new period: after a cut maintenance, after maintenance a gain, and so on round; its length is the app's own. */
function ypFresh(l){
  const last=l[l.length-1], k=!last?'maintain':yearMoves(last.kind)?'maintain':'bulk';
  return{id:uid(),kind:k,by:'n',goal:null,weeks:last&&last.kind==='cut'&&last.weeks?dietNewPhase('maintain',{afterCutWeeks:last.weeks}).weeks:dietPreset(k).weeks||BRIDGE.weeks[1],preset:dietPreset(k).id};
}
const ypV=id=>(document.getElementById(id)||{}).value||'';
function ypRead(id){const n=decNum(ypV('yp_goal')), w=decNum(ypV('yp_weeks'));return{id:id,kind:ypV('yp_kind'),by:ypV('yp_by'),goal:n>0?Math.round(n*10)/10:null,weeks:w>0?Math.round(w):null,preset:ypV('yp_pre')}}
function ypWith(p){
  const s=yearSpec()||{from:'today',list:[]}, i=s.list.findIndex(x=>x.id===p.id);
  if(i<0){p.weeks=p.weeks||null;s.list.push(p)}else s.list[i]=p;
  return{spec:s,i:i<0?s.list.length-1:i};
}
function ypSegs(p){
  return{kind:uiSeg({items:YR_KINDS.map(k=>[k,ypKind(k)]),cur:p.kind,act:"yearSet('kind',{v})",id:'yearkind',label:t('year.kind')}),
    by:yearMoves(p.kind)?uiSeg({items:[['w',t('year.byW')],['n',t('year.byN')]],cur:p.by,act:"yearSet('by',{v})",id:'yearby',label:t('year.by')}):'',
    pre:yearMoves(p.kind)?'<span class="k-flabel">'+esc(t('year.pace'))+'</span>'+uiSeg({items:dietPresets(p.kind).map(x=>[x.id,x.n]),cur:dietPreset(p.kind,p.preset).id,act:"yearSet('pre',{v})",id:'yearpre',label:t('year.pace')}):''};
}
function ypResult(p){
  const x=ypWith(p), r=yearBuild(x.spec,yearRec()); if(!r)return{bad:t('year.noW'),h:''};
  const bad=ypBad(r,x.i), o=r.list[x.i]; if(bad)return{bad:bad,h:'<p class="yp-bad">'+esc(bad)+'</p>'};
  const f=yearFood({list:r.list,from:r.from,w:r.w},x.i), note=o.lim?t('year.resLim'):p.kind==='cut'&&o.weeks>BREAK.after?t('year.resBreak',{n:BREAK.after}):p.kind==='bulk'&&o.weeks>DIET.LEN.bulkReview?t('year.resBulk',{n:DIET.LEN.bulkReview}):'';
  return{bad:'',h:'<b>'+esc(o.w0===o.w1?t('year.resS',{a:ypN(o.w0)}):t('year.resW',{a:ypN(o.w0),b:ypN(o.w1)}))+'</b><p>'+esc(t('year.resD',{d:ypSpan(o.a,addDays(o.b,-1)),w:ypWeeks(o)}))+'</p><p>'+
    esc(fmtNum(f.kcal)+' '+t('year.kcal')+', '+t('year.g',{n:fmtNum(f.p)})+' '+t('year.prot'))+'</p>'+(note?'<p>'+esc(note)+'</p>':'')};
}
function viewYearPer(q){
  if(yearShut())return ypShut();
  const s=yearSpec()||{from:'today',list:[]}, i=s.list.findIndex(x=>x.id===(q&&q.id)), nw=i<0, p=nw?ypFresh(s.list):s.list[i], S=ypSegs(p), r=ypResult(Object.assign({},p));
  const goal=p.goal, fld=(id,k,v,m)=>'<label class="field"><span>'+esc(t(k))+'</span>'+uiPadField({id:id,value:v==null?'':fmtNum(v),label:t(k),max:m,oninput:'yearPaint(this)',attrs:' data-selall'})+'</label>';
  return'<div class="yp">'+uiScreen({title:t(nw?'year.perNew':'year.perEdit'),compact:true,body:'<div class="yp-form" id="ypform" data-id="'+esc(p.id)+'">'+
    uiHidden('yp_kind',p.kind)+uiHidden('yp_by',p.by)+uiHidden('yp_pre',dietPreset(p.kind,p.preset).id)+
    '<div id="yps_kind">'+S.kind+'</div><div class="card yp-f"><div id="yps_by">'+S.by+'</div>'+
    '<div id="ypf_goal"'+(p.by==='w'?'':' hidden')+'>'+fld('yp_goal','year.goal',goal,6)+'</div><div id="ypf_weeks"'+(p.by==='w'?' hidden':'')+'>'+fld('yp_weeks','year.weeksL',p.weeks,2)+'</div><div id="yps_pre">'+S.pre+'</div></div>'+
    '<div class="card yp-res" id="ypres" role="status" aria-live="polite">'+r.h+'</div></div>'+
    (nw||s.list.length<2?'':uiBtn(t('year.del'),"yearPerDel('"+p.id+"')",'danger')),
    bar:uiBtn(t(nw?'year.addDo':'year.save'),'yearPerSave()','primary grow'+(nw?'':' k-idle'),(nw?'':' data-save')+(r.bad?' disabled':''))})+'</div>';
}
/* A choice or a typed number: the form keeps its fields, only the switches and the result are drawn again. */
function yearPaint(el){
  const f=document.getElementById('ypform'); if(!f)return;
  const p=ypRead(f.dataset.id), mv=yearMoves(p.kind); if(!mv)p.by='n';
  const S=ypSegs(p); ['kind','by','pre'].forEach(k=>{const b=document.getElementById('yps_'+k);if(b.innerHTML!==S[k])b.innerHTML=S[k]});
  document.getElementById('ypf_goal').hidden=p.by!=='w';document.getElementById('ypf_weeks').hidden=p.by==='w';
  const r=ypResult(p);document.getElementById('ypres').innerHTML=r.h;
  const b=document.querySelector('.yp .k-bar .k-btn');if(b)b.disabled=!!r.bad;
  uiDirty(el||document.getElementById('yp_kind'));
}
function yearSet(k,v){
  const e=document.getElementById('yp_'+k); if(!e)return;e.value=v;
  if(k==='kind'){                       // the pace and the length belong to the kind
    document.getElementById('yp_pre').value=dietPreset(v).id;
    document.getElementById('yp_weeks').value=dietPreset(v).weeks||BRIDGE.weeks[1];
    if(!yearMoves(v))document.getElementById('yp_by').value='n';
  }
  haptic('tap');e.dispatchEvent(new Event('input',{bubbles:true}));yearPaint();
}
const ypDraft=()=>{const n=NAV[NAV.length-1];return'yearper:'+(n&&n.params&&n.params.id||'new')};
function yearPerSave(){
  const f=document.getElementById('ypform'), p=ypRead(f.dataset.id), x=ypWith(p);
  /* the age is asked where a cut is asked for (ui/screen-age.js); the answer comes back here */
  const pre=yearBuild(x.spec,yearRec()); if(pre&&pre.bad.some(b=>b.code==='age')&&ageCutAsk('cut',yearPaint))return;
  const r=yearSave(x.spec); if(!r||r.bad.length){yearPaint();return}
  uiFormDone(ypDraft());back();toast(t('year.saved'));
}
function yearPerDel(id){
  confirmSheet(t('year.delT'),t('year.delP'),t('year.dropOk'),function(){
    const s=yearSpec();s.list=s.list.filter(x=>x.id!==id);
    const r=yearSave(s); if(!r)return;
    if(r.bad.length){toast(ypBad(r,-1),{kind:'warn'});return}
    uiFormDone(ypDraft());back();
  });
}

/* ---------- the order and the start ---------- */
const ypIds=()=>ypV('yp_order').split(',');
function ypOrdered(){const s=yearSpec(), by={};s.list.forEach(p=>{by[p.id]=p});return{from:ypV('yp_from'),list:ypIds().map(id=>by[id]).filter(Boolean)}}
function ypOrderList(list,free){
  return list.map(function(p,i){
    const nm=ypKind(p.kind), b=(d,k,ic,off)=>'<button type="button" class="iconbtn plain" aria-label="'+esc(t(k,{p:nm}))+'" onclick="yearMove(\''+p.id+'\','+d+')"'+(off?' disabled':'')+'>'+icon(ic,20)+'</button>';
    return'<div class="yp-o"><i class="'+p.kind+'"></i><span><b>'+esc(nm)+'</b><small>'+esc(p.by==='w'&&p.goal?t('year.kg',{n:'→ '+ypN(p.goal)}):ypWeeks(p))+'</small></span>'+(i<free?'':b(-1,'year.up','up',i<=free)+b(1,'year.down','down',i===list.length-1))+'</div>';
  }).join('');
}
const ypFromSeg=cur=>uiSeg({items:[['phase',t('year.fromPh')],['today',t('year.fromT')]],cur:cur,act:'yearFrom({v})',id:'yearfrom',label:t('year.from')});
/* On a plan in force what runs keeps its place; the start is chosen only before the plan is made. */
const ypLocked=()=>{const y=yearOn();return y?ypFree()+1:0};
const ypMayPhase=()=>!yearOn()&&yearFromPhase([{kind:curPhase().kind}]);
function viewYearOrder(){
  if(yearShut())return ypShut();
  const s=yearSpec(); if(!s)return viewYearPlan();
  const may=ypMayPhase(), r=yearBuild(s,yearRec()), bad=ypBad(r,-1);
  return'<div class="yp">'+uiScreen({title:t('year.order'),compact:true,body:'<div class="yp-form" id="yoform">'+uiHidden('yp_order',s.list.map(p=>p.id).join(','))+uiHidden('yp_from',s.from)+
    (may?'<div id="yos_from">'+ypFromSeg(s.from)+'</div>':'')+'<div class="card yp-ol" id="yolist">'+ypOrderList(s.list,ypLocked())+'</div><p class="yp-bad" id="yobad" role="status">'+esc(bad)+'</p></div>',
    bar:uiBtn(t('year.save'),'yearOrderSave()','primary grow k-idle',' data-save')})+'</div>';
}
function yearOrderPaint(){
  if(!document.getElementById('yoform'))return;
  const s=ypOrdered(), r=yearBuild(s,yearRec()), bad=ypBad(r,-1), f=document.getElementById('yos_from');
  document.getElementById('yolist').innerHTML=ypOrderList(s.list,ypLocked());if(f)f.innerHTML=ypFromSeg(s.from);
  document.getElementById('yobad').textContent=bad;
  const b=document.querySelector('.yp .k-bar .k-btn');if(b)b.disabled=!!bad;
  uiDirty(document.getElementById('yp_order'));
}
function ypPut(id,v){const e=document.getElementById(id);e.value=v;haptic('tap');e.dispatchEvent(new Event('input',{bubbles:true}));yearOrderPaint()}
function yearMove(id,d){const l=ypIds(), i=l.indexOf(id), j=i+d;if(i<0||j<ypLocked()||j>=l.length)return;l[i]=l[j];l[j]=id;ypPut('yp_order',l.join(','))}
function yearFrom(v){ypPut('yp_from',v)}
function yearOrderSave(){const r=yearSave(ypOrdered());if(!r||r.bad.length){yearOrderPaint();return}uiFormDone('yearorder');back();toast(t('year.saved'))}

/* What is being changed survives the page going to the background (ui/form-draft.js). Called after every draw (app.js). */
function yearAfterRender(now){
  if(now==='yearper'&&document.getElementById('ypform')){if(uiFormDraft(ypDraft(),'#ypform'))yearPaint()}
  if(now==='yearorder'&&document.getElementById('yoform')){if(uiFormDraft('yearorder','#yoform'))yearOrderPaint()}
}
if(typeof uiFormDef==='function'){
  uiFormDef('yearper',{get title(){return t('year.title')},open:function(f,id){const p=String(id).split(':')[1];TAB='food';NAV=[{screen:'strategy',params:{}},{screen:'yearplan',params:{}}];go('yearper',{id:p==='new'?'':p})}});
  uiFormDef('yearorder',{get title(){return t('year.order')},open:function(){TAB='food';NAV=[{screen:'strategy',params:{}},{screen:'yearplan',params:{}}];go('yearorder')}});
}
