/* OVERHUMAN — Food › Diary › Analytics: the strip of four tiles, and the screen each one opens

   Ivan, 22 Dec: «Оця аналітика знизу біля Habits в Food: оці плитки треба зробити слайдером, раз, а по-друге, щоб
   вони відкривалися по кліку на них.»

   One reading (anRead) feeds a tile and its screen, so the figure on the tile IS the figure inside. Every number comes
   from the engine's own selectors (domain/nutrition.js): nothing is worked out again here. The switch over a chart
   changes how far back the chart looks, never the figure above it.
   Layer rule: files under domain/ and core/ never touch the DOM. */
const AN_KINDS=['exp','trend','bal','goal'];
/* how far back each chart can look: days, or weeks for the pace; the first is what it opens on */
const AN_PER={exp:['28','14','90'],trend:['30','90','365'],bal:['28','14','90'],goal:['8','4','12']};
function anPer(k){const v=viewOf('foodan.'+k,AN_PER[k][0]);return AN_PER[k].indexOf(String(v))>=0?+v:+AN_PER[k][0]}
function anPerSet(k,v){viewSet('foodan.'+k,v);render()}
const anSpan=(k,n)=>k==='goal'?t('foodan.weeks',{n:n}):n===365?t('foodan.year'):t('foodan.days',{n:n});
const anTitle=k=>t({exp:'food.expTitle',trend:'food.trendTitle',bal:'food.balTitle',goal:'food.goalTitle'}[k]);

/* The four figures as they are said, on the tile and inside: {v, unit, sub} and what they were read from. v is ''
   when there is too little data. */
function anRead(ck){
  const e=ck?ck.measured:expenditure(14), s=trendSeries(28);
  /* One weigh-in is no trend: the line would stand still because nobody measured it moving. */
  const tw=(ST.profile.bw||[]).length>1?s.filter(x=>x.trend!=null).slice(-14).map(x=>x.trend):[];
  /* The window is the one the figure was measured over — e.days: 14, 21 or 28 — never a fixed "14 days" (audit N3);
     with no figure, the window the model would use now. */
  const se=ck&&ck.noise?fnum(ck.noise.tdeeSe):0, win=e?e.days:usableWindow(), diff=e?Math.round(e.intake-e.tdee):0;
  /* The model's verdict when there is a check-in, else the same verdict on the weight trend alone (paceNow, audit N9):
     weighing without logging food is still a pace to judge, and the coach already judged it. */
  const pc=(ck&&ck.pace)||(typeof paceNow==='function'?paceNow():null);
  return{e,se,win,tw,pc,diff,
    exp:{v:e?fmtNum(fnum(e.tdee)):'',unit:t('food.kcalDay'),sub:e&&se?t('food.expDaysSe',{n:win,se:se}):t('food.expDays',{n:win})},
    trend:{v:tw.length>1?fmtNum(fnum(tw[tw.length-1],1)):'',unit:t('food.kgU'),sub:t('food.trendSpan')},
    bal:{v:e?sgn(diff):'',unit:t(diff>0?'food.balSurplus':'food.balDeficit'),sub:t('food.expDays',{n:win})},
    goal:{v:pc?sgn(pc.got,2):'',unit:t('food.kgWeekU'),sub:t('food.goalSub')}};
}

/* ---------- the strip ---------- */
function insights(ck){
  const A=anRead(ck);
  return'<div class="sectitle">'+esc(t('food.anTitle'))+'</div>'+
    '<div class="hstrip anstrip" id="anstrip">'+AN_KINDS.map(k=>insightCard(k,A)).join('')+'</div>';
}
/* No figure rather than a dash where the figure goes: the body has already said there is nothing to show. */
function insightCard(k,A){
  const r=A[k];
  return'<button type="button" class="antile" data-an="'+k+'" onclick="go(\'foodAn\',{k:\''+k+'\'})">'+
    '<span class="anth"><span>'+esc(anTitle(k))+'</span>'+icon('fwd',16)+'</span><span class="ants">'+esc(r.sub)+'</span>'+
    '<span class="antb">'+anTileBody(k,A)+'</span>'+
    (r.v?'<span class="antv"><b class="num">'+esc(r.v)+'</b><span>'+esc(r.unit)+'</span></span>':'')+'</button>';
}
function anTileBody(k,A){
  if(k==='exp')return A.e?spark(measureNeeds(A.win).fed.slice().reverse(),'var(--hi)')
    :'<span>'+(measureNeedsText().map(esc).join(' ')||esc(measureRuleText()))+'</span>';
  if(k==='trend')return A.trend.v?spark(A.tw,'var(--signal)'):'<span>'+esc(t('food.needMoreW'))+'</span>';
  /* A surplus or a deficit is not good or bad without the phase's aim, so the bar is neutral: ok/warn/bad judge only
     against a target (audit N14). */
  if(k==='bal')return A.e?'<span class="mtrack" style="display:block"><span class="mfill" style="display:block;width:'+Math.min(100,Math.abs(A.diff)/600*100)+'%;background:var(--cool)"></span></span>'
    :'<span>'+esc(t('food.fewData'))+'</span>';
  return A.pc?anTrack(A.pc)+'<span class="num">'+esc(t('food.goalBand',{band:anBand(A.pc).map(x=>sgn(x,2)).join('…')}))+'</span>'
    :'<span>'+esc(t('food.fewData'))+'</span>';
}
function spark(vals,col){
  if(vals.length<2)return'<span>'+esc(t('food.fewData'))+'</span>';
  const mx=Math.max.apply(null,vals), mn=Math.min.apply(null,vals), r=(mx-mn)||1, W=120,H=56,P=3;
  const pts=vals.map((v,i)=>(i*(W/(vals.length-1))).toFixed(1)+','+(H-P-((v-mn)/r)*(H-2*P)).toFixed(1)).join(' ');
  return'<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" class="chart" aria-hidden="true">'+
    '<polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
}
/* The band's edges the way the phase goes: from its slow edge to its fast one (on a cut the slow edge is nearer zero). */
const anBand=pc=>pc.kind==='cut'?[pc.hi,pc.lo]:[pc.lo,pc.hi];
/* The realised rate against the band of the chosen preset: where it sits between the edges, and the verdict in the
   colour the coach would use. */
function anTrack(pc,big){
  const span=(pc.hi-pc.lo)||0.01, cut=pc.kind==='cut';
  const pos=clamp((cut?pc.hi-pc.got:pc.got-pc.lo)/span,-0.5,1.5), left=clamp((pos+0.5)/2*100,2,98);
  const good=pc.status==='on'||pc.status==='edge', col=pc.status==='early'?'var(--cool)':(good?'var(--ok)':'var(--warn)');
  return'<span class="antrack'+(big?' big':'')+'" style="display:block" aria-hidden="true"><i></i><em style="left:'+left.toFixed(1)+'%;background:'+col+'"></em></span>';
}

/* ---------- the charts ---------- */
const AN_W=320, AN_H=176, AN_L=44, AN_R=4, AN_T=10, AN_B=24;
/* Axis labels, the first one first: a label closer to one already set than its own height is left out. */
function anTicks(vals,Y,fmt){
  const at=[];
  return vals.map(function(v){
    const y=Y(v); if(at.some(a=>Math.abs(a-y)<14))return''; at.push(y);
    return'<text x="'+(AN_L-6)+'" y="'+(y+4).toFixed(1)+'" font-size="12" text-anchor="end" fill="var(--fg-3)">'+esc(fmt(v))+'</text>';
  }).join('');
}
const anEnds=(a,b)=>'<text x="'+AN_L+'" y="'+(AN_H-6)+'" font-size="12" fill="var(--fg-3)">'+esc(a)+'</text>'+
  '<text x="'+(AN_W-AN_R)+'" y="'+(AN_H-6)+'" font-size="12" text-anchor="end" fill="var(--fg-3)">'+esc(b)+'</text>';
const anSvg=(said,inner)=>'<svg class="anch" viewBox="0 0 '+AN_W+' '+AN_H+'" role="img" aria-label="'+esc(said)+'">'+inner+'</svg>';
/* Columns from zero, up or down. o: items [{l,v}] (v null = nothing for that one: a dot on the axis), ticks, rule (a
   dashed line), band ([lo,hi], shaded), fmt, said. */
function anColumns(o){
  const vs=o.items.map(x=>x.v).filter(v=>v!=null), all=vs.concat([0],o.ticks||[],o.band||[],o.rule!=null?[o.rule]:[]);
  const lo0=Math.min.apply(null,all), hi0=Math.max.apply(null,all), pad=((hi0-lo0)||1)*0.05;
  const lo=lo0<0?lo0-pad:0, hi=hi0+(hi0>0?pad:0), Y=v=>AN_T+(1-(v-lo)/((hi-lo)||1))*(AN_H-AN_T-AN_B);
  const step=(AN_W-AN_L-AN_R)/o.items.length, bw=Math.min(step*0.7,22), z=Y(0);
  const rule=(v,dash)=>'<line x1="'+AN_L+'" y1="'+Y(v).toFixed(1)+'" x2="'+(AN_W-AN_R)+'" y2="'+Y(v).toFixed(1)+'" stroke="var(--fg-2)" stroke-width="'+(dash?1.4:.7)+'"'+(dash?' stroke-dasharray="4 4"':' opacity=".6"')+'/>';
  return anSvg(o.said,(o.band?'<rect x="'+AN_L+'" y="'+Y(o.band[1]).toFixed(1)+'" width="'+(AN_W-AN_L-AN_R)+'" height="'+Math.max(2,Y(o.band[0])-Y(o.band[1])).toFixed(1)+'" rx="3" fill="var(--fg)" opacity=".13"/>':'')+
    o.items.map(function(x,i){
      const cx=AN_L+step*(i+.5);
      if(x.v==null)return'<circle class="anno" cx="'+cx.toFixed(1)+'" cy="'+z.toFixed(1)+'" r="'+Math.min(1.8,step*.4).toFixed(1)+'" fill="var(--fg-3)"/>';
      const y=Y(x.v), h=Math.max(1.5,Math.abs(y-z));
      return'<rect class="anbar" x="'+(cx-bw/2).toFixed(1)+'" y="'+(x.v<0?z:z-h).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="'+Math.min(3,bw/3).toFixed(1)+'" fill="var(--hi)"/>';
    }).join('')+rule(0)+(o.rule!=null?rule(o.rule,true):'')+anTicks((o.rule!=null?[o.rule]:[]).concat(o.ticks||[],[0]),Y,o.fmt)+
    anEnds(o.items[0].l,o.items[o.items.length-1].l));
}
/* The trend as a line, the weigh-ins it is made of as pale dots. The axis never spans less than 6 % of the weight, as
   in lineChart (ui/charts.js): fitted tight, half a kilogram reads as a fall. */
function anTrendChart(s,said){
  const vs=s.map(x=>x.trend).concat(s.filter(x=>x.kg!=null).map(x=>x.kg));
  const mx=Math.max.apply(null,vs), mn=Math.min.apply(null,vs), mid=(mx+mn)/2, span=Math.max(mx-mn,mid*0.06)*1.08, lo=mid-span/2;
  const X=i=>AN_L+4+i*(AN_W-AN_L-AN_R-8)/((s.length-1)||1), Y=v=>AN_T+(1-(v-lo)/span)*(AN_H-AN_T-AN_B);
  const ticks=[mid,mid+span*0.42,mid-span*0.42], n=s.length-1;
  return anSvg(said,ticks.map(v=>'<line x1="'+AN_L+'" y1="'+Y(v).toFixed(1)+'" x2="'+(AN_W-AN_R)+'" y2="'+Y(v).toFixed(1)+'" stroke="var(--fg-2)" stroke-width=".5" opacity=".35"/>').join('')+
    s.map((x,i)=>x.kg==null?'':'<circle class="andot" cx="'+X(i).toFixed(1)+'" cy="'+Y(x.kg).toFixed(1)+'" r="'+(s.length>120?1.4:2)+'" fill="var(--fg-3)" opacity=".75"/>').join('')+
    '<path d="'+s.map((x,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(x.trend).toFixed(1)).join('')+'" fill="none" stroke="var(--hi)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>'+
    '<circle cx="'+X(n).toFixed(1)+'" cy="'+Y(s[n].trend).toFixed(1)+'" r="4" fill="var(--hi)"/>'+
    anTicks(ticks,Y,v=>fmtFix(v,1))+anEnds(fmtD(s[0].date),fmtD(s[n].date)));
}
/* The last n finished days and what was eaten on each: a day the engine leaves out (measureNeeds: nothing logged, or
   judged not complete) has no figure here either. */
function anDays(n){
  const out=[];
  for(let i=n;i>=1;i--){const d=addDays(today(),-i),k=dayTotals(d).kcal;out.push({d,l:fmtD(d),v:k>0&&dayCounted(d,k)?Math.round(k):null})}
  return out;
}
/* The trend's move over each of the last n weeks, today last; a week with no weigh-in has no figure. */
function anWeeks(n){
  const s=trendSeries(n*7+7), out=[];
  for(let i=n-1;i>=0;i--){
    const to=addDays(today(),-7*i), from=addDays(to,-7), a=trendAt(s,from), b=trendAt(s,to);
    out.push({l:fmtD(to),v:a!=null&&b!=null&&s.some(x=>x.kg!=null&&x.date>from&&x.date<=to)?fnum(b-a,2):null});
  }
  return out;
}
/* Whole hundreds above and below zero for the balance's axis. */
const anRound=v=>Math.sign(v)*Math.ceil(Math.abs(v)/100)*100;
function anChart(k,A){
  const n=anPer(k), span=anSpan(k,n);
  let title,chart='',key='';
  if(k==='exp'||k==='bal'){
    const ds=anDays(n), miss=ds.some(x=>x.v==null)?' '+t('foodan.dayKey'):'';
    if(!ds.some(x=>x.v!=null))return'';
    if(k==='exp'){
      title=t('foodan.expChart');
      chart=anColumns({items:ds,rule:A.e?A.e.tdee:null,ticks:A.e?[]:[Math.max.apply(null,ds.map(x=>x.v||0))],fmt:v=>fmtNum(Math.round(v)),said:t('foodan.expChartSaid',{span})});
      key=(A.e?t('foodan.expKey',{v:A.exp.v}):'')+miss;
    }else{
      if(!A.e)return'';
      const it=ds.map(x=>({l:x.l,v:x.v==null?null:x.v-A.e.tdee})), vs=it.filter(x=>x.v!=null).map(x=>x.v);
      title=t('foodan.balChart');
      chart=anColumns({items:it,ticks:[Math.min.apply(null,vs.concat(0)),Math.max.apply(null,vs.concat(0))].map(anRound).filter(Boolean),fmt:v=>sgn(v),said:t('foodan.balChartSaid',{span})});
      key=t('foodan.balKey')+miss;
    }
  }else if(k==='trend'){
    const s=trendSeries(n).filter(x=>x.trend!=null); if(!A.trend.v||s.length<2)return'';
    const a=s[0].trend,b=s[s.length-1].trend,d=fnum(b-a,1);
    title=t('foodan.trChart');
    chart='<p>'+esc(d?t('foodan.trMoved',{d:sgn(d,1)}):t('foodan.trFlat'))+'</p>'+anTrendChart(s,t('foodan.trChartSaid',{span,a:fmtNum(fnum(a,1)),b:fmtNum(fnum(b,1))}));
    key=t('foodan.trKey');
  }else{
    const ws=anWeeks(n); if(!A.pc||!ws.some(x=>x.v!=null))return'';
    title=t('foodan.goChart');
    chart=anColumns({items:ws,band:[A.pc.lo,A.pc.hi],ticks:[A.pc.lo,A.pc.hi],fmt:v=>v?sgn(v,2):'0',said:t('foodan.goChartSaid',{span})});
    key=t('foodan.goKey');
  }
  const pers=AN_PER[k].slice().sort((a,b)=>a-b);
  return'<div class="ancard"><h3>'+esc(title)+'</h3>'+
    uiSeg({id:'foodan',label:t('foodan.per'),cur:String(n),act:"anPerSet('"+k+"',{v})",items:pers.map(p=>[p,anSpan(k,+p)])})+
    chart+'<p class="ankey">'+esc(key.trim())+'</p></div>';
}

/* ---------- the screen a tile opens ---------- */
function viewFoodAn(p){
  const k=p&&AN_KINDS.indexOf(p.k)>=0?p.k:'exp', A=anRead(checkIn());
  return uiScreen({title:anTitle(k),body:'<div class="anstack">'+anHero(k,A)+(A[k].v?'':uiStack(anAdd(k,A)))+anChart(k,A)+'</div>'+uiStack(A[k].v?anAdd(k,A):'',uiList(anNext(k,A),t('foodan.next')))});
}
/* The figure, what it means in one sentence with the person's own numbers, and (i) with how it is worked out. */
function anHero(k,A){
  const r=A[k];
  const head='<span class="ants">'+esc(k==='trend'?t('food.today'):r.sub)+' '+uiInfo({label:t('foodan.how',{name:anTitle(k)}),onclick:"anHow('"+k+"')"})+'</span>';
  if(!r.v)return'<div class="ancard" data-an="'+k+'">'+head+anNone(k)+'</div>';
  return'<div class="ancard" data-an="'+k+'">'+head+'<span class="antv"><b class="num">'+esc(r.v)+'</b><span>'+esc(r.unit)+'</span></span>'+anMeans(k,A)+'</div>';
}
function anMeans(k,A){
  const e=A.e, P=x=>'<p>'+esc(x)+'</p>', N=v=>fmtNum(fnum(v));
  if(k==='exp')return P(t('foodan.expWhat',{in:N(e.intake),kg:sgn(e.dKg,1),v:A.exp.v}));
  if(k==='trend')return P(t('foodan.trWhat',{v:A.trend.v}));
  if(k==='bal')return'<div class="eqrow"><div><b class="num">'+N(e.intake)+'</b><span>'+esc(t('food.balFood'))+'</span></div><span class="eq">−</span>'+
      '<div><b class="num">'+A.exp.v+'</b><span>'+esc(t('food.expTitle'))+'</span></div><span class="eq">=</span>'+
      '<div><b class="num">'+A.bal.v+'</b><span>'+esc(t('food.balDiff'))+'</span></div></div>'+
    P(A.diff?t(A.diff<0?'foodan.balLess':'foodan.balMore',{in:N(e.intake),out:A.exp.v,n:N(Math.abs(A.diff)),rate:sgn(e.rate,2)}):t('foodan.balEven',{in:N(e.intake)}));
  const pc=A.pc, b=anBand(pc), l=dietPaceLine(pc), flat=pc.kind==='maintain';
  return anTrack(pc,true)+'<div class="anlab"><span>'+esc(t(flat?'foodan.goLess':'foodan.goSlow'))+'</span><span class="num">'+esc(t('foodan.goPlan'))+' '+esc(b.map(x=>sgn(x,2)).join('…'))+'</span><span>'+esc(t(flat?'foodan.goMore':'foodan.goFast'))+'</span></div>'+
    '<p><b>'+esc(l.t)+'.</b> '+esc(pc.status==='early'?l.p+' ':'')+esc(t('foodan.goWhat',{got:A.goal.v,lo:sgn(b[0],2),hi:sgn(b[1],2)}))+'</p>';
}
/* Too little data: what is missing, counted by the engine's own rule. */
function anNone(k){
  const P=x=>'<p>'+esc(x)+'</p>';
  if(k==='trend')return P(t('foodan.trNone'));
  if(k==='goal'){const since=addDays(today(),-PACE_DAYS);
    return P(t('foodan.goNone',{n:PACE_MIN_N,span:PACE_MIN_SPAN,days:PACE_DAYS,have:(ST.profile.bw||[]).filter(b=>b.date>=since&&b.date<=today()&&+b.kg>0).length}))}
  const m=modelReadiness(), bar=(l,x)=>'<div class="anneed"><span><span>'+esc(l)+'</span><b class="num">'+esc(t('foodan.needOf',{n:x.have,of:x.need}))+'</b></span>'+
    '<span class="mtrack" aria-hidden="true"><span class="mfill" style="width:'+Math.round(x.have/x.need*100)+'%;background:var(--hi)"></span></span></div>';
  return'<h3>'+esc(t('foodan.need'))+'</h3>'+bar(t('foodan.needFood'),m.food)+bar(t('foodan.needWeigh'),m.weigh)+
    P(measureNeedsText().join(' ')||measureRuleText());
}
/* The button that adds what the figure is made of. */
function anAdd(k,A){
  const main=A[k].v?'':'primary', w=x=>uiBtn(t('foodan.addW'),'bwSheet()',x), f=()=>uiBtn(t('foodan.addF'),'addAt(null)',main);
  if(k==='trend'||k==='goal')return w(main);
  if(A.e)return'';
  const m=modelReadiness();
  return m.food.done?(m.weigh.done?'':w(main)):m.weigh.done?f():uiStack(f(),w(''));
}
function anNext(k,A){
  const row=(l,s,js,pic)=>uiRow({pic:uiPic(pic),raw:true,label:esc(t(l)),sub:esc(t(s)),onclick:js,chev:true});
  const strat=row('foodan.toStrat','foodan.toStratS',"go('strategy')",'strategy');
  if(k==='exp')return[A.e&&checkInDue()?row('foodan.toCheckin','foodan.toCheckinS','checkInSheet()','check'):'',strat].filter(Boolean);
  if(k==='trend')return[row('foodan.toBody','foodan.toBodyS',"go('body')",'weight')];
  if(k==='bal')return[row('foodan.toExp','foodan.toExpS',"go('foodAn',{k:'exp'})",'flame'),strat];
  return[row('foodan.toTrend','foodan.toTrendS',"go('foodAn',{k:'trend'})",'trendUp'),row('foodan.toRate','foodan.toRateS','phaseSheet()','strategy')];
}
/* (i): how the figure is worked out, in the engine's own numbers. */
function anHow(k){
  const n={exp:[['foodan.expHow1'],['foodan.expHow2',{k:fmtNum(KCAL_PER_KG)}],['foodan.expHow3']],trend:[['foodan.trHow1'],['foodan.trHow2']],bal:[['foodan.balHow1'],['foodan.balHow2']],
    goal:[['foodan.goHow1',{days:PACE_DAYS}],['foodan.goHow2'],['foodan.goHow3',{n:DIET.LOOP.window}]]}[k];
  sheet('<h3>'+esc(t('foodan.howT'))+'</h3>'+'<div class="anstack">'+n.map(x=>'<p>'+esc(t(x[0],x[1]||{}))+'</p>').join('')+'</div>');
}
