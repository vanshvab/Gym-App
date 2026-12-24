/* OVERHUMAN — what the app gives, before the first sign-in: a SKETCH for Ivan to look at, switched off (Ivan, 24 Dec: «До
   входу 3–4 екрани знайомства, що дає додаток, потім вхід»). Nothing sets INTRO_ON, so nobody sees it.

   Four screens, one thing and one line each, with the sign-in screen's own pictures and look. Swipe or Next; "Sign in" in
   the corner leaves at once. Only for a phone that has never met an account and holds no records: whoever returns goes
   straight to the sign-in. It asks nothing: the questions are the first run's, after the sign-in.
   Where it stopped is this phone's own fact, kept in CL() like the picture (ui/screen-signin.js), and never syncs. */
let INTRO_ON=false;
const INTRO=[
  {pic:'mole',say:()=>t('signin.in1')},
  {pic:'elephant2',say:()=>t('signin.in2')},
  {pic:'rabbit',say:()=>t('signin.in3'),wide:true},
  {pic:'penguins',say:()=>t('signin.in4'),wide:true},
];
const introAt=()=>Math.min(INTRO.length,Math.max(0,+CL().intro||0));
function introDue(){
  return INTRO_ON&&!SIGN_LAND&&introAt()<INTRO.length&&!CL().email&&!syncOwner()&&!invPending()&&syncEmpty(syncSnapshot());
}
function introGo(n){if(n<0)return;CL().intro=n;save();render()}
let INTROX=null;
function introTouch(e,end){
  const p=(e.changedTouches||[])[0]; if(!p)return;
  if(!end){INTROX=[p.clientX,p.clientY];return}
  if(!INTROX)return;
  const dx=p.clientX-INTROX[0], dy=p.clientY-INTROX[1]; INTROX=null;
  if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)introGo(introAt()+(dx<0?1:-1));
}
function viewIntro(){
  const i=introAt(), p=INTRO[i];
  return'<div class="signin intro" ontouchstart="introTouch(event)" ontouchend="introTouch(event,1)">'+
    '<div class="intro-top"><span class="intro-bar" role="img" aria-label="'+esc(t('signin.inOf',{n:i+1,all:INTRO.length}))+'">'+INTRO.map((x,k)=>'<i'+(k<=i?' class="on"':'')+'></i>').join('')+'</span>'+
      '<button type="button" class="intro-skip" onclick="introGo(INTRO.length)">'+esc(t('signin.go'))+'</button></div>'+
    '<div class="signin-pic'+(p.wide?' wide':'')+'"><img src="img/signin/'+p.pic+'.webp" alt="" draggable="false" decoding="async"></div>'+
    '<h1>'+esc(p.say())+'</h1>'+uiBtn(t('signin.inNext'),'introGo('+(i+1)+')','primary')+'</div>';
}
