/* OVERHUMAN — zip archives, read on the device
   Exports arrive as zip: Garmin's is 85 MB with two more zips inside it, and
   Hevy or any other app may hand over a zip of CSVs. Nothing here unpacks a
   whole archive. A zip ends with a table of contents, so that is read first —
   a few kilobytes from the end of the file — and afterwards only the entries
   that are asked for are cut out of the file and inflated, one at a time.
   The archive itself never sits in memory: a File is a Blob, and a slice of a
   Blob is read from disk only when its bytes are wanted. An entry that is
   itself a zip opens the same way, from its inflated bytes.

   Inflating is the browser's own DecompressionStream('deflate-raw'): Safari
   16.4+, Chrome 103+, Firefox 113+. Without it, zipSupported() says so and
   the import says so to the person, rather than a reader in JS that would
   take minutes on a phone.

   Only the two methods real exports use: 0 (stored) and 8 (deflate). Zip64
   is read, because Apple Health and long Garmin histories pass 4 GB of
   records. Encrypted entries are refused by name.

   Layer: data/ — this touches files, not the DOM.
*/

/* A zip inside a zip that is itself deflated has to be inflated whole before
   it can be read. Past this size that does not fit in a phone's memory: such
   an inner archive is skipped and the person told, not the page crashed. */
const ZIP_INNER_MAX=300*1024*1024;
const zipSupported=()=>typeof DecompressionStream==='function'&&typeof Blob==='function';

/* Little-endian reads over a DataView. */
const zu16=(v,o)=>v.getUint16(o,true), zu32=(v,o)=>v.getUint32(o,true);
const zu64=(v,o)=>zu32(v,o)+zu32(v,o+4)*4294967296;

async function zipBytes(blob,from,to){return new Uint8Array(await blob.slice(from,to).arrayBuffer())}

/* The table of contents: every entry with its name, sizes and where its
   local header starts. Throws 'not-zip' for a file that is not one. */
async function zipOpen(blob){
  const size=blob.size;
  if(size<22)throw new Error('not-zip');
  /* The end record sits in the last 22 bytes, or up to 64 KB earlier when the
     archive carries a comment. */
  const tailFrom=Math.max(0,size-65557), tail=await zipBytes(blob,tailFrom,size);
  const tv=new DataView(tail.buffer);
  let e=-1;
  for(let i=tail.length-22;i>=0;i--){if(zu32(tv,i)===0x06054b50){e=i;break}}
  if(e<0)throw new Error('not-zip');
  let count=zu16(tv,e+10), cdSize=zu32(tv,e+12), cdOff=zu32(tv,e+16);
  /* Zip64: the plain record holds 0xFFFF / 0xFFFFFFFF and a locator just
     before it points at the real one. */
  if(count===0xffff||cdOff===0xffffffff||cdSize===0xffffffff){
    const L=e-20;
    if(L>=0&&zu32(tv,L)===0x07064b50){
      const at=zu64(tv,L+8), z=new DataView((await zipBytes(blob,at,at+56)).buffer);
      if(zu32(z,0)!==0x06064b50)throw new Error('not-zip');
      count=zu64(z,32); cdSize=zu64(z,40); cdOff=zu64(z,48);
    }
  }
  if(cdOff+cdSize>size)throw new Error('not-zip');
  const cd=await zipBytes(blob,cdOff,cdOff+cdSize), v=new DataView(cd.buffer);
  const dec=new TextDecoder('utf-8'), entries=[];
  let p=0;
  for(let n=0;n<count&&p+46<=cd.length;n++){
    if(zu32(v,p)!==0x02014b50)break;
    const flags=zu16(v,p+8), method=zu16(v,p+10);
    let csize=zu32(v,p+20), usize=zu32(v,p+24), off=zu32(v,p+42);
    const nl=zu16(v,p+28), xl=zu16(v,p+30), cl=zu16(v,p+32);
    const name=dec.decode(cd.subarray(p+46,p+46+nl));
    /* the zip64 extra field carries whichever of the three overflowed, in
       this order */
    let x=p+46+nl; const xe=x+xl;
    while(x+4<=xe){
      const id=zu16(v,x), len=zu16(v,x+2); let q=x+4;
      if(id===0x0001){
        if(usize===0xffffffff){usize=zu64(v,q);q+=8}
        if(csize===0xffffffff){csize=zu64(v,q);q+=8}
        if(off===0xffffffff){off=zu64(v,q);q+=8}
      }
      x+=4+len;
    }
    p=xe+cl;
    if(name.endsWith('/'))continue;                    // a folder
    entries.push({name:name,base:name.split('/').pop(),size:usize,csize:csize,method:method,
                  enc:!!(flags&1),off:off});
  }
  return{blob:blob,size:size,entries:entries,
    read:en=>zipRead(blob,en),
    readText:async en=>new TextDecoder('utf-8').decode(await zipRead(blob,en)),
    /* a zip inside a zip: when it is stored rather than deflated it is opened
       in place, as a slice, and costs no memory at all */
    open:async en=>en.method===0&&!en.enc?zipOpen(await zipSlice(blob,en)):zipOpen(new Blob([await zipRead(blob,en)]))};
}
async function zipSlice(blob,en){
  const h=new DataView((await zipBytes(blob,en.off,en.off+30)).buffer);
  if(zu32(h,0)!==0x04034b50)throw new Error('not-zip');
  const from=en.off+30+zu16(h,26)+zu16(h,28);
  return blob.slice(from,from+en.csize);
}

/* One entry's bytes. The local header repeats the name and may carry an
   extra field of a different length than the central one, so its own
   lengths are read before the data is cut. */
async function zipRead(blob,en){
  if(en.enc)throw new Error('zip-encrypted');
  if(en.method!==0&&en.method!==8)throw new Error('zip-method');
  const h=new DataView((await zipBytes(blob,en.off,en.off+30)).buffer);
  if(zu32(h,0)!==0x04034b50)throw new Error('not-zip');
  const from=en.off+30+zu16(h,26)+zu16(h,28), raw=blob.slice(from,from+en.csize);
  if(en.method===0)return new Uint8Array(await raw.arrayBuffer());
  if(!zipSupported())throw new Error('zip-unsupported');
  return new Uint8Array(await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}

/* Is this file a zip? By its first four bytes, not its name: a phone may
   hand over "export" with no extension at all. */
async function zipSniff(blob){
  if(!blob||blob.size<4)return false;
  const b=await zipBytes(blob,0,4);
  return b[0]===0x50&&b[1]===0x4b&&(b[2]===3||b[2]===5)&&(b[3]===4||b[3]===6);
}
