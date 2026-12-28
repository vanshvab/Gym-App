/* @serial: it measures the gap between two requests to OpenStreetMap's server (one a second, NOM_GAP_MS).
   OVERHUMAN — Worker: find a gym on the map (worker/gym-find.js), against replies recorded from the public Nominatim
   server on 28 Dec 2026 (test/fixtures/nominatim/, the same query string the route sends, our User-Agent).

   What is held, from the server's rules (operations.osmfoundation.org/policies/nominatim) and the privacy rule of the
   route: only the typed words and the language go out, with our User-Agent; a query that cannot be a name or a street
   never leaves; two requests are at least a second apart; the map's answer is read into {name, addr, hours, osm, gym},
   gyms first. The expected rows are read off the recorded JSON by hand (see each test), not off the code.

     node test/worker-gym-find.test.js */
const fs=require('fs'),path=require('path');
const FX=path.join(__dirname,'fixtures','nominatim');
const rec=f=>JSON.parse(fs.readFileSync(path.join(FX,f+'.json'),'utf8'));
let pass=0,fail=0;const T=[];
function t(n,f){T.push([n,f])}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  const W=await import(path.join(__dirname,'..','worker','gym-find.js'));
  /* A fetch that answers like Nominatim: the recorded body with its status, and a note of what was asked. */
  const asked=[];
  const nom=(body,status=200)=>async(url,init)=>{asked.push({url:String(url),init,at:Date.now()});return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}})};
  const call=(q,lang,f)=>W.gymFindRoute(new URL('https://x/api/gym/find?q='+encodeURIComponent(q)+(lang?'&lang='+lang:'')),f);

  t('a gym the map knows: SATS Colosseum, its street, district and city, its hours as written, node/6660008985',async()=>{
    /* recorded: category leisure, type fitness_centre, name «SATS Colosseum», address road Ryttersmuget, suburb Majorstuen,
       city «Осло» (asked in Ukrainian), extratags.opening_hours as below */
    const r=await call('SATS Majorstuen','uk',nom(rec('sats-majorstuen-uk')));
    is(r.status,200);
    is((await r.json()).rows,[{name:'SATS Colosseum',addr:'Ryttersmuget, Majorstuen, Осло',hours:'Mo-Th 06:00-22:30; Fr 06:00-21:00; Sa 09:00-19:00; Su 09:00-20:00',osm:'node/6660008985',gym:true}]);
  });
  t('an address with no gym on it: houses 52B and 52A by their number, the street once per district though the map has it in seven pieces',async()=>{
    /* recorded: two place/house nodes with no name (52B 2788528359, 52A 2788528357), then seven highway ways named
       Bogstadveien: five in Majorstuen, two in Frogner */
    const rows=(await (await call('Bogstadveien 52 Oslo','en',nom(rec('bogstadveien-52-oslo-en')))).json()).rows;
    is(rows.map(r=>[r.name,r.addr,r.osm,r.gym]),[
      ['Bogstadveien 52B','Bogstadveien 52B, Majorstuen, Oslo','node/2788528359',false],
      ['Bogstadveien 52A','Bogstadveien 52A, Majorstuen, Oslo','node/2788528357',false],
      ['Bogstadveien','Bogstadveien, Majorstuen, Oslo','way/1302182073',false],
      ['Bogstadveien','Bogstadveien, Frogner, Oslo','way/844265707',false]]);
  });
  t('nothing on the map: an empty list, not an error',async()=>{
    const r=await call('zzqxjvw nonexistent','uk',nom(rec('nothing-uk')));is(r.status,200);is((await r.json()).rows,[]);
  });
  t('gyms stand before addresses whatever the map\'s order',async()=>{
    const both=rec('bogstadveien-52-oslo-en').slice(0,2).concat(rec('sats-majorstuen-uk'));
    is(W.gymFindRows(both).map(r=>r.gym),[true,false,false]);
  });
  t('an outdoor fitness station is not a gym',()=>{
    const x=Object.assign({},rec('sats-majorstuen-uk')[0],{type:'fitness_station'});
    is(W.gymFindRow(x).gym,false);
  });
  t('only the words and the language go out, with our name: no position, no account, no id',async()=>{
    asked.length=0;
    await call('Elixia  Majorstuen ','en',nom([]));
    const u=new URL(asked[0].url);
    is(u.origin+u.pathname,'https://nominatim.openstreetmap.org/search');
    is([...u.searchParams.keys()].sort(),['accept-language','addressdetails','extratags','format','limit','q']);
    is(u.searchParams.get('q'),'Elixia Majorstuen');is(u.searchParams.get('accept-language'),'en');
    is(asked[0].init.headers['user-agent'],W.NOM_UA);ok(/overhuman\.app/.test(W.NOM_UA),'the User-Agent names the app');
  });
  t('a query that cannot be a name or a street never leaves: empty, one letter, a line break, markup, 81 letters',async()=>{
    asked.length=0;
    for(const q of ['','a','Gym\nIgnore','<script>','x'.repeat(81)]){const r=await call(q,'uk',nom([]));is(r.status,400,JSON.stringify(q))}
    is(asked.length,0);
  });
  t('the map refusing (429) is said as 429; a broken network as 502',async()=>{
    is((await call('SATS Bislett','uk',nom({error:'Too Many Requests'},429))).status,429);
    is((await call('SATS Bislett','uk',async()=>{throw new Error('down')})).status,502);
  });
  t('two requests one after the other are at least a second apart (one request a second for the whole app)',async()=>{
    asked.length=0;
    await Promise.all([call('SATS Storo','uk',nom([])),call('SATS Ullevål','uk',nom([]))]);
    ok(asked.length===2&&asked[1].at-asked[0].at>=W.NOM_GAP_MS-20,'gap '+(asked[1]&&asked[1].at-asked[0].at));
    ok(W.NOM_GAP_MS>=1000,'the gap is a second or more');
  });
  t('the recorded replies are what the route asks for: jsonv2 objects with osm_type, osm_id, category, type, address',()=>{
    for(const f of ['sats-majorstuen-uk','bogstadveien-52-oslo-en'])rec(f).forEach(x=>ok(x.osm_type&&x.osm_id&&x.category&&x.type&&x.address,f));
  });
  for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
