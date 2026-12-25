'use strict';
/* The match itself: a flat court seen from above. x runs 0..400, y runs down the court.
   Side 0 (red) defends the high-y end, side 1 the low-y end. view.js draws it in 3D. */
const $=i=>document.getElementById(i),R=Math.random,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),pick=a=>a[R()*a.length|0],rnd=(a,b)=>a+R()*(b-a);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const W=400,TOP=150,BOT=674,MID=412,lo=s=>s?TOP:MID+30,hi=s=>s?MID-30:BOT,sideOf=y=>y<MID?1:0;

/* ---------- sound ---------- */
let ac=null,mute=false,best=0;
try{best=+localStorage.getItem('dk-best-fp')||0;mute=localStorage.getItem('dk-mute')==='1'}catch(e){}
function wake(){if(!ac)try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}if(ac&&ac.state==='suspended')ac.resume().catch(()=>{})}
function tone(a,b,d,type='sine',v=.18,wob=0){
  if(!ac||mute)return;const t=ac.currentTime,o=ac.createOscillator(),n=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+d);
  if(wob){const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=wob;lg.gain.value=a*.35;l.connect(lg).connect(o.frequency);l.start(t);l.stop(t+d)}
  n.gain.setValueAtTime(v,t);n.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(n).connect(ac.destination);o.start(t);o.stop(t+d)}
const sfx={throw:()=>tone(700,180,.14,'triangle',.1),hit:()=>{tone(150,60,.12,'square',.12);tone(260,110,.5,'sine',.25,14)},
 clang:()=>{tone(2100,1700,.25,'triangle',.1);tone(3170,2900,.18,'sine',.06)},tick:()=>{tone(1900,1500,.045,'square',.09);tone(900,700,.06,'triangle',.12)},ko:()=>{tone(1500,2300,.09,'square',.09);tone(2300,3000,.16,'triangle',.12)},floor:()=>tone(190,90,.06,'square',.03),
 splat:()=>{tone(320,45,.7,'sine',.3,19);tone(90,40,.3,'sawtooth',.1)},grab:()=>tone(500,900,.08,'triangle',.08),near:()=>tone(1300,240,.16,'sawtooth',.05),
 catch:()=>{tone(600,1500,.18,'square',.08);tone(900,2100,.3,'triangle',.12)},win:()=>[400,500,600,800].forEach((f,i)=>setTimeout(()=>tone(f,f,.16,'square',.07),i*100)),bonk:()=>tone(420,130,.3,'triangle',.25,9)};
for(const k of['throw','hit','clang','splat','catch','bonk','win']){const f=sfx[k];sfx[k]=()=>{rec('s',k);f()}}

/* ---------- content ---------- */
const COL={red:['#ff7d95','#ff2f56','#b30a33'],lime:['#d6ff7a','#8ee01f','#4c9206'],orange:['#ffc27a','#ff8a1f','#c25200'],grape:['#e2a8ff','#b04cf0','#6c18a8'],lemon:['#fff3a0','#ffd83d','#c99a00'],aqua:['#b0fff5','#35dccb','#0b8f86'],aspic:['#ffe0b0','#e0a35a','#96591c']};
const NAMES=['Gary','Big Linda','Wobbles','Dennis','Lil Set','Uncle Pudding','Janet','Chad','Slippery Pete','Brenda','Doug','Cousin Trifle'];
const KO=['NAME has been portioned','NAME is now a side dish','NAME did not set properly','Somebody get NAME a bowl','NAME has left the mold','NAME: best before today','Clean-up on aisle NAME'];
const MODS=[
 {n:'Regular knives',d:'Totally normal. Very safe.'},
 {n:'Boomerang knives',d:'They come back. For whoever threw them.',boom:1},
 {n:'The floor is gravy',d:'Good luck stopping.',slip:1},
 {n:'Bouncy knives',d:'Nobody knows how this happened.',bounce:1},
 {n:'One size too big',d:'The knives, not you.',big:1},
 {n:'Big lunch',d:'Everyone is 40% wider.',fat:1},
 {n:'Espresso round',d:'Everything is faster, including regret.',fast:1},
 {n:'Kitchen upstairs',d:'Knives are falling out of it. Watch the shadows.',rain:1},
 {n:'Spoon mix-up',d:'Half of these are spoons. Bonk.',spoon:1}];

/* ---------- state ---------- */
let mode='menu',phase='play',paused=false,wave=1,score=0,wins=[0,0],mod=MODS[0],J=[],K=[],P=[],T=[],D=[],rain=[];
let clock=0,wait=0,slow=0,rainT=1,give=[0,0],uid=0,bt=0;
/* what each local player is doing; main.js fills these in */
const pads=[0,1].map(()=>({mx:0,mz:0,yaw:0,pitch:0,assist:.1}));
const you=()=>J.find(j=>j.human===1),local=n=>J.find(j=>j.human===n+1);
function jello(side,o){
  const j=Object.assign({id:++uid,side,x:W/2,y:side?250:574,vx:0,vy:0,yaw:side?Math.PI:0,col:'red',hp:3,ammo:3,r:27,lean:0,lv:0,sq:0,sv:0,stuck:[],cd:rnd(1.2,2.4),wind:0,ct:0,cc:0,inv:0,skill:.4,human:0,wt:0,hop:rnd(0,9),kick:0,swing:0,name:'You'},o);
  if(mod.fat)j.r*=1.4;j.max=j.hp;j.tx=j.x;j.ty=j.y;j.sv=5;if(j.human&&j.human<3){const p=pads[j.human-1];p.yaw=side?Math.PI:0;p.pitch=0}J.push(j);return j}
function banner(a,b,t=2){if(a!=='Paused')rec('B',a,b||'',t);const e=$('ban');e.children[0].textContent=a;e.children[1].textContent=b||'';e.className='';void e.offsetWidth;e.className='go';bt=t}
function hush(){bt=0;$('ban').children[0].textContent=$('ban').children[1].textContent=''}
function pop(x,y,s,c='#fff',z=17,own=0){if(!own)rec('p',x,y,s,c,z);T.push({x,y,s,c,z,t:0});if(T.length>8)T.shift()}
function bits(x,y,c,n,v=170){rec('b',x,y,c,n,v);for(let i=0;i<n&&P.length<140;i++){const a=R()*TAU,q=rnd(.3,1)*v;P.push({x,y,h:rnd(15,40),vx:Math.cos(a)*q,vy:Math.sin(a)*q,vh:rnd(60,230),s:rnd(3,8),c,t:0,l:rnd(.6,1.2),r:R()*TAU})}}
function splat(x,y,r,c){rec('d',x,y,r,c);D.push({x,y,r,c});if(D.length>10)D.shift()}
function clear(){hideCard();rec('D');J=[];K=[];rain=[];D=[];T=[];give=[0,0];for(const i of['c0','c1'])$(i).classList.remove('cool')}
function newMod(first){mod=first?MODS[0]:pick(MODS.filter((m,i)=>i&&m!==mod))}
function floorK(s,n){for(let i=0;i<n;i++)K.push({id:++uid,x:rnd(40,W-40),y:rnd(lo(s)+15,hi(s)-25),z:1,st:'floor',t:0})}
function startWave(hp){
  const old=you();hp=hp||(old?old.hp:4);clear();newMod(wave===1);phase='play';if(wave===1)newGame();
  const m=jello(0,{human:1,hp:4,ammo:4});m.hp=clamp(hp,1,4);
  const boss=wave%5===0,n=boss?Math.min(wave/5-1,3):wave===1?1:Math.min(1+Math.ceil(wave*.45),5);
  const cs=['lime','orange','grape','lemon','aqua'].sort(()=>R()-.5),ns=[...NAMES].sort(()=>R()-.5);
  for(let i=0;i<n;i++)jello(1,{x:W*(i+1)/(n+1),y:rnd(220,340),col:cs[i%5],name:ns[i],hp:wave>6?3:2,ammo:2,skill:clamp(.18+wave*.05,0,.75)});
  if(boss)jello(1,{y:270,col:'aspic',name:'Aunt Aspic',hp:7+wave/5,ammo:9,r:52,boss:1,skill:.15});
  floorK(0,3);floorK(1,2);newRound();
  if(boss)banner('Aunt Aspic','She is 1962 and full of olives.',2.4);else banner('Wave '+wave,mod.n+'. '+mod.d,2.4);
  hud()}
function startDuel(){clear();newMod(wave===1);phase='play';
  jello(0,{human:1,name:'Red',hp:3});jello(1,{human:2,name:'Lime',col:'lime',hp:3});floorK(0,2);floorK(1,2);if(wave===1)newGame();newRound();
  banner('Round '+wave,mod.n+'. '+mod.d,2.4);hud()}
function demo(){mode='menu';clear();mod=MODS[0];phase='play';
  for(const[s,x,col]of[[0,130,'red'],[0,280,'orange'],[1,120,'lime'],[1,280,'grape']])jello(s,{x,col,hp:99,ammo:4,skill:.7})}
function pauseIcon(){const b=$('pause'),k=mode==='net'?'leave':paused?'play':'hold';b.dataset.i=k;b.setAttribute('aria-label',{leave:'Leave match',play:'Resume',hold:'Pause'}[k])}
function show(){
  const play=mode!=='menu'&&phase!=='over',duo=mode==='duo';
  $('menu').hidden=mode!=='menu'||!!nv;$('net').hidden=nv!=='list'&&nv!=='room';$('over').hidden=phase!=='over';
  for(const i of['hud','v0','t0b','c0'])$(i).hidden=!play;for(const i of['v1','t1b','c1'])$(i).hidden=!play||!duo;
  $('map').hidden=!play||duo;document.body.classList.toggle('duo',duo);
  pauseIcon();if(mode!=='net')$('ping').textContent='';layout()}
function hud(){const vs=mode==='duo'||mode==='net';$('score').textContent=vs?`Red ${wins[0]} : ${wins[1]} Lime`:score;
  $('wave').textContent=(vs?'First to 3, ':`Wave ${wave}, `)+mod.n.toLowerCase();const b=$('snd');b.classList.toggle('off',mute);b.setAttribute('aria-label',mute?'Turn sound on':'Turn sound off')}
function begin(m){wake();mode=m;wave=1;score=0;wins=[0,0];paused=false;J=[];phase='play';m==='duo'?startDuel():startWave(4);show()}
function finish(title,big,small){phase='over';document.exitPointerLock?.();$('ot').textContent=title;$('os').textContent=big;$('ob').textContent=small;hush();hideCard();drawCard($('ocard'),card('',mode==='solo'?'Your whole run':'The whole match',true));show()}

/* ---------- actions ---------- */
const heading=yaw=>[-Math.sin(yaw),-Math.cos(yaw)],toYaw=(dx,dy)=>Math.atan2(-dx,-dy),turnTo=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function aim(j,pad){ // gentle help toward a target near the crosshair
  let bestA=pad.assist,yaw=pad.yaw;for(const f of J)if(f.side!==j.side){const d=turnTo(pad.yaw,toYaw(f.x-j.x,f.y-j.y));if(Math.abs(d)<bestA){bestA=Math.abs(d);yaw=pad.yaw+d}}
  return yaw}
function knife(j,yaw,o){const[dx,dy]=heading(yaw),sp=(j.human?570:300+Math.min(wave,12)*12)*(mod.fast?1.35:1);
  return{id:++uid,x:j.x,y:j.y,vx:dx*sp,vy:dy*sp,side:j.side,own:j,z:mod.big?2.1:1,spoon:!!mod.spoon&&R()<.5,st:'fly',t:0,seen:{},...o}}
function toss(j,yaw,o){
  if(phase!=='play'||j.dead)return;
  if(j.ammo<1){if(j.human&&j.human<3&&j.dry!==(clock|0)){j.dry=clock|0;pop(j.x,j.y,'No knives! Grab one','#fff',17,1)}return}
  if(!j.boss)j.ammo--;tally(j,'t');j.sv-=5;j.lv+=R()<.5?90:-90;j.swing=1;
  if(client()){const q=++sq,k=knife(j,yaw,{id:-q,ghost:q,spoon:false});K.push(k);th=[...th.slice(-4),[q,Math.round(yaw*1000)/1000,Math.round(j.x),Math.round(j.y),j.id]];tone(700,180,.14,'triangle',.1);urgent=true;return}
  for(const f of j.boss?[-.28,0,.28]:[0]){const k=knife(j,yaw+f,o);k.was=k.spoon;K.push(k);if(mode==='net'){lastK.set(k.id,k);if(lastK.size>80)lastK.delete(lastK.keys().next().value)}}
  sfx.throw()}
function grab(j){if(phase!=='play'||!j||j.dead||j.cc>0)return;j.ct=.32;j.cc=.95;j.sv+=4;$(j.human===2?'c1':'c0').classList.add('cool')}
function hurt(j,k,n=1,by=k?.own){
  if(j.dead||phase==='between')return;j.hp-=n;if(by?.side===j.side)by=null;if(k)tally(j,'s');if(k&&by)tally(by,'h');if(j.hp<=0)tally(by,'k');if(by)mark(by,j.hp<=0&&mode!=='menu');j.flash=1;if(k&&j.human&&j.human<3)stung(j,k);j.sv-=8;j.lv+=(k?clamp(k.vx||0,-200,200):0)*1.2+rnd(-90,90);j.inv=j.human?.9:.2;j.kick=1;
  bits(j.x,j.y,COL[j.col][1],9);sfx.hit();
  if(k&&j.stuck.length<9)j.stuck.push(stab());
  if(k)j.ammo=Math.min(j.ammo+1,6);
  if(j.hp<=0&&mode!=='menu'){
    j.dead=1;sfx.splat();bits(j.x,j.y,COL[j.col][1],j.boss?60:30,260);splat(j.x,j.y,j.r*1.5,COL[j.col][1]);if(mode!=='net')slow=.35;
    if(mode==='net'||(mode==='solo'&&j.side))pop(j.x,j.y,pick(KO).replace('NAME',j.name),'#ffd83d');
    if(mode==='solo'&&j.side)score+=j.boss?300:50;
    J=J.filter(q=>q!==j);check();hud()}
  else if(j.human&&mode!=='menu')pop(j.x,j.y,k?pick(['Free knife!','Ow. Mine now.','That was load-bearing jello']):'Ow')}
/* tell whoever threw it that it landed, on their own screen */
function mark(by,ko){if(mode==='menu'||!by)return;if(by.human===3)rec('m',by.peer,ko?1:0);else if(by.human)hitMark(by.human-1,ko)}
const buzz=ms=>{try{navigator.vibrate?.(ms)}catch(e){}};
const stab=()=>({a:R()*TAU,h:rnd(.35,.75)});
function caught(j,k){j.ammo=Math.min(6,j.ammo+1);tally(j,'g');if(mode!=='net')slow=.4;sfx.catch();
  pop(j.x,j.y,'CAUGHT IT','#ffd83d',26);if(mode==='solo')score+=40;hud();
  const o=k.own;if(o&&o!==j&&J.includes(o)){pop(o.x,o.y,'Emotional damage');hurt(o,null,1,j)}}
function check(){
  if(phase!=='play')return;
  if(mode==='net'){const a=[0,1].map(s=>J.some(j=>j.side===s));if(a[0]&&a[1])return;phase='between';wait=6;const w=a[0]?0:1;
    if(a[0]||a[1]){wins[w]++;showCard(card(TEAM[w]+' wins the round',`Red ${wins[0]} : ${wins[1]} Lime`),mine())}else showCard(card('Everyone lost','Impressive.'),mine());sfx.win();hud();return}
  if(mode==='solo'){
    if(!you()){phase='dying';wait=1.6}
    else if(!J.some(j=>j.side)){phase='between';wait=8;you().hp=Math.min(4,you().hp+1);score+=wave*20;sfx.win();showCard(card(`Wave ${wave} cleared`,'You jiggle back one health.'))}
  }else if(mode==='duo'&&J.length<2){const a=J[0];phase='between';wait=8;if(a)wins[a.side]++;showCard(card(a?a.name+' wins the round':'Everyone lost',`Red ${wins[0]} : ${wins[1]} Lime`));sfx.win()}}
function advance(){
  hideCard();  if(mode==='net'){if(Math.max(...wins)>=3)endNet();else{wave++;startNet()}return}
  if(phase==='dying'){const nb=score>best;if(nb){best=score;try{localStorage.setItem('dk-best-fp',best)}catch(e){}}
    finish(pick(['You got served','You are dessert','Fully portioned']),score,nb?`New best. You reached wave ${wave}.`:`You reached wave ${wave}. Best is ${best}.`)}
  else if(mode==='duo'&&Math.max(...wins)>=3)finish((wins[0]>wins[1]?'Red':'Lime')+' wins',wins[0]+' : '+wins[1],'The loser may be eaten with whipped cream.');
  else{wave++;mode==='duo'?startDuel():startWave()}}

/* ---------- update ---------- */
function brain(j,dt){
  const foes=J.filter(q=>q.side!==j.side);let dodge=false;
  for(const k of K){if(k.st!=='fly'||k.side===j.side)continue;
    const t=(j.y-k.y)/k.vy;if(!(t>0&&t<.8))continue;const px=k.x+k.vx*t;if(Math.abs(px-j.x)>j.r+20)continue;
    if(k.seen[j.id]===undefined)k.seen[j.id]=R()<j.skill;if(!k.seen[j.id])continue;
    let d=j.x>=px?1:-1;if(px+d*(j.r+45)<j.r||px+d*(j.r+45)>W-j.r)d=-d;j.tx=px+d*(j.r+45);dodge=true;break}
  j.wt-=dt;
  if(!dodge&&j.wt<0){j.wt=rnd(.6,1.5);const f=K.filter(k=>k.st==='floor'&&sideOf(k.y)===j.side);
    if(f.length&&j.ammo<3){const k=f.sort((a,b)=>Math.hypot(a.x-j.x,a.y-j.y)-Math.hypot(b.x-j.x,b.y-j.y))[0];j.tx=k.x;j.ty=k.y}
    else{j.tx=rnd(40,W-40);j.ty=rnd(lo(j.side)+20,hi(j.side)-20)}}
  if(foes.length){if(!j.foe||!foes.includes(j.foe))j.foe=pick(foes);j.yaw+=turnTo(j.yaw,toYaw(j.foe.x-j.x,j.foe.y-j.y))*Math.min(1,dt*7)}
  if(j.wind>0){j.wind-=dt;j.sv+=rnd(-30,30)*dt*6;if(j.wind<=0&&foes.length){const f=j.foe,d=Math.hypot(f.x-j.x,f.y-j.y)/360;
      toss(j,toYaw(f.x+f.vx*d*j.skill+rnd(-38,38)*(1-j.skill)-j.x,f.y-j.y));j.foe=null;j.cd=rnd(1.2,2.7)*(j.boss?.8:1)*(1-Math.min(wave,12)*.03)}}
  else if((j.cd-=dt)<0&&j.ammo>0&&foes.length)j.wind=j.boss?.75:.55}
function drive(j,dt){const pad=pads[j.human-1],sp=215*(mod.fast?1.2:1),[fx,fy]=heading(pad.yaw),m=Math.hypot(pad.mx,pad.mz)||1,q=Math.min(1,m)/m*sp;
  j.yaw=pad.yaw;return[(fx*pad.mz-fy*pad.mx)*q,(fy*pad.mz+fx*pad.mx)*q]}
const gap=(k,j)=>Math.hypot(k.x-j.x,k.y-j.y),reach=(k,j)=>j.r*.82+5*k.z;
function step(dt){
  clock+=dt;
  if(phase!=='play'&&phase!=='over'&&!client()){wait-=dt;tickCard();if(wait<=0){advance();if(phase==='over')return}}
  for(const j of J){
    const oldv=j.vx;
    if(j.remote)follow(j,dt);else{let ux,uy;
      if(j.human)[ux,uy]=drive(j,dt);else{brain(j,dt);const s=j.boss?100:170+wave*6;ux=clamp((j.tx-j.x)*12,-s,s);uy=clamp((j.ty-j.y)*12,-s,s)}
      const e=1-Math.exp(-dt*(mod.slip?2.2:14)),a=lo(j.side),b=hi(j.side);j.vx+=(ux-j.vx)*e;j.vy+=(uy-j.vy)*e;j.x+=j.vx*dt;j.y+=j.vy*dt;
      if(j.x<j.r||j.x>W-j.r){j.x=clamp(j.x,j.r,W-j.r);if(mod.slip)j.vx*=-.6}
      if(j.y<a||j.y>b){j.y=clamp(j.y,a,b);if(mod.slip)j.vy*=-.5}}
    j.lv-=(j.vx-oldv)*1.1;j.lv+=(-j.lean*190-j.lv*5)*dt;j.lean=clamp(j.lean+j.lv*dt,-j.r,j.r);
    j.sv+=(-j.sq*230-j.sv*5.5)*dt;j.sq=clamp(j.sq+j.sv*dt,-.45,.45);
    j.ct-=dt;j.inv-=dt;j.kick*=Math.exp(-dt*6);j.swing=Math.max(0,j.swing-dt*4);
    if(j.cc>0&&(j.cc-=dt)<=0&&j.human&&j.human<3)$(j.human===2?'c1':'c0').classList.remove('cool');
    if(!client()&&!j.dead)for(const k of K)if(k.st==='floor'&&!k.gone&&k.t>.25&&j.ammo<6&&gap(k,j)<j.r+(j.human?24:14)){k.gone=1;j.ammo++;j.sv+=2;if(j.human&&j.human<3){sfx.grab();pop(j.x,j.y,'+1 knife','#fff',14,1)}}
  }
  for(const k of K)if(k.st==='fly'&&!k.near)for(const n of[1,2]){const j=J.find(j=>j.human===n);if(j&&k.side!==j.side&&gap(k,j)<reach(k,j)+16){k.near=1;k.pts=mode==='solo'&&phase==='play';sfx.near()}}
  if(client()){clientKnives(dt);fade(dt);return}
  for(const k of K){k.t+=dt;if(k.st!=='fly'||k.gone)continue;
    k.x+=k.vx*dt;k.y+=k.vy*dt;
    if(k.x<6||k.x>W-6){k.x=clamp(k.x,6,W-6);if(mod.bounce){k.vx*=-1;sfx.clang()}else{land(k);continue}}
    if(k.y<112||k.y>712){
      if(!k.ret&&(mod.boom||(mod.bounce&&R()<.5))){brushed(k);k.ret=1;if(mod.boom)k.vx*=-1;k.vy*=-1;k.y=clamp(k.y,113,711);k.side=1-k.side;k.seen={};k.near=0;mod.boom?sfx.floor():sfx.clang()}
      else{land(k);continue}}
    for(const j of J){if(j.side===k.side||k.gone)continue;const d=gap(k,j),hit=reach(k,j);if(d<hit+16)brush(k,j);if(j.remote)continue;
      if(j.ct>0&&d<hit+20){k.gone=k.hit=1;j.ct=0;j.cc=.15;j.inv=.15;caught(j,k);break}
      if(d<hit&&j.inv<=0){k.gone=k.hit=1;
        if(k.spoon){tally(k.own,'h');mark(k.own,false);bonk(j,k);sfx.bonk();pop(j.x,j.y,'BONK','#fff',26);K.push({id:++uid,x:k.x,y:j.y,z:k.z,st:'floor',t:0})}
        else{if(mode==='solo'&&j.side)score+=10;hurt(j,k);hud()}break}}
  }
  for(let i=0;i<K.length;i++)for(let n=i+1;n<K.length;n++){const a=K[i],b=K[n];
    if(a.st==='fly'&&b.st==='fly'&&a.side!==b.side&&!a.gone&&!b.gone&&gap(a,b)<15*Math.max(a.z,b.z)){sfx.clang();pop(a.x,a.y,'CLANG','#fff',22);bits(a.x,a.y,'#ffffff',8);a.pts=b.pts=0;a.clang=b.clang=1;land(a);land(b)}}
  K=K.filter(k=>!k.gone);
  for(const s of[0,1]){const team=J.filter(j=>j.side===s),f=K.filter(k=>k.st==='floor'&&sideOf(k.y)===s),armed=f.length||team.some(j=>j.ammo>0);
    give[s]=armed||!team.length?0:give[s]+dt;if(give[s]>.9){give[s]=0;floorK(s,2);if(!s&&mode==='solo')pop(W/2,574,'Knife delivery!','#ffd83d')}
    if(f.length>9)f[0].gone=1}
  if(mod.rain&&phase==='play'&&(rainT-=dt)<0){rainT=.75;const j=pick(J),s=R()<.5?1:0;rain.push(R()<.5&&j?{x:j.x,y:j.y,t:0}:{x:rnd(30,W-30),y:rnd(lo(s),hi(s)),t:0})}
  for(const r of rain){r.t+=dt;if(r.t>1.15){r.gone=1;sfx.floor();const j=J.find(j=>Math.hypot(j.x-r.x,j.y-r.y)<j.r*.9&&j.inv<=0);
    if(j)hurt(j,{vx:0,z:1});else K.push({id:++uid,x:r.x,y:r.y,z:1,st:'floor',t:0})}}
  rain=rain.filter(r=>!r.gone);fade(dt)}
function bonk(j,k){j.vx+=k.vx;j.vy+=k.vy*.9;j.tx+=k.vx*.2;j.lv+=300;j.sv-=9;j.inv=.4;j.kick=1}
function fade(dt){
  for(const p of P){p.t+=dt;p.vh-=560*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.h+=p.vh*dt;if(p.h<p.s/2){p.h=p.s/2;p.vh*=-.4;p.vx*=.6;p.vy*=.6}p.r+=dt*5}P=P.filter(p=>p.t<p.l);
  for(const t of T)t.t+=dt;T=T.filter(t=>t.t<1.3)}
function land(k){brushed(k);k.st='floor';k.t=0;k.spoon=false;k.x=clamp(k.x,24,W-24);k.y=clamp(k.y,TOP,BOT);
  if(k.y<TOP+30)k.y+=rnd(20,90);else if(k.y>BOT-30)k.y-=rnd(20,90);if(Math.abs(k.y-MID)<40)k.y=MID+(k.y<MID?-45:45);sfx.floor();
  if(k.pts){k.pts=0;score+=5;const m=you();if(m)pop(m.x,m.y,'Close one +5','#fff',15);hud()}}
