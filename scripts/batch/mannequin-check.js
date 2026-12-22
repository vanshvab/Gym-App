#!/usr/bin/env node
/* OVERHUMAN — the mannequin beside a movement against the catalogue: $0, no
   model, no key.

     node scripts/batch/mannequin-check.js [--json] [--out file.md]

   Ivan, 7 Dec: a list of movements shows each one as the mannequin with its
   target muscle lit in the body map's violet and its assisting muscles pale
   (exPic(e, size, {fig:1}), CLAUDE.md "Design"). Ivan, 21 Dec, among what he
   asked to be sure of: the muscle highlighting.

   What runs is the app's own drawing code, not a copy of it: bplThumb
   (ui/body-figure.js) over the real catalogue, in a VM. For every movement
   that names a muscle, on the male and the female figure, it reads which
   pieces of the picture the tile lays over the body (BPL_TILE,
   data/body-figure.js): '-m' the target, '-s' the assisting one, and compares
   them with the entry's pri and sec. test/body-figure.test.js checks the
   pictures themselves.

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
function boot(root,sex){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,parseFloat,parseInt,isNaN,RegExp,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},api:async()=>null,signedIn:()=>false,toast(){},
    mn:k=>k,t:k=>k,exIconUse:()=>'',EX_ICON:{}};
  vm.createContext(ctx);
  const files=C.FILES.concat(UI_FILES);
  const src=files.map(f=>fs.readFileSync(path.join(root||ROOT,'public/js',f),'utf8')).join('\n;\n');
  /* the figure: SEX() (core/store.js) reads the profile, so the profile is set after the files load */
  vm.runInContext(src+'\n;ST.profile=ST.profile||{};ST.profile.sex='+JSON.stringify(sex)+';globalThis.__o={CAT,MUS,musIconKey,bplThumb,bplSex,BPL_TILE,BPL_MAP,BODY_LAYERS,EX_MERGED};',ctx);
  return ctx.__o;
}
/* Which groups one tile lights: each background layer is a cell of the picture, and the cell has a name. */
function litOf(html,T){
  const pri=new Set(),sec=new Set(),names={}; Object.keys(T.i).forEach(k=>{names[T.i[k]]=k});
  /background-position:([^;]+)/.exec(html)[1].split(',').forEach(function(p){
    const [x,y]=p.split(' ').map(parseFloat), n=names[Math.round(y/100*(T.rows-1))*T.cols+Math.round(x/100*(T.cols-1))], m=/ (\w+)-([ms])$/.exec(n);
    if(m)(m[2]==='m'?pri:sec).add(m[1]);
  });
  return {pri,sec};
}
/* The groups with a piece on each side of a figure. */
function groupsBySide(o,sex){
  const out={front:new Set(),back:new Set()};
  Object.keys(o.BPL_MAP[sex].p).forEach(k=>{const m=/^(front|back) (\w+)-m$/.exec(k); if(m)out[m[1]].add(m[2])});
  return out;
}
const BACK_FRAMES=['bup','barm','bleg','calf'];
function check(root){
  const res={figures:{}};
  for(const sex of ['m','f']){
    const o=boot(root,sex), name=sex==='m'?'man':'woman', sides=groupsBySide(o,name);
    if(o.bplSex()!==name)throw new Error('ASSUMPTION BROKEN: the '+sex+' figure is not the one drawn');
    const rows=[], noLayer=Object.keys(o.MUS).filter(k=>!sides.front.has(k)&&!sides.back.has(k));
    const shapeShared={};
    for(const [g,ls] of Object.entries(o.BODY_LAYERS))for(const [g2,ls2] of Object.entries(o.BODY_LAYERS))if(g!==g2&&ls.some(l=>ls2.includes(l)))(shapeShared[g]=shapeShared[g]||new Set()).add(g2);
    const cat=o.CAT.filter(e=>e.pri&&e.pri.length);
    for(const e of cat){
      const lit=litOf(o.bplThumb(e),o.BPL_TILE), side=BACK_FRAMES.includes(o.BPL_TILE.f[o.musIconKey(e)])?'back':'front', other=side==='front'?'back':'front';
      const priUnlit=e.pri.filter(k=>!lit.pri.has(k)), secUnlit=e.sec.filter(k=>!e.pri.includes(k)&&!lit.sec.has(k));
      const extra=[...lit.pri].filter(k=>!e.pri.includes(k)).concat([...lit.sec].filter(k=>!e.sec.includes(k)));
      const why=k=>sides[side].has(k)?'outside the tile':(sides[other].has(k)?'on the '+other:'no layer');
      if(priUnlit.length||secUnlit.length||extra.length)rows.push({id:e.id,name:e.name,side:side,pri:e.pri,sec:e.sec,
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
module.exports={check,markdown,litOf};
