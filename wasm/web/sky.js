const white=[255,255,255];
const aColor=(color,alpha)=>'rgba('+color.join(',')+','+clamp(alpha,0,1)+')';
function fillPath(ctx,pts,fill,border,width=1,close=true){
 ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
 for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
 if(close)ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill()}
 if(border&&width>0){ctx.lineWidth=width;ctx.strokeStyle=border;ctx.stroke()}
}
function grad(ctx,a,b,stops){
 const g=ctx.createLinearGradient(a[0],a[1],b[0],b[1]);
 stops.forEach((c,i)=>Array.isArray(c)?g.addColorStop(...c):g.addColorStop(i/(stops.length-1),c));return g
}
function halo(ctx,p,r,color,a,mode='lighter'){
 if(r<.1||a<=0)return;
 const g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],r);
 g.addColorStop(0,aColor(color,a));g.addColorStop(.38,aColor(color,a*.43));g.addColorStop(1,aColor(color,0));
 const was=ctx.globalCompositeOperation;ctx.globalCompositeOperation=mode;
 ctx.fillStyle=g;ctx.fillRect(p[0]-r,p[1]-r,2*r,2*r);ctx.globalCompositeOperation=was;
}
function line(ctx,a,b,c,w=1){fillPath(ctx,[a,b],null,c,w,false)}
// O céu é desenhado uma vez por tamanho de tela, independentemente da câmera.
function drawStarfield(){
 const canvas=$('cosmos'),w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const dpr=Math.min(window.devicePixelRatio||1,2,4096/Math.max(w,h));
 const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
 if(canvas.width===pw&&canvas.height===ph&&canvas.dataset.drawn)return;
 canvas.width=pw;canvas.height=ph;canvas.dataset.drawn='1';
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.setTransform(pw/w,0,0,ph/h,0,0);
 ctx.fillStyle='#020510';ctx.fillRect(0,0,w,h);
 let seed=793871;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const colors=[[188,212,255],[225,235,255],[152,188,255],[250,252,255],[255,224,193]];
 const count=Math.min(12500,Math.round(w*h/465));
 for(let i=0;i<count;i++){
  const x=rand()*w,y=rand()*h,v=rand(),strength=v**5;
  const color=colors[Math.floor((rand()**1.35)*colors.length)];
  const r=.31+rand()*.26+.52*strength+(v>.99?(v-.99)*64:0);
  const light=.25+rand()*.28+.47*strength;
  if(v>.89){
   const tint=color[0]===255?[255,196,134]:[99,161,255];
   halo(ctx,[x,y],r*(v>.99?9:4.5),tint,v>.99?.25:.11);
   halo(ctx,[x,y],r*2.5,color,.32)
  }
  if(v>.994){
   const extent=4.7*r;
   for(const [dx,dy] of [[extent,0],[0,extent]]){
    const a=[x-dx,y-dy],b=[x+dx,y+dy];
    line(ctx,a,b,grad(ctx,a,b,[aColor(color,0),aColor(color,.65),aColor(color,0)]),.62)
   }
  }
  ctx.beginPath();ctx.arc(x,y,r,0,PI*2);
  ctx.fillStyle=aColor(v>.99?white:color,light);ctx.fill()
 }
}
