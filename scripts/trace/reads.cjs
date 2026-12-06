/* Preloaded into every test process when tracing (NODE_OPTIONS=--require):
   records which files of this repository the test actually touched — read,
   streamed, checked for, or listed — into $TRACE_OUT, one path per line.
   That is what lets a push re-run only the tests whose inputs changed. */
const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..','..'), OUT=process.env.TRACE_OUT;
if(OUT){
  const seen=new Set();
  const note=(p,dir)=>{
    try{
      if(p==null)return;
      if(typeof p==='object'&&p.href)p=p.pathname||p.href;    // URL
      if(typeof p!=='string'&&!Buffer.isBuffer(p))return;
      let a=path.resolve(String(p).replace(/^file:\/\//,''));
      if(!a.startsWith(ROOT+path.sep))return;
      let r=path.relative(ROOT,a);
      if(/^(\.git|node_modules|scripts\/trace)(\/|$)/.test(r))return;
      if(dir)r=r.replace(/\/?$/,'/');
      if(!seen.has(r)){seen.add(r);fs.appendFileSync(OUT,r+'\n')}
    }catch(e){}
  };
  const wrap=(obj,name,dir)=>{const f=obj[name];if(typeof f!=='function')return;
    obj[name]=function(p){note(p,dir);return f.apply(this,arguments)}};
  ['readFileSync','readFile','createReadStream','existsSync','statSync','stat','lstatSync','accessSync','access','openSync','open'].forEach(n=>wrap(fs,n,false));
  ['readdirSync','readdir','opendirSync'].forEach(n=>wrap(fs,n,true));
  if(fs.promises){['readFile','stat','access','open'].forEach(n=>wrap(fs.promises,n,false));wrap(fs.promises,'readdir',true)}
  /* CommonJS modules, including the test's own helpers. */
  const Module=require('module'), load=Module._load;
  Module._load=function(req,parent){const out=load.apply(this,arguments);
    try{if(!Module.isBuiltin(req)){const f=Module._resolveFilename(req,parent);if(path.isAbsolute(f))note(f,false)}}catch(e){}return out};
}
