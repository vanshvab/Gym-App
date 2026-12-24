/* Real workout files with the person taken out: positions, serial numbers and the user profile.
   FIT: the fields are overwritten in place with the format's own "no value" and the checksum is
   written again, so every other byte is the device's. XML: positions cut (TCX) or every longitude
   moved by one constant (GPX: distances stay exact, the place does not).
     node test/fixtures/rides/anon.js <source file> <target file.gz>          */
const fs=require('fs'),zlib=require('zlib');
const [,,src,out]=process.argv; let b=fs.readFileSync(src);
const DROP={0:[3],3:null,18:[3,4,29,30,31,32,38,39,110],19:[3,4,5,6,25,26,27,28,29],20:[0,1],23:[3],32:null,34:[]};   // null: every field
const NONE={0:[255],1:[127],2:[255],3:[255,127],4:[255,255],5:[255,255,255,127],6:[255,255,255,255],7:[0],8:[255,255,255,255],9:Array(8).fill(255),10:[0],11:[0,0],12:[0,0,0,0],13:[255]};
function fit(b){
  const hs=b[0],end=hs+b.readUInt32LE(4),defs=[]; let p=hs;
  while(p<end){
    const h=b[p++]; let d;
    if(h&0x80)d=defs[(h>>5)&3];
    else if(h&0x40){
      const le=b[p+1]===0,g=le?b.readUInt16LE(p+2):b.readUInt16BE(p+2),nf=b[p+4],f=[];p+=5;
      for(let i=0;i<nf;i++){f.push([b[p],b[p+1],b[p+2]&31]);p+=3}
      let dev=0;if(h&0x20){const nd=b[p++];for(let i=0;i<nd;i++){dev+=b[p+1];p+=3}}
      defs[h&15]={g,le,f,len:dev+f.reduce((s,x)=>s+x[1],0)};continue;
    }else d=defs[h&15];
    let q=p;
    d.f.forEach(([n,size,t])=>{
      if(d.g in DROP&&(DROP[d.g]===null||DROP[d.g].includes(n))){let v=NONE[t]||[255];if(!d.le)v=v.slice().reverse();for(let i=0;i<size;i++)b[q+i]=v[i%v.length]}
      q+=size;
    });
    p+=d.len;
  }
  const T=[0,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];
  let c=0;for(let i=0;i<end;i++){let t=T[c&15];c=(c>>4)&0xfff;c=c^t^T[b[i]&15];t=T[c&15];c=(c>>4)&0xfff;c=c^t^T[(b[i]>>4)&15]}
  b.writeUInt16LE(c,end);return b;
}
if(/\.fit$/i.test(src))b=fit(b);
else{let s=b.toString('utf8').replace(/\s*<Position>[\s\S]*?<\/Position>/g,'').replace(/\s*<wpt[\s\S]*?<\/wpt>/g,'').replace(/(<trk>\s*)<name>[^<]*<\/name>\s*/g,'$1').replace(/<UnitId>\d+</g,'<UnitId>0<')
  .replace(/lon="(-?[\d.]+)"/g,(m,x)=>'lon="'+(+x-40).toFixed(9)+'"').replace(/(min|max)lon="[^"]*"/g,'$1lon="0"');b=Buffer.from(s)}
fs.writeFileSync(out,/\.gz$/.test(out)?zlib.gzipSync(b,{level:9}):b);
