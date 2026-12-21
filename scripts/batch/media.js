#!/usr/bin/env node
/* OVERHUMAN — the pictures the video and photos jobs look at, fetched with no
   key and no model, before anything is sent (.github/workflows/batch.yml, the
   step before "Run the batch").

     node scripts/batch/media.js --job video|photos --mode pilot|full [--out <dir>]

   Only official public endpoints, within their terms (Ivan, 10 Dec: "only
   through official APIs ... no scraping"):
     video   YouTube oEmbed, https://www.youtube.com/oembed?url=…&format=json
             (the video's title and channel; 401/403/404 = removed, private or
             not embeddable), and the public thumbnail
             https://i.ytimg.com/vi/<id>/hqdefault.jpg (480 × 360). No video is
             downloaded and no YouTube page is read.
     photos  the two frames of the pinned free-exercise-db commit the app itself
             shows (EXIMG_BASE in data/ex-images.js; public domain).
   One request at a time with a pause between, a plain client name, no cookies.

   Writes <dir>/<job>.json (what each endpoint answered) and the images under
   <dir>/<job>/. The jobs read them from BATCH_MEDIA_DIR (default: the
   system's temporary folder, never the repository). */
'use strict';
const fs=require('fs'),path=require('path'),os=require('os');
const ROOT=path.join(__dirname,'..','..');
const L=require('./lib.js');

const dir=()=>process.env.BATCH_MEDIA_DIR||path.join(os.tmpdir(),'overhuman-batch-media');
const OEMBED=id=>'https://www.youtube.com/oembed?url='+encodeURIComponent('https://www.youtube.com/watch?v='+id)+'&format=json';
const THUMB=id=>'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg';
const PAUSE_MS=300;

/* What the fetch step left for a job, or null when it has not run. */
function readMedia(kind){
  try{return JSON.parse(fs.readFileSync(path.join(dir(),kind+'.json'),'utf8'))}catch(e){return null}
}
/* One fetched image as an image block, or null. */
function imageBlock(kind,rec){
  if(!rec||rec.status!==200||!rec.file)return null;
  let buf; try{buf=fs.readFileSync(path.join(dir(),kind,rec.file))}catch(e){return null}
  if(!L.jpegSize(buf))return null;
  return {type:'image',source:{type:'base64',media_type:'image/jpeg',data:buf.toString('base64')}};
}

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){
  try{
    const r=await fetch(url,{headers:{'user-agent':'overhuman-catalogue-check/1'},redirect:'follow'});
    return {status:r.status,buf:Buffer.from(await r.arrayBuffer())};
  }catch(e){return {status:0,buf:Buffer.alloc(0),error:String(e&&e.message||e).slice(0,120)}}
}
async function saveImage(kind,url,file){
  const r=await get(url), d=r.status===200?L.jpegSize(r.buf):null;
  if(r.status===200&&d)fs.writeFileSync(path.join(dir(),kind,file),r.buf);
  return {url,file:r.status===200&&d?file:'',status:r.status===200&&!d?'not a jpeg':r.status,bytes:r.buf.length,w:d?d.w:0,h:d?d.h:0};
}

async function main(){
  const a=process.argv.slice(2), arg=(f,d)=>{const i=a.indexOf(f);return i>=0&&a[i+1]?a[i+1]:d};
  const kind=arg('--job'), mode=arg('--mode','pilot'), out=arg('--out','');
  if(out)process.env.BATCH_MEDIA_DIR=path.resolve(out);
  if(kind!=='video'&&kind!=='photos')throw new Error('--job video|photos');
  const R=require('./run.js'), job=R.jobOf(kind), sel=R.select(job,job.items(ROOT),mode);
  fs.mkdirSync(path.join(dir(),kind),{recursive:true});
  const rec={job:kind,mode,fetched:new Date().toISOString(),items:{}};
  let n=0;
  for(const it of sel){
    if(kind==='video'){
      const o=await get(OEMBED(it.videoId)); let j=null; try{j=o.status===200?JSON.parse(o.buf.toString('utf8')):null}catch(e){}
      await sleep(PAUSE_MS);
      const img=await saveImage(kind,THUMB(it.videoId),L.safeId(it.id)+'.jpg');
      rec.items[it.id]={videoId:it.videoId,oembed:{status:o.status,title:j?String(j.title||''):'',author:j?String(j.author_name||''):'',author_url:j?String(j.author_url||''):''},images:[img]};
    }else{
      const imgs=[];
      for(const [k,url] of it.urls.entries()){imgs.push(await saveImage(kind,url,L.safeId(it.id)+'-'+k+'.jpg'));await sleep(PAUSE_MS)}
      rec.items[it.id]={folder:it.folder,images:imgs};
    }
    await sleep(PAUSE_MS);
    if(++n%25===0)console.log('[media] '+n+' of '+sel.length);
  }
  fs.writeFileSync(path.join(dir(),kind+'.json'),JSON.stringify(rec,null,1)+'\n');
  const bad=Object.entries(rec.items).filter(([,r])=>(r.oembed&&r.oembed.status!==200)||r.images.some(i=>i.status!==200));
  console.log('[media] '+kind+' '+mode+': '+sel.length+' fetched, '+bad.length+' with an endpoint that did not answer 200');
}
/* exported before main runs: the jobs main loads read this module back */
module.exports={readMedia,imageBlock,OEMBED,THUMB,dir};
if(require.main===module)main().catch(e=>{console.error('[media] failed: '+String(e&&e.message||e).split('\n')[0]);process.exit(1)});
