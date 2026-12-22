/* OVERHUMAN — which named mountains a walk went up (domain/summits.js)

   Ivan, 22 Dec: «має відображатися місця, де я був, де я ходив, саме вершини, назви вершин».
   On real recordings and real GeoNames rows (test/fixtures/summits/README.md). The expected
   mountains and distances come from a separate slow search in Python, not from the app.

     node test/summits.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+' want '+b+' ±'+d)}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const ctx={console,Math,JSON,Object,Array,String,Number,isFinite}; vm.createContext(ctx);
for(const f of ['public/js/domain/geo.js','public/js/domain/summits.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f});
const {summitRows,summitsOn,locKm}=ctx;
const read=n=>{const d=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','summits',n+'.json'),'utf8'));
  return{pts:d.pts.map(p=>({lat:p[0],lon:p[1],alt:p[2]})),names:summitRows(d)}};
/* The list keeps places to 0.0001 degree, so a point may move by up to 5.6 m north and 4.1 m east: 7 m, and 1 for the whole metre. */
const ROUND=8;
const n=list=>list.map(x=>x.n).sort();
const BH=read('blue-hills'), MO=read('mojstrovka'), ZB=read('zbevnica');

t('a ride over Great Blue Hill went up Great Blue Hill, 93 m from its point, once',()=>{
  const r=summitsOn(BH.pts,BH.names);
  is(r.sure.map(x=>[x.n,x.h]),[['Great Blue Hill',183]]); near(r.sure[0].m,93,ROUND);
});
t('the little hills whose point is 137 to 183 m from a top are asked about, never claimed',()=>{
  is(n(summitsOn(BH.pts,BH.names).maybe),['Boyce Hill','Burnt Hill','Hemenway Hill','Houghton Hill']);
});
t('Wolcott Hill, passed 23 m away with no top there, is not mentioned',()=>{
  const r=summitsOn(BH.pts,BH.names); ok(n(r.sure.concat(r.maybe)).indexOf('Wolcott Hill')<0);
});
t('a climb that passes the Vršič pass 43 m from its name is not a summit, and the unlisted top is not renamed',()=>{
  is(summitsOn(MO.pts,MO.names),{sure:[],maybe:[]});
});
t('Žbevnica, whose point is 176 m from the real top, is a question',()=>{
  const r=summitsOn(ZB.pts,ZB.names); is([r.sure,n(r.maybe)],[[],['Žbevnica']]); near(r.maybe[0].m,176,ROUND);
});
t('a recording that stops on the top has no way down in it: a question',()=>{
  const top=BH.pts.reduce((b,p,i)=>p.alt>BH.pts[b].alt?i:b,0), r=summitsOn(BH.pts.slice(0,top+1),BH.names);
  is([n(r.sure),n(r.maybe).indexOf('Great Blue Hill')>=0],[[],true]);
});
t('a track with no heights claims nothing and asks only where it came within 100 m',()=>{
  const r=summitsOn(BH.pts.map(p=>({lat:p.lat,lon:p.lon})),BH.names);
  is([r.sure,n(r.maybe)],[[],['Breeze Hill','Great Blue Hill','Wolcott Hill']]);
});
t('a height 60 m off the registered one, or a place known to a whole minute only, is a question',()=>{
  const gb=BH.names.find(x=>x.n==='Great Blue Hill');                    // its track top: 216 m
  is(summitsOn(BH.pts,[Object.assign({},gb,{h:277})]).sure,[]);
  is(n(summitsOn(BH.pts,[Object.assign({},gb,{h:275})]).sure),['Great Blue Hill']);
  is(summitsOn(BH.pts,[Object.assign({},gb,{rough:true})]).sure,[]);
});
t('nothing recorded, or no names: nothing said',()=>{
  is([summitsOn([],BH.names),summitsOn(null,BH.names),summitsOn(BH.pts,[]),summitsOn([{lat:NaN,lon:1}],BH.names)],Array(4).fill({sure:[],maybe:[]}));
});

/* The list that ships. Heights and places as published for these mountains. */
const NO=summitRows(JSON.parse(fs.readFileSync(path.join(ROOT,'public','data','summits-no.json'),'utf8')));
t('Norway: its best known tops are in the list, where they stand and as high as they are',()=>{
  [['Galdhøpiggen',2469,61.6364,8.3125],['Snøhetta',2286,62.3199,9.2677],['Gaustatoppen',1883,59.8542,8.6492]].forEach(([name,h,lat,lon])=>{
    const x=NO.filter(k=>k.n===name).sort((a,b)=>locKm(a.lat,a.lon,lat,lon)-locKm(b.lat,b.lon,lat,lon))[0];
    ok(x&&x.h===h&&locKm(x.lat,x.lon,lat,lon)<.1,name+' '+JSON.stringify(x));
  });
});
t('Norway: every row is a place in Norway with a name, and no height stands in for a missing one',()=>{
  ok(NO.length>20000,'rows '+NO.length);
  ok(NO.every(k=>k.n&&k.lat>57&&k.lat<81.5&&k.lon>-10&&k.lon<34&&k.h>=0&&k.h<=2469),'a row out of bounds: '+JSON.stringify(NO.find(k=>!(k.n&&k.lat>57&&k.lat<81.5&&k.lon>-10&&k.lon<34&&k.h>=0&&k.h<=2469))));
  ok(NO.some(k=>k.h===0),'GeoNames has no height for most: they must stay without one');
});
t('the credit GeoNames asks for ships beside the list',()=>{
  ok(/GeoNames/.test(fs.readFileSync(path.join(ROOT,'public','data','summits.LICENSE.txt'),'utf8')));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
