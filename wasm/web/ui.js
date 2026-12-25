const $=id=>document.getElementById(id);
const get=(key,init)=>{try{return localStorage.getItem('vertice3D.'+key)??init}catch{return init}};
const put=(key,v)=>{try{localStorage.setItem('vertice3D.'+key,String(v))}catch{}};
let record=Number(get('record',0))||0,audible=get('som','sim')==='sim';
const soundList=[$('effect'),$('effect').cloneNode(),$('effect').cloneNode()];
let soundIndex=0;
function soundUI(){
 const desc=audible?'Desativar som':'Ativar som';
 $('sound').setAttribute('aria-label',desc);$('sound').title=desc;
 $('sound').querySelector('use').setAttribute('href',audible?'#i-sound':'#i-mute')
}
function clickSound(rate,volume){
 if(!audible)return;
 const a=soundList[soundIndex++%soundList.length];a.playbackRate=rate;
 a.volume=volume;try{a.preservesPitch=false;a.currentTime=0;a.play().catch(()=>{})}catch{}
}
function updateSound(){audible=!audible;put('som',audible?'sim':'nao');soundUI();clickSound(1.08,.6)}
function notify(s){
 $('notice').textContent=s;$('notice').classList.remove('on');void $('notice').offsetWidth;$('notice').classList.add('on')
}

const seed=()=>Math.floor(Math.random()*4294967295)+1;
const keys=new Set(),H=10;
const orbitKeys={Home:[0,1],End:[0,-1],Delete:[-1,0],PageDown:[1,0]};
function cameraKey(e){return Object.hasOwn(orbitKeys,e.key)?e.key:e.code}
const inputs={ArrowLeft:0,ArrowDown:1,ArrowRight:2,ArrowUp:3,KeyA:4,KeyS:5,KeyD:6,KeyQ:7,KeyW:8,KeyE:9,Space:10};
const names=['T','L','Z','barra','quadrado','canto','degrau','tripé','dupla','cubo','gancho','escada','barra longa'];
const dialog=$('dialog');
let pit=$('pit'),preview=$('preview');
const pad=(n,w=2)=>String(n).padStart(w,'0');
const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let state='ready',dirty=true,modal='',from='ready',snapshot=record;
let clock=0,stepTime=performance.now(),nextRepeat=0,repeat='',tiltDelay=0;
let lastShape=-1,xray=false,previewDirty=true;
const game={};
engine._reset_game(seed(),reduce);
let fallback=null;
function createRenderer(){
 try{
  return !!(engine._gfx_init(0)&&engine._gfx_init(1));
 }catch(e){console.warn('WebGL 2',e);return false}
}
if(!createRenderer()){
 // Cada canvas aceita apenas um tipo de contexto.
 const replace=c=>{const copy=c.cloneNode(false);c.replaceWith(copy);return copy};
 pit=replace(pit);preview=replace(preview);
 fallback=compatibilityRenderer();
 $('tech').textContent='C++ · WebAssembly · Canvas 2D (modo de compatibilidade, WebGL 2.0 indisponível)';
}

function toggleXray(){
 xray=!xray;$('xray').setAttribute('aria-pressed',String(xray));$('xray').blur();dirty=true
}
$('xray').onclick=toggleXray;
for(let j=0;j<H;j++)$('meter').append(document.createElement('i'));

function status(){
 const value=engine._stat_value;
 Object.assign(game,{score:value(0),cleared:value(1),count:value(2),height:value(3),level:value(4),next:value(5)});
 if(game.score>record){record=game.score;put('record',record)}
 $('points').textContent=pad(game.score,6);
 $('best').textContent=record.toLocaleString('pt-BR');
 $('level').textContent=pad(game.level);$('layers').textContent=pad(game.cleared);$('count').textContent=pad(game.count);
 $('height').textContent=game.height;
 $('meter').setAttribute('aria-valuenow',game.height);
 [...$('meter').children].forEach((el,k)=>{
  el.classList.toggle('on',k<game.height);
  el.style.setProperty('--color',k>=8?'#ff526d':k>=6?'#ffc04c':'#44ebff')
 });
 if(lastShape!==game.next){
  lastShape=game.next;previewDirty=true;
  preview.setAttribute('aria-label','Próxima peça, '+names[game.next]);
 }
 dirty=true;
}
function setState(mode){
 state=mode;document.body.dataset.state=mode;keys.clear();repeat='';dirty=true;
 document.activeElement?.blur();stepTime=performance.now()
}
function start(fresh=false){
 if(fresh){
  engine._reset_game(seed(),reduce);fallback?.invalidate();snapshot=record;clock=0;previewDirty=true;
  $('notice').classList.remove('on')
 }
 setState('playing');status()
}
function show(kind){
 if(dialog.open)return;
 modal=kind;from=state;drag=null;
 if(kind==='end')setState('over');else if(state==='playing')setState('paused');
 keys.clear();repeat='';
 $('info').hidden=kind!=='help';$('result').hidden=kind==='help';
 $('again').hidden=kind!=='pause';$('close').hidden=kind==='end';
 $('title').textContent=kind==='help'?'Como jogar':kind==='pause'?'Jogo pausado':'Fim de jogo';
 $('resume').textContent=kind==='help'?'Entendi':kind==='pause'?'Continuar':'Jogar novamente';
 if(kind!=='help'){
  const detail=kind==='end'?(game.score>snapshot?'Novo recorde!':'O poço ficou sem espaço.'):'';
  $('result').innerHTML='<p>'+detail+'</p><strong>'+game.score.toLocaleString('pt-BR')+' pontos</strong><p>Nível '+game.level+' · '+game.cleared+' '+(game.cleared===1?'camada':'camadas')+' · '+game.count+' '+(game.count===1?'peça':'peças')+'</p>'
 }
 dialog.showModal();$('resume').focus()
}
function resume(again=false){
 if(!dialog.open)return;
 dialog.close();
 if(modal==='end'||again)start(true);else setState(from);
 modal=''
}
function togglePause(){
 if(dialog.open){if(modal==='pause')resume();return}
 if(state==='playing')show('pause')
}

function events(flags){
 if(flags&1)dirty=true;
 if(flags&4)clickSound(1.58,.19);
 if(flags&2){
  const old=game.level;status();
  const layers=engine._stat_value(6);
  if(layers)notify((game.level>old?'Nível '+game.level:layers===1?'Camada completa':layers+' camadas')+' · +'+engine._stat_value(7));
  clickSound(layers?.84:1,.82);
  if(flags&8)show('end')
 }
}
function action(code){
 if(dialog.open||state==='over')return;
 if(state==='ready')start();
 if(state==='playing')events(engine._command(inputs[code]));
}
function home(top=false){engine._home_view(top);dirty=true}
let drag=null;
const captureTouch={capture:true,passive:false};
const controls='button, a, input, select, textarea, dialog, [data-action], #problem';
const onControl=target=>!!target?.closest?.(controls);
const stopDefault=e=>{if(e.cancelable!==false)e.preventDefault()};
function beginDrag(kind,id,p,roll=false){
 drag={kind,id,x:p.clientX,y:p.clientY,roll};
}
function moveCamera(p){
 const dx=p.clientX-drag.x,dy=p.clientY-drag.y;
 if(!dx&&!dy)return;
 drag.x=p.clientX;drag.y=p.clientY;
 // Toque e mouse usam a mesma distância em pixels CSS, inclusive em telas Retina.
 const k=3.95/Math.max(1,pit.clientWidth);
 if(drag.roll)engine._look(0,0,dx*k,1);
 else engine._look(-dx*k,dy*k,0,1);
 dirty=true;
}
function finger(list,id){
 if(list)for(let i=0;i<list.length;i++)if(list[i].identifier===id)return list[i];
 return null;
}
// O mesmo gesto pode gerar pointerdown e touchstart, com IDs diferentes.
// Quando chega o toque nativo, só ele conduz a câmera até o fim do gesto.
window.addEventListener('touchstart',e=>{
 if(dialog.open)return;
 if(drag?.kind==='touch'&&!finger(e.touches,drag.id))drag=null;
 if(drag&&drag.kind!=='touchPointer')return;
 const changed=e.changedTouches?.length?e.changedTouches:e.touches;
 for(let i=0;i<changed.length;i++){
  const t=changed[i];
  if(onControl(t.target||e.target))continue;
  stopDefault(e);
  beginDrag('touch',t.identifier,t);
  return;
 }
},captureTouch);
window.addEventListener('touchmove',e=>{
 if(dialog.open||drag?.kind!=='touch')return;
 const t=finger(e.changedTouches?.length?e.changedTouches:e.touches,drag.id);
 if(!t)return;
 stopDefault(e);
 moveCamera(t);
},captureTouch);
function finishTouch(e){
 if(drag?.kind!=='touch')return;
 const t=finger(e.changedTouches,drag.id);
 if(!t&&finger(e.touches,drag.id))return;
 if(t&&e.type==='touchend'&&!dialog.open)moveCamera(t);
 drag=null;
}
window.addEventListener('touchend',finishTouch,true);
window.addEventListener('touchcancel',finishTouch,true);

pit.addEventListener('contextmenu',e=>e.preventDefault());
// Em navegadores sem Touch Events, os ponteiros de toque continuam funcionando.
window.addEventListener('pointerdown',e=>{
 if(dialog.open||drag||onControl(e.target))return;
 if(e.pointerType==='touch'){
  beginDrag('touchPointer',e.pointerId,e);
  return;
 }
 if(e.defaultPrevented)return;
 const mouse=e.pointerType==='mouse';
 if(mouse){
  if(e.target!==pit)return;
  if(e.button===1){stopDefault(e);home(true);return}
  if(e.button!==0&&e.button!==2)return;
 }else if(e.pointerType!=='pen')return;
 stopDefault(e);
 document.activeElement?.blur();
 try{pit.setPointerCapture(e.pointerId)}catch{}
 beginDrag('pointer',e.pointerId,e,mouse&&e.button===2);
},captureTouch);
function ownsPointer(e){
 return drag&&drag.kind!=='touch'&&drag.id===e.pointerId;
}
window.addEventListener('pointermove',e=>{
 if(ownsPointer(e)&&!dialog.open)moveCamera(e);
},true);
for(const ev of ['pointerup','pointercancel','lostpointercapture']){
 window.addEventListener(ev,e=>{if(ownsPointer(e))drag=null},true);
}
pit.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
pit.addEventListener('dblclick',e=>{if(e.button===0&&!e.sourceCapabilities?.firesTouchEvents)home()});
window.addEventListener('wheel',e=>{
 if(dialog.open||e.ctrlKey||e.metaKey)return;
 e.preventDefault();engine._look(0,0,0,Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-175,175)*.00135))
},{passive:false});
function setIcon(){
 const full=!!document.fullscreenElement;
 $('full').querySelector('use').setAttribute('href',full?'#i-exit':'#i-full');
 $('full').title=full?'Sair da tela cheia (F)':'Tela cheia (F)';$('full').setAttribute('aria-label',$('full').title)
}
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{notify('Tela cheia indisponível neste navegador')}
}
document.addEventListener('fullscreenchange',setIcon);
if(!document.fullscreenEnabled)$('full').hidden=true;
function press(code){
 action(code);
 if(inputs[code]<4){repeat=code;nextRepeat=clock+270}
}
window.addEventListener('keydown',e=>{
 const k=cameraKey(e);
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(dialog.open){
  if(k==='Escape'&&modal==='pause'){e.preventDefault();if(!e.repeat)resume()}
  return
 }
 if(e.target.tagName==='BUTTON'&&(k==='Enter'||k==='Space')&&e.target.matches(':focus-visible'))return;
 if(!(k in inputs||k in orbitKeys||['ShiftLeft','ShiftRight','Space','KeyO','KeyP','KeyF','Enter','Escape','KeyH','KeyM','KeyG'].includes(k)))return;
 e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyG'&&state==='playing'){toggleXray();return}
 if(k.startsWith('Shift')){keys.add(k);return}
 if(k==='Enter'&&state==='ready'){start();return}
 if(orbitKeys[k]){
  const [dx,dy]=orbitKeys[k];
  engine._orbit_step(dx,dy);return
 }
 if(k==='KeyO'||k==='KeyP'){
  keys.add(k);tiltDelay=180;
  engine._look(0,0,(k==='KeyO'?-1:1)*PI/36,1);
  dirty=true;return
 }
 if(k==='Escape'){togglePause();return}
 if(k==='KeyF'){fullscreen();return}
 if(k==='KeyM'){updateSound();return}
 if(k==='KeyH'){show('help');return}
 if(k in inputs||k==='Space')press(k)
});
window.addEventListener('keyup',e=>{
 const k=cameraKey(e);keys.delete(k);
 if(repeat===k)repeat=''
});
function unfocus(){
 drag=null;keys.clear();repeat='';
 if(state==='playing')show('pause')
}
window.addEventListener('blur',unfocus);
document.addEventListener('visibilitychange',()=>{if(document.hidden)unfocus()});
for(const btn of document.querySelectorAll('[data-action]')){
 btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);press(btn.dataset.action)});
 btn.addEventListener('lostpointercapture',()=>{if(repeat===btn.dataset.action)repeat=''});
 btn.addEventListener('click',e=>{if(e.detail===0)action(btn.dataset.action)})
}
$('home').onclick=e=>{home();e.currentTarget.blur()};
$('play').onclick=()=>start();
$('pause').onclick=()=>show('pause');$('help').onclick=()=>show('help');
$('sound').onclick=e=>{updateSound();e.currentTarget.blur()};$('full').onclick=e=>{fullscreen();e.currentTarget.blur()};
$('resume').onclick=()=>resume();$('again').onclick=()=>resume(true);$('close').onclick=()=>resume();
dialog.oncancel=e=>{e.preventDefault();if(modal!=='end')resume()};
dialog.addEventListener('click',e=>{
 if(e.target!==dialog||modal==='end')return;
 const r=dialog.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)resume()
});
// Apenas a camada de interface usa o DOM. A simulação e as matrizes vivem no WASM.
function fit(canvas){
 const rect=canvas.getBoundingClientRect();
 const scale=clamp(window.devicePixelRatio||1,1.25,2.25);
 const w=clamp(Math.round(rect.width*scale),1,2160),h=clamp(Math.round(rect.height*scale),1,2160);
 if(canvas.width!==w)canvas.width=w;
 if(canvas.height!==h)canvas.height=h;
}
function resize(){
 drawStarfield();
 if(fallback)fallback.invalidate();else{fit(preview);fit(pit)}
 previewDirty=dirty=true;
}
function frame(now){
 const dt=clamp(now-stepTime,.1,90);stepTime=now;
 if(!dialog.open){
  if(state==='playing'){
   clock+=dt;
   if(repeat&&clock>=nextRepeat){action(repeat);nextRepeat=clock+109}
  }
  const direction=Number(keys.has('KeyP'))-Number(keys.has('KeyO'));
  const roll=direction*Math.max(0,dt-tiltDelay)*PI/3000;
  tiltDelay=Math.max(0,tiltDelay-dt);
  events(engine._tick(dt,state==='playing',keys.has('ShiftLeft')||keys.has('ShiftRight'),drag!==null,roll));
 }
 if((dirty||previewDirty)&&!lost.size){
  document.body.classList.toggle('moved',!!engine._changed_view());
  if(fallback)fallback.paint(dirty,previewDirty,state==='ready');
  else{
   if(previewDirty)engine._draw_preview(preview.width,preview.height);
   if(dirty)engine._draw_board(pit.width,pit.height,xray,state==='ready');
  }
  previewDirty=dirty=false;
 }
 requestAnimationFrame(frame)
}
const lost=new Set();
if(!fallback)for(const [id,el] of [pit,preview].entries()){
 el.addEventListener('webglcontextlost',e=>{
  e.preventDefault();lost.add(el);unfocus();
  report('Conexão com a placa gráfica interrompida. Aguardando o navegador…');
 });
 el.addEventListener('webglcontextrestored',()=>{
  if(engine._gfx_init(id)){
   lost.delete(el);
   if(!lost.size){$('problem').hidden=true;resize()}
  }else report('Não foi possível restaurar o WebGL 2.0. Recarregue o jogo.');
 });
}
const ro=new ResizeObserver(resize);
for(const el of [pit,preview,$('cosmos')])ro.observe(el);
window.addEventListener('resize',resize);
resize();soundUI();status();requestAnimationFrame(frame);
