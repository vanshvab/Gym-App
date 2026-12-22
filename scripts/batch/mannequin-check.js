#!/usr/bin/env node
/* OVERHUMAN — the mannequin beside a movement against the catalogue: $0, no
   model, no key.

     node scripts/batch/mannequin-check.js [--json] [--out file.md]

   Ivan, 7 Dec: a list of movements shows each one as the mannequin with its
   target muscle lit in the body map's violet and its assisting muscles pale
   (exPic(e, size, {fig:1}), CLAUDE.md "Design"). Ivan, 21 Dec, among what he
   asked to be sure of: the muscle highlighting.

   What runs is the app's own drawing code, not a copy of it: ui/muscle-icon.js
   (exPic → musThumb, mtSprite, mtFrame), ui/body.js and domain/body-map.js
   over the real catalogue and both body maps, in a VM with the smallest DOM
   those functions use (an element store that keeps the ids the sprite puts on
   the page, so `has()` in musThumb answers as in the browser). For every
   movement that names a muscle, on the male and the female figure, it reads
   which groups the thumbnail paints in the target colour (--pick) and the
   assisting one (--mt-sec), and compares them with the entry's pri and sec.

   The sculpted figure (ui/body-figure.js) stands in for that drawing once its
   pictures have loaded; there are none in a VM, so what is read here is the
   drawing under it. Both take the side and the muscles from the same mtFrame
   and pri / sec, and test/body-figure.test.js checks the figure itself.

   Reported, per figure:
     pri-unlit   a target muscle the thumbnail does not light (it is on the
                 other side of the body from the one drawn, or the map has no
                 layer for it);
     sec-unlit   the same for an assisting muscle;
     extra       a lit group the entry does not name (should never happen);
     shape-shared
                 a group drawn with another group's shape (sdelt on the front
                 and rear deltoid shapes, abduct on the glute shape, neckflex
                 on the neck): what is lit is right only approximately;
     no-layer    a muscle key with no layer on either side of a figure. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','..');
const C=require('./jobs/catalogue.js');

const UI_FILES=['domain/body-map.js','data/body-male.js','data/body-female.js','ui/body.js','data/body-figure.js','ui/body-figure.js','ui/muscle-icon.js'];
/* The smallest DOM mtSprite / musThumb read: body.appendChild, getElementById,
   querySelector, createElement('div') with an innerHTML that registers ids. */
function fakeDom(){
  const ids=new Set();
  const el=()=>{const e={_html:'',firstChild:null,remove(){},set innerHTML(h){this._html=h;for(const m of h.matchAll(/\sid="([^"]+)"/g))ids.add(m[1]);this.firstChild={remove(){}}},get innerHTML(){return this._html}};return e};
  return {ids,document:{body:{appendChild(){}},getElementById:id=>ids.has(id)?{}:null,querySelector:()=>null,createElement:()=>el()}};
}
function boot(root,sex){
  const dom=fakeDom();
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,parseFloat,parseInt,isNaN,RegExp,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},api:async()=>null,signedIn:()=>false,toast(){},
    document:dom.document,mn:k=>k,t:k=>k,exIconUse:()=>'',EX_ICON:{}};
  vm.createContext(ctx);
  const files=C.FILES.concat(UI_FILES);
  const src=files.map(f=>fs.readFileSync(path.join(root||ROOT,'public/js',f),'utf8')).join('\n;\n');
  /* the figure: SEX() (core/store.js) reads the profile, so the profile is set after the files load */
  vm.runInContext(src+'\n;ST.profile=ST.profile||{};ST.profile.sex='+JSON.stringify(sex)+';globalThis.__o={CAT,MUS,exPic,musIconKey,mtFrame,bodyData,bodySide,bodyGroups,BODY_LAYERS,EX_MERGED};',ctx);
  return ctx.__o;
}
/* Which groups one thumbnail paints, by colour. */
function litOf(html,spriteId){
  const pri=new Set(),sec=new Set(),re=new RegExp('<use href="#'+spriteId+'-([a-z]+)-([fb])" fill="var\\(--(pick|mt-sec)\\)"','g');
  for(const m of html.matchAll(re))(m[3]==='pick'?pri:sec).add(m[1]);
  return {pri,sec};
}
/* The groups with a layer on each side of a figure. */
function groupsBySide(o,fig){
  const out={f:new Set(),b:new Set()};
  for(const side of ['f','b'])for(const id of Object.keys(fig[side]||{})){if(o.bodySide(fig,fig[side][id])!==side)continue;o.bodyGroups(id).forEach(g=>out[side].add(g))}
  return out;
}
function check(root){
  const res={figures:{}};
  for(const sex of ['m','f']){
    const o=boot(root,sex), fig=o.bodyData(), spriteId='mtsprite-'+sex, sides=groupsBySide(o,fig);
    if(fig!==o.bodyData(sex))throw new Error('ASSUMPTION BROKEN: the '+sex+' figure is not the one drawn');
    const rows=[], noLayer=Object.keys(o.MUS).filter(k=>!sides.f.has(k)&&!sides.b.has(k));
    const shapeShared={};
    for(const [g,ls] of Object.entries(o.BODY_LAYERS))for(const [g2,ls2] of Object.entries(o.BODY_LAYERS))if(g!==g2&&ls.some(l=>ls2.includes(l)))(shapeShared[g]=shapeShared[g]||new Set()).add(g2);
    const cat=o.CAT.filter(e=>e.pri&&e.pri.length);
    for(const e of cat){
      const html=o.exPic(e,48,{fig:1}), lit=litOf(html,spriteId), side=o.mtFrame(o.musIconKey(e)).side;
      const priUnlit=e.pri.filter(k=>!lit.pri.has(k)), secUnlit=e.sec.filter(k=>!e.pri.includes(k)&&!lit.sec.has(k));
      const extra=[...lit.pri].filter(k=>!e.pri.includes(k)).concat([...lit.sec].filter(k=>!e.sec.includes(k)));
      const why=k=>sides[side].has(k)?'?':(sides[side==='f'?'b':'f'].has(k)?'on the '+(side==='f'?'back':'front'):'no layer');
      if(priUnlit.length||secUnlit.length||extra.length)rows.push({id:e.id,name:e.name,side:side==='f'?'front':'back',pri:e.pri,sec:e.sec,
        priUnlit:priUnlit.map(k=>k+' ('+why(k)+')'),secUnlit:secUnlit.map(k=>k+' ('+why(k)+')'),extra});
    }
    res.figures[sex]={movements:cat.length,rows,noLayer,shapeShared:Object.fromEntries(Object.entries(shapeShared).map(([k,v])=>[k,[...v]]))};
  }
  return res;
}
function markdown(r){
  const out=['## The mannequin against the catalogue (by script, $0)',''];
  for(const [sex,f] of Object.entries(r.figures)){
    const p=f.rows.filter(x=>x.priUnlit.length), s=f.rows.filter(x=>x.secUnlit.length), x=f.rows.filter(x=>x.extra.length);
    out.push('### '+(sex==='m'?'Male':'Female')+' figure: '+f.movements+' movements','',
      '- target muscle not lit: '+p.length+'; assisting muscle not lit: '+s.length+'; lit but not named: '+x.length,
      '- muscle keys with no layer on either side: '+(f.noLayer.join(', ')||'none'),
      '- groups drawn with another group\'s shape: '+Object.entries(f.shapeShared).map(([k,v])=>k+' ↔ '+v.join('/')).join('; '),'',
      '| Movement | id | Drawn | Target not lit | Assisting not lit | Lit, not named |','|---|---|---|---|---|---|',
      ...f.rows.map(x=>'| '+x.name+' | `'+x.id+'` | '+x.side+' | '+(x.priUnlit.join(', ')||'—')+' | '+(x.secUnlit.join(', ')||'—')+' | '+(x.extra.join(', ')||'—')+' |'),'');
  }
  return out.join('\n');
}
if(require.main===module){
  const a=process.argv.slice(2), r=check(ROOT), i=a.indexOf('--out');
  if(a.includes('--json'))console.log(JSON.stringify(r,null,1));
  else if(i>=0)fs.writeFileSync(a[i+1],markdown(r)+'\n');
  else console.log(markdown(r));
}
module.exports={check,markdown,litOf,fakeDom};
