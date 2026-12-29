/* OVERHUMAN — the texts name no other app, brand or coach
   Ivan, 28 Dec: «Не повинно бути взагалі жодного поєднання з будь-яким конкурентом, з будь-якою апкою».
   The volume limits read «RP table», the pace of a phase «Nippard» and «MacroFactor», the first run «the app is built on
   this method». A guideline from practice is called that; a study keeps its name.

   Two lists. OTHERS may stand in no text at all. SERVICES are names a person has to recognise to bring data in, connect
   or send it: they may stand only in the files listed with a reason, and there only in a text about a file or service.
   Read: every string literal of public/js and worker (comments are not read by anyone in the app), DICT included, and
   the pages under public/.

     node test/plain-names.test.js
*/
const fs=require('fs'),path=require('path'),S=require('../scripts/cyr-scan.js');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function test(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+e.message);fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m?m+': ':'')+'got '+x+' want '+y)}

const OTHERS=/(?<![A-Za-z])RP(?![A-Za-z])|(?<![А-Яа-яІіЇїЄєҐґ])РП(?![А-Яа-яІіЇїЄєҐґ])|Renaissance Period|Israetel|І[зс]рає?[ее]?тел|Nippard|Ніппард|Stronger By Science|rippedbody|MyFitnessPal|Fitbod|JEFIT|Boostcamp|Juggernaut|Cronometer|Lifesum|FatSecret|Freeletics|Runna|TrainerRoad|StrongLifts|Wendler|Athlean/;
const SERVICES=/Hevy|MacroFactor|Strava|TrainingPeaks|(?<![A-Za-z])Strong(?= app|,|\.app)|(?<=\S )Strong$/;      // «Strong» alone is a level of strength (strings/sfc.js), not a name

/* where a name of OTHERS stays, and why */
const OTHERS_OK={
  /* the credit YouTube's clip carries: whose video it is, beside the player */
  'public/js/domain/exercise-videos.js':['Renaissance Periodization','Jeff Nippard'],
};
/* where a service may be named: import, export, connections, their pages, and the parsers that label a file's source */
const SERVICES_OK=new Set(['public/js/data/hevy.js','public/js/data/import-rides.js','public/js/data/program-import.js',
  'public/js/data/strings/imp.js','public/js/data/strings/look.js','public/js/data/strings/nd.js','public/js/data/strings/onboard.js','public/js/data/strings/fsp.js','public/js/data/strings/plans.js',
  'public/js/domain/export-tables.js','public/js/domain/fit.js','public/js/domain/import-formats.js','public/js/domain/import-tracks.js','public/js/domain/imports.js',
  'public/js/ui/screen-act.js','public/js/ui/screen-activities.js','public/js/ui/screen-import.js','public/js/ui/screen-onboard.js','public/js/ui/screen-onboard-sports.js','public/js/ui/screen-plan-look.js',
  'public/js/ui/screen-profile.js','public/js/ui/screen-progimport.js','public/js/ui/screen-strategy.js',
  'public/js/data/i18n.js','public/site/en.js','public/site/nb.js','public/site/uk.js','worker/index.js','worker/schema-sql.js',
  'public/about.html','public/uk/about.html','public/no/about.html','public/privacy.html','public/uk/privacy.html','public/no/privacy.html',
  'public/en/index.html','public/uk/index.html','public/no/index.html']);
/* a comparison or a borrowed method, even in a file that may name the service */
const COMPARED=/(?:like|better than|unlike|instead of|as|based on|inspired by) (?:Hevy|MacroFactor|Strava|TrainingPeaks)\b(?! names)|(?:як|краще за|на відміну від|замість) (?:у |в )?(?:Hevy|MacroFactor|Strava|TrainingPeaks)|(?:MacroFactor|Hevy|Strava|TrainingPeaks)(?:'s|’s)? (?:calls|suggests|advises|recommends|tables?|називає|радить|рекомендує)|(?:MacroFactor|Hevy|Strava|TrainingPeaks): (?:«|“|\d)/i;

function walk(dir,out){
  fs.readdirSync(dir,{withFileTypes:true}).forEach(e=>{const p=path.join(dir,e.name);
    if(e.isDirectory()){if(!/^(vendor|img|fonts|data)$/.test(e.name)||p===path.join(ROOT,'public','js','data'))walk(p,out)}
    else if(/\.(js|mjs|html|webmanifest)$/.test(e.name))out.push(p)});
  return out;
}
const rel=p=>path.relative(ROOT,p).split(path.sep).join('/');
/* the texts of one file: literals of a script, the words, attributes and inline scripts' literals of a page */
function texts(file,src){
  if(/\.(js|mjs)$/.test(file))return S.scan(src,null,/[A-Za-zА-Яа-я]/);
  if(/webmanifest$/.test(file))return [src];
  const out=[]; let html=src.replace(/<!--[\s\S]*?-->/g,'').replace(/<style[\s\S]*?<\/style>/g,'');
  html=html.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/g,(m,js)=>{out.push(...S.scan(js,null,/[A-Za-zА-Яа-я]/));return ''});
  return out.concat(html.split('\n'));
}
function findings(file,src){
  const bad=[];
  texts(file,src).forEach(x=>{
    const o=OTHERS.exec(x);
    if(o&&!(OTHERS_OK[file]||[]).includes(x))bad.push(file+': «'+o[0]+'» in '+x.slice(Math.max(0,o.index-40),o.index+60));
    const s=SERVICES.exec(x);
    if(s&&!SERVICES_OK.has(file))bad.push(file+': «'+s[0]+'» outside import and connections: '+x.slice(0,100));
    const c=COMPARED.exec(x);
    if(c)bad.push(file+': «'+c[0]+'» compares: '+x.slice(0,100));
  });
  return bad;
}
const FILES=walk(path.join(ROOT,'public'),[]).concat(walk(path.join(ROOT,'worker'),[]));

/* the check itself first: the texts people saw on 28 Dec, each of them, are found */
test('the old texts are found, in both languages',()=>{
  const old=['From the RP table, for every muscle','З таблиці RP, для кожного м’яза','RP: 60 kg → {kg} kg','MEV за RP','RP suggests gaining for 8–16 weeks in a row',
    'Jeff Nippard: 6–8 sets, 10–12 for back and legs.','Ніппард називає ті самі 1,6–2,2','RP Strength (доктор Майк Ісраетель) називає',
    'Застосунок побудований на цьому методі — Renaissance Periodization Майка Ізраетеля.','MacroFactor: 0,25% на тиждень — обережний темп',
    'MacroFactor називає 0,1% на тиждень обережним темпом','Ту саму цифру беру в обидва боки, як MacroFactor','a logger like Hevy'];
  old.forEach(x=>eq(findings('public/js/data/strings/imp.js','strings("a",{b:['+JSON.stringify(x)+']})').length>0,true,x));
});
test('naming a file or a service to bring data from is not a finding, a study and a page address are not either',()=>{
  const ok=['Hevy, MacroFactor, CSV, a program from a PDF or photo','З Hevy, PDF, фото, таблиці чи тексту','Garthe 2013, Helms 2023','RPE and RIR','Import from Hevy','MacroFactor: {path}, then pick the file it makes.'];
  ok.forEach(x=>eq(findings('public/js/data/strings/imp.js','const a='+JSON.stringify(x)),[],x));
  eq(findings('public/js/data/strings/coach.js','const a="Import from Hevy"').length,1,'a service in a coaching text');
  eq(findings('public/js/data/strings/coach.js','/* RP Strength, Nippard */ const a=1'),[],'a comment');
});
test('it reads the app, the server and the pages',()=>{
  const r=FILES.map(rel);
  ['public/js/data/i18n.js','public/js/data/strings/learn.js','public/js/domain/diet.js','public/js/ui/screen-onboard.js','public/js/ui/screen-onboard-sports.js','public/index.html','public/uk/about.html','public/no/index.html','public/site/uk.js','public/manifest.webmanifest','worker/ai-coach.js']
    .forEach(f=>eq(r.includes(f),true,f));
});
test('no text names another app, a brand or a coach as the source of what the app says',()=>{
  const bad=[]; FILES.forEach(p=>bad.push(...findings(rel(p),fs.readFileSync(p,'utf8'))));
  if(bad.length)throw new Error(bad.length+' text(s). Say what it is («a common guideline in strength training») or name the published study.\n  '+bad.slice(0,30).join('\n  '));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
