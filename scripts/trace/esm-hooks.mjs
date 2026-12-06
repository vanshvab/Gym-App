import {appendFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..');
let OUT=null;
export async function initialize(d){OUT=d&&d.out}
export async function load(url,ctx,next){
  try{if(OUT&&url.startsWith('file:')){const a=fileURLToPath(url);
    if(a.startsWith(ROOT+path.sep)){const r=path.relative(ROOT,a);
      if(!/^(\.git|node_modules|scripts\/trace)(\/|$)/.test(r))appendFileSync(OUT,r+'\n')}}}catch(e){}
  return next(url,ctx);
}
