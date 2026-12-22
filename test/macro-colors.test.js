/* OVERHUMAN — the three macros wear one colour each, everywhere

   What Ivan saw (11 Dec): Food · Strategy drew protein / fat / carbs red,
   yellow and green; the Diary drew them grey, brown and grey, with dots of
   other colours again. "One colour for fat, others for protein and carbs —
   and that logic everywhere in the app." The colours are three kit tokens,
   --macro-protein / --macro-fat / --macro-carbs, for the light and the dark
   theme (decisions M1), and over-the-target is a signal of its own
   (--macro-over, --macro-over-hatch), never a change of the macro's colour.

   Checked here, from index.html itself and by independent formulas:
     1. both themes define the three tokens;
     2. each is at least 3:1 (WCAG 2.x, graphics) on the page and on a card;
     3. the three stay apart (CIELAB ΔE76 >= 20) for normal vision and under
        protanopia, deuteranopia and tritanopia (Machado, Oliveira & Fernandes
        2009, severity 1.0, applied in linear RGB);
     4. no code paints a macro with its own colour: a line of public/js that
        names a macro and carries a hex or rgb() colour is red, as is any of
        the old macro hexes anywhere. MACRO_OK lists the lines that still do
        (the Diary, owned by 🎨D's redesign); it may only get shorter.

     node test/macro-colors.test.js                                          */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public');
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

/* ---------- the themes, read off the CSS ---------- */
const dark=html.slice(html.indexOf(':root{'),html.indexOf('@media (prefers-color-scheme:light)'));
const light=html.slice(html.indexOf(':root[data-theme="light"]{'));
const tok=(block,name)=>{const m=block.match(new RegExp('--'+name+':\\s*(#[0-9A-Fa-f]{6})'));return m&&m[1]};
const THEMES={dark:{},light:{}};
for(const [th,b] of [['dark',dark],['light',light]])
  for(const k of ['macro-protein','macro-fat','macro-carbs','bg','tile'])THEMES[th][k]=tok(b,k);

/* ---------- colour arithmetic, written from the published formulas ---------- */
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const lin=c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);
const unlin=c=>{c=Math.min(1,Math.max(0,c));return c<=0.0031308?12.92*c:1.055*Math.pow(c,1/2.4)-0.055};
const lum=h=>{const [r,g,b]=hex(h).map(lin);return 0.2126*r+0.7152*g+0.0722*b};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)};
/* Machado et al. 2009, severity 1.0 */
const CVD={
  normal:[[1,0,0],[0,1,0],[0,0,1]],
  protanopia:[[0.152286,1.052583,-0.204868],[0.114503,0.786281,0.099216],[-0.003882,-0.048116,1.051998]],
  deuteranopia:[[0.367322,0.860646,-0.227968],[0.280085,0.672501,0.047413],[-0.011820,0.042940,0.968881]],
  tritanopia:[[1.255528,-0.076749,-0.178779],[-0.078411,0.930809,0.147602],[0.004733,0.691367,0.303900]]};
const sim=(h,m)=>{const v=hex(h).map(lin);return m.map(r=>unlin(r[0]*v[0]+r[1]*v[1]+r[2]*v[2]))};
const lab=rgb=>{const [r,g,b]=rgb.map(lin);
  const X=(0.4124*r+0.3576*g+0.1805*b)/0.95047,Y=0.2126*r+0.7152*g+0.0722*b,Z=(0.0193*r+0.1192*g+0.9505*b)/1.08883;
  const f=x=>x>0.008856?Math.cbrt(x):7.787*x+16/116;return[116*f(Y)-16,500*(f(X)-f(Y)),200*(f(Y)-f(Z))]};
const dE=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

/* the arithmetic itself, against values worked by hand */
t('the formulas: white on black 21:1, #777777 on white 4.48:1, ΔE of white and black 100',function(){
  ok(Math.abs(contrast('#FFFFFF','#000000')-21)<0.01,'21');
  ok(Math.abs(contrast('#777777','#FFFFFF')-4.48)<0.01,String(contrast('#777777','#FFFFFF')));
  ok(Math.abs(dE(lab([1,1,1]),lab([0,0,0]))-100)<0.1,'100');
});

const M=['macro-protein','macro-fat','macro-carbs'];
for(const th of ['dark','light']){
  const T=THEMES[th];
  t(th+': the three macro tokens exist',function(){M.forEach(k=>ok(T[k],'--'+k+' is not defined in the '+th+' theme'))});
  t(th+': each macro is at least 3:1 on the page and on a card',function(){
    M.forEach(k=>['bg','tile'].forEach(s=>{const c=contrast(T[k],T[s]);ok(c>=3,'--'+k+' '+T[k]+' on --'+s+' '+T[s]+' is '+c.toFixed(2)+':1')}));
  });
  for(const v of Object.keys(CVD))t(th+': the three stay apart with '+v+' (ΔE >= 20)',function(){
    const L=M.map(k=>lab(sim(T[k],CVD[v])));
    [[0,1],[0,2],[1,2]].forEach(([a,b])=>{const d=dE(L[a],L[b]);ok(d>=20,M[a]+' / '+M[b]+' ΔE '+d.toFixed(1))});
  });
}
t('over the target is its own signal: --macro-over and --macro-over-hatch exist and do not reuse a macro colour',function(){
  const o=(dark.match(/--macro-over:\s*([^;]+);/)||[])[1],h=(dark.match(/--macro-over-hatch:\s*([^;]+);/)||[])[1];
  ok(o&&h,'missing');ok(!/macro-(protein|fat|carbs)/.test(o+h),'it is a macro colour: '+o+' / '+h);
});

/* ---------- the code ---------- */
const OLD=/#F08A6C|#EFC45E|#6BC48E/i;
const MACRO=/(Білок|Білки|Жири|Вуглеводи|protein|\bfat\b|carb|macro|\bm-[pfc]\b|--m[pfc]\b)/i;
const COLOR=/#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b|rgba?\(|var\(--(?!macro-|mp\b|mf\b|mc\b)(ok|warn|bad|cool|signal|violet|pink|accent)\b/;
/* Lines that still paint a macro their own way. 🎨D's Weekly-nutrition / Diary work takes them out; the list only shrinks. */
const MACRO_OK=new Set(JSON.parse(fs.readFileSync(path.join(__dirname,'macro-colors.baseline.json'),'utf8')));
/* the app's own code: not vendored libraries, not the food drawings (their own fills) */
function files(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?(e.name==='vendor'?[]:files(path.join(d,e.name))):/\.js$/.test(e.name)&&!/^(food-icons|basic-art)\.js$/.test(e.name)?[path.join(d,e.name)]:[])}
const found=[];
files(path.join(ROOT,'js')).forEach(f=>fs.readFileSync(f,'utf8').split('\n').forEach(l=>{
  if(MACRO.test(l)&&COLOR.test(l))found.push(path.relative(ROOT,f)+': '+l.trim().slice(0,120));
}));
const cssOld=html.split('\n').filter(l=>OLD.test(l));
t('none of the old macro colours is left anywhere',function(){
  const js=files(path.join(ROOT,'js')).filter(f=>OLD.test(fs.readFileSync(f,'utf8')));
  ok(!cssOld.length&&!js.length,cssOld.concat(js).join(' | '));
});
t('no new line of code paints a macro with a colour of its own (MACRO_OK: '+MACRO_OK.size+')',function(){
  const extra=found.filter(x=>!MACRO_OK.has(x));
  ok(!extra.length,'use var(--macro-protein|fat|carbs):\n    '+extra.join('\n    '));
});
t('the baseline only shrinks: every listed line still exists',function(){
  const gone=[...MACRO_OK].filter(x=>found.indexOf(x)<0);
  ok(!gone.length,'fixed — take them out of test/macro-colors.baseline.json:\n    '+gone.join('\n    '));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
