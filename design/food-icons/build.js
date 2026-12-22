/* OVERHUMAN — puts the drawings of this folder into public/js/data/food-icons.js
     node design/food-icons/build.js
   The v2 files (fruit, drinks, …) replace a picture of the same id and add the
   new ones. Every other picture stays as it is; no id is ever taken out. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const OUT=path.join(__dirname,'..','..','public','js','data','food-icons.js');
const V2={};
['fruit','drinks','dairy','grain','veg','protein','pantry','ramen'].forEach(f=>{const p=path.join(__dirname,f+'.js');if(fs.existsSync(p))Object.assign(V2,require(p))});
const MARK='/* Redrawn and added on 22 Dec 2026';
let src=fs.readFileSync(OUT,'utf8');const at=src.indexOf(MARK);if(at>=0)src=src.slice(0,at);
const c={};vm.createContext(c);vm.runInContext(src+';globalThis.F=FOOD_ICONS',c);
/* an old drawing that is redrawn is dead weight: its text goes, its id stays */
Object.keys(V2).forEach(k=>{if(!(k in c.F))return;const line=JSON.stringify(k);let i;while((i=src.indexOf(line+':'))>=0){let q=i+line.length+1;while(src[q]===' ')q++;let e=q+1;while(src[e]!==src[q])e+=src[e]==='\\'?2:1;
  src=src.slice(0,i)+src.slice(e+1).replace(/^,\s*/,'');src=src.slice(0,i).replace(/,\s*$/,src[i]==='}'?'':',')+src.slice(i)}});
/* the older drawings that came out smaller than the rest, or past the box:
   scaled about the middle to the size of the set (id: scale, x, y) */
const FIT={'baguette-bread':[1.15,0,0],'shallow-pan-of-food':[1.08,.4,0],'can-tuna':[1.16,0,0],'powder-tub':[1.13,0,-1.6],compote:[1.13,0,-2.2],cocoa:[1.2,-2.6,-2.4],cabbage:[1.12,0,-1.6],
  pomegranate:[1.17,0,-1.6],gooseberry:[1.08,-.4,-.4],'tuna-steak':[1.12,0,-.6],nalysnyky:[.97,.4,-2.4],'salad-olivier':[.97,0,1.6],'salad-vinaigrette':[.97,0,1.4]};
const n2=x=>String(Math.round(x*100)/100);
Object.keys(FIT).forEach(k=>{const [q,x,y]=FIT[k],w='<g transform="translate('+n2(16-16*q+x)+' '+n2(16-16*q+y)+') scale('+q+')">';const at=src.indexOf(JSON.stringify(k)+':');if(at<0||!(k in c.F)||c.F[k].startsWith(w))return;
  const a=at+k.length+3+(src[at+k.length+3]===' '?1:0),v=src[a]==="'"?"'"+c.F[k]+"'":JSON.stringify(c.F[k]);if(src.substr(a,v.length)!==v)throw new Error(k);src=src.slice(0,a)+JSON.stringify(w+c.F[k]+'</g>')+src.slice(a+v.length)});
/* one attribute was written twice in an older drawing: a page forgives it, an SVG file does not */
src=src.replace(/fill=\\"none\\" stroke=\\"#8CC44A\\" stroke-width=\\"1\\" fill=\\"none\\"/g,'fill=\\"none\\" stroke=\\"#8CC44A\\" stroke-width=\\"1\\"');
/* single quotes: the same drawings without a backslash before every quote,
   lighter to send and to read; the packets' line stays as it was written */
src=src.split('\n').map(l=>l.length>20000?l.replace(/"((?:[^"\\]|\\.)*)"(?=[,}])/g,(m,v)=>v.includes("'")?m:"'"+v.replace(/\\"/g,'"')+"'"):l).join('\n');
const head=MARK+` (Ivan: «Мені подобається цей стиль, який у нас
   є, просто його треба трошки покращити: якість, і щоб вони відрізнялися
   візуально»). Our own drawings in the same flat style, one light for all of
   them; the source is design/food-icons/ (kit.js and the files by group),
   written here by design/food-icons/build.js. */
`;
fs.writeFileSync(OUT,src.replace(/\s*$/,'\n')+head+'Object.assign(FOOD_ICONS,{\n'+Object.keys(V2).map(k=>JSON.stringify(k)+":'"+V2[k]+"'").join(',\n')+'\n});\n');
console.log(Object.keys(V2).length+' drawings');
