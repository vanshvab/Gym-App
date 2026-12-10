/* T06 concept: "was / now" for the seven blocks Ivan allowed to improve (docs/redesign/improve.md §1–7).
   "Was" is the app's own function, unchanged. "Now" draws the SAME data, read from the same domain
   functions, with a better presentation; every number, sentence and action of "was" is in "now",
   visible or behind a tap. Throwaway: injected after inject.js, never loaded by the app. */
const IM_ICON={sleep:'sleep',hrv:'heart',rhr:'heart',bb:'flash',stress:'flame',steps:'person'};
const IM_LV={ok:'',warn:'warn',bad:'bad'};
/* The line over the band of the lifter's own norm (improve.md §1). TARGET LOOK: the band's edges are not yet
   fields of recoveryRead() — T18 (⌚) will return them. Until then the concept draws the norm ±10 % (sleep ±30 min)
   so the look can be judged; the app draws no band without the fields. */
function imBand(m){const b=imBase(m);if(b==null)return null;return m.k==='sleep'?[b-.5,b+.5]:[b*.9,b*1.1]}
function imSpark(arr,base,lvl,band){
  const v=arr.filter(function(x){return x!=null}); if(v.length<3)return'';
  let mn=Math.min.apply(null,v),mx=Math.max.apply(null,v);
  [base].concat(band||[]).forEach(function(q){if(q!=null){mn=Math.min(mn,q);mx=Math.max(mx,q)}});
  const W=72,H=26,n=arr.length,y=function(x){return mx===mn?H/2:H-3-(x-mn)/(mx-mn)*(H-6)};
  let d='',pen=false;arr.forEach(function(x,i){if(x==null){pen=false;return}d+=(pen?'L':'M')+(i/(n-1)*W).toFixed(1)+' '+y(x).toFixed(1);pen=true});
  const last=arr[n-1]!=null?arr[n-1]:v[v.length-1];
  return'<svg class="imsp" role="img" aria-label="'+L('14 днів на тлі смуги твоєї норми','14 days over the band of your norm')+'" viewBox="0 0 72 26" width="72" height="26">'+
    (band?'<rect x="0" width="72" y="'+y(band[1]).toFixed(1)+'" height="'+(y(band[0])-y(band[1])).toFixed(1)+'" rx="3" fill="var(--fg)" opacity=".09"/>':'')+
    (base!=null?'<line x1="0" x2="72" y1="'+y(base).toFixed(1)+'" y2="'+y(base).toFixed(1)+'" stroke="var(--fg-3)" stroke-dasharray="2 3" stroke-width="1"/>':'')+
    '<path class="recsp '+(lvl||'')+'" d="'+d+'" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'+
    '<circle cx="72" cy="'+y(last).toFixed(1)+'" r="3" fill="'+(lvl==='bad'?'var(--bad)':lvl==='warn'?'var(--warn)':'var(--fg)')+'"/></svg>';
}
function imState(m){/* one word, from the level the domain already set */
  if(!m.lvl||m.lvl==='ok')return L('у нормі','in range');
  const low=m.k==='sleep'?(m.base!=null&&m.v<m.base):(m.dev!=null?m.dev<0:true);
  return low?L('нижче норми','below your norm'):L('вище норми','above your norm');
}
/* the norm in the series' own unit: sleep is a series of hours against a base in minutes (domain/activities.js) */
const imBase=m=>m.base==null?null:(m.k==='sleep'?m.base/60:m.base);
/* §1 metric rows */
function imRows(date){
  const R=recoveryRead(date); if(!R||!R.metrics.length)return'';
  return R.metrics.map(function(m){
    return'<button class="imrow" onclick="recInfo(\''+m.k+'\')"><span class="k-ic" aria-hidden="true">'+icon(IM_ICON[m.k]||'info',20)+'</span>'+
      '<span class="grow"><span class="imn">'+esc(tr(REC_N[m.k]))+uiInfoGlyph()+'</span><span class="imst '+(IM_LV[m.lvl]||'')+'">'+imState(m)+'</span><small>'+esc(recCmp(m))+'</small></span>'+
      imSpark(m.series,imBase(m),m.lvl,imBand(m))+'<b class="num imv">'+recVal(m)+(REC_UNIT[m.k]?'<i>'+esc(tr(REC_UNIT[m.k]))+'</i>':'')+'</b></button>'}).join('');
}
function imRecCard(date){/* the day card with only its rows redrawn: verdict, tips and source are the app's own */
  const d=document.createElement('div');d.innerHTML=recoveryCard(date,true);const c=d.firstElementChild; if(!c)return'';
  const rows=c.querySelectorAll('.recrow'); if(!rows.length)return d.innerHTML;
  const w=document.createElement('div');w.className='imrows';w.innerHTML=imRows(date);rows[0].replaceWith(w);c.querySelectorAll('.recrow').forEach(function(r){r.remove()});
  return d.innerHTML;
}
/* §2 patterns */
function imTopic(x){const s=(x.id||'')+' '+x.t;return/сон|sleep|ніч|night/i.test(s)?'sleep':/їж|food|ккал|kcal|білок|protein/i.test(s)?'food':/hrv|пульс|rhr/i.test(s)?'heart':'barbell'}
/* Prototype only: until recoveryPatterns() returns the two figures as fields (T18), they are read off the
   finding's own sentence, where the rule already wrote them; a finding whose two numbers do not share a
   unit gets no chart, exactly as it will when the field is absent. */
function imPair(t){
  const re=/(−|-)?(\d+(?:[.,]\d+)?)\s*(мс|ms|уд\/хв|bpm|год|h|хв|min|ккал|kcal|кг|kg)(?![\wа-яіїєґ])/gi, m=[...t.matchAll(re)];
  if(m.length<2||m[0][3].toLowerCase()!==m[1][3].toLowerCase())return null;
  const cut=x=>x.replace(/^[\s,:—-]+|[\s,:—-]+$/g,'').replace(/^(проти|і|та|vs|and|against)\s+|\s+(проти|і|та|vs|and|against)$/gi,'').replace(/\s*\(.*$/,'').trim();
  const pre=t.slice(0,m[0].index), mid=cut(t.slice(m[0].index+m[0][0].length,m[1].index)), post=cut(t.slice(m[1].index+m[1][0].length));
  const l1=mid&&!/^(проти|vs|against)$/i.test(mid)?mid:cut(pre.split(':')[0].split(' — ')[0]);
  const v=x=>parseFloat(x[2].replace(',','.'))*(x[1]?-1:1);
  return{a:{l:l1,v:v(m[0])},b:{l:post||L('решта днів','other days'),v:v(m[1])},u:m[0][3]};
}
function imPairChart(P,k){/* two dots on one scale; the labels sit in a legend under it, so a long one never runs off the card */
  const lo=Math.min(P.a.v,P.b.v),hi=Math.max(P.a.v,P.b.v),pad=(hi-lo||Math.abs(hi)||1)*.6,mn=lo-pad,mx=hi+pad,x=v=>(8+(v-mn)/(mx-mn)*284).toFixed(1);
  const c=k==='bad'?'var(--bad)':k==='warn'?'var(--warn)':'var(--ok)';
  const dot=(col,r)=>'<i style="display:inline-block;width:'+r+'px;height:'+r+'px;border-radius:50%;background:'+col+';margin-right:6px;vertical-align:middle"></i>';
  return'<svg viewBox="0 0 300 24" class="chart" aria-hidden="true" style="margin-top:10px">'+
    '<line x1="8" x2="292" y1="12" y2="12" stroke="var(--line)" stroke-width="2"/>'+
    '<line x1="'+x(P.a.v)+'" x2="'+x(P.b.v)+'" y1="12" y2="12" stroke="var(--fg-3)" stroke-width="2"/>'+
    '<circle cx="'+x(P.b.v)+'" cy="12" r="6" fill="var(--fg-3)"/><circle cx="'+x(P.a.v)+'" cy="12" r="7" fill="'+c+'"/></svg>'+
    '<div class="tiny" style="display:flex;flex-direction:column;gap:2px;margin-top:4px">'+
    '<span>'+dot(c,10)+'<b class="num">'+nf(P.a.v)+' '+esc(P.u)+'</b> · '+esc(P.a.l)+'</span>'+
    '<span class="dim">'+dot('var(--fg-3)',8)+'<b class="num">'+nf(P.b.v)+' '+esc(P.u)+'</b> · '+esc(P.b.l)+'</span></div>';
}
function imPatterns(P){
  const F=P?recoveryPatterns(RECP.mode,RECP.off):[];
  let h='<div class="sectitle">'+esc(tr('Закономірності'))+'</div>';
  if(!F.length){const have=Object.keys(ST.daily||{}).filter(function(d){return d>=addDays(today(),-90)}).length, need=21;
    return h+imFew(L('Днів із даними годинника','Days with watch data'),Math.min(have,need),need,L('Імпортувати архів Garmin','Import a Garmin archive'),'importFilesSheet()',L('Поки що даних замало, щоб щось стверджувати. Потрібно 2–3 тижні даних годинника разом із тренуваннями.','Too little data to say anything yet. It takes 2–3 weeks of watch data together with workouts.'))}
  const real=document.createElement('div');real.innerHTML=recPatternsHtml(P);const notes=[...real.querySelectorAll('p')].filter(function(p){return!p.closest('.card')});
  h+=F.map(function(x){const pr=imPair(tr(x.t)), col=x.k==='bad'?'var(--bad)':x.k==='warn'?'var(--warn)':'var(--ok)';
    return'<div class="card impat"><div class="row" style="gap:12px;align-items:flex-start"><span class="k-ic" aria-hidden="true" style="color:'+col+'">'+icon(imTopic(x),20)+'</span>'+
    '<div class="grow"><b class="sm">'+esc(tr(x.t))+'</b>'+(pr?imPairChart(pr,x.k):'')+'<p class="imclamp">'+esc(tr(x.p))+'</p><details><summary class="tiny">'+L('Повністю','Read in full')+'</summary><p class="sm muted" style="margin:4px 0 0">'+esc(tr(x.p))+'</p></details></div></div></div>'}).join('');
  return h+(notes.length?notes.map(function(n){return n.outerHTML}).join(''):'');
}
function imFew(label,have,need,act,fn,why){/* "few data" is progress with an action (improve.md, common rule 4) */
  return'<div class="card"><span class="tiny dim">'+label+'</span><b class="num" style="display:block;font-size:22px;margin-top:4px">'+have+' '+L('з','of')+' '+need+' · '+L('ще ','')+(need-have)+L('',' to go')+'</b>'+
    '<div class="mbar" style="margin-top:8px" role="progressbar" aria-valuenow="'+have+'" aria-valuemax="'+need+'"><i style="width:'+Math.round(have/need*100)+'%"></i></div>'+
    (why?'<p class="tiny muted" style="margin:8px 0 0">'+why+'</p>':'')+
    (act?'<div class="k-stack" style="margin-top:12px">'+uiBtn(act,fn,'primary')+'</div>':'')+'</div>';
}
/* §3 how to improve */
const IM_ADV=[[/кав|кофеїн|coffee|caffeine/i,'clock'],[/алкогол|alcohol/i,'drop'],[/темн|прохолод|°C|dark|cool/i,'sleep'],[/тренуван|сет|залі|workout|gym|RIR/i,'barbell'],[/ход|прогулян|walk|кроків|steps/i,'person'],[/вод|water/i,'drop'],[/дефіцит|вечер|їж|deficit|dinner|meal/i,'food'],[/дих|breath/i,'heart'],[/час|відбою|лягай|time|bed/i,'clock']];
function imAdvIcon(t){for(const a of IM_ADV)if(a[0].test(t))return a[1];return'check'}
function imHead(t){/* the first words of the sentence, bold; the text itself is not changed */
  const m=t.match(/^(.{8,60}?)([:.—]|,\s)/);const cut=m?m[1].length+1:Math.min(t.length,t.indexOf(' ',28)>0?t.indexOf(' ',28):t.length);
  return'<b>'+esc(t.slice(0,cut))+'</b>'+esc(t.slice(cut))}
/* "What it gives" is split by the topics the text already names ("Сила: …"); a closing sentence that names
   its own topic in its first words ("Настрій і увага …") becomes a row of its own. The words are not changed. */
function imTopics(parts){const out=[];parts.forEach(function(s){const k=s.match(/^([^:]{2,24}):\s*(.*)$/);if(!k){out.push(['',s]);return}
  const bits=k[2].split(/(?<=[.!?])\s+(?=[А-ЯҐЄІЇA-Z])/);out.push([k[1],bits[0]]);
  bits.slice(1).forEach(function(b){const w=b.split(' ');out.push([w.slice(0,3).join(' '),w.slice(3).join(' ')])})});return out}
const imFxIcon=t=>/сил|strength/i.test(t)?'barbell':/мʼяз|м'яз|муск|muscle/i.test(t)?'weight':/апетит|appetite|голод|hunger/i.test(t)?'food':/настр|увага|mood|focus/i.test(t)?'star':/енерг|energy/i.test(t)?'flash':/сон|sleep/i.test(t)?'sleep':/серц|heart/i.test(t)?'heart':'info';
function imImprove(P){
  const F=P?recoveryFocus(P.to):[]; if(!F.length)return'';/* as now: no block without a finding */
  const R=recoveryRead(P.to)||{metrics:[]}, fmt=function(x){return recFmt(x.k,x.v)+(REC_UNIT[x.k]?' '+tr(REC_UNIT[x.k]):'')};
  return'<div class="sectitle">'+esc(tr('Як покращити'))+'</div><div class="card rechow imhow">'+F.map(function(x,i){
    const H=REC_HOW[x.k], weak=x.score>=2, m=R.metrics.find(function(q){return q.k===x.k});
    const topics=String(tr(H.f)).split(/\s(?=[А-ЯҐЄІЇA-Z][а-яґєії’ʼa-z]{2,}:\s)/);
    return'<details'+(i===0&&weak?' open':'')+'><summary><span class="k-ic" aria-hidden="true">'+icon(IM_ICON[x.k]||'info',20)+'</span><span class="grow"><b>'+esc(tr(REC_N[x.k]))+(i===0&&weak?'<span class="imweak">'+esc(tr('найслабше зараз — почни звідси'))+'</span>':'')+'</b>'+
      '<small>'+esc(tr('за 14 днів'))+': '+esc(fmt(x))+'</small></span>'+(m?imSpark(m.series,imBase(m),m.lvl,imBand(m)):'')+'</summary>'+
      '<div class="imadv">'+H.d.map(function(t){t=tr(t);return'<div class="imadvr"><span class="imico" aria-hidden="true">'+icon(imAdvIcon(t),18)+'</span><p>'+imHead(t)+'</p></div>'}).join('')+'</div>'+
      '<div class="recfx"><span class="tiny dim">'+esc(tr('Як це вплине на тебе'))+'</span>'+imTopics(topics).map(function(q){
        return'<div class="imfx imadvr"><span class="imico" aria-hidden="true">'+icon(imFxIcon(q[0]),18)+'</span><div><b>'+esc(q[0])+'</b><p>'+esc(q[1])+'</p></div></div>'}).join('')+'</div></details>'}).join('')+'</div>';
}
/* §4 this week */
function imWeek(){
  const ws=weekStart(today()), wk=actWeek(2), w=wk[1], pw=wk[0]/* actWeek lists the oldest week first */, st=ST.sessions.filter(function(s){return s.date>=ws&&(typeof sessionCounted!=='function'||sessionCounted(s))});
  const steps=dailyAvg('steps',7,today());
  const c=function(l,v,u,s){return'<div><span class="tiny dim">'+esc(tr(l))+'</span><b class="num">'+v+(u?'<i>'+esc(tr(u))+'</i>':'')+'</b>'+(s?'<span class="tiny dim">'+s+'</span>':'')+'</div>'};
  const dv=function(a,b,u){const d=Math.round((a-b)*10)/10;return(d>0?'+':d<0?'−':'±')+nf(Math.abs(d))+' '+u};
  const G={bike:['bike','spin'],run:['run','treadmill'],swim:['swim'],other:['hike','walk','ski','snowboard','other']};
  const N={bike:L('Вело','Bike'),run:L('Біг','Run'),swim:L('Плавання','Swim'),other:L('Інше','Other')};
  const U={bike:'🚴',run:'🏃',swim:'🏊',other:'🥾'};
  const inW=acts().filter(function(a){return a.date>=ws&&a.date<addDays(ws,7)});
  let h='<div class="sectitle">'+esc(tr('Цей тиждень'))+'</div><div class="card"><div class="actgrid" style="padding:0">'+
    c('Силових',st.length,'')+c('Кардіо',w.n,'')+c('Час кардіо',Math.round(w.dur/60*10)/10,'год',dv(w.dur/60,pw.dur/60,L('год','h')))+
    (w.dist?c('Дистанція',Math.round(w.dist*10)/10,'км',dv(w.dist,pw.dist,L('км','km'))):'')+(steps!=null?c('Кроків на день',Math.round(steps).toLocaleString(LOC()),''):'')+'</div><p class="tiny dim" style="margin:6px 0 0">'+L('Під числом — різниця з минулим тижнем.','Under a figure: the change from last week.')+'</p>';
  h+='<div class="imsports">'+Object.keys(G).map(function(k){const l=inW.filter(function(a){return G[k].indexOf(a.type)>=0});
    return'<div class="imsp-r'+(l.length?'':' off')+'"><span class="imemo" aria-hidden="true">'+U[k]+'</span><b class="grow">'+N[k]+'</b><span class="num">'+l.length+'</span><span class="num dim">'+(l.length?nf(Math.round(sum(l.map(function(a){return a.dur||0}))/6)/10)+' '+L('год','h'):'—')+'</span><span class="num">'+(l.some(function(a){return a.dist})?nf(Math.round(sum(l.map(function(a){return a.dist||0}))*10)/10)+' '+L('км','km'):'—')+'</span></div>'}).join('')+'</div>';
  const dn=L('Пн Вт Ср Чт Пт Сб Нд','M T W T F S S').split(' ');
  h+='<div class="imdays">'+dn.map(function(d,i){const day=addDays(ws,i),marks=[];
    if(ST.sessions.some(function(s){return s.date===day}))marks.push('🏋');
    inW.filter(function(a){return a.date===day}).forEach(function(a){Object.keys(G).forEach(function(k){if(G[k].indexOf(a.type)>=0)marks.push(U[k])})});
    return'<div class="'+(day===today()?'on':'')+(day>today()?' fut':'')+'"><span class="tiny dim">'+d+'</span><span class="imm">'+(marks.join('')||'·')+'</span></div>'}).join('')+'</div>';
  return h+'<p class="tiny dim" style="margin:10px 0 0">'+L('Значки видів — тимчасові: іконки в стилі манекена прийдуть із T20.','Sport marks are placeholders: mannequin-style icons come with T20.')+'</p></div>';
}
/* §5 history rows and the full history */
function imRow(a){
  const T=ACT[a.type]||ACT.other, main=a.dist?(a.type==='swim'?nf(a.dist*1000)+' '+L('м','m'):nf(Math.round(a.dist*10)/10)+' '+tr('км')):actTime(a.dur);
  const bike=a.type==='bike'||a.type==='spin', sec=a.dist?(bike?nf(Math.round(a.dist/(a.dur/60)*10)/10)+' '+L('км/год','km/h'):(paceOf(a)||actTime(a.dur))):'';
  return'<button class="actrow imar" onclick="go(\'pAct\',{id:\''+a.id+'\'})"><span class="actic">'+esc(T.u)+'</span>'+
    '<span class="grow"><b>'+esc(a.type==='other'&&a.name?a.name:tr(T.n))+'</b><small>'+fmtD(a.date)+' · '+esc(a.source==='garmin'?garminSrc(a.dev):a.source||L('вручну','by hand'))+'</small></span>'+
    '<span class="imr2"><b class="num">'+esc(main)+'</b>'+'<small class="num">'+esc(sec&&a.dist?sec:actTime(a.dur))+'</small>'+'</span></button>';
  /* improve.md §5: date · source under the name; main figure, then pace / speed (or the time) on the right; the time of a distance session is on its own screen */
}
function imHistory(){
  let h='',mo='';const list=acts();
  list.forEach(function(a){const m=a.date.slice(0,7);
    if(m!==mo){if(mo)h+='</div>';mo=m;const ml=list.filter(function(x){return x.date.slice(0,7)===m});const dt=new Date(a.date+'T00:00:00'),nm=dt.toLocaleDateString(LOC(),{month:'long'});
      h+='<div class="sectitle">'+esc(nm.charAt(0).toUpperCase()+nm.slice(1))+' <span class="tiny dim" style="font-weight:400">· '+ml.length+' · '+nf(Math.round(sum(ml.map(function(x){return x.dur}))/6)/10)+' '+L('год','h')+' · '+nf(Math.round(sum(ml.map(function(x){return x.dist||0}))))+' '+L('км','km')+'</span></div><div class="card actlist">'}
    h+=imRow(a)});
  return h+(mo?'</div>':'');
}
/* §6 week of food */
function imFoodWeek(){
  let ws=weekStart(today()), w=weekEval(ws); if(w.n<2){ws=addDays(ws,-7);w=weekEval(ws)} if(!w.n)return'';
  const real=document.createElement('div');real.innerHTML=weekReportCard();const ps=[...real.querySelectorAll('.fdweek > p')].map(function(p){return p.outerHTML});
  const det=real.querySelector('details'), rng=fmtDate(ws,{day:'numeric'})+'–'+fmtDate(addDays(ws,6),{day:'numeric',month:'short'});
  const days=w.days, g=days.map(function(x){return x.e?x.e.kcal.goal:null}).filter(Boolean), gl=g.length?g[0]:0;
  const mx=Math.max.apply(null,days.map(function(x){return x.e?Math.max(x.e.kcal.v,x.e.kcal.goal+x.e.kcal.band):gl}).concat([gl*1.2]));
  const W=320,H=120,bw=30,gap=(W-bw*7)/6;
  let svg='<svg viewBox="0 0 '+W+' '+(H+18)+'" class="chart" role="img" aria-label="'+L('Калорії по днях проти цілі','Calories by day against the goal')+'">';
  days.forEach(function(x,i){const X=i*(bw+gap), e=x.e;
    if(e){const y=H-e.kcal.v/mx*H, gy=H-e.kcal.goal/mx*H, bh=e.kcal.band/mx*H;
      svg+='<rect x="'+(X-3)+'" y="'+(gy-bh).toFixed(1)+'" width="'+(bw+6)+'" height="'+(2*bh).toFixed(1)+'" rx="3" fill="var(--fg)" opacity=".07"/>'+
        '<rect x="'+X+'" y="'+y.toFixed(1)+'" width="'+bw+'" height="'+(H-y).toFixed(1)+'" rx="6" fill="'+(e.kcal.ok?'var(--fg-2)':'var(--warn)')+'"/>'+
        '<line x1="'+(X-3)+'" x2="'+(X+bw+3)+'" y1="'+gy.toFixed(1)+'" y2="'+gy.toFixed(1)+'" stroke="var(--fg)" stroke-dasharray="3 3"/>';}
    else svg+='<rect x="'+X+'" y="'+(H-40)+'" width="'+bw+'" height="40" rx="6" fill="none" stroke="var(--fg-3)" stroke-dasharray="3 3"/>';
    svg+='<text x="'+(X+bw/2)+'" y="'+(H+14)+'" text-anchor="middle" font-size="11" fill="var(--fg-3)">'+esc(fdWeekday(x.d))+'</text>'});
  svg+='</svg>';
  const mac=[['p',t('food.mP')],['f',t('food.mF')],['c',t('food.mC')]].map(function(r){const x=w[r[0]],p=x.avgGoal?Math.min(100,Math.round(x.avg/x.avgGoal*100)):0;
    return'<div class="immac"><span>'+esc(r[1])+'</span><div class="mbar"><i style="width:'+p+'%;'+(x.ok===false?'background:var(--warn)':'')+'"></i></div><span class="num">'+fdNum(x.avg)+' / '+fdNum(x.avgGoal)+'</span><span class="num dim">'+(r[0]==='p'?w.pHit.length+'/'+w.n:esc(fdSign(x.pct,1))+'%')+'</span></div>'}).join('');
  const dots=days.map(function(x){return'<i class="'+(x.e?'on':'')+'" title="'+esc(fdWeekday(x.d))+'"></i>'}).join('');
  const gapDay=days.find(function(x){return!x.e&&x.d<today()})/* today is still being logged: not a gap */;
  return'<div class="card fdweek" style="margin-top:12px"><b class="sm">'+esc(t('food.wrTitle',{range:rng}))+'</b>'+
    svg+(ps[0]?'<div class="imverd">'+ps[0].replace(/class="[^"]*"/,'class="sm"')+'</div>':'')+
    '<div class="imdots"><span class="tiny dim">'+esc(t('food.wrCounted',{n:w.n}))+'</span><span class="dots">'+dots+'</span>'+(gapDay?'<button class="btn sm ghost" onclick="setTab(\'food\')">'+L('Дозаписати ','Fill in ')+esc(fdWeekday(gapDay.d))+'</button>':'')+'</div>'+
    '<div class="stack" style="gap:8px;margin-top:10px">'+mac+'</div>'+
    '<details class="fddet" style="margin-top:10px"><summary class="tiny">'+L('Докладно','Details')+'</summary>'+ps.slice(1).join('')+(det?det.innerHTML.replace(/<summary[\s\S]*?<\/summary>/,''):'')+'</details></div>';
}
/* §7 the food analytics grid: four cards of one height; "few data" is progress with an action.
   Same inputs as insights(ck) on the food screen: ck=checkIn(), e = ck.measured or expenditure(14). */
const IM_PACE={on:['у смузі','in the band','ok'],edge:['на краю смуги','at the edge','ok'],early:['ще рано оцінювати','too early to judge','cool'],
  fast:['швидше за ціль','faster than the goal','warn'],slow:['повільніше за ціль','slower than the goal','warn'],wrong:['вага йде не туди','weight going the wrong way','bad'],
  up:['вага повзе вгору','weight creeping up','warn'],down:['вага повзе вниз','weight creeping down','warn']};
function imInsights(){
  const ck=checkIn(), e=ck?ck.measured:expenditure(14), s=trendSeries(28), eb=e?{diff:Math.round(e.intake-e.tdee)}:null;
  const tw=s.filter(function(x){return x.trend!=null}).slice(-14).map(function(x){return x.trend});
  const R=modelReadiness(), se=ck&&ck.noise?fnum(ck.noise.tdeeSe):0;
  const card=function(t1,sub,rows){return'<div class="card imins"><b class="sm">'+esc(tr(t1))+'</b><div class="tiny dim">'+esc(tr(sub))+'</div>'+rows+'</div>'};
  const prog=function(l,o,act,fn){return'<div style="margin-top:8px"><div class="tiny">'+l+': '+o.have+' '+L('з','of')+' '+o.need+(o.left>0?' · '+L('ще ','')+o.left+L('',' to go'):'')+'</div><div class="mbar" style="margin-top:4px"><i style="width:'+Math.min(100,Math.round(o.have/o.need*100))+'%"></i></div>'+(o.left>0&&act?'<button class="btn sm ghost" style="margin-top:6px" onclick="'+fn+'">'+act+'</button>':'')+'</div>'};
  const fig=function(v,u,extra){return'<div class="row" style="gap:5px;align-items:baseline;margin-top:8px;flex-wrap:wrap"><b class="num" style="font-family:var(--font-display);font-size:24px">'+v+'</b><span class="tiny dim">'+u+'</span>'+(extra||'')+'</div>'};
  const food=prog(L('Їжа','Food'),R.food,L('Додати їжу','Add food'),"setTab('food')"), weigh=prog(L('Зважування','Weigh-ins'),R.weigh,L('Записати вагу','Log weight'),'bwSheet()');
  let h='<div class="sectitle">'+esc(tr('Аналітика'))+'</div><div class="imgrid">';
  h+=e?card('Витрати','за 14 днів',fig(fnum(e.tdee),tr('ккал/день'))+(se?'<div class="tiny dim num">±'+se+' '+esc(tr('ккал'))+'</div>':'')+spark(measureNeeds(14).fed.slice().reverse(),'var(--hi)'))
      :card('Витрати','за 14 днів',food+weigh);
  h+=tw.length>1?card('Тренд ваги','за 14 днів',fig(fnum(tw[tw.length-1],2),tr('кг'),'<span class="tiny num">'+sgn(Math.round((tw[tw.length-1]-tw[0])*100)/100,2)+'</span>')+spark(tw,'var(--signal)')+
        '<div class="row tiny dim num" style="justify-content:space-between;margin-top:2px"><span>'+fnum(tw[0],1)+'</span><span>'+fnum(tw[tw.length-1],1)+'</span></div>')
      :card('Тренд ваги','за 14 днів',weigh);
  h+=eb?card('Енергобаланс','за 14 днів',fig((eb.diff<0?'−':'+')+nf(Math.abs(eb.diff)),tr(eb.diff>0?'ккал профіцит':'ккал дефіцит'))+
        '<div class="imctr" role="img" aria-label="'+L('дефіцит ліворуч, профіцит праворуч','deficit to the left, surplus to the right')+'"><i style="'+(eb.diff<0?'right:50%':'left:50%')+';width:'+Math.min(50,Math.abs(eb.diff)/600*50)+'%;background:'+(eb.diff>0?'var(--warn)':'var(--cool)')+'"></i></div>'+
        '<div class="row tiny dim" style="justify-content:space-between;margin-top:4px"><span>'+L('дефіцит','deficit')+'</span><span>'+L('профіцит','surplus')+'</span></div>')
      :card('Енергобаланс','за 14 днів',food);
  const pc=ck&&ck.pace;
  if(pc){const real=document.createElement('div');real.innerHTML=goalProgressCard(ck);const tr_=real.querySelector('.mtrack'),edges=real.querySelector('.mtrack + .tiny');const st=IM_PACE[pc.status]||['','','warn'];
    h+=card('Прогрес до цілі','темп проти плану',fig(sgn(pc.got,2),tr('кг/тиждень'))+'<div class="tiny" style="color:var(--'+st[2]+');margin:2px 0 8px">'+L(st[0],st[1])+'</div>'+(tr_?tr_.outerHTML:'')+(edges?edges.outerHTML:''));}
  else h+=card('Прогрес до цілі','темп проти плану',R.weigh.left>0?weigh:'<p class="tiny muted" style="margin:8px 0">'+L('Темп порахую після першого чек-іну.','The pace comes after the first check-in.')+'</p><button class="btn sm ghost" onclick="checkInSheet()">'+L('Чек-ін','Check-in')+'</button>');
  return h+'</div>';
}

/* ---------- the "was / now" screen ---------- */
const IM_BLOCKS=[
  ['1','Рядки метрик у «Відновленні»','Metric rows in Recovery',function(){return recoveryCard(today(),true)},function(){return imRecCard(today())}],
  ['2','Закономірності','Patterns',function(){return recPatternsHtml(recoveryPeriod(RECP.mode,RECP.off))},function(){return imPatterns(recoveryPeriod(RECP.mode,RECP.off))}],
  ['3','Як покращити','How to improve',function(){return recImproveHtml(recoveryPeriod(RECP.mode,RECP.off))},function(){return imImprove(recoveryPeriod(RECP.mode,RECP.off))}],
  ['4','Цей тиждень (активності)','This week (activities)',function(){return actWeekCard()},function(){return imWeek()}],
  ['5','Історія активностей','Activity history',function(){return'<div class="card actlist">'+acts().slice(0,5).map(actRowHtml).join('')+'</div>'},function(){return'<div class="card actlist">'+acts().slice(0,5).map(imRow).join('')+'</div><div class="sectitle" style="margin-top:28px">'+L('Екран «Уся історія»','The “All history” screen')+'</div>'+imHistory()}],
  ['6','Тиждень харчування','Week of food',function(){return weekReportCard()},function(){return imFoodWeek()}],
  ['7','Сітка «Аналітика» в «Їжі»','The Analytics grid in Food',function(){return insights(checkIn())},function(){return imInsights()}]];
PV.pImp=function(p){const b=IM_BLOCKS.find(function(x){return x[0]===p.b});
  const body=(p.m==='was'?b[3]():b[4]())||'<p class="muted sm">'+L('Блоку немає — так само, як зараз (без годинника блоку немає).','No block — as now (there is no block without a watch).')+'</p>';
  return pScr((p.m==='was'?L('Було · ','Was · '):L('Стало · ','Now · '))+L(b[1],b[2]),body+'<div class="imtail" aria-hidden="true"></div>')};
