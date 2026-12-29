/* OVERHUMAN — the season: the plan's start and every other start of the sport, and how each one is run (Ivan, 29 Dec:
   «Роби все одночасно», of a season with several races, one main and others on the way, as TrainingPeaks and Runna do it)

     splanSeason {sc}    the weeks of the plan with every start on them, the starts in order, what the season says
     seaAdd {sc}         a start of one's own: distance, date, name, how it is run
     seaPick(id)         how a start is run, in a sheet: main (after the plan's own start), for a result, as a workout

   Every number is domain/season.js and domain/start-plan.js; here it is only drawn. The sport's hue marks the sport, never a
   verdict; a warning about two starts too close is the one `warn` mark. */

/* main: a flag of its own drawing (the same as on the plan's route); on the way: a target; as a workout: the sport */
const SEA_FLAG='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 21.5V3"/><path d="M5.5 4h12l-3 4 3 4h-12"/></svg>';
const seaIco=(k,sc)=>k==='main'?SEA_FLAG:icon(k==='train'?(sc==='bike'?'bike':'run'):'target',22);
const seaWhat=x=>x.name?x.name:splWhat(+x.dist||0);
const SEA_WORD={main:'season.main',second:'season.second',train:'season.train'}, SEA_SAY={main:'season.mainS',second:'season.secondS',train:'season.trainS'};
const SEA_GAPK={one:['season.oneT','season.one'],short:['season.shortT','season.short'],full:['season.fullT','season.full']};
const seaHowWord=s=>t(SEA_WORD[s]||SEA_WORD.second), seaHowSay=s=>t(SEA_SAY[s]||SEA_SAY.second);
/* What the plan does around a start, in one line: easier days before, days off and calm days after. */
function seaDoes(s,sc){
  const T=s.taper, before=Math.max(T.int,T.tempo,T.long), l=[];
  if(s.as==='main'&&s.plan){const G=stpGoal(sc,+s.x.dist);if(G&&G.taper)l.push(t('season.taper',{n:G.taper}))}else if(before)l.push(t('season.before',{n:before}));
  if(s.rest)l.push(t('season.rest',{n:s.rest}));
  if(s.calm>s.rest)l.push(t('season.calm',{n:s.calm-s.rest}));
  return l.join(' · ');
}

/* ---------- the picture ---------- */
/* Weeks as bars from the plan's first Monday (or this one) to the last start's calm days; each start a mark on its day:
   the main one a flag, the others a small square, a stretch of recovery after each in grey. */
function seaChart(sc,p,l){
  const W=322, H=132, P=10, T=today(), from=p?weekStart(p.from<T?T:p.from):weekStart(T), lastS=l.length?l[l.length-1]:null;
  const end=weekStart(addDays(lastS?lastS.x.date:p?p.to:T,Math.max(lastS?lastS.calm:0,7)));
  const n=Math.max(4,Math.round(dayGap(from,end)/7)+1), bw=(W-2*P)/n, X=d=>P+dayGap(from,d)/7*bw, base=H-22;
  const km=[];for(let i=0;i<n;i++){const ws=addDays(from,7*i), k=p?p.weeks.findIndex(w=>w.from===ws):-1;km.push(k>=0?{v:splWkKm(p,k),w:p.weeks[k]}:null)}
  const top=Math.max(1,...km.map(x=>x?x.v:0)), hgt=v=>Math.max(3,v/top*(base-40));
  const op={base:.45,build:.6,peak:.85,taper:.5};
  let g='';
  /* the recovery after each start: a grey stretch along the bottom */
  l.forEach(s=>{const a=X(addDays(s.x.date,1)), b=Math.min(W-P,X(addDays(s.x.date,1+s.calm)));if(b>a)g+='<rect x="'+a.toFixed(1)+'" y="'+(base+4)+'" width="'+(b-a).toFixed(1)+'" height="6" rx="2" fill="var(--fg-3)" opacity=".55"/>'});
  km.forEach((x,i)=>{if(!x)return;const h=hgt(x.v);g+='<rect x="'+(P+i*bw+1.5).toFixed(1)+'" y="'+(base-h).toFixed(1)+'" width="'+Math.max(2,bw-3).toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2" fill="var(--sport)" opacity="'+(x.w.light?.35:op[x.w.phase]||.6)+'"/>'});
  /* the way to a later main start, not counted yet: a dashed outline from the end of the calm days before it */
  l.forEach((s,i)=>{if(!s.gap||s.gap.k==='one'||s.gap.k==='near')return;const prev=l.slice(0,i).reverse().find(y=>y.prio==='main'); if(!prev)return;
    const a=X(addDays(prev.x.date,1+prev.calm)), b=X(s.x.date)-2; if(b-a>8)g+='<rect x="'+a.toFixed(1)+'" y="'+(base-62)+'" width="'+(b-a).toFixed(1)+'" height="60" rx="6" fill="none" stroke="var(--sport)" stroke-width="1.6" stroke-dasharray="4 4" opacity=".8"/>'});
  /* each start: a line up from the bottom, the main ones with a flag */
  l.forEach(s=>{const x=X(s.x.date)+bw/7*.5, main=s.prio==='main';
    g+=main?'<path d="M'+x.toFixed(1)+' '+base+'V12" stroke="var(--fg)" stroke-width="2" stroke-linecap="round"/><path d="M'+x.toFixed(1)+' 12h-14l4 5-4 5h14z" fill="var(--fg)"/>':
      '<path d="M'+x.toFixed(1)+' '+base+'V'+(s.as==='train'?44:30)+'" stroke="var(--fg)" stroke-width="1.6" stroke-linecap="round" opacity=".8"/><rect x="'+(x-5).toFixed(1)+'" y="'+(s.as==='train'?38:24)+'" width="10" height="10" rx="3" fill="'+(s.as==='train'?'var(--bg)':'var(--fg)')+'" stroke="var(--fg)" stroke-width="1.6"/>'});
  /* the months under it */
  let m='', d=from;for(let i=0;i<n*7;i+=1){d=addDays(from,i);if(d.slice(8)==='01'||i===0){const x=X(d);if(x<W-30)m+='<text x="'+x.toFixed(1)+'" y="'+(H-4)+'" font-size="12" fill="var(--fg-2)">'+esc(fmtDate(d,{month:'short'}))+'</text>'}}
  const say=t('season.aria',{a:splDay(from),b:splDay(end),n:l.length});
  return'<svg class="spw-rt" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(say)+'">'+g+m+'</svg>';
}
const seaKey=(c,k,sq)=>'<span><i style="background:'+c+(sq?';width:10px;height:10px;border-radius:3px':'')+'"></i>'+esc(t(k))+'</span>';

/* ---------- what the season says ---------- */
function seaNotes(l,p){
  const main=l.find(s=>s.plan), out=[], c=(h,s,b)=>'<div class="card spl-ask sea-note" role="status"><h3>'+icon('warn',18)+'<span>'+esc(h)+'</span></h3><p>'+esc(s)+'</p>'+(b||'')+'</div>';
  l.forEach(function(s){
    if(s.easy&&main)out.push(c(t('season.easyT'),t('season.easy',{date:splDay(s.x.date),main:seaWhat(main.x)})));
    else if(s.prio==='second'&&s.as==='train'&&main)out.push(c(t('season.nearT'),t('season.near',{date:splDay(s.x.date),n:s.near,main:seaWhat(main.x)})));
    if(s.gap){const prev=l.slice(0,l.indexOf(s)).reverse().find(y=>y.prio==='main'), o={n:s.gap.k==='one'?s.gap.n:Math.floor(s.gap.n/7),a:prev?seaWhat(prev.x):'',b:seaWhat(s.x),calm:prev?prev.calm:0};
      if(s.gap.k==='near')out.push(c(t('season.nearMainT'),t('season.nearMain',o),'<div class="spl-two">'+uiBtn(t('season.makeSecond'),"seaSetDo("+calArg(s.x.id).replace(/"/g,'&quot;')+",'second')",'primary')+'</div>'));
      else out.push('<div class="card spl-ask"><h3>'+esc(t(SEA_GAPK[s.gap.k][0]))+'</h3><p>'+esc(t(SEA_GAPK[s.gap.k][1],o))+'</p>'+seaNextBtn(s,p)+'</div>');
    }
  });
  return out.join('');
}
/* The plan to the next main start: made once the one before is behind, from what was really done. */
function seaNextBtn(s,p){
  const sc=s.x.sport, live=p&&p.to>=today();
  return live?'<p class="spl-p">'+esc(t('season.nextWait',{date:splDay(p.to)}))+'</p>':'<div class="spl-two">'+uiBtn(t('season.nextGo'),"seaNextGo('"+sc+"',"+calArg(s.x.id).replace(/"/g,'&quot;')+')','primary')+'</div>';
}
function seaNextGo(sc,id){if(!splRoom(sc)){proOpen('start');return}go('splanSet',{sc,step:'dist'});splRace(sc,id)}

/* ---------- the screen ---------- */
function viewSplanSeason(q){
  const sc=splSc(q), p=stpOn(sc), l=seaList(sc), howT=sc==='bike'?'season.how_bike':'season.how';
  const row=s=>{const x=s.x, own=s.plan, how=own?t('season.planOwn'):s.as!==s.prio?t('season.asTrain'):seaHowWord(s.prio), id=calArg(x.id).replace(/"/g,'&quot;');
    return'<'+(own?'div':'button type="button" onclick="seaPick('+id+')"')+' class="spw-b sea-r'+(s.prio==='main'?' main':'')+'"><span class="ic">'+seaIco(s.prio,sc)+'</span><span><b>'+(x.name?'<span translate="no">'+esc(x.name)+'</span>':esc(splWhat(+x.dist)))+'</b>'+
      '<small>'+esc(t('season.onDay',{date:splDate(x.date),how}))+'</small><small>'+esc(seaDoes(s,sc))+'</small></span>'+(x.name?'<em>'+esc(splKm(+x.dist))+'</em>':'')+(own?'':icon('fwd',14))+'</'+(own?'div':'button')+'>'};
  const last=l.length?l[l.length-1].x.date:p?p.to:today(), mon=d=>fmtDate(d,{month:'long'}), cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const pic='<div class="card"><div class="spw-hd"><b>'+esc(cap(t('season.span',{a:mon(p&&p.from>today()?p.from:today()),b:mon(last)})))+'</b><span>'+esc(t('season.rowN',{n:l.length}))+'</span></div>'+seaChart(sc,p,l)+
    '<div class="spw-lg">'+seaKey('var(--sport)','season.lgPlan')+seaKey('var(--fg-3)','season.lgRest')+(l.some(s=>s.gap&&(s.gap.k==='short'||s.gap.k==='full'))?seaKey('transparent;border:1.6px dashed var(--sport);height:10px;width:14px;box-sizing:border-box','season.lgNext'):'')+seaKey('var(--fg)','season.lgMain')+seaKey('var(--fg)','season.lgOther',1)+'</div></div>';
  return splWrap(sc,{title:t('season.title'),right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('season.howT'))+'" onclick="seaHow()">'+icon('info',20)+'</button>',
    body:'<div class="spw">'+pic+seaNotes(l,p)+splGroup(t('season.starts'),'<div class="spw-ev">'+(l.map(row).join('')||'')+'</div>'+(l.length<2?'<p class="spl-p">'+esc(t('season.none'))+'</p>':''))+'</div>',
    bar:uiBtn(t('season.add'),"go('seaAdd',{sc:'"+sc+"'})",'primary grow')});
}
function seaHow(){sheet('<h3>'+esc(t('season.howT'))+'</h3>'+[t('season.how1'),t('season.how2'),t('season.how3'),t('season.how4')].map(x=>'<p class="anp">'+esc(x)+'</p>').join(''))}
/* How a start is run: main only after the plan's own start (one plan leads to one start at a time). */
function seaPick(id){
  const x=calGet(id); if(!x)return; const sc=x.sport, p=stpOn(sc), cur=seaPrio(x,p), can=SEA_PRIO.filter(k=>k!=='main'||!p||x.date>p.to);
  sheet('<h3>'+esc(t(sc==='bike'?'season.pickT_bike':'season.pickT'))+'</h3><p class="anp">'+esc(seaWhat(x)+', '+splDate(x.date))+'</p><div class="sea-pick" role="radiogroup" aria-label="'+esc(t(sc==='bike'?'season.pickT_bike':'season.pickT'))+'">'+
    can.map(k=>'<button type="button" role="radio" aria-checked="'+(k===cur)+'" class="spw-b" onclick="seaSetDo('+calArg(id).replace(/"/g,'&quot;')+",'"+k+'\')"><span class="ic">'+seaIco(k,sc)+'</span><span><b>'+esc(seaHowWord(k))+'</b><small>'+esc(seaHowSay(k))+'</small></span>'+(k===cur?icon('check',18):'')+'</button>').join('')+'</div>');
}
function seaSetDo(id,k){
  const x=calGet(id); if(!x)return; const was=seaPrio(x,stpOn(x.sport));closeSheet(); if(was===k)return;
  seaSet(id,k);haptic('ok');render();seaToast(x.sport,x.date);
}
/* After a start changed inside the plan's weeks: one tap counts the coming weeks around it. */
function seaToast(sc,date){
  const p=stpOn(sc), inside=p&&date<p.to&&date>=today();
  toast(t('season.saved'),inside?{kind:'ok',sub:t('season.addedSub'),action:{label:t('season.recount'),fn(){splAgain(sc)}}}:{kind:'ok'});
}

/* ---------- a start of one's own ---------- */
const seaAddId=sc=>'seaAdd:'+sc;
const SEA_MAX={run:250,bike:1000};
function viewSeaAdd(q){
  const sc=splSc(q), f=(formDraftOf(seaAddId(sc))||{}).f||{}, p=stpOn(sc), cur=SEA_PRIO.indexOf(f.sa_prio)>=0?f.sa_prio:p&&p.to>=today()?'second':'main';
  const tile=k=>'<button type="button" role="radio" aria-checked="'+(cur===k)+'" class="spw-b" onclick="seaAddHow(\''+sc+"','"+k+'\')"><span class="ic">'+seaIco(k,sc)+'</span><span><b>'+esc(seaHowWord(k))+'</b><small>'+esc(seaHowSay(k))+'</small></span>'+(cur===k?icon('check',18):'')+'</button>';
  return splWrap(sc,{title:t('season.addT'),body:'<div id="seaform" class="spw">'+
    '<div class="card spl-form">'+uiField({id:'sa_km',label:t('season.km'),mode:'decimal',value:''})+uiField({id:'sa_name',label:t('season.name'),value:''})+'</div>'+
    uiList(['<label class="k-field spl-line"><span class="k-flabel">'+esc(t('season.date'))+'</span><input type="date" id="sa_date" oninput="uiDirty(this)" min="'+addDays(today(),1)+'" value=""></label>'])+
    uiHidden('sa_prio',cur)+splGroup(t(sc==='bike'?'season.how_bike':'season.how'),'<div class="sea-pick" role="radiogroup" aria-label="'+esc(t(sc==='bike'?'season.how_bike':'season.how'))+'">'+SEA_PRIO.map(tile).join('')+'</div>')+'</div>',
    bar:uiBtn(t('season.add'),"seaAddPut('"+sc+"')",'primary grow k-idle',' data-save')});
}
function seaAddHow(sc,k){formDraftPut(seaAddId(sc),Object.assign({},(uiFormFields('#seaform')||{}).f,{sa_prio:k}));haptic('tap');render()}
function seaAddPut(sc){
  const v=id=>(document.getElementById(id)||{}).value||'', km=decNum(v('sa_km')), date=v('sa_date'), prio=SEA_PRIO.indexOf(v('sa_prio'))>=0?v('sa_prio'):'second', max=SEA_MAX[sc]||250;
  if(!(km>0)||km>max||!calDay(date)||date<=today()){toast(t('season.bad',{km:max}),{kind:'warn'});return}
  const p=stpOn(sc), x=calPut({date,sport:sc,kind:'race',dist:km,name:v('sa_name').trim().slice(0,60),prio:prio==='main'&&p&&date<=p.to?'second':prio}); if(!x)return;
  uiFormDone(seaAddId(sc));NAV.pop();haptic('ok');render();seaToast(sc,date);
}
if(typeof uiFormDef==='function')uiFormDef('seaAdd',{get title(){return t('season.addT')},open:function(f,id){const sc=splSc({sc:String(id).split(':')[1]});go('splanSeason',{sc});go('seaAdd',{sc})}});
