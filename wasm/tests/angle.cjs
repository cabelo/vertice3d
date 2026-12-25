// Teste opcional do binário real com ANGLE no Node, sem iniciar um navegador.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createWebGLRenderingContext}=require("node-gles-webgl2");
const init=require('../build/engine.js');
const width=640, height=640;
const context=createWebGLRenderingContext({width,height,majorVersion:3,minorVersion:0,webGLCompatibility:true});
// O binding nativo usa inteiros. O carregador do Emscripten espera objetos WebGL.
class Handle { constructor(id){this.id=id} }
const wrappers=new Set(['createProgram','createShader','createBuffer','createVertexArray','getUniformLocation']);
const gl=new Proxy(context,{get(obj,k){
 const prop=obj[k];if(typeof prop!=='function'||k==='constructor')return prop;
 return (...args)=>{
  const a=args.map(v=>v instanceof Handle?v.id:v);
  if(a.length===5&&["bufferData","bufferSubData","uniformMatrix3fv"].includes(k)){
   const j=k==="bufferData"?1:2;
   a[j]=a[j].slice(a[3],a[3]+a[4]);a.length=3;
  }
  const result=prop.apply(obj,a);
  return wrappers.has(k)?new Handle(result):result;
 };
}});
console.log(gl.getParameter(gl.VERSION),gl.getParameter(gl.RENDERER));
const canvas={width,height,getContext(type){assert.equal(type,'webgl2');return gl}};
global.WebGLRenderingContext=class {};
global.WebGL2RenderingContext=gl.constructor;
global.document={querySelector(selector){assert(['#pit','#preview'].includes(selector));return canvas}};
if(!gl.canvas)gl.canvas=canvas;
const pixels=new Uint8Array(width*height*4);
function check(label){
 gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 assert.equal(gl.getError(),0,label);
 let visible=0,color=0;
 for(let j=0;j<pixels.length;j+=4){
  if(pixels[j+3]>100)visible++;
  if(Math.max(pixels[j],pixels[j+1],pixels[j+2])>190)color++;
 }
 assert(visible>width*height/30&&color>250,label+' '+visible+' '+color);
 if(label==='initial'){
  const a=(x,y)=>pixels[(y*width+x)*4+3];
  assert(a(320,320)>245&&a(15,15)===0&&a(625,625)===0);
  assert(visible>width*height*.38&&visible<width*height*.70);
 }
 if(process.env.RENDER_DIR)fs.writeFileSync(process.env.RENDER_DIR+'/'+label+'.rgba',pixels);
}
// Compara o mesmo quadro nas duas formas de entrada, antes de soltar o dedo.
function compareDrag(em){
 const html=fs.readFileSync(__dirname+'/../build/site/index.html','utf8');
 const code=html.slice(html.indexOf('function home(top=false)'),html.indexOf('function setIcon()'));
 const events={},hub={addEventListener:(key,handler)=>{events[key]=handler}};
 const pit={...hub,clientWidth:460,setPointerCapture(){}};
 const connect=new Function('engine','window','document','pit','dialog','let dirty=false;'+code);
 connect(em,hub,{},pit,{open:false});
 const pointer=(type,x,y)=>events[type]({
  target:pit,button:0,pointerType:'mouse',pointerId:1,clientX:x,clientY:y,preventDefault(){}
 });
 const finger=(type,x,y)=>{
  const t={target:pit,clientX:x,clientY:y,identifier:0};
  events[type]({type,target:pit,touches:type==='touchend'?[]:[t],changedTouches:[t],preventDefault(){}})
 };
 function frame(event,begin,move,end,label){
  em._reset_game(42,0);
  event(begin,120,110);event(move,155,138);
  assert(em._tick(16,0,0,1,0)&1);
  event(move,220,185);assert(em._tick(16,0,0,1,0)&1);
  em._draw_board(width,height,0,1);check(label);
  event(end,220,185);
  return Buffer.from(pixels);
 }
 const original=Buffer.from(pixels);
 const touch=frame(finger,'touchstart','touchmove','touchend','finger');
 const mouse=frame(pointer,'pointerdown','pointermove','pointerup','mouse');
 const changed=touch.reduce((n,v,i)=>n+Number(i%4===1&&Math.abs(original[i]-v)>15),0);
 assert(changed>width*height*.05);
 assert(touch.equals(mouse),'A orientação deve coincidir em todos os pixels.');
 console.log('WebGL 2, pixels com variação de verde acima de 15:',changed,'/ toque e mouse idênticos.');
 em._reset_game(42,0);
}
async function test(){
 const em=await init();
 em._reset_game(42,0);
 assert(em._gfx_init(0),'Inicialização do WebGL 2');
 em._draw_board(width,height,0,1);check('initial');
 compareDrag(em);
 em._orbit_step(1,1);em._command(10);
 for(let n=0;n<14;n++)em._tick(24,1,0,0,0);
 em._draw_board(width,height,0,0);check('turned');
 em._command(4);em._tick(40,1,0,0,0);
 em._draw_board(width,height,1,0);check('xray');
 assert(em._gfx_init(1));
 em._draw_preview(width,height);check('next');
 console.log('WASM + ANGLE OK. Tabuleiro, órbita, queda, raio X e prévia.');
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>gl.destroy());
