/* OVERHUMAN — the very first screen: which language to go on in
   Ivan, 24 Dec: the first time, the site asks the language to go on in, and a person on the web who is not signed in sees
   the page about the app before the sign-in form.

   Asked once, on a phone that holds nothing yet: no session, no account signed in before, no records, no invitation and no
   language chosen. Each language is written in itself; the one the device speaks (detectLang) stands first. The answer is
   the app's own language setting, so it is never asked again and the documents (site/doc.js) open in it too.
   The answer leads to the page about the app, /en/, /uk/ or /no/, whose «Start» comes back here to the sign-in. Only on the
   web: the store apps, the home-screen icon and a link with its own errand open the sign-in in the device's language. */
const LANG_SITE={en:'/en/',uk:'/uk/',nb:'/no/'};
/* Norwegian (Ivan, 24 Dec) is on the site and in the documents; the app itself has no Norwegian yet, so there it goes on in
   English. The documents keep the choice in a key of their own (site/doc.js). */
const LANG_DOC='overhuman.doclang', LANG_NB={hi:'Hei',go:'Fortsett på norsk'};
const langBare=()=>!signedIn()&&!syncOwner()&&syncEmpty(syncSnapshot());
/* Answered once per start: a phone that becomes empty while the app is open (the account deleted, everything erased) is no
   first visit, it stays on the sign-in. */
let LANG_NEW=null;
const langNew=()=>LANG_NEW!==false&&(LANG_NEW=!(ST.settings&&ST.settings.lang)&&langBare());
/* Read once, while the address still says what the person came for: the start wipes ?… from it. */
const LANG_ERRAND=typeof location==='object'&&/[?#]./.test(location.search+location.hash);
function langAsk(){return langWeb()&&langNew()&&!LANG_ERRAND&&!(typeof invShown==='function'&&invShown())}
const langWeb=()=>!storeApp()&&!standalone();
/* The page about the app, in the language chosen for the site: Norwegian too, which the app does not speak. */
const langSite=()=>{let d='';try{d=localStorage.getItem(LANG_DOC)}catch(e){}return LANG_SITE[d==='nb'&&LANGUAGE()==='en'?d:LANGUAGE()]};
function langPick(l){
  CL().pic=LANG_PIC;SIGN_PIC='panda';              // the sign-in after it shows another scene
  try{localStorage.setItem(LANG_DOC,l)}catch(e){}
  ST.settings.lang=l==='uk'?'uk':'en';save();document.documentElement.lang=LANGUAGE();
  location.assign(LANG_SITE[l]);
}
/* Back from the page about the app, also when it was opened by its own link: its language is the choice. */
function langFromSite(){
  let m=null;try{const u=new URL(document.referrer);if(u.host===location.host)m=u.pathname.match(/^\/(en|uk|no)\//)}catch(e){}
  const l=m&&(m[1]==='uk'?'uk':'en');
  if(l&&langBare()&&ST.settings.lang!==l){ST.settings.lang=l;save()}
}
/* The device's language, of the three. */
const langOwn=()=>{for(const x of navigator.languages||[]){const l=String(x).slice(0,2).toLowerCase();if(/^n[bon]$/.test(l))return'nb';if(LANG_SITE[l])return l}return detectLang()};
/* One of the sign-in's own scenes, then equal buttons, each a greeting in its own language. */
const LANG_PIC='cat';
function viewLang(){
  const own=langOwn(), L=[own,...Object.keys(LANG_SITE).filter(l=>l!==own)];
  const own1=(two,nb,l)=>usr(l==='nb'?nb:two[l]);   // usr(): each stays in its own language
  const hi=bothLangs('','lang.hi'), on=bothLangs('','lang.go');
  return'<div class="langs" role="group" aria-label="'+esc(t('lang.a'))+'"><b class="langs-wm">OVERHUMAN</b><img class="langs-pic" src="img/signin/'+LANG_PIC+'.webp" alt="" draggable="false">'+
    L.map((l,i)=>'<button type="button" lang="'+l+'" class="langs-b'+(i?'':' own')+'" onclick="langPick(\''+l+'\')"><b>'+own1(hi,LANG_NB.hi,l)+'</b><span>'+own1(on,LANG_NB.go,l)+'</span></button>').join('')+'</div>';
}
