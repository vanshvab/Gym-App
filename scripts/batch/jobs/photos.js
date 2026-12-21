/* Job "photos": do the two photo frames of each movement show THIS movement?

   Ivan, 21 Dec: «Ти має бути переконаний, що в правах, в тренажерах там все
   правильно». The exercise card shows two frames, the start and the finish,
   from free-exercise-db (public domain), mapped by hand in data/ex-images.js
   (EXIMG). Rule 12 (hierarchy): a picture is matched by eye, and wrong is worse
   than missing — the file's own header names three the matcher got wrong.

   Items: every entry of EXIMG, in its own order. Evidence: both frames, from
   the pinned commit the app itself loads (EXIMG_BASE), fetched with no key by
   scripts/batch/media.js and sent as images, plus the photo set's own name
   for them (the folder name).

   $0 by script: one folder on two movements (one of the two is likely a
   variant), an entry for a movement folded into another or not in the
   catalogue, a frame that did not load. The model: Sonnet 5.5 (vision), one
   movement per request, verdict match / mismatch / unsure. Pilot: the first
   10 entries of EXIMG. Nothing changes in the app: Ivan decides. */
'use strict';
const L=require('../lib.js');
const M=require('../media.js');
const C=require('./catalogue.js');

const KIND='photos';
const SYSTEM=[
'You check the technique photos of a strength-training app. Each exercise may have two photos of a real person, the start and the finish of one repetition, taken from a public-domain photo set. The owner\'s rule is that a wrong photo is worse than none, because it teaches the wrong movement.',
'You get the catalogue entry (English and Ukrainian name, equipment, target and assisting muscles, the description and set-up the exercise card shows), the photo set\'s own name for the pictures, and the two photos.',
'Check the photos against the entry: the equipment (barbell, dumbbell, cable, machine, smith, kettlebell, band, bodyweight), the grip (overhand, underhand, neutral, width), the stance, the bench angle (flat, incline, decline), one arm or both, one leg or both, standing / seated / lying / kneeling, the direction of the movement, and whether the two frames are the start and the finish of that movement.',
'A variant is a mismatch, not a match: a V-bar pull-up is not a pull-up, a T-bar row is not a barbell row, a clean deadlift is not a deadlift, an EZ-bar curl is not a straight-bar curl, a pause or tempo version is the same picture as its plain lift and is a match. When the photo set\'s name names another movement but the photos show this one, judge by the photos and say so.',
'Verdict: "match" when both photos show this movement; "mismatch" when they show another movement or variant; "unsure" when the photos do not settle it.',
'Never propose removing an exercise, a feature or a visual (the owner\'s rule: nothing goes); a mismatch is reported for the owner to decide.',
'Answer with the JSON object only: "verdict"; "confidence" high/medium/low; "frames" true when the two photos are the start and the finish of one repetition; "shows" is one line on what the photos show (equipment, position, grip); "problem" is one line on what does not fit, or empty.'
].join('\n');
const SCHEMA={type:'object',additionalProperties:false,required:['verdict','confidence','frames','shows','problem'],properties:{
  verdict:{type:'string',enum:['match','mismatch','unsure']},confidence:{type:'string',enum:['high','medium','low']},
  frames:{type:'boolean'},shows:{type:'string'},problem:{type:'string'}}};

const job={
  id:'photos', model:'claude-sonnet-5-5', effort:'medium', maxTokens:3000, imagesPerRequest:2,
  order:'EXIMG order (public/js/data/ex-images.js); pilot: its first 10 entries',
  web:'the two frames of each entry from the pinned free-exercise-db commit (EXIMG_BASE), fetched with no key by scripts/batch/media.js',
  items(root){
    const o=C.loadCatalogue(root), byId=new Map(o.CAT.map(e=>[e.id,e])), media=M.readMedia(KIND);
    const uses={}; for(const [id,f] of Object.entries(o.EXIMG))(uses[f]=uses[f]||[]).push(id);
    return Object.entries(o.EXIMG).map(([id,folder])=>{
      const e=byId.get(id)||null, d=o.exDetail(id,'en');
      return {id,folder,urls:[o.EXIMG_BASE+folder+'/0.jpg',o.EXIMG_BASE+folder+'/1.jpg'],
        name:e?e.name:'',uk:o.EXN[id]?o.EXN[id][0]:'',eq:e?e.eq:'',pri:e?e.pri.slice():[],sec:e?e.sec.slice():[],
        card:d?[d.desc,...(d.setup||[])].filter(Boolean).join(' '):'',inCat:!!e,
        merged:Object.prototype.hasOwnProperty.call(o.EX_MERGED,id)?String(o.EX_MERGED[id]):'',
        shared:(uses[folder]||[]).filter(x=>x!==id),media:media&&media.items?media.items[id]||null:null};
    });
  },
  scriptFindings(it){
    const f=[];
    if(!it.inCat)f.push('not in the catalogue');
    if(it.merged)f.push('the movement is folded into '+it.merged+' at load');
    if(it.shared.length)f.push('the same photos are on '+it.shared.join(', '));
    if(it.media)it.media.images.forEach((im,k)=>{if(im.status!==200)f.push('frame '+k+' did not load ('+im.status+')')});
    return f;
  },
  ready(sel){
    const no=sel.filter(it=>!it.media);
    return no.length?no.length+' of '+sel.length+' entries have no fetched photos: run scripts/batch/media.js --job photos first':'';
  },
  /* Sent only for a movement still in the catalogue with at least one frame. */
  sendable:it=>it.inCat&&(!it.media||it.media.images.some(im=>im.status===200)),
  buildRequest(it){
    const imgs=it.media?it.media.images.map(im=>M.imageBlock(KIND,im)).filter(Boolean):[];
    const text='Exercise: '+it.name+' (id '+it.id+')\nUkrainian name: '+(it.uk||'(none)')+'\nEquipment: '+it.eq+
      '\nTarget: '+(it.pri.join(', ')||'none')+'; assisting: '+(it.sec.join(', ')||'none')+
      '\nThe card says: '+(it.card||'(nothing)')+
      '\nThe photo set calls these pictures: '+it.folder.replace(/_/g,' ')+
      '\n'+(imgs.length===2?'The start and the finish frames are attached above, in that order.':imgs.length?'Only one frame could be fetched; it is attached above.':'No frame could be fetched: answer "unsure".');
    return {custom_id:L.safeId('img-'+it.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:imgs.concat([{type:'text',text}])}],
      output_config:{effort:this.effort,format:{type:'json_schema',schema:SCHEMA}}}};
  },
  validate(d){ return d&&['match','mismatch','unsure'].includes(d.verdict)?'':'verdict missing' },
  prepare(sel){
    const rows=sel.map(it=>[it,this.scriptFindings(it)]).filter(x=>x[1].length);
    return {markdown:['### By script (no model): photo entries with a finding ('+rows.length+' of '+sel.length+')','',
      ...rows.map(([it,f])=>'- `'+it.id+'` '+L.cell(it.name||'?')+' (`'+it.folder+'`): '+L.cell(f.join('; '))),rows.length?'':'none'].join('\n')};
  },
  report(items,res){
    const byCid=new Map(items.map(it=>[this.buildRequest(it).custom_id,it])), rank={mismatch:0,unsure:1,match:2}, cr={high:0,medium:1,low:2};
    const answers=res.ok.map(r=>{const it=byCid.get(r.id);return it&&Object.assign({id:it.id,name:it.name,folder:it.folder},r.data)}).filter(Boolean);
    answers.sort((a,b)=>rank[a.verdict]-rank[b.verdict]||cr[a.confidence]-cr[b.confidence]||a.id.localeCompare(b.id));
    const proposals=answers.filter(a=>a.verdict!=='match'||!a.frames), n=v=>answers.filter(a=>a.verdict===v).length;
    const md=['## Technique photos: do the frames show this movement?','',
      items.length+' entries asked, '+res.ok.length+' answered, '+res.failed.length+' failed: '+n('match')+' match, '+n('mismatch')+' mismatch, '+n('unsure')+' unsure.','',
      'Nothing changes in the app: each row waits for Ivan; a mismatch leaves EXIMG only on his word.','',
      '| Verdict | Exercise | id | Photo set name | Start + finish | Shows | Problem | Confidence |','|---|---|---|---|---|---|---|---|',
      ...proposals.map(p=>'| '+p.verdict+' | '+L.cell(p.name)+' | `'+p.id+'` | '+L.cell(p.folder)+' | '+(p.frames?'yes':'no')+' | '+L.cell(p.shows)+' | '+L.cell(p.problem)+' | '+p.confidence+' |'),''];
    return {markdown:md.join('\n'),proposals,answers};
  }
};
job.SYSTEM=SYSTEM;
module.exports=job;
