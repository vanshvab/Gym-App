/* OVERHUMAN — the legal pages keep each language in its own half
   public/privacy.html, public/terms.html and public/about.html hold the English text in
   <section id="en"> and the Ukrainian in <section id="uk">. A paragraph pasted
   into the wrong half, or a sentence left untranslated after an edit, shows
   the wrong language to exactly the person reading the small print.

     English half     no Cyrillic at all
     Ukrainian half   Latin words only for names of things: services, laws,
                      the address — never a sentence of English
     both halves      the same number of headings, paragraphs and list items,
                      so one half cannot quietly lose a clause the other has

     node test/legal-lang.test.js
*/
const fs=require('fs'),path=require('path');
const NAMES=new Set(['API','Anthropic','Apple','Central','Claude','Cloudflare','Datatilsynet','Ireland','Limited','Facts','Food',
  'FoodData','GDPR','Google','Haiku','Hevy','Mozilla','Link','OVERHUMAN','Open','Opus','Pro','Push-','Resend','Sonnet','Stripe','USDA','app',
  'hello','id','jsDelivr','overhuman','px','Garmin','MacroFactor','CSV','PDF','iPhone','iOS','PWA','AI','Apple',
  'Wahoo','Polar','Hammerhead','Connect','HRV','Body','Battery','GPS-','Ltd',
  /* the technique video player (ui/exercise-video.js) and its address */
  'YouTube','youtube-nocookie','com',
  /* the operator's registered name and address (Brønnøysund register, 20 Dec 2026) */
  'Shvab','Systems','enkeltpersonforetak','Flatekvålsvegen','Skulestadmo',
  /* the city list behind Location, its address and its licence (CC BY 4.0) */
  'GeoNames','geonames','org','CC','BY','Matvaretabellen','Mattilsynet',
  /* the food tables and who publishes them (23 Dec) */
  'SR','Legacy','FNDDS','Bundeslebensmittelschlüssel','BLS','Max','Rubner-Institut','Ciqual','Anses',
  /* age 16+ (15 Dec 2026): the Norwegian eating-disorder service and its address, the Norwegian data act's own name */
  'ROS','ros','no','personopplysningsloven',
  /* the page about the app: the workout files it reads and the phones' health stores */
  'FIT','TCX','GPX','Health','Android',
  /* the name of Cloudflare's visit counter (23 Dec 2026) */
  'Web','Analytics']);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n     '+e.message)}};
['privacy','terms','about'].forEach(page=>{
  const html=fs.readFileSync(path.join(__dirname,'..','public',page+'.html'),'utf8');
  const m=html.match(/<section id="en"[^>]*>([\s\S]*?)<\/section>\s*<section id="uk"[^>]*>([\s\S]*?)<\/section>/);
  t(page+': the page has an English and a Ukrainian section',()=>{if(!m)throw new Error('sections not found')});
  if(!m)return;
  const [en,uk]=[m[1],m[2]], text=h=>h.replace(/<[^>]+>/g,' ');
  t(page+': no Cyrillic in the English half',()=>{
    const c=text(en).match(/[Ѐ-ӿ]+/g);
    if(c)throw new Error(c.slice(0,6).join(' | '));
  });
  t(page+': only names of things in Latin letters in the Ukrainian half',()=>{
    const bad=(text(uk).match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’-]+/g)||[]).filter(x=>!NAMES.has(x));
    if(bad.length)throw new Error([...new Set(bad)].slice(0,10).join(' | '));
  });
  const count=(h,tag)=>(h.match(new RegExp('<'+tag+'[\\s>]','g'))||[]).length;
  ['h2','h3','p','li'].forEach(tag=>t(page+': both halves have the same number of <'+tag+'>',()=>{
    if(count(en,tag)!==count(uk,tag))throw new Error('English '+count(en,tag)+', Ukrainian '+count(uk,tag));
  }));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
