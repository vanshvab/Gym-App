/* OVERHUMAN — a meal said, photographed or typed, into the diary: one way in, one list to check, one Add
   Ivan, 28 Dec 2026: «Має працювати як в топ застосунках тільки стильовіше і з професійною плавною анімацією», «Також
   аналіз їжі за фото», «Також до фото можна давати примітки», «Ai буде підбирати».

   SAID    the microphone (ui/voice-mic.js) → our server has it turned into words (worker/voice.js) → the words
   TYPED   the same words in the same field
   PHOTO   the camera here or a picture from the phone → a note, if there is one → Claude names the foods (worker/meal.js)
   All three end in the same list: foods from the app's own base with their grams, the sum, one Add with one Undo. Nothing
   is written before Add.

   WHO DECIDES WHAT. Words are read on the phone first (domain/food-say.js); only the parts it cannot settle go to Claude,
   and a photo goes whole. Claude names foods, their grams and what a dish is made of: names are looked up in the app's base
   and the sums come from there. What the base does not have is counted from Claude's own figures (domain/food-guess.js;
   Ivan, 30 Dec: dishes and products «яких немає» must be found too). All of it is marked as an estimate.

   ASKED FIRST, each once and on its own: the voice before the microphone comes on, the photo before it is sent. The photo
   is made small here, which also drops its place and time; it lives in this file's memory until the list is added or left,
   in no draft, state or cache. What to say is shown while it listens, one example at a time, and never before. */
const SAY_NAME={uk:'Українська',en:'English',no:'Norsk'};   /* cyr-ok a language's own name */
const SAY_LINES=12, SAY_TIP_MS=4000, SAY_LEARNT=3, SAY_QUIET_MS=1400;
/* t the text · ed what the person changed, by the line · w the meal chosen by hand · v some of it was spoken ·
   ph the foods a photo gave [{names,g,sure,name,per,parts}] · ai the sentence read whole by Claude {t: the words it read, f:[{w,names,g,said,sure,name,per,parts}]} ·
   st the stronger model has read the photo (ai.st: the sentence) · was the photo's list while it is read once more ·
   note what was added to the photo · img the photo, in memory only ·
   on '' | 'cam' the viewfinder | 'note' the photo is taken | 'scan' it is being looked at | 'wait' the microphone is coming
   on | 'hear' | 'work' the words are being written down | 'pick' the foods are being found |
   'menu' the photo is a menu and a dish of it is being picked, s.menu [{no,name,what}] · err what went wrong, in words ·
   R the last reading · left a sentence from before waits in the draft. SAYR: the answer this screen waits for, SAYUP: the yes on its way */
let SAY=null, SAYR=null, SAYT=0, SAYUP=null;
function sayNow(){
  if(SAY)return SAY;
  const d=formDraftOf('say'), f=d&&d.f||{}; let k={};
  try{k=JSON.parse(f.sy_e||'{}')||{}}catch(e){k={}}
  /* foods read before AI gave each its own name (30 Dec) cannot be counted or even named: such a list is not brought back */
  const named=function(l){return Array.isArray(l)&&l.every(function(x){return x&&x.name})};
  return{t:String(f.sy_t||''),ed:k.ed||{},w:k.w||null,v:!!k.v,ph:named(k.ph)?k.ph:null,ai:k.ai&&named(k.ai.f)?k.ai:null,st:!!k.st,note:String(k.note||''),img:'',on:'',err:'',R:null};
}
const sayEdit=()=>SAY||(SAY=sayNow());
function sayKeep(){
  const s=sayEdit(), any=s.w||s.v||s.ph||s.ai||Object.keys(s.ed).length;
  if(s.t.trim()||s.ph)s.left=false;
  if(s.t.trim()||s.ph)formDraftPut('say',{sy_t:s.t,sy_e:any?JSON.stringify({ed:s.ed,w:s.w,v:s.v,ph:s.ph,ai:s.ai,st:s.st,note:s.note}):''});else if(!s.left)formDraftDrop('say');
}
const sayLang=()=>{const l=viewOf('say.lang','');return SAY_NAME[l]?l:LANGUAGE()==='uk'?'uk':'en'};
const sayHere=()=>!!NAV.length&&NAV[NAV.length-1].screen==='say';
if(typeof uiFormDef==='function')uiFormDef('say',{quiet:true,get title(){return t('say.title')},open:function(){go('say')}});

/* ---------- the way in ---------- */
/* The one card at the top of Add food (ui/screen-food.js). */
function sayCard(){
  return'<div class="fsay"><button type="button" class="fsayt" onclick="sayOpen()"><b>'+esc(t('say.cardT'))+(proShut('voice')||proShut('meal')?' '+uiPro({in:true}):'')+'</b><span>'+esc(t('say.cardB'))+'</span></button>'+
    '<button type="button" class="fsayb" aria-label="'+esc(t('say.open'))+'" onclick="sayOpen(\'mic\')">'+icon('mic',26)+'</button>'+
    '<button type="button" class="fsayb" aria-label="'+esc(t('say.photo'))+'" onclick="sayOpen(\'cam\')">'+icon('camera',26)+'</button></div>';
}
function sayOpen(how){
  const shut=how==='mic'?'voice':how==='cam'?'meal':'';
  if(shut&&proShut(shut)){proOpen(shut);return}
  const i=$('#sq'); if(i)i.blur();
  SAY=null; SAY=sayNow();
  /* The microphone listens and the camera opens, whatever was left here (Ivan, 30 Dec: «якщо я натискаю на камеру, мені
     потрібна камера», «тарілка… повинна обнулятися»). A sentence left stays a draft until there is something new; a photo's list does not. */
  if(how){SAY={t:'',ed:{},w:null,v:false,ph:null,ai:null,st:false,note:'',img:'',on:'',err:'',R:null,left:!!SAY.t.trim()};sayKeep()}
  foodMoreLoad();
  go('say');
  if(how==='mic')sayListen();                        // inside the tap, as Safari asks
  else if(how==='cam')sayCam();
  else if(!SAY.t&&!SAY.ph)sayField();                // the words of the card: what was left is shown
}
/* What was typed in the search, worked out by AI (Ivan, 30 Dec: «З текстових запитів це має працювати ідентично»): under
   the foods the lists found, and alone where they found none. */
function sayAskRow(q){
  const x=String(q||'').trim();
  if(x.length<3||!voiceShown()||rcPicking()||rcpPicking()||sayPicking())return'';
  return'<div class="syaskrow">'+uiList([uiRow({pic:uiPic('bulb'),label:esc(t('say.askAi')),sub:usr(t('say.askAiSub',{text:x})),raw:true,chev:true,onclick:'sayFromSearch()'})])+'</div>';
}
function sayFromSearch(){
  const f=$('#sq'), x=String(f&&f.value||SEARCHQ.food||'').trim(); if(!x)return;
  if(proShut('meal')){proOpen('meal');return}
  if(f)f.blur();
  formDraftDrop('say');SAY=null;SAY=sayNow();SAY.t=x.slice(0,400);sayKeep();
  foodMoreLoad();go('say');sayAiNow();
}
function sayField(){const f=$('#sy_t');if(f){try{f.focus({preventScroll:true})}catch(e){f.focus()}f.setSelectionRange(f.value.length,f.value.length)}}

/* ---------- a question, once ----------
   Three short lines with their pictures, the rest behind "More". k: the feature that asks ('voice' | 'meal'). */
const SAY_ASKS={
  voice:{t:'say.vAskT',yes:'say.vAskYes',l:[['mic','say.vAsk1'],['trash','say.vAsk2'],['globe','say.vAsk3']],b:'say.vAskB'},
  meal:{t:'say.mAskT',yes:'say.mAskYes',l:[['camera','say.mAsk1'],['pin','say.mAsk2'],['food','say.mAsk3']],b:'say.mAskB'}};
let SAYASK=null;   // {k, go}: what to do in the same tap as the yes
function sayAsk(k,go){
  SAYASK={k:k,go:go};const q=SAY_ASKS[k];
  sheet('<div class="syas"><h3>'+esc(t(q.t))+'</h3><ul>'+q.l.map(function(x){return'<li>'+icon(x[0],22)+'<span>'+esc(t(x[1]))+'</span></li>'}).join('')+'</ul>'+
    '<details class="symore"><summary>'+esc(t('say.askMore'))+icon('down',16)+'</summary><p>'+esc(t(q.b))+'</p></details>'+
    uiStack(uiBtn(t(q.yes),'sayYes()','primary',' id="sy_vyes"'),uiBtn(t('say.askNo'),'closeSheet()','ghost'))+'</div>');
}
function sayYes(){const a=SAYASK;SAYASK=null;if(!a)return;SAYUP=aiFeatSet(a.k,true);closeSheet();a.go()}

/* ---------- listening ---------- */
/* What has to be true before anything is sent; the reason it is not, in words. */
const sayStop1=()=>!signedIn()?t('say.errSign'):aiAllOff()?t('say.aiConsent'):navigator.onLine===false?t('say.errNet'):'';
function sayListen(){
  const s=sayEdit(), back=s.img&&!s.ph?'note':'';
  sayHush();s.err='';
  document.querySelectorAll('#sy_t,#sy_n').forEach(function(f){f.blur()});
  const no=sayStop1(); if(no){s.err=no;s.on=back;sayPaint();return}
  /* speech into words belongs to Pro and Max (Ivan, 29 Dec: «розпізнання по фото чи розпізнання по голосу… входить в Pro
     та Max»); typing stays open to everybody */
  if(proShut('voice')){s.on=back;sayPaint();proOpen('voice');return}
  if(!aiFeatOn('voice')){s.on=back;sayPaint();sayAsk('voice',sayListen);return}
  const me=SAYR={lang:sayLang(),back:back,note:!!s.img}, mine=function(fn){return function(a,b){if(SAYR===me)fn(a,b)}};
  s.on='wait';sayPaint();
  micStart({
    live:mine(function(){s.on='hear';sayPaint();if(!me.note)sayTipRun()}),
    level:mine(function(v,on){micLevel(v);if(on)sayTipHold()}),
    done:mine(function(rec){if(rec)saySend(me,rec);else sayEnd(t('say.errQuiet'))}),
    fail:mine(function(k){sayEnd(t(k))})
  });
}
async function saySend(me,rec){
  const s=sayEdit();
  s.on='work';sayTipStop();sayPaint();
  if(SAYUP){await SAYUP;SAYUP=null}
  const r=await voiceSend(rec,me.lang);
  if(SAYR!==me)return;
  sayTold(r,'voice');
  if(r.off){sayEnd(voiceWhy(r));return}
  if(!r.text){sayEnd(t('say.errQuiet'));return}
  const said=r.text.replace(/[.\s]+$/,'');
  if(me.note){s.note=((s.note?s.note.replace(/[,.\s]+$/,'')+', ':'')+said).slice(0,200);sayEnd('');return}
  const base=s.t.trim().replace(/[,.\s]+$/,'');
  s.v=true;sayText((base?base+', ':'')+said);
  sayGather(me);
}
/* The words are there: they are shown, then become foods. What the phone could not settle is asked of Claude, where the
   person allowed that; one arrival either way, so nothing changes under the eyes afterwards. */
async function sayGather(me){
  const s=sayEdit(), calm=sayCalm();
  s.on='pick';sayPaint();
  const seen=new Promise(function(z){setTimeout(z,calm?0:750)});
  await foodMoreLoad();
  const r=await sayAiLines(me,false,'auto');await seen;
  if(SAYR!==me)return;
  const w=$('.sywords'), from=w&&!calm?w.getBoundingClientRect():null;
  /* a food left unknown because AI did not answer: the reason is said, not only "Not found" */
  s.fresh=true;sayEnd(r&&r.off&&sayRows(s).some(function(l){return l.state==='none'})?sayWhy(r):'');sayFly(from);
}
const sayCalm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
/* The sentence goes from the middle of the screen to its place over the list. */
function sayFly(from){
  const f=$('#sy_t'); if(!from||!f||!f.animate)return;
  const to=f.getBoundingClientRect();
  f.animate([{transform:'translateY('+Math.round(from.top-to.top)+'px) scale(1.16)',transformOrigin:'50% 0',opacity:.9},{transform:'none',transformOrigin:'50% 0',opacity:1}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
}
/* The end of listening: the words came, or why they did not. */
function sayEnd(err){
  const s=sayEdit(), back=SAYR&&SAYR.back||'';
  sayHush();
  s.on=back;s.err=err;haptic(err?'bad':'ok');
  sayKeep();sayPaint();
}
/* Nothing is waited for any more: the microphone and the camera off, an answer on its way not taken. */
function sayHush(){SAYR=null;SAYQON=false;micStop();sayTipStop();if(CAM.owner==='meal')camClose();if(SAY&&SAY.was){SAY.ph=SAY.was;SAY.was=null;SAY.miss=SAY.note.trim()}if(SAY)SAY.on=SAY.img&&!SAY.ph?'note':''}
function sayStop(){if(MIC&&SAYR&&sayEdit().on==='hear')micEnd();else{sayHush();sayPaint()}}
/* The phone locked: the microphone goes off, words already on their way still arrive. */
if(typeof document!=='undefined'&&document.addEventListener)
  document.addEventListener('visibilitychange',function(){if(document.hidden&&SAY&&sayHere()){const was=!!MIC;if(was)sayHush();sayKeep();if(was)sayPaint()}});

/* ---------- the photo ---------- */
const SAY_PX=1024;
/* A new photo starts from nothing. */
function sayFresh(){const s=sayEdit();s.hand=false;sayHush();s.err='';s.img='';s.ph=null;s.menu=null;s.note='';s.t='';s.ed={};s.R=null}
function sayCam(){
  const s=sayEdit();
  sayFresh();
  document.querySelectorAll('#sy_t,#sy_n').forEach(function(f){f.blur()});
  s.on='cam';sayPaint();sayCamOn();
}
function sayCamOn(){
  const no=function(){const v=$('#sy_vid');if(v)v.closest('.sycam').classList.add('none')};
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){no();return}
  camOpen('meal',{facingMode:'environment',width:{ideal:1920},height:{ideal:1440}}).then(function(st){const v=$('#sy_vid');if(st&&v)camShow(v,st);else if(st)camClose()}).catch(no);
}
/* Drawn again as a new, smaller JPEG: what a camera writes into the file (place, time, model) does not come along. */
function sayDraw(src,w,h){
  const k=Math.min(1,SAY_PX/Math.max(w,h)), c=document.createElement('canvas');
  c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.82);
}
function sayShot(){
  const v=$('#sy_vid'); if(!v||!v.videoWidth)return;
  const img=sayDraw(v,v.videoWidth,v.videoHeight);haptic('ok');camClose();sayTaken(img);
}
function sayFile(input){
  const f=input.files&&input.files[0]; if(!f)return;
  const url=URL.createObjectURL(f), i=new Image();
  i.onload=function(){const d=sayDraw(i,i.naturalWidth,i.naturalHeight);URL.revokeObjectURL(url);camClose();sayTaken(d)};
  i.onerror=function(){URL.revokeObjectURL(url);const s=sayEdit();camClose();s.on='';s.err=t('say.errPhoto');sayPaint()};
  i.src=url;
}
function sayTaken(img){const s=sayEdit();s.img=img;s.ph=null;s.st=false;s.on='note';sayPaint()}
function sayNoted(el){const s=sayEdit(), was=sayNewNote(s);s.note=el.value.slice(0,200);const again=$('#sy_retry');if(again)again.hidden=!sayMissed(s);if(sayNewNote(s)!==was)sayFoot()}
function sayAgain(){const s=sayEdit(),n=s.note;sayCam();s.note=n}
async function sayLook(strong){
  const s=sayEdit(); if(!s.img)return;
  const f=$('#sy_n'); if(f)f.blur();
  s.err='';
  const no=sayStop1(); if(no){s.err=no;s.miss=s.note.trim();sayPaint();return}
  if(proShut('meal')){proOpen('meal');return}
  if(!aiFeatOn('meal')){sayAsk('meal',function(){sayLook()});return}
  const me=SAYR={}, note=s.note.trim(), body=Object.assign({image:s.img,lang:sayLang()},note?{note:note}:{});
  s.was=s.ph;s.ph=null;                              // the list there was comes back if the new look fails
  s.on='scan';sayPaint();
  if(SAYUP){await SAYUP;SAYUP=null}
  const more=foodMoreLoad(), x=strong?await sayOnce(body):await sayBest(body,s.st||guessAhead(note),function(){return SAYR===me});
  await more;
  if(SAYR===me&&!x.r.off)await sayShops(x.r.foods);
  if(SAYR!==me)return;
  const r=x.r, st=x.st;
  if(s.was){const was=s.was;s.was=null;if(r.off||!r.foods.length){SAYR=null;s.ph=was;s.miss=note;s.on='';s.err=r.off?sayWhy(r):t('say.noFood');haptic('bad');sayPaint();return}}
  if(!r.off&&(r.menu||[]).length){SAYR=null;s.menu=r.menu;s.on='menu';haptic('ok');sayPaint();scrollTo(0,0);return}
  if(r.off||!r.foods.length){SAYR=null;s.on='note';s.err=r.off?sayWhy(r):t('say.noFood');haptic('bad');sayPaint();return}
  const box=$('.syph'), from=box&&!sayCalm()?box.getBoundingClientRect():null;
  s.ph=r.foods;s.st=st;s.was=null;s.seen=note;s.ed={};s.R=null;s.fresh=true;SAYR=null;s.on='';haptic('ok');sayKeep();sayPaint();
  sayPhotoFly(from,s.img);
}
/* A dish of a photographed menu (Ivan, 30 Dec: «Чи може воно розбирати і такі фото і страви з інгредієнтами?»): its name and
   what the menu says is in it are words now, read as any sentence is. The photo is not needed any more. */
function sayDish(i){
  const s=sayEdit(), m=(s.menu||[])[i]; if(!m)return;
  s.menu=null;s.img='';s.note='';s.on='';s.ed={};s.ai=null;
  sayText(m.name+(m.what?': '+m.what:''));sayKeep();sayAiNow('dish');
}
/* The photo closes to its place over the list: a copy laid over it is cut down to the new size and fades into it. */
function sayPhotoFly(from,img){
  const b=$('.syph'); if(!from||!b||!b.animate)return;
  const to=b.getBoundingClientRect(), c=document.createElement('div'), d=(from.height-to.height)/2;
  c.className='syph syfly';c.innerHTML='<img alt="" src="'+img+'">';c.style.cssText='left:'+from.left+'px;top:'+from.top+'px;width:'+from.width+'px;height:'+from.height+'px';
  document.body.appendChild(c);
  const a=c.animate([{transform:'none',clipPath:'inset(0 round 24px)',opacity:1},{transform:'translateY('+(to.top-from.top-d)+'px)',clipPath:'inset('+d+'px 0 round 24px)',opacity:1,offset:.75},{transform:'translateY('+(to.top-from.top-d)+'px)',clipPath:'inset('+d+'px 0 round 24px)',opacity:0}],{duration:560,easing:'cubic-bezier(.22,1,.36,1)'});
  a.onfinish=a.oncancel=function(){c.remove()};
}

/* ---------- Claude, for a photo and for what the phone cannot settle ---------- */
/* The yes given here never reached the account (no signal at that moment): it is sent now, so the next try goes through. */
function sayTold(r,k){if(r&&r.off&&r.reason==='consent'&&!aiAllOff()&&aiFeatOn(k))SAYUP=aiFeatPush(k)}
async function sayMeal(body){
  try{const r=await api('ai/meal',{method:'POST',body:body});sayTold(r,'meal');return r&&(r.off||Array.isArray(r.foods))?r:{off:true,reason:'down'}}
  catch(e){return{off:true,reason:/^(offline|unreachable|timeout)$/.test(e&&e.code)?'net':'down'}}
}
/* The best answer in the least time: a simple food from the cheaper model at once; anything hard from the stronger one, asked
   straight away where that is known beforehand (ahead). The list comes once and is not changed under the eyes. When the
   stronger one does not answer (its day's allowance, a bad minute), the cheaper one's full answer is taken. -> {r, st} */
const sayOnce=async body=>{const r=await sayMeal(Object.assign({strong:true},body));return{r:r,st:r.by!=='light'}};
async function sayBest(body,ahead,here){
  let r=null;
  if(!ahead){r=await sayMeal(Object.assign({quick:true},body));if(!here()||!guessHard(r))return{r:r,st:false}}
  const b=await sayMeal(Object.assign({strong:true},body));
  if(!here()||!b.off&&(b.foods.length||(b.menu||[]).length))return{r:b,st:b.by!=='light'};
  if(r&&!r.off&&r.foods.length)return{r:r,st:false};
  if(b.off&&/^(limit|down|shape)$/.test(b.reason)&&(!r||r.hard)){const c=await sayMeal(body);if(!c.off)return{r:c,st:false}}
  return{r:b,st:!b.off};
}
const sayWhy=r=>r.reason==='limit'?aiLimitText(r):t(r.reason==='plan'?'pro.whyVoice':r.reason==='net'?'say.errNet':r.reason==='consent'?(aiAllOff()?'say.aiConsent':'say.errAsk'):r.reason==='age'?'say.errAge':'say.aiDown');
/* The lines of the sentence that are not settled: not found, more than one food, or no amount said. */
const sayLoose=()=>{const R=sayRows(sayEdit());return R.filter(function(l){return!l.mine&&!l.ai&&(l.state!=='ok'||l.guess&&!l.last||sayListed(R))}).slice(0,12)};
/* A dish and what is in it ("beef wok: beef 100 g, noodles 150 g"): one dish, not the dish and its ingredients beside it. */
const sayListed=R=>R.length>1&&(GUESS_LIST.test(sayEdit().t)||R.some(function(l){return l.state==='ok'&&isDish(l.o.x)}));
const sayAiMay=()=>signedIn()&&!aiAllOff()&&!proShut('meal')&&navigator.onLine!==false;
const sayFlat=s=>String(s.t||'').trim().replace(/\s+/g,' ');
/* Anything not settled, and the whole sentence goes, not its pieces. Ivan, 29 Dec: «якщо людина скаже там велике речення
   і дуже багато слів, які не зв'язні, не відповідають їжі, воно повинно із того всього наговореного виділити тільки їжу».
   Read whole, the talk around the food falls away, a word the recogniser misheard is read by its sense, and a dish
   described by its parts comes back as its parts. The phone still reads each food Claude found, by its own words. */
/* how: '' while typing, 'auto' for words that are finished (said, sent from the search, asked by hand), 'dish' for one
   dish of a menu, 'strong' for the stronger model and no other. Finished words that prove a hard case are read once more by it, as a photo is (guessHard); while typing they
   are not, or every pause would. */
async function sayAiLines(me,force,how){
  const strong=how==='strong';
  const s=sayEdit(), text=sayFlat(s);
  if(!text||s.ph||!strong&&s.ai&&s.ai.t===text||!force&&!sayLoose().length||!sayAiMay()||!aiFeatOn('meal'))return null;
  if(SAYUP){await SAYUP;SAYUP=null}
  const body={text:text.slice(0,400),lang:sayLang()}, x=strong?await sayOnce(body):
    how?await sayBest(body,how==='dish'||guessAhead('',text),function(){return!me||SAYR===me}):{r:await sayMeal(body),st:false}, r=x.r, st=x.st;
  if(me&&SAYR!==me||r.off)return r;
  await sayShops(r.foods);
  if(me&&SAYR!==me)return r;
  if(sayFlat(s)!==text)return null;                 // typed over while it was away
  if(document.activeElement!==$('#sy_t'))s.hand=false;   /* never under the finger that is typing it */
  s.ai={t:text,st:st,f:r.foods.filter(function(f){return f&&typeof f.w==='string'})};s.R=null;
  sayKeep();return r;
}
/* Typed: a moment after the typing stops, the same reading, with nothing on the screen changing until it arrives, and the
   field and its keyboard never touched: a dish described in words is split into its foods (Ivan, 29 Dec, by voice). */
let SAYQ=0, SAYQON=false;
/* From the last letter until AI has answered: "looking" stands where the sum will, not "0 kcal". */
const sayWaits=()=>SAYQON&&sayAiMay()&&aiFeatOn('meal')&&!sayEdit().ph&&sayLoose().length>0;
function sayAiSoon(){
  clearTimeout(SAYQ);SAYQON=true;
  SAYQ=setTimeout(async function(){
    const s=sayEdit(); if(!sayHere()||s.on||SAYR||s.ph||s.img){SAYQON=false;return}
    const me=SAYR={quiet:1}, r=await sayAiLines(me);
    if(SAYR!==me)return; SAYR=null;SAYQON=false;
    if(r&&!r.off&&sayHere()){s.fresh=true;sayPaint()}else if(sayHere())sayFoot()
  },SAY_QUIET_MS);
}
/* What Claude said of one food, in the shape domain/food-guess.js reads. */
const sayMeant=f=>({n:f.names,g:f.g,s:f.sure,name:f.name,per:f.per,parts:f.parts,ask:f.ask,label:f.label,brand:f.brand,shop:f.shop});
/* One food Claude found in the sentence, as a line: the phone's own reading of its words where that is one food, else its
   names looked up in our base. An amount the phone read that is far from the one Claude counted ("вареники, штук десять")
   gives way to Claude's, marked as an estimate. */
function sayFromAi(f,L){
  const all=sayRead(f.w,[L]).lines, R=all.filter(function(x){return x.state==='ok'}), one=R.length===1&&(!f.per||all.length===1)?R[0]:null;
  const l=one?Object.assign({},one):{state:'none',alts:[]};
  if(one&&!one.guess&&(sayG(one)>f.g*2||sayG(one)<f.g/2))l.guess=true;
  return Object.assign(l,{said:f.w,whole:sayMeant(f)});
}
/* By hand, from the list: the button under an unknown word. */
async function sayAiNow(how){
  const s=sayEdit(), no=sayStop1(); if(no){toast(no);return}
  if(proShut('meal')){proOpen('meal');return}
  if(!aiFeatOn('meal')){sayAsk('meal',function(){sayAiNow(how)});return}
  const me=SAYR={}; s.on='pick';sayPaint();
  const r=await sayAiLines(me,true,how||'auto'); if(SAYR!==me)return;
  s.fresh=true;sayEnd(r&&r.off?sayWhy(r):'');
}
/* «Вона може натиснути кнопку типу "заюзати потужнішу модель"» (Ivan, 30 Dec): the same photo or words read once more by the
   stronger model. What was there stays if it does not answer. */
const sayMayStrong=(s,L)=>!s.on&&sayAiMay()&&L.some(function(l){return l.ai||l.state==='none'})&&(s.ph?!!s.img&&!s.st:!!s.ai&&!s.ai.st);
async function sayStrong(){
  const s=sayEdit(), no=sayStop1(); if(no){toast(no);return}
  if(s.ph){sayLook(true);return}
  const me=SAYR={}; s.on='pick';sayPaint();
  const r=await sayAiLines(me,true,'strong'); if(SAYR!==me)return;
  if(r&&!r.off)s.ed={};
  s.R=null;s.fresh=true;sayEnd(r&&r.off?sayWhy(r):'');
}
/* The foods of our own base that the model's names mean, the likeliest first. */
function sayNames(n){
  const seen={}, out=[];
  n.forEach(function(x,i){sayNamed(x).slice(0,n.length>1?1:3).forEach(function(b){const it=seen[b]?null:basicItem('b:'+b);if(it){seen[b]=1;out.push({o:it,i:i})}})});
  return out;
}
/* Grams, as they were estimated. For words, the food's own units where they come out whole ("2 pcs"). */
function sayGrams(l,g){
  const o=l.o, n=o.unit&&!l.photo?Math.round(g/o.ug):0;
  if(n>=1&&!/^(мл|ml)$/.test(o.unit)&&Math.abs(n*o.ug-g)/g<.05)return Object.assign(l,{q:n,guess:true}); /* cyr-ok a stored unit name */
  return Object.assign(l,{o:Object.assign({},o,{unit:null,ug:1,step:10}),q:g,guess:true});
}
/* A food worked out by domain/food-guess.js, on its line. null: the line stays with what the phone read, or is a choice. */
function sayGuess(l,a){
  const listed=!!a.partG||!!a.asked||(a.parts||[]).some(function(p){return p.own}), own=l.state==='ok'&&!l.o.b&&!l.o.d;
  if(!listed&&l.state==='ok'&&(own||guessNear(l.o.x.per,guessPer(a.per))))return null;
  if(!a.parts&&a.s<GUESS_HARD.sure&&a.n.length>1&&sayNames(a.n).length>1)return null;
  const r=guessFood(a); if(!r)return null;
  if(r.base)return Object.assign(sayGrams(sayChoose(l,basicItem('b:'+r.base)),a.g),{ai:true});
  return Object.assign({},l,{state:'ok',o:{k:'f:'+foodKey(r.food),x:r.food,unit:null,ug:1,q0:r.g,step:r.g<100?10:50},q:Math.round(r.g),guess:true,last:false,near:false,alts:[],ai:true,est:true,parts:r.parts,src:a});
}
/* Foods with a brand are looked up in the shops' list, before the list is shown and for SAY_SHOP_MS at most; what is found has
   the figures of the pack. Only the brand and the name go there, as a typed search does. */
const SAY_SHOP_MS=2500;
async function sayShops(F){
  await Promise.all((F||[]).filter(function(f){return f.brand&&f.per&&!f.label&&!f.shop}).slice(0,3).map(function(f){
    const q=f.name.toLowerCase().indexOf(f.brand.toLowerCase())>=0?f.name:f.brand+' '+f.name;
    return new Promise(function(z){
      setTimeout(z,SAY_SHOP_MS);
      foodOnline(q,function(list){const x=guessShop(list,sayMeant(f));if(x)f.shop=foodCore(x);z()});
    });
  }));
}
/* What the model said about a line, put on it. Sure of one food: it is that. Not sure: two or three to choose from. */
function sayAiOn(l,a){
  if(a.shop&&!a.asked)return Object.assign(sayGrams(sayChoose(l,sayItem(a.shop)),a.g),{ai:true,est:false,shop:true});
  const w=a.per?sayGuess(l,a):null; if(w)return w;
  const c=sayNames(a.n), alts=c.map(function(x){return x.o});
  let o=l;
  if(l.state!=='ok'){
    if(!alts.length)return Object.assign(l,{ai:true});
    if(a.s>=GUESS_HARD.sure&&c[0].i===0)o=sayChoose(l,alts[0]);else return Object.assign(l,{state:'ask',alts:alts.slice(0,3),ai:true,g:a.g});
    o.alts=alts;
  }
  if(o.guess||l.state!=='ok')o=sayGrams(o,a.g);
  return Object.assign(o,{ai:true});
}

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
  return'<div class="sytip"><span class="vh" role="status">'+esc(t('say.tryT')+': '+SAYTIP.first)+'</span><span class="sytt" aria-hidden="true">'+icon('bulb',20)+esc(t('say.tryT'))+'</span>'+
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
  s.ed={};s.w=null;s.v=false;s.err='';s.ph=null;s.img='';s.on='';sayText(p);sayKeep();
}
/* After a sentence, one thing that would make the next one better, about this very list; nothing when all is clear. */
function sayHint(s,L){
  if(sayFar(s))return t('say.far');
  if(!s.v||s.on)return'';
  if(L.some(function(l){return l.state==='none'}))return t('say.tipName');
  if(!L.some(function(l){return l.ai})&&sayTipsOn()&&L.some(function(l){return l.state==='ok'&&l.guess&&!l.last}))return t('say.tipAmt');
  return'';
}

/* ---------- the words and what they are ---------- */
function sayText(v){
  const s=sayEdit(), f=$('#sy_t'); s.t=String(v).slice(0,400);
  if(f&&f.value!==s.t){f.value=s.t;f.scrollTop=f.scrollHeight}
  s.R=null;sayPaint();
}
function sayTyped(el){
  if(!$('#sy_top').classList.contains('short'))sayEdit().hand=true;
  const s=sayEdit(); if(SAYR){sayHush();sayPaint()}
  s.t=el.value.slice(0,400);s.R=null;s.err='';if(!s.t.trim())s.v=false;
  clearTimeout(SAYT);SAYT=setTimeout(function(){sayKeep();if(sayHere())sayPaint()},250);
  sayAiSoon();
}
function sayClear(){const s=sayEdit();s.left=false;s.hand=false;sayHush();clearTimeout(SAYQ);s.t='';s.ed={};s.w=null;s.v=false;s.ph=null;s.ai=null;s.note='';s.img='';s.on='';s.R=null;s.err='';const f=$('#sy_t');if(f)f.value='';sayKeep();sayPaint();sayField()}
/* The lines as they stand: read from the words, then what the person changed. */
function sayRows(s){
  if(!s.R){
    const L=sayLang();
    s.R=s.ph?{when:{},lines:s.ph.map(function(f){return{said:f.names[0],state:'none',alts:[],photo:f}})}:
      s.ai&&s.ai.t===sayFlat(s)?{when:sayRead(s.t,[L]).when,lines:s.ai.f.map(function(f){const i=s.t.toLowerCase().indexOf(f.w.toLowerCase());return Object.assign(sayFromAi(f,L),{from:i<0?null:i})})}:
      s.t.trim()?sayRead(s.t,[L]):{when:{},lines:[]};
  }
  const seen={};
  return s.R.lines.slice(0,SAY_LINES).map(function(l){
    const n=seen[l.said]=(seen[l.said]||0)+1, k=l.said+(n>1?'#'+n:''), e=s.ed[k], a0=l.photo?sayMeant(l.photo):e&&e.ai||l.whole, a1=a0&&e&&e.qa?guessAnswer(a0,e.qa):a0, a=a1&&e&&e.partG?Object.assign({},a1,{partG:e.partG}):a1;
    let o=Object.assign({},l,{k:k});
    if(e&&e.off)return null;
    if(a)o=Object.assign(sayAiOn(o,a),{k:k});
    if(a&&a.per&&o.state==='ok'&&!(e&&e.f)){const q=o.shop?[]:guessAsks(a0), u=e&&e.g?null:guessUsual(a0,sayMine());
      if(u&&!(e&&e.qa)&&(+u.g!==sayG(o)||u.per.kcal!==o.o.x.per.kcal))o.usual=u;
      if(q.length)Object.assign(o,{asks:q,qa:e&&e.qa||{},a0:a0})}
    if(e&&e.f){const it=sayBack(e.f);if(it){o=Object.assign(sayChoose(o,it),{k:k,mine:true,est:false,parts:null});if(a&&o.guess)o=sayGrams(o,a.g)}}
    o=sayTwin(o,!!(e&&e.f));
    if(e&&o.state==='ok'&&+e.g>0)Object.assign(o,{o:Object.assign({},o.o,{unit:e.u||null,ug:+e.ug||1,step:+e.st||1}),q:+e.g/(+e.ug||1),guess:false});
    return o;
  }).filter(Boolean);
}
/* Grams were said of a food that is dry or cooked, raw or ready: as the words say, else as it was logged last; o.tw puts
   the switch under it. In a photo the food is on the plate, ready. */
function sayTwin(o,own){
  const tw=o.state==='ok'&&!o.photo&&!o.est&&!o.guess&&o.need&&/^k?g$/.test(o.need.u||'')?foodTwin(o.o.x):null; if(!tw)return o;
  const said=own?null:foodTwinSaid(o.said,/[\u0400-\u04ff]/.test(o.said)?'uk':sayLang()), b=own?null:said?tw[said]:foodTwinLast(tw);
  return Object.assign(b&&b!==o.o.x.base?Object.assign(sayChoose(o,basicItem('b:'+b)),{k:o.k}):o,{tw:tw});
}
function sayTwinSet(i,b){const l=sayRows(sayEdit())[i];if(!l||!l.tw||l.o.x.base===b)return;haptic('tap');saySet(l.k,{f:{b:b}})}
/* The switch of a food weighed dry or cooked, the same on a line here and on the food's own page. fn(base) is the tap. */
function twinHtml(tw,base,fn){
  return'<div class="syqa" role="group" aria-label="'+esc(t('food.twinQ'))+'"><span>'+esc(t('food.twinQ'))+'</span><div class="syopt">'+
    [[tw.cold,tw.kind==='dry'?'food.twinDry':'food.twinRaw'],[tw.ready,tw.kind==='dry'?'food.twinCooked':'food.twinReady']].map(function(x){
      return'<button type="button" aria-pressed="'+(x[0]===base)+'" onclick="'+fn+"'"+x[0]+"'"+')">'+esc(t(x[1]))+'</button>'}).join('')+'</div></div>';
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
/* From the sheet of a food: it stays open and shows the new sum. */
function sayStepIn(i,d){sayStep(i,d);if(SHEET)sayChange(i)}
function sayAmt(l,q,w){saySet(l.k,{g:Math.round(q*l.o.ug*10)/10,u:l.o.unit,ug:l.o.ug,st:l.o.step,w:w||null})}
/* How much of it was eaten: a dish shared, or not finished. e.w is the whole, kept so that another part is counted from it;
   an amount set in any other way is a new whole. */
const SAY_EAT=[[1,'say.eatAll'],[.75,'¾'],[.5,'½'],[.25,'¼']];
function sayEat(i,k){
  const l=sayRows(sayEdit())[i]; if(!l||l.state!=='ok')return;
  const w=(sayEdit().ed[l.k]||{}).w||sayG(l);if(!foodAmountOk(w*k))return;
  haptic('tap');sayAmt(l,w*k/l.o.ug,k<1?w:null);if(SHEET)sayChange(i);
}
function sayEatHtml(l,i){
  const w=(sayEdit().ed[l.k]||{}).w, now=w?sayG(l)/w:1;
  return'<div class="syeat" role="group" aria-label="'+esc(t('say.eat'))+'"><div class="k-chips">'+SAY_EAT.map(function(x){const on=Math.abs(now-x[0])<.01;
    return'<button type="button" class="k-chip'+(on?' on':'')+'" aria-pressed="'+on+'" onclick="sayEat('+i+','+x[0]+')">'+esc(x[0]===1?t(x[1]):x[1])+'</button>'}).join('')+'</div></div>';
}
/* One ingredient of a dish, more or less of it; at nothing it is left out. The others keep their grams. */
function sayPartStep(i,j,d){
  const s=sayEdit(), l=sayRows(s)[i]; if(!l||!l.parts)return;
  const P=sayParts(l), n=l.src.parts.length, gs=Array(n).fill(0); P.forEach(function(p){gs[p.j]=p.g});
  const st=gs[j]<10||d<0&&gs[j]===10?1:gs[j]<50||d<0&&gs[j]===50?5:10, g=Math.max(0,Math.round((gs[j]+d*st)/st)*st);
  if(!g&&P.length<2||g>FOOD_MAX_G)return;
  gs[j]=g;saySet(l.k,{partG:gs,g:null,w:null});
}
/* A question under a food answered with a tap; the sums change at once, and nothing is asked of AI again. Grams set part by
   part stay, but for the ingredient the answer is about. */
function sayAnswer(i,q,j){
  const s=sayEdit(), l=sayRows(s)[i]; if(!l||!l.asks)return;
  const qa=Object.assign({},l.qa); qa[q]=j;
  const e=s.ed[l.k]||{}, v={qa:qa};
  if(e.partG){const was=guessAnswer(l.a0,l.qa).parts||[], now=guessAnswer(l.a0,qa).parts||[];v.partG=now.length?now.map(function(p,n){return was[n]&&was[n].name===p.name&&was[n].g===p.g&&e.partG[n]!=null?e.partG[n]:p.g}):null}
  haptic('tap');saySet(l.k,v);
}
/* What was eaten the last time under this name, with its grams: one tap and it is that. */
function sayUsual(i){
  const l=sayRows(sayEdit())[i], x=l&&l.usual; if(!x)return;
  haptic('tap');saySet(l.k,{f:{x:foodCore(x)},g:+x.g,u:null,ug:1,st:10,w:null,qa:null,partG:null});
}
/* What the dish is made of, in the dish's own card (Ivan, 30 Dec, of a sheet that held it: «Не зручно. Треба краще видачу зробити»):
   open when it is the only food of the list, else a tap away; s.open what the person opened or closed, by the line. */
const sayIsOpen=l=>{const s=sayEdit(), o=(s.open||{})[l.k];return o!=null?o:sayRows(s).length===1};
function sayOpenIn(i){const s=sayEdit(), l=sayRows(s)[i];if(!l)return;const was=sayIsOpen(l);s.open=Object.assign({},s.open,{[l.k]:!was});haptic('tap');sayPaint()}
function sayInHtml(l,i){
  if(!(l.parts&&l.parts.length))return'';
  const on=sayIsOpen(l), b=function(p,d,k,ic){return'<button type="button" aria-label="'+esc(t(k,{name:p.name}))+'" onclick="sayPartStep('+i+','+p.j+','+d+')">'+icon(ic,18)+'</button>'};
  return'<div class="syin"><button type="button" class="syinb" aria-expanded="'+on+'" onclick="sayOpenIn('+i+')"><span>'+(on?esc(t('say.inside')):usr(l.parts.map(function(p){return p.name}).join(', ')))+'</span>'+icon(on?'up':'down',16)+'</button>'+
    (on?'<ul class="syparts">'+sayParts(l).map(function(p){
      return'<li><span class="sytx"><span class="sypn">'+usr(p.name)+'</span><span class="sysub num">'+esc(t('say.part',{pct:p.pct,kcal:t('food.kcalN',{n:fmtNum(Math.round(p.kcal))})}))+'</span></span>'+
        b(p,-1,'say.partLess','minus')+'<output class="num">'+esc(fmtNum(fnum(p.g))+' '+t('food.wrG'))+'</output>'+b(p,1,'say.partMore','plus')+'</li>'}).join('')+'</ul>':'')+'</div>';
}
function sayAsksHtml(l,i){
  return(l.usual?'<div class="syqa"><div class="k-chips"><button type="button" class="k-chip syusual" onclick="sayUsual('+i+')">'+icon('clock',16)+'<span>'+usr(t('say.usualIs',{name:l.usual.name,n:fmtNum(fnum(l.usual.g))}))+'</span></button></div></div>':'')+(l.asks||[]).map(function(q){
    const on=l.qa[q.i]!=null?l.qa[q.i]:q.on;
    return'<div class="syqa" role="group" aria-label="'+usr(q.q)+'"><span>'+usr(q.q)+'</span><div class="syopt">'+q.opts.map(function(o,j){
      return'<button type="button" aria-pressed="'+(j===on)+'" onclick="sayAnswer('+i+','+q.i+','+j+')">'+usr(o.t)+'</button>'}).join('')+'</div></div>'}).join('');
}
/* The ingredients at the amount the line stands at. */
function sayParts(l){const w=l.parts.reduce(function(a,p){return a+p.g},0), k=sayG(l)/w;return l.parts.map(function(p){return Object.assign({},p,{g:Math.round(p.g*k*10)/10,kcal:p.kcal*k,pct:Math.round(p.g/w*100)})})}
/* Typed on the pad: only the sums change, the field under the finger stays. */
function sayPad(i,v){
  const s=sayEdit(), l=sayRows(s)[i], n=decNum(v); if(!l||!(n>0))return;
  const q=l.o.d?n/l.o.ug:n; if(!foodAmountOk(q*l.o.ug))return;
  s.ed[l.k]=Object.assign({},s.ed[l.k],{g:Math.round(q*l.o.ug*10)/10,u:l.o.unit,ug:l.o.ug,st:l.o.step,w:null});
  sayKeep();
  const r=$('#sy_r'+i), n2=sayRows(s)[i]; if(r){r.querySelector('.sysub').innerHTML=tr(saySub(n2));r.querySelector('.syamt').classList.remove('est')}
  sayFoot();
}
function sayPick(i,j){const l=sayRows(sayEdit())[i], o=l&&sayLike(l)[j];closeSheet();if(o)saySet(l.k,{f:sayFood(o),g:null})}
function sayOff(i){const l=sayRows(sayEdit())[i];closeSheet();if(l)saySet(l.k,{off:true})}
/* Another food for a line, from the search as it is; the amount said stays. The line rides on the stack, so it is
   still known after iOS has stopped the app. */
function saySearch(i){
  const l=sayRows(sayEdit())[i]; if(!l)return;
  closeSheet();SEARCHQ.food=l.photo||l.said.length>40?'':l.said;FRECO=null;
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

/* ---------- which meal ---------- */
/* A day the diary's strip does not reach (DAYSTRIP back, DAYAHEAD on): said so, and the open day stays. */
const sayFar=s=>{const w=s.R&&s.R.when||{};return(w.list||[w]).some(function(x){return x.day!=null&&(x.day>DAYAHEAD||x.day<1-DAYSTRIP)})};
/* The days and meals of one sentence ("tomorrow for breakfast porridge, for lunch rice"): [{w, L: its lines}], in the order
   said. A meal chosen by hand is one for all of them. */
function sayGroups(s,L){
  const W=s.R&&s.R.when||{}, out=[]; let last=W;
  L.forEach(function(l){
    const w=!W.list||s.w?W:l.from==null?last:sayWhenAt(W,l.from), g=out[out.length-1];last=w;
    if(g&&g.w===w)g.L.push(l);else out.push({w:w,L:[l]});
  });
  return out;
}
function sayWhere(s,one){
  const w=one||s.R&&s.R.when||{}, d=w.day!=null&&!sayFar(s)?addDays(today(),w.day):foodDay(), now=d===today()?minsNow():null;
  const ms=dayMeals(d).filter(function(m){return!m.none}), of=function(id){return ms.find(function(m){return m.id===id})};
  let m=null, at=null;
  if(s.w&&s.w.d===d&&!(one&&one!==s.R.when)){if(s.w.now)at=now;else{m=of(s.w.mid)||null;at=m?pfMealT(m):null}}
  else{
    if(w.meal)m=of(w.meal)||ms.find(function(x){return x.id.indexOf(w.meal)===0})||null;
    if(w.t!=null)at=sayClock(w,now);
    else if(m)at=pfMealT(m);
    else if(d===foodDay()){m=FMEAL?of(FMEAL):null;at=pickTime()}
  }
  const time=at==null?minsNow():at, id=m?m.id:mealOfEntry({t:time},ms), shown=m||of(id);
  return{d:d,t:time,mid:m?m.id:null,ms:ms,meal:shown?mealName(shown):'',on:m?m.id:null};
}
const sayDay=d=>d===today()?t('say.today'):d===addDays(today(),-1)?t('say.yesterday'):d===addDays(today(),1)?t('say.tomorrow'):fmtDate(d,{day:'numeric',month:'long'});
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
  const all=sayRows(s), list=all.filter(function(l){return l.state==='ok'}), G=sayGroups(s,list), wh=G.map(function(g){return sayWhere(s,g.w)}), w=wh[0]; if(!list.length)return;
  const ids=[], keep={t:s.t,ed:s.ed,w:s.w,v:s.v,ph:s.ph,ai:s.ai,st:s.st,note:s.note,img:s.img}; let tip=null;
  G.forEach(function(g,i){const w=wh[i];g.L.forEach(function(l){
    LASTADD=null;
    tip=logFood(Object.assign(foodCore(l.o.x),{name:bzName(l.o),date:w.d,t:w.t,g:Math.round(sayG(l)*10)/10,qty:l.o.unit?l.q:null,unit:l.o.unit,mid:w.mid}))||tip;
    if(LASTADD)ids.push(LASTADD.id);
  })});
  if(s.v&&sayTipsOn())viewSet('say.used',viewOf('say.used',0)+1);
  formDraftDrop('say');SAY=null;
  while(NAV.length&&/^(say|search)$/.test(NAV[NAV.length-1].screen))NAV.pop();
  render();
  if(tip){junkSheet(tip);return}
  /* on another day than the open one the list shows nothing new: the words say where it went */
  const oth=wh.filter(function(x){return x.d!==foodDay()});
  toast(oth.length?t('say.addedTo',{when:oth.length>1?[...new Set(oth.map(function(x){return sayDay(x.d)}))].join(', '):(oth[0].meal?oth[0].meal+', ':'')+sayDay(oth[0].d)}):t('food.bzAdded',{n:ids.length}),{sub:list.map(function(l){return bzName(l.o)}).join(', '),kind:'ok',
    /* back as it was a moment ago: the diary without them, the sentence still here to be put right */
    action:{label:t('train.undo'),fn:function(){SAY=Object.assign({on:'',err:'',R:null},keep);sayKeep();SAY=null;bzUndo(ids)}}});
}

/* ---------- the screen ---------- */
const sayKcal=l=>t('food.kcalN',{n:fmtNum(Math.round(l.o.x.per.kcal*sayG(l)/100))});
/* What was heard, where the food was found by its sound and not by its name. */
const sayNear=l=>l.near&&!l.mine?t(sayEdit().v?'say.heard':'say.wrote',{text:l.said}):'';
/* Under the name: the calories, then where a guess came from. */
function saySub(l){
  const w=l.guess||l.est?t(l.ai?'say.byAi':l.last?'say.last':'say.usual'):'', n=sayNear(l);
  return'<b class="num">'+esc(sayKcal(l))+'</b>'+(w?'<span>'+esc(w)+'</span>':'')+(n?'<span>'+esc(n)+'</span>':'');
}
const sayUnitTxt=l=>l.o.d?t('food.bzMl'):bzAmt(l.o,l.q).replace(/^[\d\s.,\u00a0]+(× )?/,'');
/* A food: its name opens what it could be instead, its amount is typed over on the spot. */
function sayRowHtml(l,i){
  const d=' style="--i:'+i+'"';
  if(l.state==='ok'){
    const nm=bzName(l.o);
    return'<div class="syrow" id="sy_r'+i+'" data-padrow'+d+'><button type="button" class="syn" aria-label="'+esc(t('say.change',{name:nm}))+'" onclick="sayChange('+i+')">'+
        foodPic(l.o.x,48)+'<span class="sytx"><span class="syname">'+fName(l.o.x)+'</span><span class="sysub">'+saySub(l)+'</span></span></button>'+
      '<label class="syamt num'+(l.guess?' est':'')+'">'+uiPadField({id:'sy_q'+i,value:fmtNum(fnum(l.o.d?sayG(l):l.q,1)),label:t('food.bzQty',{name:nm}),max:5,oninput:'sayPad('+i+',this.value)'})+'<span>'+esc(sayUnitTxt(l))+'</span></label>'+(l.tw?twinHtml(l.tw,l.o.x.base,'sayTwinSet('+i+','):'')+sayAsksHtml(l,i)+sayInHtml(l,i)+'</div>';
  }
  /* a photo's foods come named in English: read aloud by the name the person sees */
  const x='<button type="button" class="iconbtn plain" aria-label="'+esc(t('say.drop',{name:!l.photo?l.said:l.alts[0]?bzName(l.alts[0]):t('say.byAi')}))+'" onclick="sayOff('+i+')">'+icon('trash',20)+'</button>';
  const b=function(txt,js,pic){return'<button type="button" class="sypick" onclick="'+js+'">'+(pic||'')+'<span>'+txt+'</span></button>'};
  return'<div class="syrow syask"'+d+'><span class="syq"><span class="syname">'+esc(t(l.state==='none'?'say.noneRow':l.near?'say.whichNear':'say.which'))+'</span><span class="sysub"><span>'+(l.photo?esc(t('say.byAi')):'«'+esc(l.said)+'»')+'</span></span></span>'+x+
    '<span class="sych">'+(l.state==='ask'?l.alts.slice(0,3).map(function(o,j){return b(esc(bzName(o)),'sayPick('+i+','+j+')',foodPic(o.x,40))}).join(''):'')+
      (l.state==='none'&&!l.ai&&sayAiMay()?b(esc(t('say.ask')),'sayAiNow()','<i>'+icon('bulb',24)+'</i>'):'')+b(esc(t(l.state==='ask'?'say.other':'say.search')),'saySearch('+i+')','<i>'+icon('search',22)+'</i>')+'</span></div>';
}
/* What else a line could be: what was found for its words, or the foods of the same name. */
function sayLike(l){
  if(l.alts.length>1||l.est)return l.alts;           // a dish worked out from its ingredients has no namesakes in the list
  const w=String(l.o.x.en||'').split(/[ ,]/)[0], k=foodKey(l.o.x);
  return l.alts.concat(w?foodMatches(w,FOOD_ALL).slice(0,12).filter(function(x){return foodKey(x)!==k&&!/\braw\b/i.test(x.en)&&String(x.en).split(/[ ,]/)[0]===w}).slice(0,3).map(function(x){return basicItem('b:'+x.base)}).filter(Boolean):[]);
}
/* One food: more or less of it, what else it could be, or not at all. */
function sayChange(i){
  const l=sayRows(sayEdit())[i]; if(!l||l.state!=='ok')return;
  const cur=foodKey(l.o.x), nm=bzName(l.o), alts=sayLike(l).map(function(o,j){return foodKey(o.x)===cur?'':'<button type="button" class="sypick" onclick="sayPick('+i+','+j+')">'+foodPic(o.x,40)+'<span>'+fName(o.x)+'</span></button>'}).filter(Boolean).slice(0,2).join('');
  sheet('<div class="syone"><div class="syoh">'+foodPic(l.o.x,64)+'<span><h3>'+fName(l.o.x)+'</h3><span class="muted num">'+esc(sayKcal(l))+'</span></span></div>'+
    '<div class="systep"><button type="button" aria-label="'+esc(t('food.bzLess',{name:nm}))+'" onclick="sayStepIn('+i+',-1)">'+icon('minus',26)+'</button>'+
      '<output class="num" aria-live="polite">'+esc(bzAmt(l.o,l.q))+(l.o.unit&&!l.o.d&&!/^(мл|ml)$/.test(l.o.unit)?'<small>'+esc(fmtNum(fnum(sayG(l)))+' '+t('food.wrG'))+'</small>':'')+'</output>'+ /* cyr-ok a stored unit name */
      '<button type="button" aria-label="'+esc(t('food.bzMoreA',{name:nm}))+'" onclick="sayStepIn('+i+',1)">'+icon('plus',26)+'</button></div>'+
    '<p class="sydid">'+esc(t('say.eat'))+'</p>'+sayEatHtml(l,i)+
    '<p class="sydid">'+esc(t('say.changeT'))+'</p><div class="sych">'+alts+'<button type="button" class="sypick" onclick="saySearch('+i+')"><i>'+icon('search',22)+'</i><span>'+esc(t('say.find'))+'</span></button></div>'+
    '<div class="sybtns"><button type="button" class="k-btn sym" aria-label="'+esc(t('say.drop',{name:nm}))+'" onclick="sayOff('+i+')">'+icon('trash',22)+'</button>'+uiBtn(t('say.done'),'closeSheet()','primary')+'</div></div>');
}
const sayPh=(s,cls,over)=>'<div class="syph'+(cls?' '+cls:'')+'"><img alt="'+esc(t('say.yourPhoto'))+'" src="'+s.img+'">'+(over||'')+'</div>';
/* What stands between the field and the bar. */
/* The words under the photo, typed or said, before the foods are found and after (Ivan, 30 Dec: «під фото… опис, або записувати голосом,
   або і редагувати відповідно текст», and clarify by voice). */
function sayNoteHtml(s){
  return'<div class="synf">'+uiField({id:'sy_n',rows:2,aria:t('say.note'),place:t('say.notePh'),value:s.note,oninput:'sayNoted(this)'})+
    (micCan()?'<button type="button" class="iconbtn plain" aria-label="'+esc(t('say.noteMic'))+'" onclick="sayListen()">'+icon('mic',22)+'</button>':'')+'</div>';
}
/* The note says something the list has not been counted with yet: the one button counts again instead of adding. */
const sayUncounted=s=>!!(s.ph&&s.img&&s.note.trim()!==(s.seen||''));
/* Counting again did not come through (no signal, no answer, stopped): the list there is can be added as it stands, and one more try is a
   button under the note. s.miss: the note that was not counted. */
const sayMissed=s=>sayUncounted(s)&&s.miss===s.note.trim();
const sayNewNote=s=>sayUncounted(s)&&!sayMissed(s);
function sayListHtml(s){
  const err=s.err?'<p class="synote" role="status">'+esc(s.err)+'</p>':'';
  if(s.on==='cam')return'<div class="sycam"><div class="syct">'+esc(t('say.camTip'))+'</div><div class="sycv"><video id="sy_vid" playsinline muted autoplay></video><span>'+icon('camera',40)+esc(t('say.noCam'))+'</span></div>'+
    '<div class="sycb"><label class="syci">'+icon('image',26)+'<input type="file" aria-label="'+esc(t('say.gallery'))+'" accept="image/jpeg,image/png,image/webp,image/heic" onchange="sayFile(this)"></label>'+
    '<button type="button" class="sysh" aria-label="'+esc(t('say.shoot'))+'" onclick="sayShot()"><i></i></button><i></i></div></div>';
  if(s.on==='menu'&&s.menu)return'<h3 class="sygrp">'+esc(t('say.menuT'))+'</h3>'+uiList(s.menu.map(function(m,i){
    return uiRow({raw:true,cls:'wk-wrap',label:usr((m.no?m.no.replace(/[.)]+$/,'')+'. ':'')+m.name),sub:m.what?usr(m.what):'',chev:true,onclick:'sayDish('+i+')'})}));
  if(s.img&&(!s.ph||s.on)){
    const hear=s.on==='hear'||s.on==='wait'||s.on==='work';
    return'<div class="systage">'+sayPh(s,'big'+(s.on==='scan'?' scan':''),s.on==='scan'?'<span class="syray" aria-hidden="true"></span>':'')+err+
      '<div class="synb">'+(s.on==='scan'?'<div class="synw">'+uiWaitIn(t('say.looking'))+(s.note.trim()?'<span>'+esc('«'+s.note.trim()+'»')+'</span>':'')+'</div>':
        hear?'<div class="syhear small'+(s.on==='hear'?' on':'')+'">'+micBars()+'<span class="vh" role="status">'+esc(t(s.on==='work'?'say.working':'say.listening'))+'</span></div>':
        sayNoteHtml(s))+'</div></div>';
  }
  if(s.on)return'<div class="systage syhear'+(s.on==='hear'?' on':'')+'">'+(s.on==='pick'?'<p class="sywords">'+esc(s.t)+'</p>':'')+micBars()+
    '<div class="syunder">'+(s.on==='hear'?sayTipHtml():uiWaitIn(t(s.on==='wait'?'say.starting':s.on==='work'?'say.working':'say.picking')))+'</div></div>';
  const L=sayRows(s);
  if(!L.length)return err+(s.t.trim()?'<p class="sm muted">'+esc(t('say.nothing'))+'</p>':'')+
    '<div class="sytwo">'+[['mic','say.speak','sayListen()'],['camera','say.photo','sayCam()']].filter(function(x){return x[0]!=='mic'||micCan()}).map(function(x){return'<button type="button" onclick="'+x[2]+'">'+icon(x[0],34)+'<span>'+esc(t(x[1]))+'</span></button>'}).join('')+'</div>';
  const sum=saySum(L), fresh=s.fresh&&!sayCalm();s.fresh=false;
  const tip=sayHint(s,L), ai=L.some(function(l){return l.ai&&l.state==='ok'&&l.guess});
  return err+(s.ph&&s.img?sayPh(s,'','')+sayNoteHtml(s)+(sayMissed(s)?uiBtn(t('say.recount'),'sayLook()','ghost',' id="sy_retry"'):''):'')+
    '<div class="syfound'+(fresh?' in':'')+'">'+
    '<div class="sytot" id="sy_tot" role="status">'+sayTotHtml(sum)+'</div>'+
    sayGroups(s,L).map(function(g,i,G){const w=G.length>1?sayWhere(s,g.w):null;
      return(w?'<h3 class="sygrp">'+esc(w.meal)+'<span>'+esc(sayDay(w.d))+'</span></h3>':'')+'<div class="sylist">'+g.L.map(function(l){return sayRowHtml(l,L.indexOf(l))}).join('')+'</div>'}).join('')+
    (ai||tip?'<p class="syhint">'+icon('bulb',18)+'<span>'+esc(ai&&!sayFar(s)?t(L.some(function(l){return l.est&&l.parts&&l.parts.length})?'say.aiNoteK':'say.aiNote'):tip)+'</span></p>':'')+
    (sayMayStrong(s,L)?uiBtn(t('say.strong'),'sayStrong()','ghost',' id="sy_strong"'):'')+'</div>';
}
function saySum(L){
  const ok=L.filter(function(l){return l.state==='ok'}), g=function(k){return fmtNum(Math.round(ok.reduce(function(a,l){return a+(macroKnown(l.o.x.per[k])?l.o.x.per[k]:0)*sayG(l)/100},0)))};
  return{n:ok.length,kcal:g('kcal'),p:g('p'),f:g('f'),c:g('c')};
}
function sayTotHtml(m){
  if(!m.n&&sayWaits())return uiWaitIn(t('say.picking'));
  return'<span class="sykc num"><b>'+esc(m.kcal)+'</b> '+esc(t('say.kcal'))+'</span><span class="symc num">'+[['p','say.macP'],['f','say.macF'],['c','say.macC']].map(function(k){return'<span><b>'+esc(m[k[0]])+'</b>'+esc(t(k[1]))+'</span>'}).join('')+'</span>';
}
function sayBarHtml(s){
  if(s.on==='cam')return'';
  if(s.on==='hear')return uiBtn(t('say.stop'),'sayStop()','primary');
  if(s.on==='menu')return uiBtn(t('say.again'),'sayAgain()','ghost');
  if(s.on&&s.on!=='note')return uiBtn(t('say.cancel'),'sayStop()','ghost');
  if(s.on==='note')return'<div class="sybtns"><button type="button" class="k-btn sym" aria-label="'+esc(t('say.again'))+'" onclick="sayAgain()">'+icon('camera',22)+'</button><button type="button" class="k-btn primary" id="sy_look" onclick="sayLook()">'+esc(t('say.find2'))+(proMarked('meal')?' '+uiPro({in:true}):'')+'</button></div>';
  const L=sayRows(s), m=saySum(L); if(!m.n)return sayNewNote(s)?uiBtn(t('say.recount'),'sayLook()','primary',' id="sy_look"'):'';
  const G=sayGroups(s,L), w=sayWhere(s,G[0].w), many=G.length>1, days=[...new Set(G.map(function(g){return sayDay(sayWhere(s,g.w).d)}))];
  if(many){w.meal=t('say.meals',{n:G.length});w.sub=days.join(', ')}else w.sub=w.d===today()?hmOf(w.t):sayDay(w.d);
  return'<div class="sybtns"><button type="button" class="sywhen" aria-label="'+esc(t('say.when',{when:many?w.meal+', '+w.sub:w.meal+', '+sayDay(w.d)+', '+hmOf(w.t)}))+'" onclick="sayWhenSheet()">'+
      '<b>'+esc(w.meal)+icon('down',14)+'</b><span>'+esc(w.sub)+'</span></button>'+
      (micCan()&&!s.ph?'<button type="button" class="k-btn sym" aria-label="'+esc(t('say.more'))+'" onclick="sayListen()">'+icon('mic',22)+'</button>':'')+
      (sayNewNote(s)?uiBtn(t('say.recount'),'sayLook()','primary',' id="sy_look"')+'</div>':
      '<button type="button" class="k-btn primary" id="sy_add" onclick="sayAdd()">'+esc(m.n<L.length?t('say.addOf',{n:m.n,all:L.length}):t('say.add'))+'</button></div>');
}
function sayFoot(){
  const s=sayEdit(), b=$('#sy_bar'), h=$('#sy_tot'); if(b)b.innerHTML=tr(sayBarHtml(s));
  if(h)h.innerHTML=tr(sayTotHtml(saySum(sayRows(s))));
}
/* one line of the sentence over a finished list. A sentence typed by hand from the open field keeps its four lines: the
   list appears under it as it is typed and must not jump when the field is left (test/layout-stability.test.js) */
const sayShort=s=>!s.on&&!s.hand&&sayRows(s).length>0;
const sayTopOn=s=>!s.on&&!s.img&&!s.ph;
/* Only what is under the field is drawn again: the field itself, and the keyboard with it, never moves. */
function sayPaint(){
  if(!sayHere()||!$('#sy_list'))return;
  const s=sayEdit(), x=$('#sy_x');
  $('#sy_list').innerHTML=tr(sayListHtml(s));
  /* a list the AI or a voice brought: the sentence takes one line */
  const top=$('#sy_top'), was=top.classList.contains('short');top.classList.toggle('short',sayShort(s));
  $('#sy_top').hidden=!sayTopOn(s);if(was!==sayShort(s))saySize();$('.syscr').dataset.on=s.on;
  if(x)x.classList.toggle('off',!s.t);
  sayFoot();micRun();camGuard();
}
/* A sentence longer than the line shows two whole lines, never a line cut through the middle. Settled
   when the list comes and not after: words typed later do not move the list under the finger. */
function saySize(){const b=$('#sy_top'), f=$('#sy_t');if(!b||!f)return;
  f.style.height='0';b.classList.toggle('two',b.classList.contains('short')&&f.scrollHeight>60);f.style.height=''}
function viewSay(){
  const s=sayNow(), l=sayLang();
  foodMoreLoad();queueMicrotask(saySize);setTimeout(micRun,0);   // the size before the first frame, so nothing moves after it
  return'<div class="syscr" data-on="'+s.on+'">'+uiScreen({title:t('say.title'),compact:true,
    right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('say.howT'))+'" onclick="sayHowSheet()">'+uiInfoGlyph()+'</button><button type="button" class="sylang" aria-label="'+esc(t('say.lang',{lang:SAY_NAME[l]}))+'" onclick="sayLangSheet()"><span lang="'+l+'" translate="no">'+l.toUpperCase()+'</span>'+icon('down',14)+'</button>',
    body:'<div class="sybox'+(sayShort(s)?' short':'')+'" id="sy_top"'+(sayTopOn(s)?'':' hidden')+'>'+uiField({id:'sy_t',rows:2,aria:t('say.field'),place:t('say.fieldPh'),value:s.t,oninput:'sayTyped(this)'})+
        '<button type="button" id="sy_x" class="srchclr'+(s.t?'':' off')+'" aria-label="'+esc(t('say.clear'))+'" onclick="sayClear()">'+icon('close',18)+'</button></div><div id="sy_list">'+sayListHtml(s)+'</div>',
    bar:'<div id="sy_bar">'+sayBarHtml(s)+'</div>'})+'</div>';
}
function sayLangSheet(){
  const c=sayLang();
  sheet('<h3>'+esc(t('say.langT'))+'</h3>'+uiList(Object.keys(SAY_NAME).map(function(l){return uiRow({raw:true,label:usr(SAY_NAME[l]),onclick:"sayLangSet('"+l+"')",
    attr:'lang="'+l+'" translate="no" aria-pressed="'+(l===c)+'"',end:'<span class="pftick">'+(l===c?icon('check',18):'')+'</span>'})})));
}
function sayLangSet(l){const on=!!MIC;viewSet('say.lang',l);closeSheet();const s=sayEdit();s.R=null;render();if(on)sayListen()}
