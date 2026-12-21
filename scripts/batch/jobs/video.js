/* Job "video": does each technique video show THIS movement?

   Ivan, 21 Dec: «Ти має бути переконаний, що в правах, в тренажерах там все
   правильно» — among what he named, whether the technique videos are the right
   movement. Rule 12 (hierarchy): a picture is matched by eye to the movement,
   and wrong is worse than missing.

   Items: every entry of EXVID (domain/exercise-videos.js), in its own order.
   Evidence per movement, from official public endpoints only (scripts/batch/
   media.js fetches it in a step with no key): the video's title and channel
   from YouTube oEmbed, and its public thumbnail (hqdefault.jpg, sent as an
   image). No video is downloaded and no page is read. A thumbnail is the
   uploader's chosen picture, which may be a title card rather than a frame:
   the model says so and judges by what is there.

   $0 by script, before the model: a video that oEmbed no longer serves
   (removed, private, embedding off), a channel that is not the one recorded,
   a title that changed since the check, a missing thumbnail, one clip on two
   movements, an entry for a movement folded into another. A video oEmbed does
   not serve is not sent.

   The model: Sonnet 5.5 (vision), one movement per request, verdict match /
   mismatch / unsure with what the evidence shows. Pilot: a fixed rule, the
   first four RP, three PureGym and every Jeff Nippard chapter entry in EXVID
   order, topped up in order to 10. Nothing changes in the app: Ivan decides. */
'use strict';
const L=require('../lib.js');
const M=require('../media.js');
const C=require('./catalogue.js');

const KIND='video';
const SYSTEM=[
'You check the technique videos of a strength-training app. Each exercise in its catalogue may have one short YouTube video of a person doing exactly that movement; the owner\'s rule is that a wrong video is worse than none, because it teaches the wrong movement.',
'You get the catalogue entry (English and Ukrainian name, equipment, target and assisting muscles, the description and set-up the exercise card shows), the video\'s title and channel as YouTube\'s oEmbed endpoint gives them today, the title recorded when someone matched the video by eye, the part of the video that plays when it is a chapter of a longer one, and the video\'s thumbnail as an image.',
'The thumbnail is whatever picture the uploader chose: it may be a frame of the movement, a title card, or a frame from another part of a long video. Say which. When it shows the movement, check it against the entry: the equipment (barbell, dumbbell, cable, machine, smith, kettlebell, band, bodyweight), the grip, the stance, the bench angle, one arm or two, the direction of pull or push, standing / seated / lying.',
'A variant is a mismatch, not a match: a leaning one-arm cable raise is not the cable lateral raise, a dumbbell reverse curl is not the barbell reverse curl, a bent-over row with the bar hanging is not a Pendlay row from the floor, a dumbbell hip thrust is not the bodyweight one. A video of the right movement under a vague title is a match.',
'Verdict: "match" when the title, channel and picture together show this movement; "mismatch" when any of them shows another movement or variant; "unsure" when the evidence does not settle it (a title card and a generic title, a chapter whose frame you cannot see). Never guess "match" to be agreeable.',
'Never propose removing an exercise, a feature or a visual (the owner\'s rule: nothing goes); a mismatch is reported for the owner to decide.',
'Answer with the JSON object only: "verdict"; "confidence" high/medium/low; "thumbnail" says what the picture is (frame of this movement / frame of another movement / title card / other); "shows" is one line on what the title and picture show; "problem" is one line on what does not fit, or empty.'
].join('\n');
const SCHEMA={type:'object',additionalProperties:false,required:['verdict','confidence','thumbnail','shows','problem'],properties:{
  verdict:{type:'string',enum:['match','mismatch','unsure']},confidence:{type:'string',enum:['high','medium','low']},
  thumbnail:{type:'string',enum:['frame of this movement','frame of another movement','title card','other']},
  shows:{type:'string'},problem:{type:'string'}}};

/* The card's words for a movement, English. */
function cardOf(o,id){
  const d=o.exDetail(id,'en'); if(!d)return '';
  return [d.desc,...(d.setup||[])].filter(Boolean).join(' ');
}
const job={
  id:'video', model:'claude-sonnet-5-5', effort:'medium', maxTokens:3000, imagesPerRequest:1,
  order:'EXVID order (public/js/domain/exercise-videos.js); pilot: the first 4 RP, the first 3 PureGym and every Jeff Nippard entry, topped up in EXVID order to 10',
  web:'YouTube oEmbed and i.ytimg.com hqdefault thumbnails, fetched with no key by scripts/batch/media.js',
  items(root){
    const o=C.loadCatalogue(root), byId=new Map(o.CAT.map(e=>[e.id,e])), media=M.readMedia(KIND);
    const uses={}; for(const [id,v] of Object.entries(o.EXVID))if(v&&typeof v==='object')(uses[v.videoId]=uses[v.videoId]||[]).push(id);
    return Object.entries(o.EXVID).filter(([,v])=>v&&typeof v==='object').map(([id,v])=>{
      const e=byId.get(id)||null;
      return {id,videoId:v.videoId,start:v.start||0,end:v.end||0,channel:v.channel,channelName:o.EXVID_CHANNELS[v.channel]||'',title:v.title||'',checked:v.checked||'',
        name:e?e.name:'',uk:o.EXN[id]?o.EXN[id][0]:'',eq:e?e.eq:'',pri:e?e.pri.slice():[],sec:e?e.sec.slice():[],card:cardOf(o,id),
        inCat:!!e,merged:Object.prototype.hasOwnProperty.call(o.EX_MERGED,id)?String(o.EX_MERGED[id]):'',
        shared:(uses[v.videoId]||[]).filter(x=>x!==id),
        media:media&&media.items?media.items[id]||null:null};
    });
  },
  pilot(items){
    const pick=[], take=(f,n)=>{for(const it of items){if(n<=0)break;if(f(it)&&!pick.includes(it)){pick.push(it);n--}}};
    take(it=>it.channel==='rp',4); take(it=>it.channel==='pg',3); take(it=>it.channel==='jn',items.length);
    take(()=>true,L.PILOT_N-pick.length);
    return pick.slice(0,L.PILOT_N);
  },
  /* The script's own findings: none of them needs a model. */
  scriptFindings(it){
    const f=[], m=it.media, oe=m&&m.oembed, img=m&&m.images&&m.images[0];
    if(!it.inCat)f.push('not in the catalogue');
    if(it.merged)f.push('the movement is folded into '+it.merged+' at load');
    if(it.shared.length)f.push('the same clip is on '+it.shared.join(', '));
    if(m){
      if(oe.status!==200)f.push('oEmbed answered '+oe.status+' (removed, private or not embeddable): the card\'s player will fail');
      else{
        if(it.channelName&&oe.author!==it.channelName)f.push('channel is "'+oe.author+'", recorded "'+it.channelName+'"');
        if(it.title&&oe.title!==it.title)f.push('title is now "'+oe.title+'", recorded "'+it.title+'"');
      }
      if(!img||img.status!==200)f.push('no thumbnail ('+(img?img.status:'none')+')');
    }
    return f;
  },
  /* A run needs the fetched evidence; a --dry run does not. */
  ready(sel){
    const no=sel.filter(it=>!it.media);
    return no.length?no.length+' of '+sel.length+' videos have no fetched title or thumbnail: run scripts/batch/media.js --job video first':'';
  },
  /* Sent only where oEmbed still serves the video. */
  sendable:it=>!it.media||(it.media.oembed&&it.media.oembed.status===200),
  buildRequest(it){
    const oe=it.media&&it.media.oembed, img=it.media?M.imageBlock(KIND,it.media.images[0]):null;
    const text='Exercise: '+it.name+' (id '+it.id+')\nUkrainian name: '+(it.uk||'(none)')+'\nEquipment: '+it.eq+
      '\nTarget: '+(it.pri.join(', ')||'none')+'; assisting: '+(it.sec.join(', ')||'none')+
      '\nThe card says: '+(it.card||'(nothing)')+
      '\n\nVideo '+it.videoId+(it.start||it.end?' — only '+it.start+' s to '+(it.end||'the end')+(it.end?' s':'')+' plays (a chapter of a longer video)':' — the whole clip plays, looped')+
      '\nTitle today (oEmbed): '+(oe?oe.title:'(not fetched)')+'\nChannel today (oEmbed): '+(oe?oe.author:'(not fetched)')+
      '\nTitle recorded at the check of '+it.checked+': '+it.title+'; channel recorded: '+it.channelName+
      '\n'+(img?'The thumbnail is attached above.':'No thumbnail could be fetched: judge from the title and channel, and say "unsure" unless they settle it.');
    return {custom_id:L.safeId('vid-'+it.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:(img?[img]:[]).concat([{type:'text',text}])}],
      output_config:{effort:this.effort,format:{type:'json_schema',schema:SCHEMA}}}};
  },
  validate(d){ return d&&['match','mismatch','unsure'].includes(d.verdict)?'':'verdict missing' },
  prepare(sel){
    const rows=sel.map(it=>[it,this.scriptFindings(it)]).filter(x=>x[1].length);
    return {markdown:['### By script (no model): video entries with a finding ('+rows.length+' of '+sel.length+')','',
      ...rows.map(([it,f])=>'- `'+it.id+'` '+L.cell(it.name||'?')+' (`'+it.videoId+'`): '+L.cell(f.join('; '))),rows.length?'':'none'].join('\n')};
  },
  report(items,res){
    const byCid=new Map(items.map(it=>[this.buildRequest(it).custom_id,it])), rank={mismatch:0,unsure:1,match:2}, cr={high:0,medium:1,low:2};
    const answers=res.ok.map(r=>{const it=byCid.get(r.id);return it&&Object.assign({id:it.id,name:it.name,videoId:it.videoId,title:it.media&&it.media.oembed?it.media.oembed.title:it.title},r.data)}).filter(Boolean);
    answers.sort((a,b)=>rank[a.verdict]-rank[b.verdict]||cr[a.confidence]-cr[b.confidence]||a.id.localeCompare(b.id));
    const proposals=answers.filter(a=>a.verdict!=='match'), n=v=>answers.filter(a=>a.verdict===v).length;
    const md=['## Technique videos: does each show this movement?','',
      items.length+' videos asked, '+res.ok.length+' answered, '+res.failed.length+' failed: '+n('match')+' match, '+n('mismatch')+' mismatch, '+n('unsure')+' unsure.','',
      'Evidence: the title and channel from YouTube oEmbed and the hqdefault thumbnail. Nothing changes in the app: each row waits for Ivan; a mismatch moves to EXVID_NONE only on his word.','',
      '| Verdict | Exercise | id | Video | Title | Thumbnail | Shows | Problem | Confidence |','|---|---|---|---|---|---|---|---|---|',
      ...proposals.map(p=>'| '+p.verdict+' | '+L.cell(p.name)+' | `'+p.id+'` | [`'+p.videoId+'`](https://youtu.be/'+p.videoId+') | '+L.cell(p.title)+' | '+p.thumbnail+' | '+L.cell(p.shows)+' | '+L.cell(p.problem)+' | '+p.confidence+' |'),'',
      'match: '+n('match')+(n('match')?' ('+answers.filter(a=>a.verdict==='match').map(a=>'`'+a.id+'`').join(', ')+'); what each showed is in the JSON beside this file.':'')];
    return {markdown:md.join('\n'),proposals,answers};
  }
};
job.SYSTEM=SYSTEM;
module.exports=job;
