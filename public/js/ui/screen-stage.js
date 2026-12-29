/* OVERHUMAN — preparing for a bodybuilding or physique show: the screen (domain/stage.js holds the rules and numbers)

   Reached from the diet phase: a row under the three goals, beside «Race fuelling» (ui/screen-food.js phaseBody).
   One screen, top to bottom in the order the person lives it: the show, what to do now, the five phases, the prep's
   length, the carb load, water and salt, and the rows that open the danger signs and the sources. Every change goes
   through sgEdit (one decision); the show itself is a calendar entry (calPut). */

function sgDayN(d){return fmtDate(d,{day:'numeric',month:'long'})}
/* a fifth of the narrowest phone holds «25 Sep», not «25 September» (button-lines); the whole date stays in the tile's name */
function sgDayS(d){return fmtDate(d,{day:'numeric',month:'short'})}
function sgPts(keys,p){return'<ul class="sg-pts">'+keys.map(k=>'<li>'+esc(t(k,p||{}))+'</li>').join('')+'</ul>'}
const SG_PTS={build:['stage.build1','stage.build2','stage.build3'],prep:['stage.prep1','stage.prep2','stage.prep3','stage.prep4','stage.prep5','stage.prep6'],
  peak:['stage.peak1','stage.peak2','stage.peak3','stage.peak4','stage.peak5'],day:['stage.day1','stage.day2','stage.day3','stage.day4'],
  back:['stage.back1','stage.back2','stage.back3','stage.back4','stage.back5','stage.back6']};
function sgPtsOf(k,S,r,n){return sgPts((SG_PTS[k]||[]).slice(0,n||99),{date:k==='build'?sgDayN(addDays(S.date,-sgWeeks(r)*7)):sgDayN(sgTryDay(S))})}

function sgStepper(id,val,fnLess,fnMore,offL,offM){
  const b=(js,ic,lbl,off)=>'<button type="button" class="k-icon" aria-label="'+esc(t(lbl))+'"'+(off?' disabled':'')+' onclick="'+js+'">'+icon(ic,18)+'</button>';
  return'<span class="phstep">'+b(fnLess,'minus','stage.less',offL)+'<output class="num" id="'+id+'" aria-live="polite">'+esc(val)+'</output>'+b(fnMore,'plus','stage.more',offM)+'</span>';
}
function sgSwitch(id,on,label,js){
  return'<button type="button" class="pp-sw" id="'+id+'" role="switch" aria-checked="'+!!on+'" aria-label="'+esc(label)+'" onclick="'+js+'"><i class="sw" aria-hidden="true"></i></button>';
}
function sgWhen(S){
  const n=dayGap(today(),S.date), d=sgDayN(S.date);
  if(n===0)return t('stage.isToday');
  if(n<0)return t('stage.wasDays',{date:d,n:-n});
  return n>=14?t('stage.inWeeks',{date:d,n:Math.floor(n/7)}):t('stage.inDays',{date:d,n:n});
}
/* The rows every state shows: the danger signs, before starting, the tan, the sources. */

/* Short "today" lines for the top card: three per phase, the long ones are in the phase's sheet. */
const SG_TODAY={build:['stage.tdBuild1','stage.tdBuild2','stage.tdBuild3'],prep:['stage.tdPrep1','stage.tdPrep2','stage.tdPrep3'],
  peak:['stage.tdPeak1','stage.tdPeak2','stage.tdPeak3'],day:['stage.tdDay1','stage.tdDay2','stage.tdDay3'],back:['stage.tdBack1','stage.tdBack2','stage.tdBack3']};
const SG_PH={build:'stage.ph_build',prep:'stage.ph_prep',peak:'stage.ph_peak',day:'stage.ph_day',back:'stage.ph_back'};
const SG_SHORT={build:'stage.sh_build',prep:'stage.sh_prep',peak:'stage.sh_peak',day:'stage.sh_day',back:'stage.sh_back'};
function sgPic(){const f=SEX()==='f';return'<img class="sg-pic'+(f?' f':'')+'" src="img/goal/muscle-'+(f?'f':'m')+'.webp" alt="" aria-hidden="true">'}
/* The top card: the show, the days to it, the phase now, today's three things, the one next step. */
function sgHero(S,r,ph,wk){
  const n=dayGap(today(),S.date), from=addDays(S.date,-wk*7), all=wk*7, gone=Math.max(0,Math.min(all,dayGap(from,today())));
  const big=n>0?t('stage.daysLeft',{n:n}):n===0?t('stage.isToday'):t('stage.daysAfter',{n:-n});
  let btn='';
  if((ph==='build'||ph==='prep')&&curPhase().kind!=='cut')
    btn=uiBtn(t('stage.cutGo',{date:sgDayN(S.date)}),'sgCutStart()','primary sg-cut');
  else if(ph==='back'&&curPhase().kind==='cut')btn=uiBtn(t('stage.toPhase'),"go('phase')",'primary sg-cut');
  /* the window of the cut has come but the phase is not a cut yet: the tag says so, the button starts it */
  const tag=ph==='prep'&&curPhase().kind!=='cut'?t('stage.prepNotYet'):t(SG_PH[ph]);
  return'<div class="card sg-hero">'+sgPic()+'<div class="sg-htop"><span class="sg-tag">'+esc(tag)+'</span>'+
    '<b class="sg-name">'+esc(S.name||t('stage.show'))+'</b><span class="sm muted">'+esc(sgDayN(S.date))+'</span>'+
    '<span class="sg-big num">'+esc(big)+'</span></div>'+
    (ph==='build'||ph==='prep'||ph==='peak'?'<div class="sg-bar" role="img" aria-label="'+esc(t('stage.barA',{n:Math.round(gone/all*100)}))+'"><i style="width:'+Math.round(gone/all*100)+'%"></i></div>':'')+
    '<div class="sg-today"><span class="sg-tag">'+esc(t('stage.today'))+'</span>'+sgPts(SG_TODAY[ph]||[])+'</div>'+
    (btn?'<div class="sg-hbtn">'+btn+'</div>':'')+'</div>';
}
/* The five phases as one row of tiles; the one now is filled. A tap opens what it asks for. */
function sgStrip(S,wk,ph){
  return'<div class="sg-strip">'+sgPhases(S,wk).map(function(p){
    const d=p.from?(p.from===p.to?sgDayN(p.from):sgDayN(p.from)):sgDayN(p.to);
    return'<button type="button" class="sg-st'+(p.k===ph?' on':'')+'" onclick="sgPhaseSheet(\''+p.k+'\')" aria-label="'+esc(t(SG_PH[p.k])+', '+d)+'">'+
      '<b>'+esc(t(SG_SHORT[p.k]))+'</b><small>'+esc(sgDayS(p.from||p.to))+'</small></button>';
  }).join('')+'</div>';
}
/* The carb load as a small chart: the carbs of each day from 5 days before to the show, from the day's own targets. */
function sgLoadChart(S,r){
  const days=[];for(let i=5;i>=0;i--)days.push(addDays(S.date,-i));
  /* grams from the day's own targets; with no targets yet, the load days in g/kg and the rest as the phase */
  const load=sgLoadDays(S,sgKg(),r), tg=days.map(d=>{let g=null;try{const x=dayTargets(d);g=x&&x.c>0?Math.round(x.c):null}catch(e){}return g});
  const grams=tg.some(x=>x>0), val=days.map(function(d,i){const L=load.find(x=>x.date===d);return grams?tg[i]:L?L.gkg:null});
  const base=grams?0:Math.max(1,sgGkgBand(r).g/2.5), max=Math.max.apply(null,val.filter(x=>x>0).concat([base,1]));
  return'<div class="sg-chart" role="img" aria-label="'+esc(t('stage.chartA'))+'">'+days.map(function(d,i){
    const L=load.find(x=>x.date===d), g=val[i], h=Math.max(6,Math.round((g||base)/max*100));
    const lbl=g?(grams?t('stage.chG',{n:fmtNum(g)}):t('stage.gkg',{n:fmtNum(g)})):t('stage.chPhase');
    return'<div class="sg-col'+(L?' ld':'')+(d===S.date?' sd':'')+'"><span class="num">'+esc(lbl)+'</span><i style="height:'+h+'%"></i>'+
      '<small>'+esc(d===S.date?t('stage.chShow'):t('stage.chMinus',{n:dayGap(d,S.date)}))+'</small></div>';
  }).join('')+'</div>';
}
function sgSafetyCard(){
  return'<div class="card sg-water"><b>'+esc(t('stage.waterT'))+'</b><p class="sm muted">'+esc(t('stage.waterShort'))+'</p></div>'+
    uiList([uiRow({label:t('stage.stop'),onclick:'sgStopSheet()',chev:true,cls:'sg-wrap sg-stop'})]);
}
function sgMoreRows(on){
  return uiList([uiRow({label:t('stage.safety'),sub:t('stage.safetySub'),onclick:'sgSafeSheet()',chev:true,cls:'sg-wrap'}),
    uiRow({label:t('stage.tan'),onclick:'sgTanSheet()',chev:true,cls:'sg-wrap'}),
    on?uiRow({label:t('stage.settings'),sub:t('stage.settingsSub'),onclick:'sgSetSheet()',chev:true,cls:'sg-wrap'}):'',
    uiRow({label:t('stage.why'),onclick:'sgWhySheet()',chev:true,cls:'sg-wrap'})].filter(Boolean));
}

function viewStage(){
  const shows=sgShows(), r=sgState();
  if(!shows.length)return uiScreen({title:t('stage.title'),body:uiStack(
    '<div class="card sg-hero sg-empty">'+sgPic()+'<div class="sg-htop"><b class="sg-name">'+esc(t('stage.none'))+'</b><p class="sm muted">'+esc(t('stage.noneSub'))+'</p></div></div>',
    uiList(['<div class="k-row sg-add">'+uiField({id:'sg_date',type:'date',label:t('stage.date'),value:''})+'</div>']),
    sgMoreRows(false)),bar:uiBtn(t('stage.add'),'sgAdd()','primary sg-go')});
  const S=sgShow()||shows[0], on=!!(r&&r.on&&sgShow());
  let h='';
  if(shows.length>1)h+=uiList([uiRow({label:t('stage.pick'),raw:true,value:'',end:'<span class="sg-chips">'+uiChips(shows.map(x=>[x.id,x.name||sgDayN(x.date)]),S.id,'sgPick')+'</span>'})]);
  if(!on){
    h+='<div class="card sg-hero">'+sgPic()+'<div class="sg-htop"><b class="sg-name">'+esc(S.name||t('stage.show'))+'</b><span class="sm muted">'+esc(sgWhen(S))+'</span></div></div>';
    h+=uiList([uiRow({cls:'sg-wrap',label:t('stage.onLabel'),sub:t('stage.onSub'),rawSub:true,end:sgSwitch('sg_on',on,t('stage.onLabel'),"sgFlip('"+S.id+"')")})]);
    return uiScreen({title:t('stage.title'),body:h+sgMoreRows(false)});
  }
  const wk=sgWeeks(r), ph=sgPhaseOf(today(),S,wk)||'back';
  h+=sgHero(S,r,ph,wk);
  /* the last week and the day: water, salt and when to stop stand right under the card */
  if(ph==='peak'||ph==='day')h+=sgSafetyCard();
  /* health first (rule H4) and a pace that costs muscle */
  let ea=null;try{ea=energyWatch()}catch(e){}
  if(ea&&(ea.state==='low'||ea.state==='long'))h+='<div class="card sg-warn"><b>'+esc(t('stage.eaT'))+'</b><p class="sm muted">'+esc(t('stage.eaP'))+'</p></div>';
  if(ph==='prep'||ph==='peak'){
    let pace=null;try{const s=trendSeries(30);pace=sgPace({now:trendAt(s,today()),then:trendAt(s,addDays(today(),-14))})}catch(e){}
    if(sgPaceHigh(pace))h+='<div class="card sg-warn"><b>'+esc(t('stage.paceT',{pct:fmtNum(-pace)}))+'</b><p class="sm muted">'+esc(t('stage.paceP'))+'</p></div>';
  }
  sgClashes(S).forEach(function(x){h+='<div class="card sg-warn"><p class="sm">'+esc(t('stage.clash',{name:x.name||sgDayN(x.date),date:sgDayN(x.date)}))+'</p></div>'});
  /* a heading and what it heads are one block, so the gap between them is the small one */
  h+='<div class="sg-blk"><div class="sg-sec">'+esc(t('stage.phases'))+'</div>'+sgStrip(S,wk,ph)+'</div>';
  if(ph!=='back'){
    h+='<div class="sg-blk"><div class="sg-sec">'+esc(t('stage.load'))+'</div>';
    h+=(r.load?'<div class="card sg-load">'+sgLoadChart(S,r)+'<p class="tiny muted">'+esc(t('stage.loadShort',{gkg:fmtNum(sgGkgBand(r).g)}))+'</p></div>':
      uiList([uiRow({cls:'sg-wrap',label:t('stage.loadOn'),sub:t('stage.loadOnSub'),rawSub:true,end:sgSwitch('sg_load',r.load,t('stage.loadOn'),'sgLoadFlip()')})]))+'</div>';
  }
  if(ph!=='peak'&&ph!=='day')h+=uiList([uiRow({label:t('stage.stop'),onclick:'sgStopSheet()',chev:true,cls:'sg-wrap sg-stop'})]);
  h+=sgMoreRows(true)+'<p class="tiny muted sg-note">'+esc(t('stage.coach'))+'</p>';
  return uiScreen({title:t('stage.title'),body:h});
}
/* The settings in one sheet: no typing, so a sheet; each tap draws the sheet again with the new values. */
function sgSetSheet(){
  const S=sgShow(), r=sgState(); if(!S||!r)return;
  const wk=sgWeeks(r), b=sgGkgBand(r), rows=['<div class="k-row sg-wrap"><span class="k-main"><span class="k-label">'+esc(t('stage.prepLen'))+'</span><span class="k-sub">'+esc(t('stage.prepFrom',{date:sgDayN(addDays(S.date,-wk*7))}))+'</span></span>'+
    sgStepper('sg_wk',t('stage.weeks',{n:wk}),'sgWeeksBy(-1)','sgWeeksBy(1)',wk<=SG.WEEKS[0],wk>=SG.WEEKS[1])+'</div>',
    uiRow({cls:'sg-wrap',label:t('stage.loadOn'),sub:t('stage.loadOnSub'),rawSub:true,end:sgSwitch('sg_load',r.load,t('stage.loadOn'),'sgLoadFlip()')})];
  if(r.load){
    rows.push('<div class="k-row sg-wrap"><span class="k-main"><span class="k-label">'+esc(t('stage.loadGkg'))+'</span><span class="k-sub">'+esc(t('stage.loadRange',{lo:b.lo,hi:b.hi}))+'</span></span>'+
      sgStepper('sg_gkg',t('stage.gkg',{n:b.g}),'sgGkgBy(-1)','sgGkgBy(1)',b.g<=b.lo,b.g>=b.hi)+'</div>');
    rows.push(uiRow({cls:'sg-wrap',label:t('stage.tried'),sub:t('stage.triedSub'),rawSub:true,end:sgSwitch('sg_tried',b.tried>0,t('stage.tried'),'sgTriedFlip()')}));
  }
  rows.push(uiRow({cls:'sg-wrap',label:t('stage.onLabel'),end:sgSwitch('sg_on',true,t('stage.onLabel'),"sgFlip('"+S.id+"')")}));
  sheet('<h3>'+esc(t('stage.settings'))+'</h3>'+uiList(rows)+(r.load?'<div class="sg-notes">'+['stage.loadHow','stage.loadWater','stage.loadUntried','stage.diabetes'].map(k=>'<p class="tiny muted">'+esc(t(k))+'</p>').join('')+'</div>':''));
}
function sgSafeSheet(){
  sheet('<h3>'+esc(t('stage.waterT'))+'</h3><p class="sm muted">'+esc(t('stage.waterP'))+'</p>'+sgPts(['stage.danger1','stage.danger2','stage.danger3','stage.danger4','stage.danger5'])+
    '<h3>'+esc(t('stage.signs'))+'</h3>'+sgPts(['stage.sign1','stage.sign2','stage.sign3','stage.sign4','stage.sign5'])+
    '<h3>'+esc(t('stage.first'))+'</h3>'+sgPts(['stage.first1','stage.first2','stage.first3','stage.first4'])+'<p class="sm muted">'+esc(t('stage.coach'))+'</p>');
}
/* The show is a cut with its own last week (rule H1): one tap starts it through the phase change, with Undo. */
function sgCutStart(){
  const S=sgShow(); if(!S)return;
  const was=curPhase(), prev={kind:was.kind,preset:was.preset,weeks:was.weeks||null};
  const res=startPhase({kind:'cut',weeks:Math.max(1,Math.ceil(dayGap(today(),S.date)/7))});
  if(res.swapped){toast(t('stage.cutNo'),{kind:'warn'});render();return}
  haptic('success');render();
  toast(t('stage.cutOn',{date:sgDayN(S.date)}),{kind:'ok',action:{label:t('stage.undo'),fn:function(){startPhase(prev);render()}}});
}

/* ---------- sheets: short reading, no typing ---------- */
function sgSheet(title,keys){sheet('<h3>'+esc(t(title))+'</h3>'+sgPts(keys))}
function sgPhaseSheet(k){const S=sgShow();if(!S)return;sheet('<h3>'+esc(t(SG_PH[k]))+'</h3>'+sgPtsOf(k,S,sgState()))}
function sgStopSheet(){sheet('<h3>'+esc(t('stage.stop'))+'</h3><p class="sm">'+esc(t('stage.stopLead'))+'</p>'+sgPts(['stage.stop1','stage.stop2','stage.stop3','stage.stop4','stage.stop5','stage.stop6','stage.stop7','stage.stop8','stage.stop9']))}
function sgTanSheet(){sgSheet('stage.tan',['stage.tan1','stage.tan2','stage.tan3'])}
function sgWhySheet(){sheet('<h3>'+esc(t('stage.why'))+'</h3>'+['stage.why1','stage.why2','stage.why3','stage.why4','stage.why5'].map(k=>'<p class="sm muted">'+esc(t(k))+'</p>').join(''))}

/* ---------- what a tap does: every change is one sgEdit ---------- */
function sgAdd(){
  const d=String(($('#sg_date')||{}).value||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d<today()){toast(t('stage.addBad'),{kind:'warn'});return}
  const x=calPut({date:d,sport:'gym',kind:'race',name:''});
  if(!x){toast(t('stage.addBad'),{kind:'warn'});return}
  sgEdit({on:true,cal:x.id});haptic('success');toast(t('stage.added'),{kind:'ok'});render();
}
function sgFlip(id){const r=sgState();sgEdit({on:!(r&&r.on&&r.cal===id),cal:id});if(typeof SHEET!=='undefined'&&SHEET&&typeof closeSheet==='function')closeSheet();render()}
function sgPick(id){const r=sgState();sgEdit({cal:id,on:!!(r&&r.on)});render()}
function sgWeeksBy(d){const r=sgState();sgEdit({weeks:clamp(sgWeeks(r)+d,SG.WEEKS[0],SG.WEEKS[1])});sgAgain()}
function sgLoadFlip(){const r=sgState();sgEdit({load:!(r&&r.load)});sgAgain()}
function sgGkgBy(d){const b=sgGkgBand(sgState());sgEdit({gkg:clamp(b.g+d,b.lo,b.hi)});sgAgain()}
function sgTriedFlip(){const b=sgGkgBand(sgState());sgEdit({tried:b.tried>0?0:b.g,gkg:b.tried>0?null:b.g});sgAgain()}
/* A change made in the settings sheet draws the screen under it and the sheet again; one made on the screen, the screen. */
function sgAgain(){const open=typeof SHEET!=='undefined'&&SHEET&&document.querySelector('#scrim #sg_wk');render();if(open)sgSetSheet()}
