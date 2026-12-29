/* A CONSTRUCTED day on snow for the tests: nobody rode it. No recording of a real day under a licence that allows it here was found
   (28 Dec 2026), so the heights are drawn by hand from straight pieces and every expected figure is worked out from the pieces, not
   from the app. A real day of a watch is still to be checked (docs/GARMIN.md).

     what                                 seconds       metres
     standing at the bottom               0–60          1000
     chair                                60–660        1000 → 1300
     standing at the top                  660–720       1300
     run 1, 15 m/s along the slope        720–1020      1300 → 1050
     queue                                1020–1050     1050
     chair with a dip of 15 m half way    1050–1550     1050 → 1300
     standing at the top                  1550–1670     1300
     run 2: 100 m, a stop of 300 s,       1670–2220     1300 → 1200 → 1200 → 1050
            150 m
     standing                             2220–2280     1050
   Runs 2, descent 250 + 250 = 500 m, on the runs 300 + 550 = 850 s, on the lifts 600 + 500 = 1100 s. */
const PIECES=[[60,0,0],[600,300,2.5],[60,0,0],[300,-250,15],[30,0,0],[200,115,2.5],[30,-15,2.5],[270,150,2.5],[120,0,0],[100,-100,10],[300,0,0],[150,-150,12],[60,0,0]];
/* [{t, alt, v km/h, km}] one a second from t0 */
function day(t0,pieces,h0){
  const out=[]; let t=t0||0,h=h0||1000,km=0; out.push({t:t,alt:h,v:0,km:0});
  (pieces||PIECES).forEach(([s,d,v])=>{for(let i=0;i<s;i++){t++;h+=d/s;km+=v/1000;out.push({t:t,alt:Math.round(h*1000)/1000,v:v*3.6,km:km})}});
  return out;
}
/* A .FIT file, message by message. fields: [number, bytes, base type, value]; the numbers, types and scales are the FIT profile's
   (@garmin/fitsdk 21.223). */
const EPOCH=631065600;
function crc(b){const T=[0,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];let c=0;for(const x of b){let y=T[c&15];c=(c>>4)&0xFFF;c=c^y^T[x&15];y=T[c&15];c=(c>>4)&0xFFF;c=c^y^T[(x>>4)&15]}return c}
function fit(msgs){
  const parts=[];
  msgs.forEach(([g,f])=>{const d=Buffer.alloc(6+3*f.length);d[0]=0x40;d.writeUInt16LE(g,3);d[5]=f.length;f.forEach((x,i)=>{d[6+3*i]=x[0];d[7+3*i]=x[1];d[8+3*i]=x[2]});
    const v=Buffer.alloc(1+f.reduce((s,x)=>s+x[1],0));let o=1;f.forEach(x=>{v.writeUIntLE(Math.round(x[3]),o,x[1]);o+=x[1]});parts.push(d,v)});
  const body=Buffer.concat(parts), h=Buffer.alloc(14); h[0]=14;h[1]=0x20;h.writeUInt16LE(21223,2);h.writeUInt32LE(body.length,4);h.write('.FIT',8);h.writeUInt16LE(crc(h.subarray(0,12)),12);
  const all=Buffer.concat([h,body]), c=Buffer.alloc(2); c.writeUInt16LE(crc(all)); return Buffer.concat([all,c]);
}
/* The day as a watch writes it. o: {start: unix s, splits, down, vmax m/s, sub, quiet: true when it gives no totals} */
function dayFit(o){
  const t=o.start-EPOCH, r=day(0,o.pieces), last=r[r.length-1].t, u32=0x86,u16=0x84,en=0x00;
  const m=[[0,[[0,1,en,4],[1,2,u16,1],[4,4,u32,t]]]];
  r.forEach(x=>m.push([20,[[253,4,u32,t+x.t],[78,4,u32,(x.alt+500)*5],[73,4,u32,x.v/3.6*1000],[5,4,u32,x.km*1e5]]]));
  (o.splits||[]).forEach(s=>m.push([312,[[0,1,en,s.type],[1,4,u32,s.s*1000],[9,4,u32,t+s.at],[14,2,u16,s.down||0],[25,4,u32,(s.v||0)*1000]]]));
  m.push([18,[[253,4,u32,t+last],[2,4,u32,t],[5,1,en,o.sport||14],[6,1,en,o.sub||0],[7,4,u32,last*1000],[8,4,u32,last*1000],[9,4,u32,r[r.length-1].km*1e5],[16,1,0x02,131],[17,1,0x02,168]].concat(o.down?[[23,2,u16,o.down],[15,2,u16,o.vmax*1000]]:[])]);
  return fit(m);
}
const gpx=(start,type,pieces)=>'<?xml version="1.0"?><gpx version="1.1" creator="Slopes for iOS" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Day</name><type>'+type+'</type><trkseg>'+
  day(0,pieces).filter((x,i)=>i%2===0).map(x=>'<trkpt lat="'+(60+x.km/111.195).toFixed(7)+'" lon="10"><ele>'+x.alt.toFixed(1)+'</ele><time>'+new Date((start+x.t)*1000).toISOString()+'</time></trkpt>').join('')+'</trkseg></trk></gpx>';
module.exports={PIECES,day,dayFit,gpx};
