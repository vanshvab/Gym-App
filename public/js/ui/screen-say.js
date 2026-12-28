/* OVERHUMAN — food said in one sentence: "two eggs, toast and coffee" into the diary
   Ivan, 28 Dec 2026: «Окей, можна почати розробляти таку штуку. Додати в план розробки.»

   The microphone in the food search opens this screen and listens at once. The words come into a field that can be
   edited, the foods come under it with their amounts (domain/food-say.js, on the phone, no AI), and one button puts
   them all in the diary with one Undo. Nothing is written before that button.

   WHO HEARS IT. The phone records the sentence (ui/voice-mic.js), our server has it turned into words (worker/voice.js)
   and keeps neither. Before the first time the screen asks, on its own, and the microphone is not touched before a yes.
   Typing the sentence needs none of it.

   WHAT TO SAY is shown while it listens, one example at a time (Ivan, 28 Dec: «вони повинні бути динамічними, мінятися і
   так далі»), and never before; it steps aside after three sentences put in the diary;
   the (i) keeps them. A recogniser mishears: a food found by its sound shows what was heard. */
const SAY_NAME={uk:'Українська',en:'English',no:'Norsk'};   /* cyr-ok a language's own name */
const SAY_LINES=12, SAY_TIP_MS=4000, SAY_LEARNT=3;
/* t the text · ed what the person changed, by what was said · w the meal chosen by hand · v some of it was spoken ·
   on '' | 'wait' the microphone is coming on | 'hear' | 'work' the words are being found · ask the question stands ·
   err what went wrong, in words · R the last reading. SAYR: the recording this screen waits for, SAYUP: the yes on its way */
let SAY=null, SAYR=null, SAYT=0, SAYUP=null;
function sayNow(){
  if(SAY)return SAY;
  const d=formDraftOf('say'), f=d&&d.f||{}; let k={};
  try{k=JSON.parse(f.sy_e||'{}')||{}}catch(e){k={}}
  return{t:String(f.sy_t||''),ed:k.ed||{},w:k.w||null,v:!!k.v,ask:false,on:'',err:'',R:null};
}
const sayEdit=()=>SAY||(SAY=sayNow());
function sayKeep(){
  const s=sayEdit(), any=s.w||s.v||Object.keys(s.ed).length;
  if(s.t.trim())formDraftPut('say',{sy_t:s.t,sy_e:any?JSON.stringify({ed:s.ed,w:s.w,v:s.v}):''});else formDraftDrop('say');
}
const sayLang=()=>{const l=viewOf('say.lang','');return SAY_NAME[l]?l:LANGUAGE()==='uk'?'uk':'en'};
const sayHere=()=>!!NAV.length&&NAV[NAV.length-1].screen==='say';
if(typeof uiFormDef==='function')uiFormDef('say',{get title(){return t('say.title')},open:function(){go('say')}});

/* ---------- the way in ---------- */
function sayOpen(){
  const i=$('#sq'); if(i)i.blur();
  SAY=null; SAY=sayNow();
  foodMoreLoad();
  go('say');
  if(SAY.t)return;                                   // a sentence was left here: it is shown, not talked over
  sayListen();                                       // inside the tap, as Safari asks
}
function sayTypeIt(){const s=sayEdit();s.ask=false;sayPaint();sayField()}
function sayField(){const f=$('#sy_t');if(f){try{f.focus({preventScroll:true})}catch(e){f.focus()}f.setSelectionRange(f.value.length,f.value.length)}}

/* ---------- listening ---------- */
function sayListen(){
  const s=sayEdit();
  sayHush();s.err='';s.ask=false;
  const f=$('#sy_t'); if(f)f.blur();
  const no=function(txt){s.err=txt;sayPaint()};
  if(!signedIn()){no(t('say.errSign'));return}
  if(aiAllOff()){no(t('say.aiConsent'));return}
  if(!aiFeatOn('voice')){s.ask=true;sayPaint();return}
  if(navigator.onLine===false){no(t('say.errNet'));return}
  const me=SAYR={lang:sayLang()}, mine=function(fn){return function(a,b){if(SAYR===me)fn(a,b)}};
  s.on='wait';sayPaint();
  micStart({
    live:mine(function(){s.on='hear';sayPaint();sayTipRun()}),
    level:mine(function(v,on){micLevel(v);if(on)sayTipHold()}),
    done:mine(function(rec){if(rec)saySend(me,rec);else sayEnd(t('say.errQuiet'))}),
    fail:mine(function(k){sayEnd(t(k))})
  });
}
/* Yes to the question: kept, and the microphone comes on in the same tap. */
function sayAgree(){SAYUP=aiFeatSet('voice',true);sayListen()}
async function saySend(me,rec){
  const s=sayEdit();
  s.on='work';sayTipStop();sayPaint();
  if(SAYUP){await SAYUP;SAYUP=null}
  const r=await voiceSend(rec,me.lang);
  if(SAYR!==me)return;
  if(r.off){sayEnd(voiceWhy(r));return}
  if(!r.text){sayEnd(t('say.errQuiet'));return}
  const base=s.t.trim().replace(/[,.\s]+$/,'');
  s.v=true;sayText((base?base+', ':'')+r.text.replace(/[.\s]+$/,''));
  sayEnd('');
}
/* The end of listening: the words came, or why they did not. */
function sayEnd(err){
  const s=sayEdit();
  sayHush();
  s.err=err;haptic(err?'bad':'ok');
  sayKeep();sayPaint();
}
/* Nothing is waited for any more: the microphone off, an answer on its way not taken. */
function sayHush(){SAYR=null;micStop();sayTipStop();if(SAY)SAY.on=''}
function sayStop(){if(MIC&&SAYR&&sayEdit().on==='hear')micEnd();else{sayHush();sayPaint()}}
/* The phone locked: the microphone goes off, words already on their way still arrive. */
if(typeof document!=='undefined'&&document.addEventListener)
  document.addEventListener('visibilitychange',function(){if(document.hidden&&SAY&&sayHere()){const was=!!MIC;if(was)sayHush();sayKeep();if(was)sayPaint()}});

/* ---------- what to say, by example ----------
   Only while the microphone is on. The next one comes every four seconds in the same two lines; while the person
   speaks it stands still and fades. The order teaches (data/food-say.js SAY_TIPS); each time it goes on from where it
   stopped, so the first one is not always the same. */
let SAYTIP=null;   // {i, last: when speech was last heard, timer}
const sayTipsOn=()=>viewOf('say.used',0)<SAY_LEARNT;
function sayTipList(l,h){
  const a=SAY_TIPS[l][h>=4&&h<11?'m':h>=11&&h<17?'d':'e'].slice(), own=sayTipOwn(l);
  if(own)a[3]=own;
  return a;
}
/* The kind with a brand: a food of the person's own, when the reading finds exactly it. */
function sayTipOwn(l){
  const x=sayMine().find(function(f){return f.brand&&/^[\p{L} ]{3,16}$/u.test(f.brand)&&String(f.name||'').length<=22&&/^[\p{L} ]+$/u.test(f.name)}); if(!x)return'';
  const p=x.name.trim()+' '+x.brand.trim(), r=sayRead(p,[l]).lines;
  return r.length===1&&r[0].state==='ok'&&foodKey(r[0].o.x)===foodKey(x)?p:'';
}
const sayTipNow=()=>{const l=sayTipList(sayLang(),new Date().getHours());return l[SAYTIP.i%l.length]};
function sayTipHtml(){
  if(!SAYTIP)return'<div class="sytip"></div>';
  return'<div class="sytip"><span class="vh" role="status">'+esc(t('say.tryT')+': '+SAYTIP.first)+'</span><span class="sytt" aria-hidden="true">'+icon('bulb',18)+esc(t('say.tryT'))+'</span>'+
    '<p aria-hidden="true">'+esc('«'+sayTipNow()+'»')+'</p></div>';
}
function sayTipRun(){
  sayTipStop();
  if(!sayTipsOn())return;
  SAYTIP={i:viewOf('say.tip',0),last:0,timer:0};SAYTIP.first=sayTipNow();
  const b=$('.sytip'); if(b)b.outerHTML=sayTipHtml();
  SAYTIP.timer=setInterval(function(){
    const p=$('.sytip p'); if(!p||!SAYTIP||Date.now()-SAYTIP.last<1200)return;
    p.parentNode.classList.remove('still');
    SAYTIP.i++;p.classList.add('go');
    setTimeout(function(){if(!SAYTIP||!p.isConnected)return;p.textContent='«'+sayTipNow()+'»';p.classList.remove('go')},matchMedia('(prefers-reduced-motion: reduce)').matches?0:220);
  },SAY_TIP_MS);
}
function sayTipHold(){if(!SAYTIP)return;SAYTIP.last=Date.now();const b=$('.sytip');if(b)b.classList.add('still')}
function sayTipStop(){const x=SAYTIP;if(!x)return;clearInterval(x.timer);SAYTIP=null;viewSet('say.tip',(x.i+1)%5)}
/* All of it at once, whenever it is wanted. A tap on an example shows the list it gives. */
function sayHowSheet(){
  if(SAYR){sayHush();sayPaint()}
  const l=sayTipList(sayLang(),new Date().getHours());
  sheet('<h3>'+esc(t('say.howT'))+'</h3>'+uiStack('<p class="sm muted">'+esc(t('say.howB'))+'</p>',
    uiList(l.map(function(p,i){return uiRow({raw:true,cls:'wk-wrap',label:usr('«'+p+'»'),chev:true,onclick:'sayHowPick('+i+')'})}),t('say.howList'))));
}
function sayHowPick(i){
  const p=sayTipList(sayLang(),new Date().getHours())[i], s=sayEdit();closeSheet();
  s.ed={};s.w=null;s.v=false;s.err='';s.ask=false;sayText(p);sayKeep();
}
/* After a sentence, one thing that would make the next one better, about this very list; nothing when all is clear. */
function sayHint(s,L){
  if(!s.v||s.on)return'';
  if(L.some(function(l){return l.state==='none'}))return t('say.tipName');
  if(sayTipsOn()&&L.some(function(l){return l.state==='ok'&&l.guess&&!l.last}))return t('say.tipAmt');
  return'';
}

/* ---------- the words and what they are ---------- */
function sayText(v){
  const s=sayEdit(), f=$('#sy_t'); s.t=String(v).slice(0,400);
  if(f&&f.value!==s.t){f.value=s.t;f.scrollTop=f.scrollHeight}
  s.R=null;sayPaint();
}
function sayTyped(el){
  const s=sayEdit(); if(SAYR){sayHush();sayPaint()}
  s.t=el.value.slice(0,400);s.R=null;s.err='';s.ask=false;if(!s.t.trim())s.v=false;
  clearTimeout(SAYT);SAYT=setTimeout(function(){sayKeep();if(sayHere())sayPaint()},250);
}
function sayClear(){const s=sayEdit();sayHush();s.t='';s.ed={};s.w=null;s.v=false;s.ask=false;s.R=null;s.err='';const f=$('#sy_t');if(f)f.value='';sayKeep();sayPaint();sayField()}
/* The lines as they stand: read from the words, then what the person changed. */
function sayRows(s){
  if(!s.R){s.R=s.t.trim()?sayRead(s.t,[sayLang()]):{when:{},lines:[]}}
  const seen={};
  return s.R.lines.slice(0,SAY_LINES).map(function(l){
    const n=seen[l.said]=(seen[l.said]||0)+1, k=l.said+(n>1?'#'+n:''), e=s.ed[k];
    let o=Object.assign({},l,{k:k});
    if(e&&e.ai&&o.state==='none'){const a=e.ai.map(function(b){return basicItem('b:'+b)}).filter(Boolean);if(a.length)Object.assign(o,{state:'ask',alts:a,ai:true})}
    if(e&&e.off)return null;
    if(e&&e.f){const it=sayBack(e.f);if(it)o=Object.assign(sayChoose(o,it),{k:k,mine:true})}
    if(e&&o.state==='ok'&&+e.g>0)Object.assign(o,{o:Object.assign({},o.o,{unit:e.u||null,ug:+e.ug||1,step:+e.st||1}),q:+e.g/(+e.ug||1),guess:false});
    return o;
  }).filter(Boolean);
}
/* A chosen food is kept whole, as a dish keeps its parts: it may be a shop's product no list here holds. */
const sayFood=o=>o.b?{b:o.b}:o.d?{d:o.d}:{x:foodCore(o.x)};
const sayBack=f=>f.b?basicItem('b:'+f.b):f.d?basicItem('d:'+f.d):f.x?sayItem(f.x):null;
const sayG=l=>l.q*l.o.ug;
const sayLine=k=>sayRows(sayEdit()).find(function(l){return l.k===k});
function saySet(k,v){const s=sayEdit();s.ed[k]=Object.assign({},s.ed[k],v);sayKeep();sayPaint()}
function sayStep(i,d){
  const l=sayRows(sayEdit())[i]; if(!l||l.state!=='ok')return;
  const st=l.o.step, q=d>0?l.q+st:l.q-st>0?l.q-st:l.q/2;
  if(q*l.o.ug>=1&&foodAmountOk(q*l.o.ug))sayAmt(l,q);
}
function sayAmt(l,q){saySet(l.k,{g:Math.round(q*l.o.ug*10)/10,u:l.o.unit,ug:l.o.ug,st:l.o.step})}
/* Typed on the pad: only the sums change, the field under the finger stays. */
function sayPad(i,v){
  const s=sayEdit(), l=sayRows(s)[i], n=decNum(v); if(!l||!(n>0))return;
  const q=l.o.d?n/l.o.ug:n; if(!foodAmountOk(q*l.o.ug))return;
  s.ed[l.k]=Object.assign({},s.ed[l.k],{g:Math.round(q*l.o.ug*10)/10,u:l.o.unit,ug:l.o.ug,st:l.o.step});
  sayKeep();
  const r=$('#sy_r'+i), n2=sayRows(s)[i]; if(r)r.querySelector('.syk').textContent=sayKcal(n2),r.querySelector('.sya').innerHTML=tr(sayAmtHtml(n2)+(n2.near&&!n2.mine?'<span class="syg">'+esc(sayNear(n2))+'</span>':''));
  sayFoot();
}
function sayPick(i,j){const l=sayRows(sayEdit())[i], o=l&&l.alts[j];closeSheet();if(o)saySet(l.k,{f:sayFood(o),g:null})}
function sayOff(i){const l=sayRows(sayEdit())[i];closeSheet();if(l)saySet(l.k,{off:true})}
/* Another food for a line, from the search as it is; the amount said stays. The line rides on the stack, so it is
   still known after iOS has stopped the app. */
function saySearch(i){
  const l=sayRows(sayEdit())[i]; if(!l)return;
  closeSheet();SEARCHQ.food=l.said.length>40?'':l.said;FRECO=null;
  openSearch('food',{say:l.k});
}
function sayPicking(){const n=NAV.length, a=NAV[n-1], b=NAV[n-2];return!!(a&&b&&a.screen==='search'&&a.params&&a.params.say!=null&&b.screen==='say')}
function sayPicked(f){
  const k=NAV[NAV.length-1].params.say, o=sayItem(f);
  if(SHEET)closeSheet();
  SEARCHQ.food='';NAV.pop();
  const s=sayEdit(); if(o)s.ed[k]=Object.assign({},s.ed[k],{f:sayFood(o),g:null});
  sayKeep();render();
}

/* ---------- AI, for the words this phone does not know ----------
   Only on a tap, only those words (worker/food-say.js), and only names come back: each is looked for in the app's own
   list, and the person picks. Shown to somebody signed in who has not turned AI off; a Pro item where Pro is sold. */
let SAYAI={};   // by line: {busy} or {say}, what to write under it; gone on reload
const sayAiShown=()=>signedIn()&&!aiAllOff()&&!(aiFeatRec('say')&&!aiFeatRec('say').on)&&!(storeApp()&&proMarked('say'));
function sayAi(i){
  const l=sayRows(sayEdit())[i]; if(!l||SAYAI[l.k]&&SAYAI[l.k].busy)return;
  if(proMarked('say')){proOpen();return}
  if(typeof navigator!=='undefined'&&navigator.onLine===false){sayAiSay(l.k,t('say.aiOffline'));return}
  if(!aiFeatOn('say')){sayAiAsk(l.k,l.said);return}
  sayAiGo(l.k,l.said);
}
const sayAiSay=function(k,txt){SAYAI[k]={say:txt};haptic('bad');sayPaint()};
/* The question of its own, once. No line: the switch in Settings asked. */
function sayAiAsk(k,said){
  sheet('<h3>'+esc(said?t('say.askT',{text:said}):t('say.askTAny'))+'</h3>'+uiStack('<p class="sm muted">'+esc(t('say.askB'))+'</p>',
    '<button type="button" class="k-btn primary" id="sy_yes">'+esc(t('say.askYes'))+'</button>',uiBtn(t('say.askNo'),'closeSheet()','ghost')));
  $('#sy_yes').onclick=async function(){closeSheet();const up=aiFeatSet('say',true);if(!said){render();return}
    SAYAI[k]={busy:1};sayPaint();await up;SAYAI[k]=null;sayAiGo(k,said)};
}
async function sayAiGo(k,said){
  SAYAI[k]={busy:1};sayPaint();
  let r=null;
  try{r=await api('ai/say',{method:'POST',body:{text:said.slice(0,60)}})}catch(e){r=null}
  SAYAI[k]=null;
  if(!r||r.off){
    const w=r&&r.reason;
    sayAiSay(k,w==='limit'?aiLimitText(r):w==='consent'?t('say.aiConsent'):t('say.aiDown'));return;
  }
  const seen={}, got=[];
  (r.names||[]).forEach(function(n){sayNamed(n).forEach(function(b){if(!seen[b]&&got.length<4){seen[b]=1;got.push(b)}})});
  if(!got.length){sayAiSay(k,t('say.aiNone'));return}
  haptic('ok');
  const s=sayEdit();s.ed[k]=Object.assign({},s.ed[k],{ai:got});sayKeep();sayPaint();
}

/* ---------- which meal ---------- */
function sayWhere(s){
  const w=s.R&&s.R.when||{}, d=w.day!=null?addDays(today(),w.day):foodDay(), now=d===today()?minsNow():null;
  const ms=dayMeals(d).filter(function(m){return!m.none}), of=function(id){return ms.find(function(m){return m.id===id})};
  let m=null, at=null;
  if(s.w&&s.w.d===d){if(s.w.now)at=now;else{m=of(s.w.mid)||null;at=m?pfMealT(m):null}}
  else{
    if(w.meal)m=of(w.meal)||ms.find(function(x){return x.id.indexOf(w.meal)===0})||null;
    if(w.t!=null)at=sayClock(w,now);
    else if(m)at=pfMealT(m);
    else if(d===foodDay()){m=FMEAL?of(FMEAL):null;at=pickTime()}
  }
  const time=at==null?minsNow():at, id=m?m.id:mealOfEntry({t:time},ms), shown=m||of(id);
  return{d:d,t:time,mid:m?m.id:null,ms:ms,meal:shown?mealName(shown):'',on:m?m.id:null};
}
const sayDay=d=>d===today()?t('say.today'):d===addDays(today(),-1)?t('say.yesterday'):fmtDate(d,{day:'numeric',month:'long'});
function sayWhenSheet(){
  const s=sayEdit();sayRows(s);const w=sayWhere(s);
  const row=function(id,label,time){return uiRow({raw:true,label:esc(label),value:time,onclick:"sayWhen1('"+safeId(id)+"')",attr:'aria-pressed="'+(w.on===id)+'"',
    end:'<span class="pftick">'+(w.on===id?icon('check',18):'')+'</span>'})};
  sheet('<h3>'+esc(t('say.whenT'))+'</h3><div class="pfwsh">'+uiList((w.d===today()?[row('now',t('food.whenNow'),hmOf(minsNow()))]:[])
    .concat(w.ms.map(function(m){return row(m.id,mealName(m),hmOf(pfMealT(m)))})))+'</div>');
}
function sayWhen1(id){const s=sayEdit(), w=sayWhere(s);s.w=id==='now'?{d:w.d,now:1}:{d:w.d,mid:id};closeSheet();sayKeep();sayPaint()}

/* ---------- into the diary ---------- */
function sayAdd(){
  const s=sayEdit(); if(SAYR)sayHush();
  const all=sayRows(s), list=all.filter(function(l){return l.state==='ok'}), w=sayWhere(s); if(!list.length)return;
  const ids=[], keep={t:s.t,ed:s.ed,w:s.w,v:s.v}; let tip=null;
  list.forEach(function(l){
    LASTADD=null;
    tip=logFood(Object.assign(foodCore(l.o.x),{name:bzName(l.o),date:w.d,t:w.t,g:Math.round(sayG(l)*10)/10,qty:l.o.unit?l.q:null,unit:l.o.unit,mid:w.mid}))||tip;
    if(LASTADD)ids.push(LASTADD.id);
  });
  if(s.v&&sayTipsOn())viewSet('say.used',viewOf('say.used',0)+1);
  formDraftDrop('say');SAY=null;
  while(NAV.length&&/^(say|search)$/.test(NAV[NAV.length-1].screen))NAV.pop();
  render();
  if(tip){junkSheet(tip);return}
  toast(t('food.bzAdded',{n:ids.length}),{sub:list.map(function(l){return bzName(l.o)}).join(', '),kind:'ok',
    /* back as it was a moment ago: the diary without them, the sentence still here to be put right */
    action:{label:t('train.undo'),fn:function(){SAY=Object.assign({on:'',err:'',ask:false,R:null},keep);sayKeep();SAY=null;bzUndo(ids)}}});
}

/* ---------- the screen ---------- */
const sayKcal=l=>t('food.kcalN',{n:fmtNum(Math.round(l.o.x.per.kcal*sayG(l)/100))});
function sayAmtHtml(l){
  const a=bzAmt(l.o,l.q)+(l.o.unit?' · '+fmtNum(fnum(sayG(l)))+' '+t('food.wrG'):'');
  return esc(a)+(l.guess?' <span class="syg">'+esc(t(l.last?'say.last':'say.usual'))+'</span>':'');
}
/* What was heard, where the food was found by its sound and not by its name. */
const sayNear=l=>l.near?t(sayEdit().v?'say.heard':'say.wrote',{text:l.said}):'';
function sayRowHtml(l,i){
  const q='«'+esc(l.said)+'»';
  if(l.state==='ok'){
    const nm=esc(bzName(l.o));
    return'<div class="syrow" id="sy_r'+i+'" data-padrow><button type="button" class="syn" aria-label="'+esc(t('say.change',{name:bzName(l.o)}))+'" onclick="sayChange('+i+')">'+
        foodPic(l.o.x,34)+'<span class="syname">'+fName(l.o.x)+'</span><span class="syk num">'+esc(sayKcal(l))+'</span></button>'+
      '<span class="sya num">'+sayAmtHtml(l)+(l.near&&!l.mine?'<span class="syg">'+esc(sayNear(l))+'</span>':'')+'</span>'+
      '<span class="bzst"><button type="button" aria-label="'+esc(t('food.bzLess',{name:bzName(l.o)}))+'" onclick="sayStep('+i+',-1)">'+icon('minus',18)+'</button>'+
        uiPadField({id:'sy_q'+i,value:fmtNum(fnum(l.o.d?sayG(l):l.q,1)),label:t('food.bzQty',{name:bzName(l.o)}),max:5,oninput:'sayPad('+i+',this.value)'})+
        '<button type="button" aria-label="'+esc(t('food.bzMoreA',{name:bzName(l.o)}))+'" onclick="sayStep('+i+',1)">'+icon('plus',18)+'</button></span></div>';
  }
  const a=SAYAI[l.k]||{};
  const x='<button type="button" class="iconbtn plain" aria-label="'+esc(t('say.drop',{name:l.said}))+'" onclick="sayOff('+i+')">'+icon('close',18)+'</button>';
  const b=function(txt,js,pic){return'<button type="button" class="k-chip" onclick="'+js+'">'+(pic||'')+'<span>'+txt+'</span></button>'};
  return'<div class="syrow syask"><span class="syq"><span class="syname">'+q+'</span><span class="sya">'+(a.busy?uiWaitIn(t('say.asking')):esc(a.say||t(l.ai?'say.aiWhich':l.state==='ask'?l.near?'say.whichNear':'say.which':'say.noneRow')))+'</span></span>'+x+
    '<span class="sych">'+(l.state==='ask'?l.alts.slice(0,3).map(function(o,j){return b(esc(bzName(o)),'sayPick('+i+','+j+')',foodPic(o.x,22))}).join(''):'')+
      b(esc(t(l.state==='ask'?'say.other':'say.search')),'saySearch('+i+')',icon('search',16))+
      (l.state==='none'&&!a.busy&&!a.say&&sayAiShown()?b(esc(t('say.ask'))+(proMarked('say')?' '+uiPro({in:true}):''),'sayAi('+i+')'):'')+'</span></div>';
}
function sayChange(i){
  const l=sayRows(sayEdit())[i]; if(!l)return;
  const cur=foodKey(l.o.x);
  sheet('<h3>'+esc(t('say.changeT'))+'</h3>'+uiStack('<p class="sm muted">'+esc(t('say.asSaid',{text:l.said}))+'</p>',
    uiList(l.alts.map(function(o,j){return foodKey(o.x)===cur?'':uiRow({raw:true,pic:foodPic(o.x,30),label:fName(o.x),onclick:'sayPick('+i+','+j+')'})}).concat(
      [uiRow({pic:uiPic('search'),label:t('say.find'),chev:true,onclick:'saySearch('+i+')'}),
       uiRow({pic:uiPic('trash'),label:t('say.dropRow'),onclick:'sayOff('+i+')'})]))));
}
function sayStat(s){
  return s.on?uiWaitIn(t(s.on==='wait'?'say.starting':s.on==='hear'?'say.listening':'say.working')):'';
}
/* Under the field: while it listens the bars and an example, in a block that keeps its size; then what was found. */
function sayListHtml(s){
  if(s.on)return'<div class="syhear'+(s.on==='hear'?' on':'')+'">'+micBars()+sayTipHtml()+'</div>';
  if(s.ask)return voiceAskHtml();
  return'<div class="k-stack" role="status">'+(s.err?'<p class="synote">'+esc(s.err)+'</p>':'')+'</div>'+sayFound(s);
}
function sayFound(s){
  const L=sayRows(s), h=L.map(sayRowHtml).join(''), tip=sayHint(s,L);
  if(h)return'<div class="k-list sylist">'+h+'</div>'+(tip?'<p class="syhint" role="status">'+icon('bulb',18)+'<span>'+esc(tip)+'</span></p>':'');
  return s.t.trim()?'<p class="sm muted">'+esc(t('say.nothing'))+'</p>':'';
}
function sayBarHtml(s){
  if(s.on)return uiBtn(t(s.on==='work'?'say.cancel':'say.stop'),'sayStop()',s.on==='work'?'ghost':'primary');
  if(s.ask)return uiBtn(t('say.vAskYes'),'sayAgree()','primary',' id="sy_vyes"')+uiBtn(t('say.type'),'sayTypeIt()','ghost');
  const L=sayRows(s).filter(function(l){return l.state==='ok'}), C=micCan();
  if(!L.length)
    return C?'<button type="button" class="k-btn primary" id="sy_go" onclick="sayListen()">'+icon('mic',20)+'<span>'+esc(t(s.t?'say.more':'say.speak'))+'</span></button>'+
      (s.t?'':uiBtn(t('say.type'),'sayTypeIt()','ghost')):'';
  const w=sayWhere(s), sum=function(k){return L.reduce(function(a,l){return a+(macroKnown(l.o.x.per[k])?l.o.x.per[k]:0)*sayG(l)/100},0)}, g=function(k){return fmtNum(Math.round(sum(k)))};
  return'<div class="sybar"><button type="button" class="sywhen" aria-label="'+esc(t('say.when',{when:w.meal+', '+sayDay(w.d)+', '+hmOf(w.t)}))+'" onclick="sayWhenSheet()">'+
      '<b>'+esc(w.meal)+'</b><span>'+esc(w.d===today()?hmOf(w.t):sayDay(w.d))+'</span>'+icon('down',14)+'</button>'+
      '<span class="num symac">'+esc(t('say.macros',{p:g('p'),f:g('f'),c:g('c')}))+'</span></div>'+
    '<div class="sybtns">'+(C?'<button type="button" class="k-btn sym" aria-label="'+esc(t('say.more'))+'" onclick="sayListen()">'+icon('mic',22)+'</button>':'')+
      '<button type="button" class="k-btn primary" id="sy_add" onclick="sayAdd()">'+esc(t('say.add',{kcal:g('kcal')}))+'</button></div>';
}
function sayFoot(){const b=$('#sy_bar');if(b)b.innerHTML=tr(sayBarHtml(sayEdit()))}
/* Only what is under the field is drawn again: the field itself, and the keyboard with it, never moves. */
function sayPaint(){
  if(!sayHere()||!$('#sy_list'))return;
  const s=sayEdit(), x=$('#sy_x');
  $('#sy_stat').innerHTML=sayStat(s);$('#sy_list').innerHTML=tr(sayListHtml(s));
  if(x)x.classList.toggle('off',!s.t);
  sayFoot();
}
function viewSay(){
  const s=sayNow(), l=sayLang();
  foodMoreLoad();
  return'<div class="syscr">'+uiScreen({title:t('say.title'),compact:true,
    right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('say.howT'))+'" onclick="sayHowSheet()">'+icon('info',20)+'</button><button type="button" class="sylang" aria-label="'+esc(t('say.lang',{lang:SAY_NAME[l]}))+'" onclick="sayLangSheet()">'+l.toUpperCase()+icon('down',14)+'</button>',
    body:'<div class="sybox">'+uiField({id:'sy_t',rows:2,aria:t('say.field'),place:t('say.field'),value:s.t,oninput:'sayTyped(this)'})+
        '<button type="button" id="sy_x" class="srchclr'+(s.t?'':' off')+'" aria-label="'+esc(t('say.clear'))+'" onclick="sayClear()">'+icon('close',18)+'</button>'+
        '<div id="sy_stat" class="systat">'+sayStat(s)+'</div></div><div id="sy_list">'+sayListHtml(s)+'</div>',
    bar:'<div id="sy_bar">'+sayBarHtml(s)+'</div>'})+'</div>';
}
function sayLangSheet(){
  const c=sayLang();
  sheet('<h3>'+esc(t('say.langT'))+'</h3>'+uiList(Object.keys(SAY_NAME).map(function(l){return uiRow({raw:true,label:usr(SAY_NAME[l]),onclick:"sayLangSet('"+l+"')",
    attr:'aria-pressed="'+(l===c)+'"',end:'<span class="pftick">'+(l===c?icon('check',18):'')+'</span>'})})));
}
function sayLangSet(l){const on=!!MIC;viewSet('say.lang',l);closeSheet();const s=sayEdit();s.R=null;render();if(on)sayListen()}
