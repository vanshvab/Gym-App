/* OVERHUMAN — the shop search is asked what the person meant

   What the person saw: the basic foods understood "uhtxrf" (гречка typed on
   the English keyboard), "chiken" and "grechka", but the shop search
   underneath (Open Food Facts) was sent the letters as typed, matched
   nothing, and said there was nothing in the shops. Open Food Facts corrects
   nothing; the phone now sends it the query its own search understood
   (domain/food.js foodShopQuery): the "did you mean" correction, the word
   read on the right keyboard, Ukrainian typed in Latin as the Cyrillic the
   packets are named in; and a brand, or a food the phone does not know, as
   typed.

   Every expected query below was written by hand from the Ukrainian and
   English layouts and the food names in data/foods.js. The second part
   types into the running app and reads the address it asked Open Food
   Facts; the answers are the recorded real products
   (test/fixtures/real/off-products.json), and no request leaves the machine.

     node test/food-shop-query.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const c={console};vm.createContext(c);
for(const f of ['domain/nutrients.js','domain/food.js','data/foods.js','domain/food-base.js','domain/food-sources.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),c);
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
const SQ=q=>c.foodShopQuery(q,c.FOOD_BASE);
/* query -> what the shop is asked, by hand */
const CASES=[
  ['uhtxrf','гречка','the English keyboard: u г, h р, t е, x ч, r к, f а'],
  ['jdtc','овес','the English keyboard: j о, d в, t е, c с — oats under its Ukrainian name'],
  ['chiken','chicken','one letter missing'],
  ['chiken brest','chicken breast','one letter missing in each word'],
  ['brocoli','broccoli','an English typo stays English, not «броколі»'],
  ['gerchka','гречка','Latin letters, two swapped'],
  ['grechka','гречка','Ukrainian in Latin letters'],
  ['kuryache file','куряче філе','Ukrainian in Latin letters, both words'],
  ['yaytse','яйце','Ukrainian in Latin letters, with й'],
  ['tine lettmelk','tine lettmelk','a brand and a Norwegian word: as typed'],
  ['fjordland proteinbowl','fjordland proteinbowl','a brand: as typed'],
  ['Kjøttdeig','Kjøttdeig','a Norwegian word the base knows: as typed'],
  ['granola','granola','a food the base does not have: as typed'],
  ['курага','курага','a food the base does not have: as typed'],
  ['melk','melk','found as typed'],
];
(async()=>{
  for(const [q,want,why] of CASES)await t('"'+q+'" asks the shop for "'+want+'" ('+why+')',()=>eq(SQ(q),want));
  await t('the person\'s own foods count too: a typo of a product in the recents is corrected ("grandoisa" asks for "grandiosa")',()=>{
    const mine=Object.values(OFF).map(p=>c.offFood(p)).filter(x=>x&&/grandiosa/i.test(x.name+' '+(x.brand||'')));
    if(!mine.length)throw new Error('the recorded products hold no Grandiosa packet');
    eq(c.foodShopQuery('grandoisa',mine.concat(c.FOOD_BASE)),'grandiosa');
    eq(c.foodShopQuery('grandoisa',c.FOOD_BASE),'grandoisa','without it in the recents');
  });

  /* Through the running app: what is typed in the field, what Open Food Facts is asked. */
  const {boot}=require('./probe.js');
  const asked=[];
  const hits=Object.values(OFF).slice(0,5);
  const wire=async pg=>{
    await pg.route(/openfoodfacts\.org/,r=>{const u=r.request().url();asked.push(u);
      r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(/search\.openfoodfacts/.test(u)?{hits,count:hits.length,page:1}:{products:hits,count:hits.length})})});
    await pg.route(/food\/usda/,r=>r.fulfill({status:200,contentType:'application/json',body:'{"foods":[]}'}));
  };
  let P;
  try{P=await boot({lang:'en',seed:'lifter',wire})}catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){fail++;console.log('FAIL the app did not boot');console.log('\n'+pass+' passed, '+fail+' failed');process.exitCode=1;return}
  const pg=P.page;
  async function shopAsked(q){
    await pg.evaluate(()=>{NAV=[];setTab('food');openSearch('food')});await pg.waitForTimeout(200);
    asked.length=0;
    await pg.fill('#sq',q);
    await pg.waitForTimeout(1500);
    const u=asked.filter(x=>/search\.openfoodfacts\.org\/search\?/.test(x)).pop();
    if(!u)throw new Error('Open Food Facts was not asked; asked: '+asked.join(' '));
    return new URL(u).searchParams.get('q');
  }
  for(const [q,want] of [['uhtxrf','гречка'],['chiken','chicken'],['grechka','гречка'],['granola','granola'],['tine lettmelk','tine lettmelk']])
    await t('typed "'+q+'" in the food search, Open Food Facts is asked for "'+want+'"',async()=>eq(await shopAsked(q),want));
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
