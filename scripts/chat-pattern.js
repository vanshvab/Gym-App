/* OVERHUMAN — the sport pattern of the chat (Ivan, 24 Dec: «візерунок теж можна лишити»): our own line icons
   (public/js/ui/icons.js) in rows 56 × 52 px apart, each turned by up to 24 degrees, the whole at 0.13 on the dark
   ground and 0.14 on the light. Laid over the violet light. Writes public/img/chatbg/pattern-{d,l}.svg.

     node scripts/chat-pattern.js */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..');
const ICON=new Function(fs.readFileSync(path.join(R,'public/js/ui/icons.js'),'utf8')+'\nreturn ICON')();
const USE=['barbell','bike','run','swim','hike','yoga','ball','row','ski','climb','timer','watch','pulse','bottle','flame','plate'];
const DX=56,DY=52,N=8,TURN=24,S=22;
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
let at='';
for(let r=0;r<N;r++)for(let c=0;c<N;c++){
  const k=USE[(c*5+r*3+(r%2)*8)%USE.length];             // no icon beside itself, across the seam too
  const x=(c+.5)*DX,y=(r+.5)*DY,a=((rnd()*2-1)*TURN).toFixed(1);
  at+=`<use href="#${k}" transform="translate(${x} ${y}) rotate(${a}) scale(${(S/24).toFixed(3)}) translate(-12 -12)"/>`;
}
for(const [t,ink,o] of [['d','#fff',.13],['l','#0b0b0d',.14]]){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${DX*N}" height="${DY*N}"><defs>`+USE.map(k=>`<g id="${k}">${ICON[k].replace(/ \/>/g,'/>')}</g>`).join('')+
    `</defs><g opacity="${o}" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${at}</g></svg>\n`;
  const f=path.join(R,'public/img/chatbg/pattern-'+t+'.svg');fs.writeFileSync(f,svg);console.log(path.basename(f),svg.length);
}
