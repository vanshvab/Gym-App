/* OVERHUMAN — the clouds over the map (My map, ui/screen-explored.js)

   Clouds lie over what a person has not seen and part round every street and trail they went along (Ivan, 23 Dec: «Робимо
   хмари, але з апдейтом»). They are a picture of their own over the map's, so their slow drift never makes the map draw
   itself again. How open the ground is goes from memory to a small canvas, from there to the shader; it is sent nowhere.

   The noise is worked out per pixel and tied to the ground, so nothing repeats and there are no tiles to have an edge. */

/* tone: shade, body, the side to the light. rim: how much only the edges are lit. drop: how strong the shadow on the ground is
   and how far it falls, points. core/ring: metres of open ground beside a track, and of thinning beyond (soft: how gradual); min: both at least, in points. most: how much of the ground they cover at their thickest, so the streets not seen yet show through. */
const FOGS={
  1:{tone:[[15,15,20],[52,52,63],[122,120,142]],rim:0,most:.7,soft:.9,drop:[0,0],core:26,ring:270,min:[4,46]},
  2:{tone:[[20,20,27],[80,80,96],[196,195,216]],rim:0,drop:[.62,24],core:34,ring:105,min:[6,22]},
  3:{tone:[[8,8,10],[15,15,20],[150,146,176]],rim:1,drop:[.5,12],core:30,ring:115,min:[5,24]},
  4:{tone:[[244,244,246],[244,244,246],[244,244,246]],flat:1,rim:0,drop:[0,0],core:30,ring:115,min:[5,18]},      // no clouds: the page itself
  5:{tone:[[250,249,246],[250,249,246],[250,249,246]],flat:1,most:.5,rim:0,drop:[0,0],core:30,ring:115,min:[5,18]}      // the light page: a veil
};
const FOG_FPS=15, FOG_PART=1600, FOG_DRIFT=.010, FOG_ROOM=.35;      // pictures a second; ms to part; cells a second; how much beyond the map the mask reaches
let FOG=null;                 // {rev, v, lat, open, lines, on, gl}
const FOG_VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FOG_FS=`precision highp float;
uniform vec2 size,org0,org1,off;uniform float cell0,cell1,mixz,time,part,rim,flatly,px,soft,most;uniform vec2 drop;uniform vec3 lo,mid,hi;
uniform sampler2D now,was;uniform vec4 mNow,mWas;
float P;
vec2 grad(vec2 i){i=mod(i,P);vec3 q=fract(vec3(i.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);float n=6.2831853*fract((q.x+q.y)*q.z);return vec2(cos(n),sin(n));}
float noise(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(grad(i),f),dot(grad(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(grad(i+vec2(0,1)),f-vec2(0,1)),dot(grad(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
/* heaps: rounded above, creased between, the way a cloud is */
float heap(vec2 p){float s=0.,a=.5;P=1024.;for(int i=0;i<6;i++){float n=noise(p);s+=a*(i<1?n*1.5+.55:2.9*abs(n));p=mat2(1.58,1.24,-1.24,1.58)*p+vec2(17.3,9.1);P*=2.;a*=.52;}return s*.98;}
float cloud(vec2 p){P=1024.;vec2 w=vec2(noise(p*1.+3.7),noise(p*1.+vec2(8.2,1.3)));return heap(p+w*.22+time*vec2(1.,.35));}
float field(vec2 s){float a=cloud(org0+s/cell0);return mixz<=.001?a:mix(a,cloud(org1+s/cell1),mixz);}
float open1(sampler2D t,vec4 m,vec2 s){vec2 u=s*m.zw+m.xy;return u.x<0.||u.y<0.||u.x>1.||u.y>1.?0.:texture2D(t,u).r;}
float shut(vec2 s){P=1024.;vec2 q=org0+s/cell0*3.;s+=vec2(noise(q),noise(q+vec2(31.7,12.9)))*(flatly>.5?6.:30.);return 1.-mix(open1(was,mWas,s),open1(now,mNow,s),part);}
float cover(float c,float n){return smoothstep(.02,.5+soft,c*(1.75+soft)-(1.-n)*1.25);}
void main(){
  vec2 s=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/px;
  float c=shut(s);
  if(flatly>.5){float a=smoothstep(.4,.54,c)*most;gl_FragColor=vec4(mid*a,a);return;}
  float n=field(s),a=cover(c,n);
  vec2 L=vec2(-.62,-.78);
  float n1=field(s+L*5.),n2=field(s+L*16.);
  float d1=(n-n1)*2.2+(n-n2)*1.7,lit=.5+.5*d1/sqrt(.35+d1*d1),thick=smoothstep(.25,.95,n);
  vec3 col=mix(lo,mid,clamp(thick*.9+lit*.35-.1,0.,1.));
  col=mix(col,hi,smoothstep(.4,1.05,lit)*(.25+.75*thick)*(1.-rim));
  if(rim>.5){float e=smoothstep(.05,.7,a)*(1.-smoothstep(.0,.42,c*1.75-(1.-n)*1.25-.42)),up=smoothstep(-.1,.35,c-shut(s+L*16.)+.12),fold=smoothstep(.55,1.,lit)*smoothstep(.3,.9,n);
    col=mix(lo,mid,thick)+(hi-mid)*(e*(.25+.75*up)*(.5+.5*lit)*1.+fold*.42);}
  /* and its shadow on the ground, away from the light */
  float sh=0.;if(drop.x>0.){for(int i=0;i<3;i++){vec2 d=s+L*drop.y*(.5+.5*float(i));sh+=smoothstep(.1,1.,cover(shut(d),field(d)));}sh*=drop.x/3.*(1.-a);}
  float al=a+sh*(1.-a);
  gl_FragColor=vec4(col*a,al)*most;
}`;
function fogGl(el){
  const cv=document.createElement('canvas'); cv.className='ohm-fog'; el.appendChild(cv);
  const gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:false,depth:false}); if(!gl)return null;
  const sh=(k,src)=>{const s=gl.createShader(k);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.warn('fog',gl.getShaderInfoLog(s));return s};
  const p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,FOG_VS)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FOG_FS)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(p,0,'a'); gl.vertexAttribPointer(gl.getAttribLocation(p,'a'),2,gl.FLOAT,false,0,0);
  const tex=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);[['MIN_FILTER','LINEAR'],['MAG_FILTER','LINEAR'],['WRAP_S','CLAMP_TO_EDGE'],['WRAP_T','CLAMP_TO_EDGE']].forEach(x=>gl.texParameteri(gl.TEXTURE_2D,gl['TEXTURE_'+x[0]],gl[x[1]]));
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));return{t:t,at:null}};
  const at={}; return{cv:cv,gl:gl,u:n=>at[n]||(at[n]=gl.getUniformLocation(p,n)),now:tex(),was:tex(),t0:performance.now(),from:0};
}
/* How open the ground is round the view, 255 where it is, at half the screen's points: the tracks are marked in a grid, then every
   square gets its distance to the nearest mark (Felzenszwalb and Huttenlocher), so ten years of tracks cost what one year does. */
function fogMask(view){
  const F=FOG, f=FOGS[F.v], w=view.w*(1+2*FOG_ROOM),h=view.h*(1+2*FOG_ROOM), q=.5, W=Math.ceil(w*q),H=Math.ceil(h*q), FAR=1e9, g=new Float32Array(W*H).fill(FAR);
  const k=view.k, X0=view.x-view.w*FOG_ROOM/k, Y0=view.y-view.h*FOG_ROOM/k, mpp=40075017*Math.cos(F.lat*Math.PI/180)/k, s=k*q;
  const core=Math.max(f.core*F.open/mpp,f.min[0])*q, ring=Math.max(f.ring*F.open/mpp,f.min[1])*q;
  F.lines.forEach(function(l){
    if(l.x1<X0||l.x0>X0+W/s||l.y1<Y0||l.y0>Y0+H/s)return;
    const a=l.p; let X=(a[0]-X0)*s,Y=(a[1]-Y0)*s;
    for(let i=2;i<a.length;i+=2){
      const u=(a[i]-X0)*s,v=(a[i+1]-Y0)*s,n=Math.ceil(Math.max(Math.abs(u-X),Math.abs(v-Y))); if(n<1&&i<a.length-2)continue;
      if(n<4096)for(let j=0;j<=n;j++){const x=Math.round(X+(u-X)*(n?j/n:0)),y=Math.round(Y+(v-Y)*(n?j/n:0));if(x>=0&&y>=0&&x<W&&y<H)g[y*W+x]=0}
      X=u;Y=v;
    }
  });
  const m=Math.max(W,H), d=new Float32Array(m), at=new Int32Array(m), z=new Float32Array(m+1);
  const row=function(o,step,n){                                   // squared distances along one line of the grid
    let j=0; at[0]=0;z[0]=-FAR;z[1]=FAR; for(let i=0;i<n;i++)d[i]=g[o+i*step];
    for(let i=1;i<n;i++){let c;for(;;){const r=at[j];c=((d[i]+i*i)-(d[r]+r*r))/(2*(i-r));if(c>z[j]||j===0)break;j--}if(c<=z[j]){at[j]=i;z[j]=-FAR;z[j+1]=FAR}else{j++;at[j]=i;z[j]=c;z[j+1]=FAR}}
    j=0; for(let i=0;i<n;i++){while(z[j+1]<i)j++;const r=at[j];g[o+i*step]=(i-r)*(i-r)+d[r]}
  };
  for(let x=0;x<W;x++)row(x,W,H); for(let y=0;y<H;y++)row(y*W,1,W);
  const px=new Uint8Array(W*H); for(let i=0;i<px.length;i++)px[i]=Math.max(0,Math.min(1,1-(Math.sqrt(g[i])-core)/ring))*255;
  return{px:px,W:W,H:H,x:X0,y:Y0,w:W/s,h:H/s};
}
function fogView(map,el){
  const w=el.offsetWidth,h=el.offsetHeight,z=map.getZoom(),k=512*Math.pow(2,z),c=map.getCenter(),s=Math.sin(c.lat*Math.PI/180);
  return{w:w,h:h,z:z,k:k,x:(c.lng+180)/360-w/2/k,y:.5-Math.log((1+s)/(1-s))/(4*Math.PI)-h/2/k};
}
/* fresh: work the mask out again even where the last one still covers the view. */
function fogDraw(fresh){
  const v=MAPV; if(!v||!FOG||!v.fog)return;
  const g=v.fog,gl=g.gl,V=fogView(v.map,v.el); if(!V.w||!V.h)return;
  const px=Math.min(1.5,window.devicePixelRatio||1), W=Math.round(V.w*px),H=Math.round(V.h*px), a=g.now.at;
  if(g.cv.width!==W||g.cv.height!==H){g.cv.width=W;g.cv.height=H}
  const up=(t,m)=>{gl.bindTexture(gl.TEXTURE_2D,t.t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,m.W,m.H,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,m.px);t.at={x:m.x,y:m.y,w:m.w,h:m.h,z:V.z,rev:FOG.rev}};
  const out=!a||V.x<a.x||V.y<a.y||V.x+V.w/V.k>a.x+a.w||V.y+V.h/V.k>a.y+a.h||Math.abs(V.z-a.z)>.35||a.rev!==FOG.rev;
  if(out||(fresh&&Math.abs(V.z-a.z)>.01)){
    if(!a||a.rev!==FOG.rev){const t=g.was;g.was=g.now;g.now=t;g.from=fogStill()?0:performance.now()}
    up(g.now,fogMask(V));
  }
  const f=FOGS[FOG.v], base=Math.floor(V.z), cell=lv=>190*Math.pow(2,V.z-lv), org=lv=>{const n=512*Math.pow(2,lv)/190;return[((V.x*n)%1024+1024)%1024,((V.y*n)%1024+1024)%1024]};
  const T=fogStill()?0:(performance.now()-g.t0)/1000*FOG_DRIFT, part=g.from?Math.min(1,(performance.now()-g.from)/FOG_PART):1;
  const box=(n,t)=>{const q=t.at;q?gl.uniform4f(g.u(n),(V.x-q.x)/q.w,(V.y-q.y)/q.h,1/V.k/q.w,1/V.k/q.h):gl.uniform4f(g.u(n),2,2,0,0)}, rgb=(n,c)=>gl.uniform3f(g.u(n),c[0]/255,c[1]/255,c[2]/255);
  gl.viewport(0,0,W,H); gl.uniform2f(g.u('size'),W,H); gl.uniform1f(g.u('px'),px);
  gl.uniform1f(g.u('cell0'),cell(base)); gl.uniform1f(g.u('cell1'),cell(base+1)); gl.uniform2fv(g.u('org0'),org(base)); gl.uniform2fv(g.u('org1'),org(base+1));
  const e=Math.max(0,Math.min(1,(V.z-base-.55)/.45)); gl.uniform1f(g.u('mixz'),e*e*(3-2*e)); gl.uniform1f(g.u('time'),T%1024); gl.uniform1f(g.u('part'),part*part*(3-2*part));
  gl.uniform1f(g.u('rim'),f.rim); gl.uniform1f(g.u('soft'),f.soft||0); gl.uniform1f(g.u('most'),f.most||1); gl.uniform1f(g.u('flatly'),f.flat||0); gl.uniform2f(g.u('drop'),f.drop[0],f.drop[1]); rgb('lo',f.tone[0]);rgb('mid',f.tone[1]);rgb('hi',f.tone[2]);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,g.now.t);gl.uniform1i(g.u('now'),0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,g.was.t);gl.uniform1i(g.u('was'),1);gl.activeTexture(gl.TEXTURE0);
  box('mNow',g.now);box('mWas',g.was);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
const fogStill=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
/* The drift: only while the map is on the screen, the app is in front and nobody asked for less motion. */
function fogRun(){
  clearTimeout(fogRun.t); const v=MAPV; if(!v||!v.fog||!MAPWANT||!MAPWANT.fog)return;
  const r=v.el.isConnected&&v.el.getBoundingClientRect(), seen=!document.hidden&&r&&r.bottom>0&&r.top<innerHeight;
  if(seen&&!fogStill()&&(!FOGS[FOG.v].flat||performance.now()-v.fog.from<FOG_PART+200)){      // a veil does not drift, it only parts
    if(!v.map.isMoving())fogDraw()}
  fogRun.t=setTimeout(()=>requestAnimationFrame(fogRun),seen?1000/FOG_FPS:700);
}
/* Over this map, or off it when the screen that opens next has none. */
function fogOn(){
  const v=MAPV, want=!!(MAPWANT&&MAPWANT.fog); if(!v)return;
  if(want&&!v.fog){v.fog=fogGl(v.el);if(v.fog){v.map.on('render',()=>{if(MAPWANT&&MAPWANT.fog)fogDraw()});v.map.on('moveend',()=>{if(MAPWANT&&MAPWANT.fog)fogDraw(true)})}}
  if(v.fog){v.fog.cv.style.display=want?'':'none';if(want){fogDraw();fogRun()}}
}
/* Is this place, and `px` points to each side of it, out of the clouds at this zoom? A name stands only where it is whole. */
function fogClear(lat,lon,z,px){
  if(!FOG)return true;
  const f=FOGS[FOG.v], k=512*Math.pow(2,z), mpp=40075017*Math.cos(lat*Math.PI/180)/k, r=Math.max(f.core*FOG.open/mpp,f.min[0])+Math.max(f.ring*FOG.open/mpp,f.min[1])*.22, s=Math.sin(lat*Math.PI/180);
  const X=(lon+180)/360,Y=.5-Math.log((1+s)/(1-s))/(4*Math.PI);
  return[-px,0,px].every(function(d){
    const x=X+d/k, m=r/k;
    return FOG.lines.some(l=>{
      if(l.x1<x-m||l.x0>x+m||l.y1<Y-m||l.y0>Y+m)return false;
      for(let i=2;i<l.p.length;i+=2)if(exploreOff(x,Y,l.p[i-2],l.p[i-1],l.p[i],l.p[i+1])<=m)return true;
      return false;
    });
  });
}
/* open: how many times wider the ground opens (mountains, where one sees further). lines: exploreOpen(); lat: the middle of the place, for metres. New ground is a new `rev`, and the clouds part over it. */
function fogSet(o){
  if(FOG&&FOG.key===o.key&&FOG.v===o.v)return FOG;
  FOG={key:o.key,v:o.v,lat:o.lat,open:o.open||1,rev:(FOG?FOG.rev:0)+1,lines:o.lines.map(function(p){
    let x0=2,x1=-1,y0=2,y1=-1; for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1])}
    return{p:p,x0:x0,x1:x1,y0:y0,y1:y1};
  })};
  return FOG;
}
