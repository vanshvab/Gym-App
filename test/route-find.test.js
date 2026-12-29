/* Finding an address for a route on the phone (domain/route-find.js; Ivan, 29 Dec: «Воно всі маршрути має… всі адреси має»).

   Tried on the real register: a cut of Kartverket's Matrikkelen - Adresse (CSV of 26 Dec 2026, © Kartverket, CC BY 4.0) made
   by scripts/maps/build_addresses.py (test/fixtures/addr-oslo.json: five street names wherever they stand in Norway, and
   the numbers of Nobels gate in Oslo). The expected places are the register's own coordinates, read off the CSV.

     node test/route-find.test.js                                                                 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ctx={console,Math,JSON,Object,Array,Map,Set,Infinity,String,Number};
vm.createContext(ctx);
const src=f=>fs.readFileSync(path.join(__dirname,'..','public','js','domain',f),'utf8');
vm.runInContext(src('route-plan.js')+'\n'+src('route-find.js')+
  '\n;globalThis.F={routeFind,routeFindParse,routeFindNumber,routeFindFold};',ctx);
const F=ctx.F, X=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','addr-oslo.json'),'utf8'));
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
const OSLO=[59.9139,10.7522], GRAN=[60.36,10.56];

t('"Nobels gate 32B, Oslo" reads as street, number and town',()=>eq(F.routeFindParse('Nobels gate 32B, Oslo'),{words:'nobels gate',nr:'32B',town:'oslo'}));
t('A number typed with a space before its letter is one number',()=>eq(F.routeFindParse('Nobels gate 32 b').nr,'32B'));
t('ø, å and æ are found when typed without them',()=>eq(F.routeFindFold('Thorvald Meyers gåte Ærø'),'thorvald meyers gate aero'));
t('Nobels gate near Oslo comes first, the one in Brandbu second',()=>{
  const r=F.routeFind(X.streets,'nobels',OSLO); ok(r.length>=2,'found '+r.length);
  eq([r[0].town,r[1].town],['Oslo','Brandbu']);
});
t('Near Gran it is the other way round',()=>eq(F.routeFind(X.streets,'nobels gate',GRAN)[0].town,'Brandbu'));
t('A town after the comma keeps only that town',()=>{
  const r=F.routeFind(X.streets,'Nobels gate, Brandbu',OSLO); eq(r.map(x=>x.town),['Brandbu']);
});
t('Words may be the start of each word: "thor mey" finds Thorvald Meyers gate',()=>
  ok(F.routeFind(X.streets,'thor mey',OSLO).some(x=>x.name==='Thorvald Meyers gate')));
t('No more than 8 streets for "Storgata", the commonest name',()=>{
  const r=F.routeFind(X.streets,'storgata',OSLO); eq(r.length,8); ok(r.every(x=>x.name==='Storgata'));
});
t('One letter is not a search',()=>eq(F.routeFind(X.streets,'n',OSLO).length,0));
t('Nobels gate 1A stands where the register puts it',()=>{
  const r=F.routeFind(X.streets,'Nobels gate 1A, Oslo',OSLO)[0];
  const p=F.routeFindNumber(X.sq,r.row,r.nr,X.streets); ok(p,'no number');
  /* the CSV row: Nobels gate 1A, 0268 OSLO, Nord 59.91617, Øst 10.69797 */
  ok(Math.abs(p[0]-59.91617)<2e-5&&Math.abs(p[1]-10.69797)<2e-5,'at '+p);
});
t('A number the street does not have is null',()=>{
  const r=F.routeFind(X.streets,'Nobels gate 999, Oslo',OSLO)[0]; eq(F.routeFindNumber(X.sq,r.row,r.nr,X.streets),null);
});
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
