/* OVERHUMAN — a PDF built by hand, for the import tests: US-letter pages,
   each with a JPEG (test/fixtures/avatar-32.jpg) and lines of text, one text
   run per line. No copyrighted guide goes into the repository (O16); the
   tests write their own documents with this.
     makePdf([[line, line, …], …]) → Buffer
   A page given as {scan: Buffer} is that JPEG over the whole page and no text
   at all — a scanned page (test/fixtures/scan-page.jpg is one we drew).
   A page given as {words: [{s, x, y, up}]} has each word where it is put —
   a program table as a guide prints one (test/pdf-table-import.test.js).   */
const fs=require('fs'),path=require('path');
const JPG=fs.readFileSync(path.join(__dirname,'fixtures','avatar-32.jpg'));
function jpgSize(b){for(let i=2;i<b.length;){const m=b[i+1],len=b.readUInt16BE(i+2);if(m>=0xC0&&m<=0xC3)return{h:b.readUInt16BE(i+5),w:b.readUInt16BE(i+7)};i+=2+len}return{w:32,h:32}}
/* pages: [[line, line, …], …] — each line one text run on its own baseline;
   every page also carries the photo, as a bought guide does. */
function makePdf(pages){
  const objs=[], add=s=>{objs.push(s);return objs.length};
  const font=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const {w,h}=jpgSize(JPG);
  const img=add({head:'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+JPG.length+' >>',bin:JPG});
  /* every scan picture once, before the pages, so the page ids below stay counted */
  const scans=new Map();
  pages.forEach(pg=>{if(pg&&pg.scan&&!scans.has(pg.scan)){const z=jpgSize(pg.scan);
    scans.set(pg.scan,add({head:'<< /Type /XObject /Subtype /Image /Width '+z.w+' /Height '+z.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+pg.scan.length+' >>',bin:pg.scan}))}});
  const kids=[], pagesId=objs.length+1+pages.length*2;
  pages.forEach(lines=>{
    const esc=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
    if(lines&&lines.words){
      /* words placed by hand, as a table prints them: {s, x, y, up} — up 1 reads upwards, -1 downwards (a day label printed sideways) */
      const c=lines.words.map(o=>'BT /F1 '+(o.size||9)+' Tf '+(o.up>0?'0 1 -1 0 ':o.up<0?'0 -1 1 0 ':'1 0 0 1 ')+o.x+' '+o.y+' Tm ('+esc(o.s)+') Tj ET').join('\n');
      const cs=add({head:'<< /Length '+Buffer.byteLength(c)+' >>',bin:Buffer.from(c)});
      kids.push(add('<< /Type /Page /Parent '+pagesId+' 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 '+font+' 0 R >> >> /Contents '+cs+' 0 R >>'));
      return;
    }
    if(lines&&lines.scan){
      const c='q 612 0 0 792 0 0 cm /Im1 Do Q';
      const cs=add({head:'<< /Length '+c.length+' >>',bin:Buffer.from(c)});
      kids.push(add('<< /Type /Page /Parent '+pagesId+' 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im1 '+scans.get(lines.scan)+' 0 R >> >> /Contents '+cs+' 0 R >>'));
      return;
    }
    let c='q 300 0 0 200 156 560 cm /Im1 Do Q\nBT /F1 10 Tf 14 TL 54 530 Td\n';
    lines.forEach(l=>{c+='('+esc(l)+') Tj T*\n'});
    c+='ET';
    const cs=add({head:'<< /Length '+Buffer.byteLength(c)+' >>',bin:Buffer.from(c)});
    kids.push(add('<< /Type /Page /Parent '+pagesId+' 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 '+font+' 0 R >> /XObject << /Im1 '+img+' 0 R >> >> /Contents '+cs+' 0 R >>'));
  });
  add('<< /Type /Pages /Kids ['+kids.map(k=>k+' 0 R').join(' ')+'] /Count '+kids.length+' >>');
  const cat=add('<< /Type /Catalog /Pages '+pagesId+' 0 R >>');
  const parts=[Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n','latin1')], offs=[];
  let len=parts[0].length;
  objs.forEach((o,i)=>{
    offs.push(len);
    const b=typeof o==='string'?Buffer.from((i+1)+' 0 obj\n'+o+'\nendobj\n')
      :Buffer.concat([Buffer.from((i+1)+' 0 obj\n'+o.head+'\nstream\n'),o.bin,Buffer.from('\nendstream\nendobj\n')]);
    parts.push(b); len+=b.length;
  });
  const xref='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n'+offs.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+(objs.length+1)+' /Root '+cat+' 0 R >>\nstartxref\n'+len+'\n%%EOF\n';
  parts.push(Buffer.from(xref));
  return Buffer.concat(parts);
}
module.exports={makePdf};
