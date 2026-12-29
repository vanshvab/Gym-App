/* OVERHUMAN — a text that names a place in the app names one that is there
   (Ivan's review of 28 Dec: «Налаштування → Очистити все» sent a person who had just deleted the account to a screen
   without that button; it stands in More → Import and export. Eight more texts named "Settings → Private", "Profile" or
   "the Training tab", none of which exist).

   Every key text is read in both languages. A path ("More → Import and export → Erase everything") is walked in the
   running app: its first name must be a tab, Settings or Friends, and each next one a control on the screen the one
   before it opened. "The X tab" must be a tab. Paths in other programs are listed below with where they lead.

     node test/places-named.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
function ok(c,n,why){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(why?': '+why:''))}}

/* Paths of other programs, and of this app's own menus opened in place. */
const FOREIGN={'wsend.zMac1':'folders of Zwift on a Mac','wsend.zWin2':'folders of Zwift on Windows','wsend.garmin2':'folders of a Garmin watch','garmin.sendNoPerm':'the Garmin Connect app',
  'imp.numbersBad':'the menu of Numbers','access.d.osNote':'the iPhone\'s own Settings','recipes.srcRaw':'the ⋯ menu of a dish'};
/* The plan's card leaves More once Pro is paid (28 Dec); the letters about a subscription name the same path
   (worker/billing-mail.js), so the wording is changed in both places together, not here. */
const LATER={'pro.howCancel':'waits for one wording in the app and in the letters'};

const CAP='A-ZА-ЯІЇЄҐ', PATH=new RegExp('[→›]\\s*[«“]?['+CAP+']');
function pathsOf(text,roots){
  const out=[];
  String(text).split(/[.,:;!?\n(]|\s[—–]\s/).forEach(cl=>{
    if(!PATH.test(cl))return;
    const seg=cl.replace(/[«»“”]/g,'').split(/[→›]/).map(s=>s.trim());
    const root=roots.filter(r=>seg[0]===r||seg[0].endsWith(' '+r)).sort((a,b)=>b.length-a.length)[0];
    out.push({root:root||null,said:seg[0],rest:seg.slice(1)});
  });
  return out;
}
const TABSAID=[/\bon the ([A-Z][A-Za-z]+) tab\b/g,/вкладці «?([А-ЯІЇЄҐ][а-яіїєґʼ’]+)/g];

(async()=>{
  /* the reader first: one that finds nothing would pass forever; the expected lists are written by hand */
  const R=['Settings','More','Налаштування','Інше'];
  const say=x=>JSON.stringify(pathsOf(x,R).map(p=>[p.root].concat(p.rest)));
  ok(say('It stays until you erase it: More → Import and export → Erase everything.')==='[["More","Import and export","Erase everything"]]','reader: a path after a colon');
  ok(say('Вимкнути можна в «Налаштування» → «Приватне»: копію буде видалено')==='[["Налаштування","Приватне"]]','reader: names in quotes');
  ok(say('Connect it first: Profile → Garmin Connect')==='[[null,"Garmin Connect"]]','reader: a place that is not there has no root');
  ok(say('Calories 2100 → 2300 a day')==='[]'&&say('Your target → suggested')==='[]','reader: a change of a number is not a path');

  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{serviceWorkers:'block'},wire:p=>p.route('**/api/**',r=>r.abort())});
    if(!P){console.log('SKIP no browser');process.exit(1)}
    const pg=P.page;
    const D=await pg.evaluate(()=>{
      const l=LANGUAGE(), all=[];
      Object.keys(STR).forEach(k=>{const v=STR[k][l];(v&&typeof v==='object'?Object.values(v):[v]).forEach(x=>{if(x)all.push([k,String(x)])})});
      const root={};TABS.filter(x=>x.bar).forEach(x=>{root[tabLabel(x.label)]="setTab('"+x.id+"')"});
      root[t('profile.settings')]='setSheet()';root[t('crew.tab.friends')]="setCrew('friends');go('crew')";
      return{all,root,tabs:TABS.map(x=>tabLabel(x.label)),friends:t('crew.tab.friends'),blocked:t('crew.blockedList'),garmin:GARMIN_NAME,conn:t('nd.conn')};
    });
    const roots=Object.keys(D.root); let n=0;
    for(const [key,text] of D.all){
      TABSAID.forEach(re=>{for(const m of text.matchAll(re)){n++;ok(D.tabs.includes(m[1]),lang+' '+key+': the tab "'+m[1]+'" is in the app',text)}});
      if(FOREIGN[key]||LATER[key])continue;
      for(const p of pathsOf(text,roots)){
        n++;
        const name=lang+' '+key+': '+[p.said].concat(p.rest).join(' → ');
        if(!p.root){ok(false,name,'"'+p.said+'" is not a tab, Settings or Friends');continue}
        if(p.root===D.friends&&p.rest.length===1){ok(p.rest[0].startsWith(D.blocked),name,'the row in Friends is "'+D.blocked+'"');continue}
        const bad=await pg.evaluate(async a=>{
          if(SHEET)closeSheet();NAV=[];TAB='me';render();eval(a.go);
          const wait=()=>new Promise(r=>setTimeout(r,120));
          await wait();
          const lines=()=>{const out=[];document.querySelectorAll('button,a,[role=button],[role=switch],summary').forEach(e=>{
            if(e.closest('#tabbar')||!e.getClientRects().length)return;
            e.innerText.split('\n').concat(e.getAttribute('aria-label')||'').forEach(x=>{x=x.trim();if(x)out.push([x,e])})});return out};
          for(let i=0;i<a.rest.length;i++){
            const s=a.rest[i], last=i===a.rest.length-1, L=lines();
            const hit=L.find(x=>x[0]===s||last&&x[0].startsWith(s+','))||(last?L.filter(x=>x[0].length>3&&s.startsWith(x[0]+' ')).sort((x,y)=>y[0].length-x[0].length)[0]:null);
            /* Garmin's row waits for the server's word that connecting is open */
            if(!hit&&last&&s===a.garmin&&a.rest[i-1]===a.conn)return'';
            if(!hit)return'"'+s+'" is not on the screen that "'+(i?a.rest[i-1]:a.root)+'" opens';
            if(!last){hit[1].click();await wait()}
          }
          return'';
        },{go:D.root[p.root],root:p.root,rest:p.rest,garmin:D.garmin,conn:D.conn});
        ok(!bad,name,bad);
      }
    }
    ok(n>=15,lang+': the texts that name a place were found ('+n+')');
    ok(P.clean(),lang+': no page errors',P.errors.join(' | '));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log('\n'+pass+' passed, 1 failed');process.exit(1)});
