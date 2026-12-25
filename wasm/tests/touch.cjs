// Executa os manipuladores da interface com eventos sintéticos e o WASM compilado.
const fs=require('node:fs'),assert=require('node:assert/strict');
const init=require('../build/engine.js');
const read=name=>fs.readFileSync(__dirname+'/../build/'+name,'utf8');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,[a,b].join(' vs '));
async function run(){
 const engine=await init();
 for(const filename of ['site/index.html','Vertice-3D.html']){
  const source=read(filename);
  assert(source.includes('Arraste um dedo no tabuleiro para girar a câmera'));
  const handler=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
  const block=handler('function home(top=false)','function setIcon()')+
    handler("$('home').onclick=","$('play').onclick=");
  const listeners={};
  const hub={addEventListener:(k,fn)=>listeners[k]=fn};
  const canvas={...hub,clientWidth:468,setPointerCapture:()=>{}};
  const button={closest:()=>true,blur(){}},dialog={open:false};
  const test=new Function('engine','window','document','pit','dialog','$',
    'let dirty=false;'+block+';return ()=>drag;');
  const active=test(engine,hub,{},canvas,dialog,()=>button);
  const move=(t,x,y,id=1,target=canvas,type='touch',btn=0)=>{
   listeners[t]({pointerType:type,pointerId:id,clientX:x,clientY:y,target,button:btn,preventDefault(){}});
  };
  const angles=()=>[0,1,2,3].map(engine._view_angle);
  const reset=()=>{engine._reset_game(1337,0)};
  reset();const start=angles();
  const piece=()=>[0,2,3,5,9,10,11,12,13].map(engine._stat_value);
  const before=piece();
  const drag=(type,target=canvas)=>{
   move('pointerdown',15,30,1,target,type);
   move('pointermove',65,60,1,target,type);
   move('pointermove',100,25,1,target,type);
   move('pointerup',100,25,1,target,type);
   engine._tick(16,0,0,0,0);
   return angles()
  };
  const mouse=drag('mouse');
  near(mouse[0],start[0]-85*3.95/canvas.clientWidth);
  near(mouse[1],start[1]-5*3.95/canvas.clientWidth);
  for(const type of ['touch','pen']){
   reset();assert.deepEqual(drag(type),mouse);assert.deepEqual(piece(),before);
   button.onclick({pointerType:type,currentTarget:button,detail:1});
   assert.deepEqual(angles(),start);
  }
  reset();assert.deepEqual(drag('touch',{closest:()=>null}),mouse);
  reset();assert.deepEqual(drag('touch',button),start);
  dialog.open=true;assert.deepEqual(drag('touch'),start);dialog.open=false;
  for(const stop of ['lostpointercapture','pointerup','pointercancel']){
   reset();move('pointerdown',0,0);
   move('pointerdown',10,20,2);move('pointermove',90,80,2);
   assert.deepEqual(angles(),start);
   move('pointermove',85,-5);assert.deepEqual(angles(),mouse);
   move(stop,85,-5);assert(!active());
   move('pointermove',99,99);assert.deepEqual(angles(),mouse);
  }
  // Verifica os eventos que só existem em dispositivos de toque.
  const point=(x,y,id=0,target=canvas)=>({clientX:x,clientY:y,identifier:id,target});
  const touch=(type,changedTouches,touches=changedTouches,cancelable=true)=>{
   let blocked=false;
   const evt={type,target:changedTouches[0]?.target,touches,changedTouches,cancelable,
    preventDefault(){assert(cancelable);blocked=true}};
   listeners[type]?.(evt);
   return blocked;
  };
  const a=point(15,30),b=point(65,60),c=point(100,25);
  const control=point(180,43,2,button),other=point(220,320,3);
  const scene=()=>{
   const pos=engine._scene_snapshot()>>>2;
   return Array.from(engine.HEAPF32.subarray(pos,pos+4))
  };
  for(const stream of ['touch','dual','cancelPointer','lostCapture','quick','nonCancelable']){
   reset();const prior=scene();
   const paired=['dual','cancelPointer','lostCapture'].includes(stream);
   if(paired)move('pointerdown',15,30,45);
   assert(touch('touchstart',[a]),'O toque no tabuleiro deve ser capturado');
   if(stream==='cancelPointer')move('pointercancel',15,30,45);
   if(stream==='lostCapture')move('lostpointercapture',15,30,45);
   if(stream==='dual')move('pointermove',65,60,45);
   if(stream!=='quick'){
    assert(touch('touchmove',[b]));
    assert.equal(touch('touchstart',[control],[b,control]),false);
    assert.equal(touch('touchmove',[control],[b,control]),false);
    touch('touchend',[control],[b]);
    touch('touchstart',[other],[b,other]);
    touch('touchmove',[other],[other,b]);
    touch('touchcancel',[other],[b]);
    if(paired)move('pointermove',100,25,45);
    const cancellable=stream!=='nonCancelable';
    assert.equal(touch('touchmove',[c],[c],cancellable),cancellable);
    assert.deepEqual(angles(),mouse);
    assert(engine._tick(16,0,0,1,0)&1);
    assert.notDeepEqual(scene(),prior);
   }
   if(paired)move('pointerup',100,25,45);
   touch('touchend',[c],[]);
   assert(!active());assert.deepEqual(piece(),before);assert.deepEqual(angles(),mouse);
   for(let n=0;n<35;n++)engine._tick(40,0,0,0,0);
   assert.deepEqual(scene(),mouse.map(Math.fround));
  }
  reset();
  for(const t of ['touchstart','touchmove','touchend'])assert(!touch(t,[control]));
  dialog.open=true;assert(!touch('touchstart',[a]));dialog.open=false;
  assert.deepEqual(angles(),start);
  assert(touch('touchstart',[a]));
  touch('touchcancel',[b],[]);touch('touchmove',[c]);assert(!active());
  assert.deepEqual(angles(),start);
  assert(touch('touchstart',[a]));
  assert(touch('touchmove',[],[c]));touch('touchend',[],[]);
  assert.deepEqual(angles(),mouse);assert(!active());
  reset();move('pointerdown',20,30,1,canvas,'mouse',2);
  move('pointermove',40,50,1,canvas,'mouse',2);
  near(angles()[2],20*3.95/canvas.clientWidth);near(angles()[0],start[0]);
  console.log(filename,'OK. Touch Events, Pointer Events, arrasto misto, controles, cancelamento e câmera WASM OK.');
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
