'use strict';
/* Controls and the main loop. */
const active=()=>mode!=='menu'&&!paused&&phase!=='over',fine=!touch;
const PI2=Math.PI/2,turn=(n,dx,dy,s)=>{const p=pads[n];p.yaw-=dx*s;p.pitch=clamp(p.pitch-dy*s*.8,-.7,.5)};
const fire=n=>{const j=local(n);if(j&&active())toss(j,aim(j,pads[n]))},snatch=n=>{if(active())grab(local(n))};
const ptr=new Map(),stick=[null,null],keys={};
for(const p of pads)p.assist=touch?.13:.05;

/* touch: left part of your view is a thumbstick, the rest looks around. In split screen the top player faces you. */
const viewOf=y=>mode==='duo'&&y<vh/2?1:0,flipped=n=>n===1&&touch;
function down(e,n,btn){wake();const fx=flipped(n)?vw-e.clientX:e.clientX,move=!btn&&fx<vw*.45;
  ptr.set(e.pointerId,{n,move,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now(),far:0,btn});
  if(move){if(stick[n]!==null)ptr.get(e.pointerId).move=false;else{stick[n]=e.pointerId;const s=$('joy'+n);s.hidden=false;s.style.transform=`translate(${e.clientX}px,${e.clientY}px)`;s.firstChild.style.transform=''}}}
cv.addEventListener('pointerdown',e=>{
  if(paused&&mode==='solo'&&fine){pauseIt();lock();return}
  if(!active())return;e.preventDefault();wake();
  if(e.pointerType==='mouse'){if(document.pointerLockElement===cv){e.button===2?snatch(0):fire(0);return}
    if(mode!=='duo'){if(e.button===0&&lock())return}else return}
  try{cv.setPointerCapture(e.pointerId)}catch(_){}down(e,viewOf(e.clientY))});
let lockBad=false;
function lock(){if(lockBad||!cv.requestPointerLock||touch)return false;try{const p=cv.requestPointerLock();p?.catch?.(()=>{lockBad=true})}catch(e){lockBad=true}return !lockBad}
document.addEventListener('pointerlockerror',()=>{lockBad=true});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==cv&&mode==='solo'&&active()&&phase!=='dying')pauseIt()});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===cv&&active())turn(0,clamp(e.movementX,-150,150),clamp(e.movementY,-150,150),.0024)});
function shift(e){const p=ptr.get(e.pointerId);if(!p)return;const f=flipped(p.n)?-1:1;
  if(p.move){let dx=(e.clientX-p.x0)/44,dy=(e.clientY-p.y0)/44;const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}$('joy'+p.n).firstChild.style.transform=`translate(${dx*40}px,${dy*40}px)`;
    const d=m<.18?0:1;pads[p.n].tx=dx*f*d;pads[p.n].tz=-dy*f*d}
  else{const dx=e.clientX-p.x,dy=e.clientY-p.y;p.far+=Math.abs(dx)+Math.abs(dy);turn(p.n,dx*f,dy*f,.0062)}
  p.x=e.clientX;p.y=e.clientY}
function lift(e){const p=ptr.get(e.pointerId);if(!p)return;ptr.delete(e.pointerId);
  if(stick[p.n]===e.pointerId){stick[p.n]=null;$('joy'+p.n).hidden=true;pads[p.n].tx=pads[p.n].tz=0}
  else if(!p.btn&&!p.move&&e.type==='pointerup'&&p.far<10&&performance.now()-p.t<260)fire(p.n)}
for(const el of[cv,$('t0b'),$('t1b')]){el.addEventListener('pointermove',shift);el.addEventListener('pointerup',lift);el.addEventListener('pointercancel',lift)}
for(const n of[0,1]){const t=$(`t${n}b`);t.addEventListener('pointerdown',e=>{e.preventDefault();try{t.setPointerCapture(e.pointerId)}catch(_){}down(e,n,true);fire(n)});
  $('c'+n).addEventListener('pointerdown',e=>{e.preventDefault();wake();snatch(n)})}
document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('touchmove',e=>{if(mode!=='menu')e.preventDefault()},{passive:false});
function letGo(){for(const k in keys)keys[k]=0;ptr.clear();for(const n of[0,1]){stick[n]=null;$('joy'+n).hidden=true;pads[n].tx=pads[n].tz=0}}

addEventListener('keydown',e=>{if(mode==='menu'||phase==='over'||e.metaKey||e.ctrlKey)return;
  if(e.code==='KeyP'&&!e.repeat){pauseIt();return}if(!active())return;
  if(/^(Arrow|Space|Slash|Enter)/.test(e.code))e.preventDefault();keys[e.code]=1;if(e.repeat)return;wake();const duo=mode==='duo';
  if(e.code==='Space'||(duo&&e.code==='KeyF'))fire(0);if(e.code==='KeyC'||(duo&&e.code==='KeyG'))snatch(0);
  if(duo){if(e.code==='Enter')fire(1);if(e.code==='Period')snatch(1)}});
addEventListener('keyup',e=>{keys[e.code]=0});addEventListener('blur',letGo);
function readKeys(dt){const k=keys,duo=mode==='duo',v=(a,b)=>(k[a]?1:0)-(k[b]?1:0);
  for(const n of[0,1]){const p=pads[n];let x=n?v('ArrowRight','ArrowLeft'):v('KeyD','KeyA'),z=n?v('ArrowUp','ArrowDown'):v('KeyW','KeyS');
    if(!n&&!duo)z=clamp(z+v('ArrowUp','ArrowDown'),-1,1);p.mx=x||p.tx||0;p.mz=z||p.tz||0;
    const t=n?v('KeyM','KeyN'):clamp(v('KeyE','KeyQ')+(duo?0:v('ArrowRight','ArrowLeft')),-1,1);if(active()&&(!n||duo))p.yaw-=t*dt*2.4}}

function pauseIt(){if(mode==='net'||mode==='menu'||phase==='over')return;paused=!paused;letGo();$('pause').textContent=paused?'Resume':'Pause';if(paused){document.exitPointerLock?.();banner('Paused',fine?'Click to jump back in.':'The knives are waiting.',.1)}else hush()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){letGo();if(active())pauseIt()}});
$('pause').onclick=e=>{mode==='net'?quit(''):pauseIt();e.target.blur()};
$('snd').onclick=e=>{mute=!mute;wake();try{localStorage.setItem('dk-mute',mute?'1':'0')}catch(_){}hud();e.target.blur()};
const enter=m=>{letGo();begin(m);if(m==='solo'&&fine)lock()};
$('solo').onclick=()=>enter('solo');$('duo').onclick=()=>enter('duo');$('again').onclick=()=>enter(mode);$('home').onclick=()=>{wave=1;demo();show()};
$('online').onclick=openNet;$('host').onclick=hostGame;$('go').onclick=()=>{letGo();goNet();if(fine)lock()};
$('nback').onclick=()=>{nv='';note='';show()};$('nleave').onclick=()=>quit('');
$('swap').onclick=()=>{side=1-side;say({sd:side});render()};$('nick').value=nick;
$('gfx').onclick=()=>{fastG=!fastG;try{localStorage.setItem('dk-fast',fastG?'1':'0');localStorage.removeItem('dk-level')}catch(_){}setDetail()};
addEventListener('resize',layout);

let last=0;
function frame(now){
  requestAnimationFrame(frame);const ms=now-last,dt=Math.min(ms/1000||0,.1);last=now;
  if(!paused){readKeys(dt);if(bt>0&&(bt-=dt)<=0)hush();
    let s=dt;if(slow>0){slow-=dt;s*=.35}const n=Math.max(1,Math.ceil(s/.0125));for(let i=0;i<n;i++)step(s/n)}
  netTick(now);draw(ms)}
demo();show();setDetail();connect();
if(gl)requestAnimationFrame(frame);else banner('No 3D here','This browser has WebGL turned off, so the game can’t draw.',1e9);
