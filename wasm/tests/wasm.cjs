const fs=require('node:fs'), assert=require('node:assert/strict');
const init=require('../build/engine.js');
const read=name=>fs.readFileSync(__dirname+'/../build/'+name);
const approx=(a,b)=>assert(Math.abs(a-b)<1e-9);
async function run(){
 const binary=read('engine.wasm'),text=read('Vertice-3D.html').toString();
 assert(WebAssembly.validate(binary));
 assert.deepEqual(binary,read('site/engine.wasm'));
 assert.deepEqual(binary,Buffer.from(text.match(/atob\('([A-Za-z\d+/=]+)'\)/)[1],'base64'));
 assert(!text.includes('<script src='));
 for(const page of [text,read('site/index.html').toString()]){
  assert(page.includes('Autor: Alessandro de Oliveira Faria (A.K.A. CABELO) - cabelo@opensuse.org'));
  for(const code of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(code[1]);
 }
 const g=await init({wasmBinary:binary}),stat=g._stat_value;
 g._reset_game(1,0);
 for(const i of [0,1,2,3])assert.equal(stat(i),0);
 assert.equal(stat(5),1);
 assert.equal(stat(10),8);
 const x=stat(11),y=stat(12);
 for(const [dir,dx,dy] of [[0,-1,0],[2,0,0],[1,0,-1],[3,0,0]]){
  assert(g._command(dir));assert.equal(stat(11),x+dx);assert.equal(stat(12),y+dy)
 }
 for(const [dx,dy] of [[0,1],[0,-1],[-1,0],[1,0]]){
  const yaw=g._view_angle(0),pitch=g._view_angle(1);
  for(let j=1;j<=8;++j){
   g._orbit_step(dx,dy);g._tick(64,0,0,0,0);
   approx(g._view_angle(0),yaw+dx*j*Math.PI/4);
   approx(g._view_angle(1),pitch+dy*j*Math.PI/4);
  }
  assert.equal(g._changed_view(),0);
 }
 assert.equal(stat(11),x);assert.equal(stat(12),y);
 g._look(.1,-.2,.3,1.3);approx(g._view_angle(3),1.3);
 g._home_view(0);assert.equal(g._changed_view(),0);
 g._command(1);g._command(1);
 for(const c of [4,7,5,8,6,9])assert(g._command(c)&4);
 assert(g._command(10));assert.equal(stat(0),0);
 for(let i=0;i<15;++i)g._tick(16,1,0,0,0);
 assert.equal(stat(0),36);assert.equal(stat(2),1);
 for(let n=1;n<=120;++n){
  g._reset_game(n,1);assert.equal(stat(3),0);
  let k=0;
  while(!stat(8)){
   g._command((n+k)%10);
   assert(g._command(10)&2);assert(++k<500);
   assert(stat(3)>0&&stat(3)<=10);
  }
  assert.equal(g._command(10),0);
 }
 console.log("WASM OK, 120 partidas, comandos, órbita, módulo idêntico nas duas edições.");
}
run().catch(e=>{console.error(e);process.exitCode=1});
