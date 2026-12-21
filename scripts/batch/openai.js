/* OVERHUMAN — the batch programme's second opinion: OpenAI's Batch API over
   plain HTTPS (fetch), no SDK and no new dependency.

   Ivan, 21 Dec (typed): use OpenAI as a second opinion on the catalogue checks;
   only non-personal catalogue data is sent, never user data; no contracts, so
   only what the standard API terms allow; the key is the GitHub Actions secret
   OPENAI_API_KEY, used only from GitHub Actions, never printed or logged.

   What is sent: the same catalogue evidence the Claude job sent (names, muscles,
   card text, YouTube titles, public thumbnails, public-domain photos) and
   Claude's answer. Nothing from any person's account exists in the batch jobs.

   The key: read here, in `auth()`, from the environment of the one workflow
   step that has it, and put in the Authorization header. It is never logged,
   never written, never passed to a child process (run.js childEnv drops it).
   Errors are reported by status, type and request id only.

   The API (OpenAI Batch API, endpoint /v1/responses):
     POST /v1/files (purpose=batch, a JSONL of {custom_id, method, url, body})
     POST /v1/batches {input_file_id, endpoint, completion_window:'24h'}
     GET  /v1/batches/{id} until status is completed / failed / expired / cancelled
     GET  /v1/files/{output_file_id}/content and the error file, one line per
          request: {custom_id, response:{status_code, body}, error}.        */
'use strict';
const L=require('./lib.js');
const BASE='https://api.openai.com/v1';

const auth=()=>{const k=process.env.OPENAI_API_KEY;if(!k)throw new Error('OPENAI_API_KEY is not set in this step');return 'Bearer '+k};
/* An API error without its body: status, type, request id. */
async function fail(r,what){
  let type=''; try{const j=await r.json();type=j&&j.error&&(j.error.type||j.error.code)||''}catch(e){}
  return new Error('OpenAI '+what+': HTTP '+r.status+(type?' '+type:'')+(r.headers.get('x-request-id')?' (request '+r.headers.get('x-request-id')+')':''));
}
async function call(method,p,body,isForm){
  const h={Authorization:auth()}; if(body&&!isForm)h['Content-Type']='application/json';
  const r=await fetch(BASE+p,{method,headers:h,body:isForm?body:body?JSON.stringify(body):undefined});
  if(!r.ok)throw await fail(r,method+' '+p.replace(/\/(batch|file)_[A-Za-z0-9]+/,'/$1_…'));
  return r;
}

/* One request line of the batch file. */
const line=(custom_id,body)=>JSON.stringify({custom_id,method:'POST',url:'/v1/responses',body});

async function createBatch(lines){
  const fd=new FormData();
  fd.append('purpose','batch');
  fd.append('file',new Blob([lines.join('\n')+'\n'],{type:'application/jsonl'}),'requests.jsonl');
  const file=await (await call('POST','/files',fd,true)).json();
  return (await (await call('POST','/batches',{input_file_id:file.id,endpoint:'/v1/responses',completion_window:'24h'})).json());
}
const getBatch=id=>call('GET','/batches/'+id).then(r=>r.json());
async function fileLines(id){
  if(!id)return [];
  const t=await (await call('GET','/files/'+id+'/content')).text();
  return t.split('\n').filter(Boolean).map(s=>JSON.parse(s));
}
const ENDED=new Set(['completed','failed','expired','cancelled']);

/* Read the output and error files into the shape L.parseResults gives:
   {ok:[{id,data,usage}], failed:[{id,reason}], usage:{model:total}}. A line
   fails when its HTTP status is not 200, the response is not "completed"
   (cut off at max_output_tokens, for one), the model refused, or its text is
   not the JSON asked for. A failed answer that ran is still paid for. */
function parseOpenAI(lines,validate,model){
  const ok=[],failed=[],by={};
  for(const l of lines){
    const id=l.custom_id, res=l.response, b=res&&res.body;
    if(l.error||!res||res.status_code!==200){failed.push({id,reason:'error ('+((l.error&&l.error.code)||(b&&b.error&&(b.error.type||b.error.code))||(res?'HTTP '+res.status_code:'no response'))+')'});continue}
    const u=b.usage||{};
    by[model]=L.addUsage(by[model],{input_tokens:(u.input_tokens||0)-((u.input_tokens_details&&u.input_tokens_details.cached_tokens)||0),output_tokens:u.output_tokens||0,
      cache_read_input_tokens:(u.input_tokens_details&&u.input_tokens_details.cached_tokens)||0});
    if(b.status!=='completed'){failed.push({id,reason:'incomplete'+(b.incomplete_details&&b.incomplete_details.reason?' ('+b.incomplete_details.reason+')':'')});continue}
    const parts=[].concat(...(b.output||[]).filter(o=>o.type==='message').map(o=>o.content||[]));
    if(parts.some(c=>c.type==='refusal')){failed.push({id,reason:'refusal'});continue}
    const data=L.extractJson(parts.filter(c=>c.type==='output_text').map(c=>c.text).join(''));
    if(data===undefined){failed.push({id,reason:'no JSON in the answer'});continue}
    const bad=validate?validate(data,id):''; if(bad){failed.push({id,reason:'invalid answer: '+bad});continue}
    ok.push({id,data,usage:u});
  }
  return {ok,failed,usage:by};
}

/* A Claude request's content in the Responses API's input shape: text stays
   text, an image becomes a data URL. */
function toInput(system,content){
  const parts=(typeof content==='string'?[{type:'text',text:content}]:content).map(b=>b.type==='image'
    ?{type:'input_image',image_url:'data:'+(b.source.media_type||'image/jpeg')+';base64,'+b.source.data}
    :{type:'input_text',text:b.text});
  return [{role:'developer',content:[{type:'input_text',text:system}]},{role:'user',content:parts}];
}

module.exports={BASE,line,createBatch,getBatch,fileLines,ENDED,parseOpenAI,toInput};
