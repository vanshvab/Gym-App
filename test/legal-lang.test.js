/* OVERHUMAN — the legal pages keep each language on its own page
   Terms, privacy, about and «for Claude» are one page per language (Ivan, 24 Dec): English at /terms, Ukrainian at
   /uk/terms, Norwegian at /no/terms. A paragraph pasted into the wrong page, or a sentence left untranslated after an
   edit, shows the wrong language to exactly the person reading the small print.

     English          no Cyrillic at all
     Ukrainian        Latin words only for names of things: services, laws, the address — never a sentence of English
     Norwegian        no sentence of English, and the same numbers as the English
     every language   the same headings, paragraphs, list items, links and anchors, so none quietly loses a clause

     node test/legal-lang.test.js
*/
const fs=require('fs'),path=require('path');
const NAMES=new Set(['API','App','Store','Play','Anthropic','Apple','Central','Claude','Cloudflare','Datatilsynet','Ireland','Limited','Facts','Food',
  'FoodData','GDPR','Google','Haiku','Hevy','Mozilla','Link','OVERHUMAN','Open','Opus','Pro','Push-','Resend','Sonnet','Stripe','USDA','app',
  'hello','id','jsDelivr','overhuman','px','Garmin','MacroFactor','CSV','PDF','iPhone','iOS','PWA','AI','Apple',
  'Whisper','Wahoo','Polar','Hammerhead','Connect','HRV','Body','Battery','GPS-','Ltd',
  /* the technique video player (ui/exercise-video.js) and its address */
  'YouTube','youtube-nocookie','com',
  /* the gym search on the map (worker/gym-find.js) */
  'OpenStreetMap','Nominatim',
  /* the operator's registered name and address (Brønnøysund register, 20 Dec 2026) */
  'Ivan','Shvab','Systems','enkeltpersonforetak','Flatekvålsvegen','Skulestadmo',
  /* the city list behind Location, its address and its licence (CC BY 4.0) */
  'GeoNames','MET','Norway','geonames','org','CC','BY','Matvaretabellen','Mattilsynet',
  /* age 16+ (15 Dec 2026): the Norwegian eating-disorder service and its address, the Norwegian data act's own name */
  'ROS','ros','no','personopplysningsloven',
  /* the page about the app: the workout files it reads and the phones' health stores */
  'FIT','TCX','GPX','Health','Android']);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n     '+e.message)}};
/* Norwegian names the app's own buttons in English, as they stand on the screen: the app has no Norwegian yet. */
const SITE=path.join(__dirname,'..','public'), DIR={en:'',uk:'uk/',nb:'no/'}, LANGS=Object.keys(DIR);
const text=h=>h.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' '), count=(h,tag)=>(h.match(new RegExp('<'+tag+'[\\s>]','g'))||[]).length;
const tally=l=>l.reduce((o,x)=>{o[x]=(o[x]||0)+1;return o},{}), same=(a,b)=>JSON.stringify(Object.entries(a).sort())===JSON.stringify(Object.entries(b).sort());
['privacy','terms','about','claude'].forEach(page=>{
  const file={}, half={};
  LANGS.forEach(l=>{file[l]=fs.readFileSync(path.join(SITE,DIR[l]+page+'.html'),'utf8');half[l]=(file[l].match(/<main[^>]*>([\s\S]*?)<\/main>/)||[])[1]||''});
  t(page+': one language on a page, and the page says which',()=>LANGS.forEach(l=>{if(!file[l].includes('<html lang="'+l+'">')||half[l].length<500)throw new Error(l)}));
  t(page+': no Cyrillic in the English and the Norwegian page',()=>['en','nb'].forEach(l=>{
    const c=text(half[l]).match(/[Ѐ-ӿ]+/g);if(c)throw new Error(l+': '+c.slice(0,6).join(' | '))}));
  if(page!=='claude')t(page+': only names of things in Latin letters in the Ukrainian page',()=>{
    const bad=(text(half.uk).match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’-]+/g)||[]).filter(x=>!NAMES.has(x));
    if(bad.length)throw new Error([...new Set(bad)].slice(0,10).join(' | '))});
  t(page+': no sentence left in English in the Norwegian page',()=>{
    const bad=text(half.nb).match(/\b(the|you|your|and|with|are|this|we|not|when)\b[^.]{0,40}/g)||[];
    const left=bad.filter(x=>!/^(and (privacy|export) →|with (Google|Apple)|the (label|day)|this place|your weekly)/.test(x));
    if(left.length)throw new Error(left.slice(0,6).join(' | '))});
  ['h2','h3','p','li','tr','details'].forEach(tag=>t(page+': the same number of <'+tag+'> in every language',()=>{
    const n=LANGS.map(l=>count(half[l],tag));if(new Set(n).size>1)throw new Error(LANGS.map((l,i)=>l+' '+n[i]).join(', '))}));
  t(page+': the same links and places to land on in every language',()=>LANGS.slice(1).forEach(l=>{
    const at=x=>tally([...half[x].matchAll(/(?:href|id)="([^"]+)"/g)].map(m=>m[1]));if(!same(at('en'),at(l)))throw new Error(l)}));
  /* every period, age and limit is a number: one changed in one language only is a wrong promise in the others */
  t(page+': the same numbers in Norwegian as in English',()=>{
    const at=l=>tally((text(half[l]).replace(/1-on-1/,'').match(/\d+/g)||[]));if(!same(at('en'),at('nb')))throw new Error(JSON.stringify([at('en'),at('nb')]))});
  t(page+': the language button leads to the same page in the other languages',()=>LANGS.forEach(l=>{
    const got=[...file[l].matchAll(/<a href="([^"]+)" hreflang="(\w+)" lang="\w+" data-l="\w+"( aria-current="page")?>/g)].map(m=>[m[1],m[2],!!m[3]]);
    const want=LANGS.map(x=>['/'+DIR[x]+page+'.html',x,x===l]);if(JSON.stringify(got)!==JSON.stringify(want))throw new Error(l+' '+JSON.stringify(got))}));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
