/* OVERHUMAN — heights in tunnels, on bridges and ferries, ferries kept apart, loops (scripts/maps/stretches.py), run in Python
   itself, with nothing installed. The fixture is the real road through Svotunnelen in Rogaland with real heights.

     node test/maps-stretches.test.js */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e.stderr?String(e.stderr):e.message))}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+' want '+b+' ± '+d)}
/* py: the body of a function that is given `x` and returns what is wanted */
function py(body,x){
  const code='import sys,json\nsys.path.insert(0,sys.argv[1])\nfrom stretches import *\ndef f(x):\n'+body.split('\n').map(l=>'  '+l).join('\n')+'\nprint(json.dumps(f(json.load(sys.stdin))))';
  return JSON.parse(execFileSync('python3',['-B','-c',code,path.join(__dirname,'../scripts/maps')],{input:JSON.stringify(x),encoding:'utf8'}));
}
const S=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/maps/svotunnelen.json'),'utf8'));
/* metres up, counted from 10 m on: the usual way, written here apart from the builder's */
const climb=h=>{let lo=h[0],hi=h[0],up=0,on=false;h.forEach(v=>{if(on){if(v>hi)hi=v;else if(hi-v>=10){up+=hi-lo;on=false;lo=v}}else if(v<lo)lo=v;else if(v-lo>=10){on=true;hi=v}});return up+(on?hi-lo:0)};
const D=1/111195, L=m=>[10,60+m*D];      // due north, metres

t('a road through a mountain: the mountain over the tunnel is not climbed',()=>{
  const h=py('L = along(x["line"])[-1]; n = len(x["h"]); at = [L * i / (n - 1) for i in range(n)]\na, b = [s * L for s in x["tunnel"]]\nreturn level(at, x["h"], [[a, b, "tunnel"]], lambda m: x["portals"][0] if m == a else x["portals"][1], L)',S);
  const raw=climb(S.h), n=S.h.length-1, i=Math.floor(S.tunnel[0]*n), j=Math.ceil(S.tunnel[1]*n);
  /* by hand: from the lowest place before the tunnel up to the highest after it, the far portal's side; nothing between is higher */
  const want=Math.max(S.portals[1],...S.h.slice(j))-Math.min(...S.h.slice(0,i+1));
  if(!(raw>800))throw new Error('the fixture has lost its mountain: '+raw); near(climb(h),want,3); if(want>60)throw new Error('want '+want);
  is(h.slice(0,i),S.h.slice(0,i),'outside nothing moves'); is(h.slice(j+1),S.h.slice(j+1)); near(h[Math.round((S.tunnel[0]+S.tunnel[1])/2*n)],(S.portals[0]+S.portals[1])/2,.2,'half way: the mean of the portals');
});
t('a bridge and a ferry too; a line that begins inside a tunnel keeps the height it comes out at',()=>{
  const at=[0,100,200,300,400], f=(h,sp,g)=>py('return level(x[0], x[1], x[2], lambda m: dict(x[3])[round(m)], 400)',[at,h,sp,g]);
  is(f([50,50,5,60,60],[[100,300,'bridge']],[[100,50],[300,60]]),[50,50,55,60,60]); is(f([3,0,0,0,7],[[0,400,'boat']],[[0,3],[400,7]]),[3,4,5,6,7]);
  is(f([700,800,90,80,70],[[0,200,'tunnel']],[[0,700],[200,90]]),[90,90,90,80,70]); is(f([70,80,90,800,700],[[200,400,'tunnel']],[[200,90],[400,700]]),[70,80,90,90,90]);
});
t('"there is a tunnel" is read by the metre, not for the whole road, and by metres, not by degrees',()=>{
  /* 1000 m east and then 1000 m north at 60°: a degree east is half as long, so half of the way in degrees is only 750 m along */
  const E=[[10,60],[10+1000*D/Math.cos(60*Math.PI/180),60],[10+1000*D/Math.cos(60*Math.PI/180),60+1000*D]];
  const r=py('c, at, new = marked(x, [0, .25, .5, 1]); d = along(c)\nreturn [[round(d[at[s]]) for s in (0, .25, .5, 1)], len(c), len(new)]',E); is(r,[[0,500,1000,2000],4,1]);
  const p=py('c, at, new = marked(x, [.2, .3]); k = {(c[i], c[i + 1]): "tunnel" for i in range(at[.2], at[.3])}\nf = lambda l: [[round(a), round(b), q] for a, b, q in parts(l, k)]\nreturn [f(c), f(c[::-1])]',E);
  is(p,[[[400,600,'tunnel']],[[1400,1600,'tunnel']]],'200 m of 2000, the other way round too');
});
t('two halves of one tunnel are one: their join is not a portal; a tunnel and the bridge after it are two',()=>{
  is(py('l = [tuple(p) for p in x]; k = dict(zip(zip(l, l[1:]), [None, "tunnel", "tunnel", "bridge", None]))\nreturn [[round(a), round(b), q] for a, b, q in parts(l, k)]',[0,100,250,400,500,700].map(L)),[[100,400,'tunnel'],[400,500,'bridge']]);
});
t('ferries are kept apart, in km along the line; tunnels and bridges are ridden',()=>
  is(py('return boats(x)',[[1000,1500,'tunnel'],[137590,157700,'boat'],[200000,200100,'bridge'],[242130,244180,'boat']]),[[137.59,157.7],[242.13,244.18]]));
t('a round tour is one when its source says so, though its ends lie apart; else when they meet',()=>
  is(py('return [bool(is_loop(*q)) for q in x]',[[1.9,266.3,'yes'],[1.9,266.3,null],[.1,5,null],[.1,5,'no'],[.1,.5,null],[3,20,'no']]),[true,false,true,true,false,false]));
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
