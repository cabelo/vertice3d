// Caminho de compatibilidade para navegadores sem WebGL 2. O WASM continua ativo.
function compatibilityRenderer(){
const W=5,AREA=25,CAP=250;
const PI=Math.PI,half=2.5,end=5,outer=2.875;
const initCam={yaw:.107,pitch:-.116,roll:0,zoom:1};
const cam={...initCam};
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const scale=(a,x)=>[a[0]*x,a[1]*x,a[2]*x],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const avg=a=>scale(a.reduce(add,[0,0,0]),1/a.length);
const to3=([x,y,z])=>[x-2,y-2,z-4.5];
const corners=(lo,hi)=>Array.from({length:8},(_,k)=>lo.map((n,i)=>k&(1<<i)?hi[i]:n));
function makeCamera(ctx,w,h,angles,bounds,distance=15.3,coverage=.77){
 const sa=Math.sin(angles.yaw),ca=Math.cos(angles.yaw),sb=Math.sin(angles.pitch),cb=Math.cos(angles.pitch);
 const f=[sa*cb,sb,ca*cb], xAxis=[ca,0,-sa],yAxis=[-sa*sb,cb,-ca*sb];
 const cr=Math.cos(angles.roll||0),sr=Math.sin(angles.roll||0);
 const rt=add(scale(xAxis,cr),scale(yAxis,sr)),up=sub(scale(yAxis,cr),scale(xAxis,sr));
 const eye=scale(f,distance);
 const raw=p=>{const d=distance-dot(p,f);return [dot(p,rt)/d,-dot(p,up)/d,d]};
 const ps=bounds.map(raw),xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);
 const xl=Math.min(...xs),xr=Math.max(...xs),yt=Math.min(...ys),yb=Math.max(...ys);
 const F=coverage*Math.min(w/(xr-xl),h/(yb-yt))*angles.zoom;
 const X=w*.5-F*(xl+xr)/2,Y=h*.5-F*(yb+yt)/2;
 const pr=p=>{const a=raw(p);return [X+F*a[0],Y+F*a[1],a[2]]};
 return {ctx,w,h,f,rt,up,eye,F,pr,size:w/740,unit:p=>F/(distance-dot(p,f))};
}
const viewBounds=[...corners([-outer,-outer,end-.21],[outer,outer,end+.025]),...corners([-2.52,-2.52,-5.03],[2.52,2.52,-5])];
const framePt=(side,u,v,z)=>[[u,v,z],[v,-u,z],[-u,-v,z],[-v,u,z]][side];
function chamber(v){
 const {ctx,eye,pr,size:s,w,h}=v;
 ctx.lineJoin='round';ctx.lineCap='round';
 const grid=(map,n,m,wall,light)=>{
  const quad=(x,y,X,Y)=>[map(x,y),map(X,y),map(X,Y),map(x,Y)];
  const corners=quad(0,0,n,m);
  fillPath(ctx,corners,grad(ctx,map(2,0),map(2,m),wall?['#040c1c','#071329','#112643','#0b182c']:['#0b1e39','#061024']), '#314768',s);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const z=j/m,pts=quad(i,j,i+1,j+1);
   const gleam=(wall?.09+z*.14:.14)*light;
   fillPath(ctx,pts,grad(ctx,pts[3],pts[1],[aColor([86,145,203],gleam),aColor([0,6,21],.1),'rgba(0,7,20,.46)']));
   fillPath(ctx,quad(i+.045,j+.05,i+.955,j+.95),null,'#688ec216',s*.64);
  }
  for(let x=0;x<=n;x++){
   const a=map(x,0),b=map(x,m);
   line(ctx,a,b,'#020612d4',s*3.7);
   line(ctx,a,b,grad(ctx,a,b,['#3a7bb8','#4a9dda','#60bcf6']),s*(x===0||x===n?1.6:1.1));
  }
  for(let y=0;y<=m;y++){
   const a=map(0,y),b=map(n,y);
   line(ctx,a,b,'#030b18',s*2.8);
   line(ctx,a,b,grad(ctx,a,b,['#428acf','#61bafd','#458bd1']),s*(wall?.74+.52*y/m:1.15));
   for(let x=0;x<=n;x++){
    const p=map(x,y),r=s*((x===0||x===n)?1.38:.95);
    ctx.fillStyle='#a0e2ff';ctx.fillRect(p[0]-r,p[1]-r,2*r,2*r)
   }
  }
  if(wall)for(let x of [0,n]){
   let p=map(x,0),q=map(x,m);
   line(ctx,p,q,'#29b9ff26',s*6);line(ctx,p,q,'#72dcff',s*1.25)
  }
 };
 const faces=[];
 if(eye[2]>-end)faces.push({dot:eye[2]+end,map:(x,y)=>pr([x-2.5,y-2.5,-5]),wall:false,light:1});
 for(let i=0;i<4;i++){
  let inside=half-dot(eye,framePt(i,0,1,0));
  if(inside>0)faces.push({dot:inside,map:(x,y)=>pr(framePt(i,x-2.5,half,y-5)),wall:true,light:[1.5,.96,.78,1.18][i]})
 }
 faces.sort((a,b)=>b.dot-a.dot).forEach(({map,wall,light})=>grid(map,5,wall?10:5,wall,light));
 // A parede mais próxima abre para mostrar o interior enquanto a câmera orbita.
 for(let i=0;i<4;i++){
  if(dot(eye,framePt(i,0,1,0))<=half)continue;
  const a=pr(framePt(i,-half,half,-5)),b=pr(framePt(i,half,half,-5));
  line(ctx,a,b,'#67deff8c',s*1.5);
  for(let t of [-half,half])line(ctx,pr(framePt(i,t,half,-5)),pr(framePt(i,t,half,5)),'#65c3fc97',s*1.2)
 }
 if(eye[2]<-end){
  for(let i=0;i<4;i++)line(ctx,pr(framePt(i,-half,half,-5)),pr(framePt(i,half,half,-5)),'#66d6ff',s*1.5)
 }
}
function rim(v){
 const {ctx,pr,eye,size:s}=v;
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 for(let i=0;i<4;i++){
  const P=(x,y,z=5)=>pr(framePt(i,x,y,z)),side=dot(eye,framePt(i,0,1,0));
  const rect=(x,y,X,Y,c,b,w=1)=>fillPath(ctx,[P(x,y),P(X,y),P(X,Y),P(x,Y)],c,b,w*s);
  const strip=(x,y,X,Y,c,w=1)=>line(ctx,P(x,y),P(X,Y),c,w*s);
  const shape=(arr,c,b,sz=1)=>fillPath(ctx,arr.map(p=>P(...p)),c,b,sz*s);
  const lerp=(x,y,X,Y,cols)=>grad(ctx,P(x,y),P(X,Y),cols);
  const seam=(r,z,R,Z,col,stroke)=>shape([[-r,r,z],[r,r,z],[R,R,Z],[-R,R,Z]],col,stroke);
  const edge=(x,y,r,col,b,sz)=>shape(Array.from({length:16},(_,j)=>[x+r*Math.cos(j*PI/8),y+r*Math.sin(j*PI/8)]),col,b,sz);
  if(side<half)seam(half,4.76,half,5,'#122233','#4578a5');
  if(side>outer)seam(outer,4.76,outer,5,'#172840','#517499');
  if(eye[2]<=5){
   seam(half,4.76,outer,4.76,'#203650','#759fc5');
   seam(2.55,4.759,2.59,4.759,'#56eaff');continue;
  }
  const base=lerp(0,2.5,0,outer,['#020713','#3c5778','#182942','#526982','#111c2c','#4e6585','#0d182a']);
  seam(half,5,outer,5,base,'#020712');
  seam(2.52,5,2.535,5,'#82c8ff');
  seam(2.54,5,2.575,5,'#050d19');
  seam(2.576,5,2.584,5,'#4784b1');
  const metal=lerp(-2.8,2.55,2.85,2.9,['#486484','#162a44','#283955','#617796','#223858','#14263e','#435b77']);
  seam(2.6,5,2.823,5,metal,'#07111c');
  seam(2.83,5,2.846,5,'#6f88a5');
  seam(2.847,5,outer,5,'#132133','#4e698b');
  strip(-2.4,2.5,2.4,2.5,'#56ceff',1.5);
  for(const sign of [-1,1]){
   const S=arr=>arr.map(([x,y])=>[sign*x,y]);
   const cap=S([[1.34,2.596],[1.5,2.795],[2.52,2.795],[2.35,2.596]]);
   shape(cap,lerp(0,2.596,0,2.795,['#080f1a','#213651','#0a1727']),'#6683a1',.8);
   for(let k=0;k<7;k++){
    const x=1.48+.114*k;
    shape(S([[x,2.628],[x+.057,2.628],[x+.153,2.76],[x+.095,2.76]]),'#070f1a','#597190',.55)
   }
   for(const x of [1.215,2.315]){
    edge(sign*x,2.696,.048,'#0a1422','#7790a2',.85);
    edge(sign*x,2.696,.025,'#596674','#030914',.7);
    strip(sign*x-.017,2.684,sign*x+.017,2.708,'#101826',1.2);
   }
   shape(S([[2.37,2.58],[2.55,2.81],[2.79,2.81],[2.57,2.58]]),'#101e32','#7d98af',.86);
   shape(S([[2.095,2.627],[2.163,2.627],[2.254,2.759],[2.189,2.759]]),'#39d9ef');
   shape(S([[2.412,2.616],[2.543,2.77],[2.709,2.77],[2.548,2.616]]),'#47e1ff');
   strip(sign*2.51,2.646,sign*2.61,2.745,'#eaffff',1.85);
   halo(ctx,P(sign*2.533,2.655),s*30,[0,182,255],.43);
   strip(sign*.99,2.565,sign*1.14,2.82,'#050c16',s>0?1.3:0);
   strip(sign*.97,2.565,sign*1.12,2.82,'#819fba',.72);
  }
  shape([[-.98,2.627],[-.9,2.77],[.9,2.77],[.98,2.627]],'#020d18','#94a5b6',.8);
  ctx.save();ctx.shadowColor='#00daff';ctx.shadowBlur=s*17;
  rect(-.856,2.662,.856,2.731,'#05e8ff','#06deff',1.2);
  rect(-.818,2.679,.818,2.714,'#defdff');
  ctx.restore();
  strip(-.89,2.505,.89,2.505,'#c1f5ff',1.3);
  halo(ctx,P(0,2.678),s*65,[0,172,250],.15)
 }
 ctx.restore()
}
// Cada cor tem uma região iluminada, um pigmento central e uma borda profunda.
const materials=[
 null,
 [[115,255,255],[0,229,246],[0,127,196],[0,42,89]],
 [[255,213,108],[255,137,17],[216,63,4],[109,23,0]],
 [[214,149,255],[158,74,255],[86,23,222],[39,7,99]],
 [[167,255,178],[37,235,123],[0,148,86],[0,60,55]],
 [[140,204,255],[40,133,255],[20,64,221],[6,19,101]],
 [[255,156,190],[255,63,122],[212,17,77],[109,5,47]],
 [[255,239,129],[255,199,19],[211,119,0],[110,53,1]]
];
const rgb=(a,k=1)=>'rgb('+a.map(v=>Math.round(clamp(v*k,0,255))).join(',')+')';

const R=.493,B=.431,axes=[0,1,2],sg=[-1,1];
function hull(pts){
 const p=pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const half=a=>{const h=[];for(let c of a){
  while(h.length>=2){let b=h[h.length-1],k=h[h.length-2];if((b[0]-k[0])*(c[1]-k[1])-(b[1]-k[1])*(c[0]-k[0])>0)break;h.pop()}
  h.push(c)
 }h.pop();return h};
 return [...half(p),...half(p.reverse())]
}
const bevels=[],planes=[],tips=[];
function prepareGeometry(){
 for(let a of axes){
  const b=(a+1)%3,c=(a+2)%3;
  for(let sign of sg){
   let n=[0,0,0];n[a]=sign;
   const vs=[[-B,-B],[B,-B],[B,B],[-B,B]].map(([u,v])=>{const q=[0,0,0];q[a]=sign*R;q[b]=u;q[c]=v;return q});
   planes.push({n,vs,a,sign});
   for(let t of sg){
    const ns=[0,0,0];ns[a]=sign;ns[b]=t;
    const edge=[[R,B,-B],[R,B,B],[B,R,B],[B,R,-B]].map(([i,j,k])=>{const q=[0,0,0];q[a]=sign*i;q[b]=t*j;q[c]=k;return q});
    bevels.push({n:ns,vs:edge});
   }
  }
 }
 for(const n of corners([-1,-1,-1],[1,1,1]))tips.push({n,vs:axes.map(a=>n.map((t,i)=>t*(a===i?R:B)))});
}
prepareGeometry();
// Interpolação rígida das rotações de 90 graus.
function rotatePoint(p,rot,sign=1){
 if(!rot)return p;
 const a=rot.axis,b=(a+1)%3,c=(a+2)%3,r=p.slice();
 r[b]=p[b]*rot.cos-sign*p[c]*rot.sin;r[c]=p[c]*rot.cos+sign*p[b]*rot.sin;return r
}
function cube(v,c,color,active=false,rot=null){
 const {ctx,eye,pr,unit}=v,Dlt=rotatePoint(sub(eye,c),rot,-1),unitSize=unit(c),[spark,pigment,shade,deep]=materials[color];
 const point=p=>pr(add(c,rotatePoint(p,rot)));
 const vs=planes.filter(g=>dot(Dlt,g.n)>R);
 const es=bevels.filter(g=>dot(Dlt,g.n)>R+B);
 const silhouette=hull(vs.concat(es).flatMap(g=>g.vs.map(point)));
 const brightness=active?1.055:1;
 fillPath(ctx,silhouette,rgb(shade,.8),rgb(deep,.74),unitSize*.021);
 const sky=rotatePoint([-.35,.82,.46],rot,-1);
 for(const g of es){
  const pts=g.vs.map(point),d=dot(g.n,sky);
  const high=mix(spark,white,clamp(.34+.32*d,.05,1)),low=mix(shade,pigment,clamp(.32+.44*d,.05,1));
  const col=grad(ctx,pts[0],pts[1],[[0,rgb(high)],[.17,rgb(low,1.08)],[.52,rgb(d>.1?spark:shade)],[.76,rgb(low,1.12)],[1,rgb(high)]]);
  fillPath(ctx,pts,col,col,unitSize*.006);
  line(ctx,pts[0],pts[1],aColor(high,.74),unitSize*.009);
  line(ctx,pts[2],pts[3],aColor(deep,.6),unitSize*.009);
 }
 for(let t of tips)if(dot(t.n,Dlt)>R+2*B)fillPath(ctx,t.vs.map(point),rgb(dot(t.n,sky)>.3?white:spark),rgb(spark),unitSize*.005);
 for(const g of vs){
  const {a,sign}=g,pts=g.vs.map(point);
  const light=([.82,1.13,1][a]-(sign<0?(a===2?.1:.19):0))*brightness;
  const topLeft=pts.reduce((p,q)=>p[1]+p[0]*.56<q[1]+q[0]*.56?p:q);
  const bi=pts[(pts.indexOf(topLeft)+2)%4],center=avg(pts);
  const sh=grad(ctx,topLeft,bi,[[0,rgb(spark,light)],[.14,rgb(mix(spark,pigment,.54),light)],[.47,rgb(pigment,light)],[.81,rgb(mix(pigment,shade,.47),light)],[1,rgb(shade,light)]]);
  fillPath(ctx,pts,sh,rgb(mix(shade,deep,.4),light),unitSize*.013);
  if(unitSize<14)continue;
  // A luz da borda se refrata para o interior do bloco.
  const q=t=>pts.map(p=>mix(p,center,t));
  ctx.save();ctx.clip();
  for(let k=0;k<4;k++){
   let p=pts[k],b=pts[(k+1)%4],m=mix(p,b,.5);
   const glint=m[1]-center[1]-(m[0]-center[0])*.43<0;
   const g=grad(ctx,m,mix(m,center,.43),[[0,aColor(deep,.55)],[.13,aColor(shade,.20)],[.43,aColor(glint?white:spark,glint?.065:.095)],[1,aColor(pigment,0)]]);
   fillPath(ctx,[p,b,center],g);
  }
  if(a===2||active){
   fillPath(ctx,pts,grad(ctx,topLeft,bi,[[0,'#ffffff53'],[.36,'#ffffff04'],[.48,'#ffffff12'],[.49,'#ffffff01'],[1,'#20275b06']]));
   const litCorner=pts.reduce((p,q)=>p[1]-p[0]*.7>q[1]-q[0]*.7?p:q);
   halo(ctx,mix(litCorner,center,.24),unitSize*.52,spark,.18);
  }
  fillPath(ctx,q(.06),null,grad(ctx,topLeft,bi,['#ffffff8a',aColor(spark,.23),aColor(spark,.64)]),unitSize*.012);
  ctx.restore();
  const edging=grad(ctx,topLeft,bi,['#ffffffed',aColor(spark,.94),aColor(shade,.9),aColor(spark,.92)]);
  fillPath(ctx,pts,null,edging,unitSize*.012);
  if(active)halo(ctx,topLeft,.16*unitSize,white,.28);
 }
}
function ghostBlock(v,c,col){
 const {ctx,pr,eye,unit}=v,U=unit(c);
 const pts=corners([-.485,-.485,-.485],[.485,.485,.485]).map(t=>pr(add(c,t)));
 fillPath(ctx,hull(pts.slice()),aColor(col,.22));
 for(let i=0;i<8;i++)for(let j=1;j<=4;j*=2)if(!(i&j)){
  const a=pts[i],b=pts[i+j];
  const visible=axes.some(k=>j!==1<<k&&(eye[k]-c[k])*(i&(1<<k)?1:-1)>.485);
  if(visible){
   line(ctx,a,b,'#001827',U*.065);
   line(ctx,a,b,aColor(col,.9),U*.045);line(ctx,a,b,'#e4ffffed',U*.017)
  }
 }
}
function fitCanvas(can){
 const rect=can.getBoundingClientRect(),dpr=clamp(window.devicePixelRatio||1,1.25,2.3);
 const w=Math.max(1,Math.min(2140,Math.round(rect.width*dpr))),h=Math.max(1,Math.min(2140,Math.round(rect.height*dpr)));
 if(can.width!==w||can.height!==h){can.width=w;can.height=h}
 const ctx=can.getContext('2d');ctx.clearRect(0,0,w,h);
 return {ctx,w,h}
}
function renderPreview(next){
 const can=document.getElementById('preview'),{ctx,w,h}=fitCanvas(can),{cells,color}=next;

 const center=axes.map(k=>(Math.min(...cells.map(p=>p[k]))+Math.max(...cells.map(p=>p[k])))/2);
 const cs=cells.map(t=>sub(t,center));
 const bounds=cs.flatMap(c=>corners(c.map(t=>t-.5),c.map(t=>t+.5)));
 const p=makeCamera(ctx,w,h,{yaw:-.62,pitch:.41,zoom:1},bounds,9.5,.81);
 halo(ctx,[w/2,h/2],h*.65,materials[color][1],.17);
 ctx.lineJoin='round';
 cs.sort((a,b)=>dot(a,p.f)-dot(b,p.f)).forEach(c=>cube(p,c,color,true))
}
const wellTexture=document.createElement('canvas'),lipTexture=document.createElement('canvas');
let cacheKey='',view,pileKey='';
const fixedLayer=document.createElement('canvas');
function activeBlock(v,c,col,rot){
 const {ctx,eye,pr,unit}=v,U=unit(c);
 const light=materials[col][0],bg=materials[col][1],local=rotatePoint(sub(eye,c),rot,-1);
 const verts=corners([-.491,-.491,-.491],[.491,.491,.491]).map(t=>pr(add(c,rotatePoint(t,rot))));
 fillPath(ctx,hull(verts.slice()),aColor(bg,.19));
 for(let i=0;i<8;i++)for(let j=1;j<=4;j*=2)if(!(i&j)){
  const a=verts[i],b=verts[i+j];
  const near=axes.some(k=>j!==1<<k&&local[k]*(i&(1<<k)?1:-1)>.491);
  if(!near)continue;
  line(ctx,a,b,'#071526b0',U*.06);line(ctx,a,b,aColor(bg,.95),U*.041);
  line(ctx,a,b,aColor(light,.95),U*.022);line(ctx,a,mix(a,b,.2),'white',U*.013)
 }
}

function renderPit(match,activeCells,impact,age,indicateLanding){
 const can=document.getElementById('pit');
 const {ctx,w,h}=fitCanvas(can);
 const key=[cam.yaw,cam.pitch,cam.roll,cam.zoom,w,h].join('/');
 if(key!==cacheKey){
  cacheKey=key;pileKey="";
  view=makeCamera(ctx,w,h,cam,viewBounds);
  for(const [surface,paint] of [[wellTexture,chamber],[lipTexture,rim]]){
   if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h}else surface.getContext("2d").clearRect(0,0,w,h);
   paint({...view,ctx:surface.getContext('2d')})
  }
 }
 const v=view,{pr,unit,eye,f,size:s}=v;
 ctx.lineJoin='round';ctx.lineCap='round';
 
 const pile=[],current=match.ended?[]:activeCells.map(to3),p=match.piece;
 const ghost=match.ended?[]:match.ghost.map(to3);
 const showGhost=indicateLanding&&!match.ended&&current.length&&current[0][2]>ghost[0][2]+.25;
 const front=Math.abs(eye[0])<2.5&&Math.abs(eye[1])<2.5&&eye[2]>5;
 const canCache=front&&current.length&&current.every(c=>c[2]>=match.height-4.5);
 const stamp=key+'/'+match.count+'/'+match.height;
 const reuse=canCache&&pileKey===stamp;
 if(canCache&&!reuse){
   if(fixedLayer.width!==w||fixedLayer.height!==h){fixedLayer.width=w;fixedLayer.height=h}
 }
 const baseCtx=canCache?fixedLayer.getContext('2d'):ctx;
 if(!reuse){
  if(canCache)baseCtx.clearRect(0,0,w,h);
  baseCtx.drawImage(wellTexture,0,0);
  baseCtx.lineJoin='round';baseCtx.lineCap='round';
 }
 if(!reuse)for(let k=0;k<CAP;k++)if(match.field[k]){
  const c=[k%W-2,Math.floor(k/W)%W-2,Math.floor(k/AREA)-4.5];
  const hidden=axes.every(a=>{
   const d=eye[a]-c[a];if(Math.abs(d)<.493)return true;
   if(Math.abs(c[a]+Math.sign(d))>(a===2?4.5:2))return false;
   return match.field[k+[1,W,AREA][a]*Math.sign(d)]
  });
  if(!hidden||Math.abs(f[2])<.3)pile.push({c,col:match.field[k]})
 }
 // Oclusão de contato e brilho que se espalha pelas paredes.
 for(const {c,col} of pile){
  halo(baseCtx,pr(c),unit(c)*1.36,[0,1,9],.7,'source-over');
  halo(baseCtx,pr(c),unit(c)*1.36,materials[col][1],.17)
 }
 const depth=c=>Math.abs(eye[0]-c[0])+Math.abs(eye[1]-c[1])+Math.abs(eye[2]-c[2]);
 if(canCache){
  if(!reuse){
   const layerV={...v,ctx:baseCtx};
   pile.sort((a,b)=>depth(b.c)-depth(a.c));
   for(const item of pile)cube(layerV,item.c,item.col);
   pileKey=stamp;pile.length=0
  }
  ctx.drawImage(fixedLayer,0,0)
 }else ctx.drawImage(lipTexture,0,0);
 if(showGhost)for(let c of ghost)halo(ctx,pr(c),unit(c)*1.15,materials[p.color][1],.12);
 for(const c of current){
  const n=pr(c),u=unit(c);
  halo(ctx,[n[0]+u*.08,n[1]+u*.13],u*1.15,[0,0,15],xray?.07:.59,'source-over');
  halo(ctx,n,u*1.62,materials[p.color][1],xray?.04:.19)
 }
 if(showGhost)ghost.forEach(c=>pile.push({c,col:p.color,ghost:true}));
 if(!xray)current.forEach(c=>pile.push({c,col:p.color,active:true}));
 // A distância de Manhattan respeita a ordem das células de uma grade ortogonal.
 pile.forEach(q=>q.d=depth(q.c));
 pile.sort((a,b)=>b.d-a.d);
 for(let item of pile){
  const {c,col,ghost,active}=item;
  if(ghost)ghostBlock(v,c,materials[col][0]);
  else cube(v,c,col,active,active?activeCells.rotation:null)
 }
 if(xray)current.forEach(c=>activeBlock(v,c,p.color,activeCells.rotation));
 else for(const c of current)halo(ctx,pr(c),unit(c)*.98,materials[p.color][1],.072);
 if(impact&&age<650){
  const t=age/650,amt=1-t;
  for(const p of impact.placed)halo(ctx,pr(to3(p)),unit(to3(p))*(1+t*2),[136,247,255],.44*amt**3);
  for(const z of impact.removed){
   const bottom=z-4.5;
   const ring=corners([-2.5,-2.5,bottom],[2.5,2.5,bottom]).slice(0,4).map(pr);
   fillPath(ctx,[ring[0],ring[1],ring[3],ring[2]],aColor([86,236,255],.45*amt*amt),aColor(white,amt),s*3);
   for(let i=0;i<65;i++){
    const a=i*2.4,r=(i%11)/5+.4+t*.75;
    const q=pr([r*Math.sin(a),r*Math.cos(a),bottom+t*(i%7)*.56]);
    const b=pr([r*Math.sin(a),r*Math.cos(a),bottom+Math.max(0,t-.12)*(i%7)*.56]);
    line(ctx,q,b,aColor([153,254,255],amt),s*2.3);halo(ctx,q,s*6,[17,195,255],amt)
   }
  }
 }
 // A moldura se torna translúcida nos ângulos em que poderia esconder a peça.
 if(eye[2]>5){
  ctx.globalAlpha=clamp(1-(Math.max(Math.abs(eye[0]),Math.abs(eye[1]))-2.5)*.24,.23,1);
  ctx.drawImage(lipTexture,0,0);ctx.globalAlpha=1
 }
}

function paint(board,mini,ready){
 const buffer=engine.HEAPF32;
 let i=engine._scene_snapshot()>>>2;
 const read=()=>buffer[i++], vec=()=>[read(),read(),read()];
 [cam.yaw,cam.pitch,cam.roll,cam.zoom]=[read(),read(),read(),read()];
 const axis=read(),angle=read(),ended=read(),color=read(),n=read(),d=read();
 const active=[],ghost=[];
 for(let k=0;k<n;k++){
  active.push(vec());
  const v=vec();v[2]-=d;ghost.push(v);
 }
 if(axis>=0)active.rotation={axis,sin:Math.sin(angle),cos:Math.cos(angle)};
 const next={color:read(),cells:Array.from({length:read()},vec)};
 if(mini)renderPreview(next);
 if(!board)return;
 const field=buffer.subarray(i,i+CAP);i+=CAP;
 const age=read(),placed=Array.from({length:read()},vec),removed=Array.from({length:read()},read);
 const match={ended,field,piece:{color},ghost,count:game.count,height:game.height};
 renderPit(match,active,age<650?{placed,removed}:null,age,!ready);
}
return {paint,invalidate(){cacheKey='';pileKey=''}};
}
