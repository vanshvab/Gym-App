#!/usr/bin/env node
/* OVERHUMAN — put the pictures of the "fun fact" share card into the app.

   Ivan, 15 Dec, of the drawings first made for it: «Ми потім згенеруємо фото.
   Всі ці жахливі. Я завантажу пізніше». This takes his folder of pictures:

     node scripts/things-import.js <folder> [--out <dir>] [--list <file>]

   For each file it checks that
     · its name is an object of the card or one of its drawn scenes (SHARE_THINGS
       and SHARE_SCENES in domain/share-things.js), e.g. elephant.png, elephantpress.png;
     · it is square and at least 512 px;
     · the background is transparent (the four corners are see-through), so the
       picture sits on the card's own colour in dark and in light.
   A picture that passes is cut to the object itself (no empty border, so the
   card can size a plane by its length and a rocket by its height) and made a
   WebP in public/img/things/ whose longer side is 800 px at most — one object is
   drawn up to about 950 px wide on the card, and at 512 it was soft — or less
   where that is what brings it under 60 kB. This needs ImageMagick's
   `convert`; without it a PNG is kept as it is, after the same checks. Then
   data/body-things-art.js is written
   from what is in that folder — the list the card reads: an object with no
   picture is never offered. Last, it says which objects still have none.

   The checks read PNG itself (zlib); a WebP is read through ImageMagick.
   Exit 1 when a file was refused, so a bad picture is not missed.           */
const fs=require('fs'),path=require('path'),zlib=require('zlib'),cp=require('child_process');
const ROOT=path.join(__dirname,'..');
const MIN=512, SIZES=[800,720,640,560,512], BYTES=60000;

function arg(name,def){const i=process.argv.indexOf(name);return i>0&&process.argv[i+1]?process.argv[i+1]:def}
/* The ids, in the card's order, read off the domain file rather than copied: the objects, then their scenes. */
function thingIds(){
  const src=fs.readFileSync(path.join(ROOT,'public','js','domain','share-things.js'),'utf8');
  const objs=[...src.matchAll(/\['(\w+)',THING_\w+,'\w+'\]/g)].map(m=>m[1]);
  const scenes=Function('return '+/const SHARE_SCENES=(\{[\s\S]*?\});/.exec(src)[1])();
  return objs.concat(...objs.map(id=>scenes[id]||[]));
}
function hasConvert(){
  try{cp.execFileSync('convert',['-version'],{stdio:'ignore'});return true}catch(e){return false}
}

/* A PNG read far enough to know its size and the alpha of its corners. */
function readPng(buf){
  if(buf.readUInt32BE(0)!==0x89504e47)throw new Error('not a PNG');
  let p=8,w=0,h=0,depth=0,type=0,inter=0,trns=null;const idat=[];
  while(p<buf.length){
    const len=buf.readUInt32BE(p), kind=buf.toString('ascii',p+4,p+8), d=buf.subarray(p+8,p+8+len);
    if(kind==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);depth=d[8];type=d[9];inter=d[12]}
    else if(kind==='IDAT')idat.push(d);
    else if(kind==='tRNS')trns=d;
    else if(kind==='IEND')break;
    p+=12+len;
  }
  const ch={0:1,2:3,3:1,4:2,6:4}[type];
  if(!ch)throw new Error('unknown PNG colour type '+type);
  const alpha=type===4||type===6||(type===3&&trns);
  if(!alpha)return{w,h,alpha:false};
  if(depth!==8||inter)return{w,h,alpha:true,corners:null};     // read through ImageMagick instead
  const raw=zlib.inflateSync(Buffer.concat(idat)), bpp=ch, stride=w*bpp, out=Buffer.alloc(h*stride);
  for(let y=0;y<h;y++){
    const f=raw[y*(stride+1)], line=raw.subarray(y*(stride+1)+1,(y+1)*(stride+1)), o=y*stride;
    for(let x=0;x<stride;x++){
      const a=x>=bpp?out[o+x-bpp]:0, b=y?out[o-stride+x]:0, c=(x>=bpp&&y)?out[o-stride+x-bpp]:0;
      let v=line[x];
      if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;
      else if(f===4){const pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-2*c);v+=(pa<=pb&&pa<=pc)?a:(pb<=pc?b:c)}
      out[o+x]=v&255;
    }
  }
  const at=function(x,y){const i=y*stride+x*bpp;
    if(type===6)return out[i+3]/255;if(type===4)return out[i+1]/255;
    const k=out[i];return k<trns.length?trns[k]/255:1};
  return{w,h,alpha:true,corners:[at(0,0),at(w-1,0),at(0,h-1),at(w-1,h-1)]};
}
/* The same answers through ImageMagick, for a WebP or a PNG this reader skips. */
function readMagick(file){
  const f='%w %h %[opaque] %[fx:p{0,0}.a] %[fx:p{w-1,0}.a] %[fx:p{0,h-1}.a] %[fx:p{w-1,h-1}.a]';
  const o=cp.execFileSync('identify',['-format',f,file+'[0]'],{encoding:'utf8'}).trim().split(/\s+/);
  return{w:+o[0],h:+o[1],alpha:o[2]!=='True',corners:o.slice(3,7).map(Number)};
}

function check(file,ids,magick){
  const name=path.basename(file), ext=path.extname(name).toLowerCase(), id=path.basename(name,path.extname(name));
  if(ids.indexOf(id)<0)return{id,why:'"'+id+'" is not an object of the card ('+ids.length+' names: '+ids.slice(0,4).join(', ')+'…)'};
  if(ext!=='.png'&&ext!=='.webp')return{id,why:'a PNG or a WebP is wanted, this is '+(ext||'no type')};
  let m;
  try{m=ext==='.png'?readPng(fs.readFileSync(file)):null;
    if(!m||(m.alpha&&!m.corners)){if(!magick)return{id,why:'cannot read this file here without ImageMagick'};m=readMagick(file)}}
  catch(e){return{id,why:'cannot read it: '+e.message}}
  if(m.w!==m.h)return{id,why:'not square: '+m.w+' × '+m.h};
  if(m.w<MIN)return{id,why:m.w+' px, at least '+MIN+' wanted'};
  if(!m.alpha)return{id,why:'no transparency: the background must be see-through'};
  if(m.corners.some(a=>a>0.05))return{id,why:'the background is not transparent (a corner is '+Math.round(Math.max(...m.corners)*100)+'% opaque)'};
  return{id,ok:true,w:m.w};
}

function writeList(dir,list,ids){
  const have={};
  for(const f of fs.existsSync(dir)?fs.readdirSync(dir):[]){
    const ext=path.extname(f).slice(1).toLowerCase(), id=path.basename(f,path.extname(f));
    if(ids.indexOf(id)>=0&&(ext==='webp'||ext==='png')&&(!have[id]||ext==='webp'))have[id]=ext;
  }
  const body=ids.filter(id=>have[id]).map(id=>'  '+id+":'"+have[id]+"'").join(',\n');
  const head=fs.readFileSync(list,'utf8').split('const THINGS_ART=')[0];
  fs.writeFileSync(list,head+'const THINGS_ART={'+(body?'\n'+body+'\n':'')+'};\n');
  return have;
}

function main(){
  const src=process.argv[2];
  if(!src||src.startsWith('--')||!fs.existsSync(src)){console.log('usage: node scripts/things-import.js <folder> [--out <dir>] [--list <file>]');process.exit(2)}
  const out=arg('--out',path.join(ROOT,'public','img','things'));
  const list=arg('--list',path.join(ROOT,'public','js','data','body-things-art.js'));
  const ids=thingIds(), magick=hasConvert();
  fs.mkdirSync(out,{recursive:true});
  let bad=0;
  for(const f of fs.readdirSync(src).filter(f=>!f.startsWith('.')).sort()){
    const r=check(path.join(src,f),ids,magick);
    if(!r.ok){console.log('REFUSED '+f+': '+r.why);bad++;continue}
    if(magick){
      const to=path.join(out,r.id+'.webp');
      let size=0;
      for(size of SIZES){
        cp.execFileSync('convert',[path.join(src,f)+'[0]','-trim','+repage','-resize',size+'x'+size+'>','-quality','80','-define','webp:method=6',to]);
        if(fs.statSync(to).size<=BYTES)break;
      }
      const old=path.join(out,r.id+'.png');if(fs.existsSync(old))fs.unlinkSync(old);
      console.log('ok      '+f+' -> '+path.relative(ROOT,to)+' ('+size+' px, '+Math.round(fs.statSync(to).size/1000)+' kB)');
    }else{
      if(path.extname(f).toLowerCase()!=='.png'){console.log('REFUSED '+f+': a WebP needs ImageMagick to be made smaller; send a PNG');bad++;continue}
      fs.copyFileSync(path.join(src,f),path.join(out,r.id+'.png'));
      console.log('ok      '+f+' -> '+path.relative(ROOT,path.join(out,r.id+'.png'))+' (kept at '+r.w+' px: no ImageMagick here)');
    }
  }
  const have=writeList(out,list,ids);
  const missing=ids.filter(id=>!have[id]);
  console.log('\n'+Object.keys(have).length+' of '+ids.length+' pictures (objects and their scenes) are in.'+
    (missing.length?' Still missing: '+missing.join(', ')+'.':' None missing.'));
  process.exit(bad?1:0);
}
if(require.main===module)main();
module.exports={readPng,check,thingIds,writeList};
