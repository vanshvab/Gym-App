/* OVERHUMAN — a programme's look: its colour, its icon, and the row they make.

   Ivan, 27 Dec: «кольори повинні бути не валітки, а слайдером… людина може тиснути будь-яку частину і брати свій колір,
   насичення його і так далі». The hue is a strip; above it a field, saturation across and brightness up. The answer
   is one hidden field, #pl_color: '' for none, a name picked before ('pink'), or '#rrggbb'.

   The three sliders are real ones, so the keyboard and VoiceOver have them; the two of the field lie unseen over it, and
   a finger on the field moves both. They are only the hands of the hidden field: never kept in a draft, never a change
   by themselves. */

/* hue 0–360, saturation and brightness 0–100 → '#rrggbb', and back. */
function hsvHex(h,s,v){
  const f=n=>{const k=(n+h/60)%6;return Math.round(255*(v/100)*(1-(s/100)*Math.max(0,Math.min(k,4-k,1))))};
  return'#'+[f(5),f(3),f(1)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function hexHsv(hex){
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255), top=Math.max(r,g,b), d=top-Math.min(r,g,b);
  const h=!d?0:top===r?((g-b)/d+6)%6:top===g?(b-r)/d+2:(r-g)/d+4;
  return[Math.round(h*60)%360,Math.round(top?d/top*100:0),Math.round(top*100)];
}

const plCp=k=>document.getElementById('pl_cp_'+k);
/* Where the hands stand before any colour is picked: the violet of the training area. */
const PL_CP_START=[262,60,90];

function planLookPickers(m,look){
  const range=(k,max,name)=>'<input type="range" class="plcp'+k+'" id="pl_cp_'+k+'" min="0" max="'+max+'" value="0" data-nodraft aria-label="'+esc(t(name))+'" oninput="planCpMoved()">';
  const head=(title,none,id,fn)=>'<div class="plpickh"><div class="k-sec">'+esc(t(title))+'</div>'+uiBtn(t(none),fn,'ghost',' id="'+id+'" data-v="" aria-pressed="false"')+'</div>';
  const tag=planLabelsOf(m,planLabels()).find(l=>l.color), now=planThing(look.icon);
  return uiStack(head('plans.lookColor','plans.cNone','pl_nocolor','planLookPick(\'pl_color\',this)'),
      '<div class="plcp" id="pl_colors"><div class="plcpf" onpointerdown="planCpDown(event,this)" onpointermove="planCpDrag(event,this)">'+range('s',100,'plans.lookSat')+range('v',100,'plans.lookBright')+'<i aria-hidden="true"></i></div>'+
        range('h',359,'plans.lookHue')+'</div>'+
      (tag?'<p class="tiny muted" id="pl_taghint">'+esc(t('plans.lookTagWins',{name:tag.name}))+'</p>':''))+
    uiStack(head('plans.lookIcon','plans.lookNoIcon','pl_noicon','planLookPick(\'pl_icon\',this)'),
      '<div class="plthings" id="pl_icons">'+PLAN_THINGS.map(k=>'<button type="button" class="plpic" data-v="'+k+'" aria-pressed="'+(k===now)+'" aria-label="'+uiAttr(planPicName('plans.pic.'+k))+'" '+
        'onclick="planLookPick(\'pl_icon\',this)">'+planThingImg(k)+'</button>').join('')+'</div>')+
    uiHidden('pl_color',look.color)+uiHidden('pl_icon',look.icon);
}

/* The programme's row as the list will draw it, with what the form holds now. */
function planLookRow(m,name,look){
  const x=planRowBits(m,planRowData(),look);
  return uiList([uiRow({cls:'plrow',pic:x.bar,raw:true,label:esc(name),sub:x.sub})]);
}
/* What is on the form → the row above it, the hands of the picker and the two "none" buttons. */
function planLookShow(){
  const val=id=>(document.getElementById(id)||{}).value||'', m=ST.mesos.find(x=>x.id===val('pl_id')), box=document.getElementById('pl_show');
  if(!m||!box)return;
  const color=planHueOk(val('pl_color')), ic=planIconOk(val('pl_icon'));
  box.innerHTML=planLookRow(m,val('pl_name').trim()||m.name,{color:color,icon:ic,goal:planNoteClean(val('pl_goal'),PLAN_GOAL_MAX)});
  document.getElementById('pl_nocolor').setAttribute('aria-pressed',String(!color));
  document.getElementById('pl_noicon').setAttribute('aria-pressed',String(!ic));
  planCpShow(color);
}

/* A name's colour is the theme's business: read off what index.html gives it. */
function planCpHex(c){
  if(!c||c[0]==='#')return c;
  const e=document.createElement('i');e.className='plsw';e.setAttribute('data-c',c);document.getElementById('pl_colors').appendChild(e);
  const v=getComputedStyle(e).getPropertyValue('--c').trim().toLowerCase();e.remove();
  return v;
}
const planCpNow=()=>['h','s','v'].map(k=>+plCp(k).value);
function planCpShow(color){
  const box=document.getElementById('pl_colors'), hex=planCpHex(color);
  /* Grey has no hue and black no saturation: the hands stay where the finger left them. */
  const fresh=!box.style.getPropertyValue('--h'), put=hex?hsvHex(...planCpNow())!==hex||fresh:fresh;
  if(put)(hex?hexHsv(hex):PL_CP_START).forEach((x,i)=>{plCp('hsv'[i]).value=x});
  ['h','s','v'].forEach(k=>{const e=plCp(k);e.defaultValue=e.value;box.style.setProperty('--'+k,e.value)});
  box.style.setProperty('--now',hsvHex(...planCpNow()));
  box.classList.toggle('off',!color);
}
function planCpMoved(){
  const inp=document.getElementById('pl_color');
  inp.value=hsvHex(...planCpNow());
  inp.dispatchEvent(new Event('input',{bubbles:true}));
  planLookSync('pl');uiDirty(inp);
}
/* The mark in the field is this wide, and stays inside it at the edges. */
const PL_CP_MARK=32;
function planCpDown(e,f){
  if(!e.isPrimary||e.button)return;
  e.preventDefault();
  try{f.setPointerCapture(e.pointerId)}catch(x){}
  f.dataset.on='1';planCpDrag(e,f);
}
function planCpDrag(e,f){
  if(f.dataset.on&&!e.buttons){delete f.dataset.on;return}
  if(!f.dataset.on)return;
  const r=f.getBoundingClientRect(), at=(p,size)=>Math.round(100*Math.min(1,Math.max(0,(p-PL_CP_MARK/2)/(size-PL_CP_MARK))));
  plCp('s').value=at(e.clientX-r.left,r.width);plCp('v').value=100-at(e.clientY-r.top,r.height);
  planCpMoved();
}
