'use strict';
/* Online play. The host runs step() and streams snapshots. Everyone else moves their own jello, shows their
   own throws at once, and decides their own hits and catches, so lag never costs you a dodge.
   Players talk through a public MQTT relay, so they never see each other's IP address. Anyone can read or
   send on these topics: treat every message as untrusted.
   Every message goes to all RELAYS and the first copy to arrive wins, so one slow, blocked or broken relay
   doesn't stop a match. To use your own relay, replace the list. */
const RELAYS=window.DK_RELAY?[].concat(window.DK_RELAY):['wss://broker.emqx.io:8084/mqtt','wss://mqtt.eclipseprojects.io/mqtt'],BASE='dodge-knife-jello/v2/',SEND_MS=50;
function relayRoom(){return new Promise((ok,no)=>{
  if(!window.mqtt)return no(Error('no mqtt'));
  const id='j'+Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
  const LIVE=['s','th','cl','x','y','a','j','c'],txt=new TextDecoder(),P=new Map(),hs=[];let me={},game='',list=[],busy=false,timer=0,last=0,slimWas='{}',ping=0,pinged=0,count=0;const subs=new Set([BASE+'lobby',BASE+'p/'+id]),seen=new Map();
  const slimOf=()=>{const o={};for(const k in me)if(!LIVE.includes(k))o[k]=me[k];return o};
  const fire=()=>{list=[...P.values()];if(!busy){busy=true;queueMicrotask(()=>{busy=false;for(const h of hs)h()})}};
  const put=(peer,presence)=>{P.set(peer,{peer,sameTab:peer===id,presence,at:Date.now()});fire()};
  const cs=RELAYS.map(u=>mqtt.connect(u,{clientId:id,clean:true,resubscribe:false,keepalive:20,reconnectPeriod:3000,connectTimeout:9000}));
  const send=(t,o)=>{const s=JSON.stringify({...o,n:++count});for(const c of cs)if(c.connected)c.publish(BASE+t,s)};
  const sub=(t,on)=>{on?subs.add(t):subs.delete(t);for(const c of cs)if(c.connected)on?c.subscribe(t):c.unsubscribe(t)};
  const beat=hi=>send('lobby',{i:id,p:slimOf(),...(hi?{hi:1}:{})});
  const full=()=>{clearTimeout(timer);timer=0;last=performance.now();if(game)send('g/'+game,{i:id,p:me})};
  const got=(t,b)=>{if(b.length>6000)return;let m;try{m=JSON.parse(txt.decode(b))}catch(e){return}if(!m)return;
    if(t===BASE+'p/'+id){if(!(m.t>pinged))return;pinged=m.t;const d=performance.now()-m.t;if(d>0&&d<9999)ping=ping?ping*.7+d*.3:d;return}
    if(!/^j[0-9a-f]{16}$/.test(m.i)||m.i===id||!Number.isFinite(m.n))return;
    const key=m.i+(t===BASE+'lobby'?'l':'g');if(m.n<=(seen.get(key)||0))return;if(seen.size>2000)seen.clear();seen.set(key,m.n);
    if(m.bye){if(P.delete(m.i))fire();return}
    if(!m.p||typeof m.p!=='object'||Array.isArray(m.p)||(!P.has(m.i)&&P.size>400))return;
    put(m.i,t===BASE+'lobby'?{...P.get(m.i)?.presence,...m.p}:m.p);if(m.hi)setTimeout(beat,Math.random()*400)};
  let up=false;const late=setTimeout(()=>{if(!up){for(const c of cs)c.end(true);no(Error('timeout'))}},12000);
  for(const c of cs){c.on('message',got);c.on('error',()=>{});c.on('connect',()=>c.subscribe([...subs],()=>{beat(true);if(up)return;up=true;clearTimeout(late);put(id,{});
    setInterval(()=>{beat();const cut=Date.now()-9000;let gone=false;for(const[k,p]of P)if(k!==id&&p.at<cut){P.delete(k);gone=true}if(gone)fire()},2500);
    setInterval(()=>{if(game)send('p/'+id,{t:performance.now()})},1500);
    addEventListener('pagehide',()=>send('lobby',{i:id,bye:1}));
    ok({peers:()=>list,ping:()=>Math.round(ping),onPeers(h){hs.push(h);fire()},presence(o,now){
      me={...me};for(const k in o)o[k]===null?delete me[k]:me[k]=o[k];
      const g=me.role==='host'?id:me.role==='in'?me.h:'';
      if(g!==game){if(game){send('g/'+game,{i:id,p:me});sub(BASE+'g/'+game,false)}game=g;if(g)sub(BASE+'g/'+g,true)}
      P.set(id,{peer:id,sameTab:true,presence:me,at:Date.now()});list=[...P.values()];
      const s=JSON.stringify(slimOf()),changed=s!==slimWas;slimWas=s;if(changed){beat();fire()}
      if(!game)return;const w=changed||now?0:SEND_MS-4-(performance.now()-last);
      if(w<=0)full();else if(!timer)timer=setTimeout(full,w)}})}))}})}

let nv='',room=null,roomDead=false,role='',hostPeer='',side=0,note='',nick='',lastPub=0,E=[],es=0,seenEv=-1,myJ=0,urgent=false;
let th=[],cl=[],sq=0,claimed=new Set(),lastK=new Map(),done=new Map(),alive=new Map(),hostSeen=0,snapAt=0,lastSnap=null,sig='';
const TCOL=[['red','orange','lemon','grape'],['lime','aqua','grape','orange']],CK=Object.keys(COL),TEAM=['Red team','Lime team'],COLS=new Set(['#ffffff',...Object.values(COL).flat()]);
const num=(v,a,b)=>Number.isFinite(v)?clamp(v,a,b):a,str=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g,'').slice(0,n),arr=v=>Array.isArray(v)?v:[];
try{nick=localStorage.getItem('dk-name')||''}catch(e){}
const peers=()=>room?room.peers():[],mine=()=>peers().find(p=>p.sameTab)?.peer||'';
const say=(o,now)=>{room?.presence(o,now)},client=()=>mode==='net'&&role==='in';
const nameOf=p=>str(p.presence.n,12)||'Mystery jello';
function rec(...a){if(mode==='net'&&role==='host'){E.push([++es,clock,a]);if(E.length>22)E.shift()}}
function crew(h){return peers().filter(p=>p.peer===h||(p.presence.role==='in'&&p.presence.h===h)).sort((a,b)=>a.peer<b.peer?-1:1).slice(0,8)}
const teamSize=(h,s)=>crew(h).filter(p=>(p.presence.sd|0)===s).length;
async function connect(){try{room=await relayRoom();room.onPeers(onPeers)}catch(e){roomDead=true}render()}
function openNet(){wake();nv='list';note='';show();render()}
function quit(msg){role='';hostPeer='';th=[];cl=[];nv='list';note=msg;document.exitPointerLock?.();say({role:'idle',h:null,s:null,gp:null,fc:null,x:null,y:null,a:null,j:null,c:null,th:null,cl:null});
  if(mode==='net'){wave=1;hush();demo()}show();render()}
function hostGame(){if(!room)return;$('ncard').replaceChildren();saveNick();role='host';hostPeer=mine();side=0;note='';nv='room';say({role:'host',gp:'wait',sd:0,n:nick,s:null,fc:null});show();render()}
function joinGame(h){if(!room)return;$('ncard').replaceChildren();saveNick();role='in';hostPeer=h;side=teamSize(h,0)<=teamSize(h,1)?0:1;note='';nv='room';lastSnap=null;hostSeen=performance.now();
  th=[];cl=[];say({role:'in',h,sd:side,n:nick,th:null,cl:null});show();render()}
function saveNick(){nick=str($('nick').value.trim(),12)||pick(NAMES).slice(0,12);$('nick').value=nick;try{localStorage.setItem('dk-name',nick)}catch(e){}}
function startNet(){
  clear();lastK.clear();newMod(wave===1);phase='play';const me=mine(),all=crew(me),n=[0,0],size=Math.max(1,teamSize(me,0),teamSize(me,1));
  const place=(s,o)=>{const i=n[s]++;return jello(s,{x:W*(i+1)/(size+1),col:TCOL[s][i%4],...o})};
  for(const p of all){const own=p.peer===me,j=place(own?side:(p.presence.sd?1:0),{name:own?nick:nameOf(p),human:own?1:3,peer:p.peer,remote:!own});j.nx=j.x;j.ny=j.y;
    if(!done.has(p.peer))done.set(p.peer,Math.max(0,...[...arr(p.presence.th),...arr(p.presence.cl)].map(a=>+a?.[0]||0)))}
  for(const s of[0,1])while(n[s]<size)place(s,{name:pick(NAMES)+' (bot)',skill:.45});
  floorK(0,1+size);floorK(1,1+size);newRound();banner('Round '+wave,mod.n+'. '+mod.d,2.4);hud()}
function goNet(){if(role!=='host')return;wake();mode='net';wave=1;wins=[0,0];paused=false;done.clear();alive.clear();E=[];nv='game';newGame();startNet();say({gp:'play',fc:null});show()}
function leaveMatch(){nv='room';wave=1;document.exitPointerLock?.();hush();demo();show();render()}
function endNet(){const w=wins[0]>wins[1]?0:1;note=`${TEAM[w]} won ${wins[w]} to ${wins[1-w]}. The losers are now dessert.`;const c=card('','The whole match',true);say({gp:'wait',s:null,r:note,fc:packCard(c)});leaveMatch();drawCard($('ncard'),c,mine())}
/* glide a jello toward where its player last said it was, guessing ahead a little */
function moved(j,x,y,a){const now=performance.now(),dt=(now-(j.nt||now-1e6))/1000;if(dt>.015){j.gx=dt<.4?clamp((x-j.nx)/dt,-320,320):0;j.gy=dt<.4?clamp((y-j.ny)/dt,-320,320):0;j.nt=now}j.nx=x;j.ny=y;j.ya=a}
function follow(j,dt){const age=Math.min(.12,(performance.now()-(j.nt||0))/1000),e=1-Math.exp(-dt*16),x0=j.x,y0=j.y;
  j.x+=(clamp(j.nx+(j.gx||0)*age,j.r,W-j.r)-j.x)*e;j.y+=(clamp(j.ny+(j.gy||0)*age,lo(j.side),hi(j.side))-j.y)*e;
  const q=Math.max(dt,.001);j.vx+=((j.x-x0)/q-j.vx)*.25;j.vy+=((j.y-y0)/q-j.vy)*.25;if(Number.isFinite(j.ya))j.yaw+=turnTo(j.yaw,j.ya)*e}
function pubHost(){
  const r=Math.round;E=E.filter(e=>clock-e[1]<.8);
  const s={p:phase,m:MODS.indexOf(mod),v:wave,w:wins,
    J:J.map(j=>[j.id,r(j.x),r(j.y),j.hp,j.max,j.ammo,CK.indexOf(j.col),j.side,r(j.r),(j.ct>0?1:0)+(j.inv>0?2:0)+(j.wind>0?4:0),j.stuck.length,j.peer||'',j.name,r(j.yaw*100)/100,done.get(j.peer)||0]),
    K:K.map(k=>k.st==='fly'?[k.id,r(k.x),r(k.y),k.z,1+(k.spoon?2:0)+(k.side?4:0),r(k.vx),r(k.vy),k.seq||0,k.seq?k.own.id:0]:[k.id,r(k.x),r(k.y),k.z,0]),
    R:rain.map(q=>[r(q.x),r(q.y),r(q.t*100)]),E:[]};
  let room4=4400-JSON.stringify(s).length;for(let i=E.length-1;i>=0;i--){const e=[E[i][0],...E[i][2].map(v=>typeof v==='number'?r(v*10)/10:v)];room4-=JSON.stringify(e).length;if(room4<0)break;s.E.unshift(e)}
  if(phase==='between'&&shown)s.S=packCard(shown);
  say({s},urgent);urgent=false}
function readPlayers(){for(const p of peers()){if(p.sameTab||p.presence.h!==hostPeer||p.presence.role!=='in')continue;
  if(p.read===true)continue;p.read=true;alive.set(p.peer,performance.now());const q=p.presence,j=J.find(j=>j.peer===p.peer),d=done.get(p.peer)||0;let m=d;
  if(j&&q.j===j.id){moved(j,num(q.x,j.r,W-j.r),num(q.y,lo(j.side),hi(j.side)),num(q.a,-1e4,1e4));if(q.c)j.ct=Math.max(j.ct,.1)}
  for(const c of arr(q.cl)){if(!Array.isArray(c)||!(c[0]>d))continue;m=Math.max(m,c[0]);if(!j||c[3]!==j.id||j.dead)continue;
    const k=lastK.get(c[2]);if(!k||k.hit||k.clang||phase!=='play')continue;k.hit=1;k.gone=1;urgent=true;if(k.dg?.delete(j))tally(j,'d',-1);
    if(c[1]==='c')caught(j,k);else if(k.was){tally(k.own,'h');mark(k.own,false);sfx.bonk();pop(j.x,j.y,'BONK','#fff',26)}else hurt(j,k)}
  for(const c of arr(q.th)){if(!Array.isArray(c)||!(c[0]>d))continue;m=Math.max(m,c[0]);
    if(j&&!j.dead&&c[4]===j.id){toss(j,num(c[1],-1e4,1e4),{x:num(c[2],j.x-60,j.x+60),y:num(c[3],j.y-60,j.y+60),seq:c[0]});urgent=true}}
  done.set(p.peer,m)}}
function readHost(){const h=peers().find(p=>p.peer===hostPeer&&p.presence.role==='host');if(!h)return;if(h.read!==true){h.read=true;hostSeen=performance.now()}
  const q=h.presence;if(q.gp==='wait'&&mode==='net'){note=str(q.r,90);leaveMatch();drawCard($('ncard'),readCard(q.fc),mine());return}
  if(q.gp!=='play'||!q.s||q.s===lastSnap)return;const first=!lastSnap||mode!=='net';lastSnap=q.s;snapAt=performance.now();
  if(first){mode='net';clear();paused=false;nv='game';myJ=0;claimed.clear();seenEv=Math.max(0,...arr(q.s.E).map(e=>+e?.[0]||0));phase='play'}
  try{apply(q.s)}catch(e){}if(first){show();banner('Round '+wave,mod.n+'. '+mod.d,2)}}
function apply(s){
  const me=mine();phase=['play','between'].includes(s.p)?s.p:'play';mod=MODS[s.m]||MODS[0];wave=s.v|0;wins=[s.w[0]|0,s.w[1]|0];
  J=s.J.slice(0,8).map(a=>{const own=a[11]===me,x=num(a[1],0,W),y=num(a[2],0,H0);let j=J.find(j=>j.id===a[0]);const hp=a[3]|0,
      ammo=Math.max(0,(a[5]|0)-(own?th.filter(t=>t[0]>(+a[14]||0)&&t[4]===a[0]).length:0));
    if(!j){j=jello(a[7]?1:0,{id:a[0],x,y,human:own?1:a[11]?3:0,remote:!own,peer:a[11],name:str(a[12],24),col:CK[a[6]]||'red',ammo,hp});J.pop();j.r=num(a[8],10,90);j.nx=x;j.ny=y;
      if(own){side=j.side;myJ=j.id;$('c0').classList.remove('cool')}}
    if(own&&ammo>j.ammo&&hp===j.hp){sfx.grab();j.sv+=2;pop(j.x,j.y,'+1 knife','#fff',14)}
    if(hp<j.hp){j.flash=1;j.sv-=7;j.lv+=rnd(-120,120);j.kick=1}
    if(!own){moved(j,x,y,num(a[13],-1e4,1e4));j.ct=a[9]&1?.15:0;j.inv=a[9]&2?.15:0;j.wind=a[9]&4?.1:0;if(ammo<j.ammo)j.swing=1}
    j.hp=hp;j.max=clamp(a[4]|0,1,12);j.ammo=ammo;
    while(j.stuck.length<Math.min(a[10]|0,9))j.stuck.push(stab());return j});
  const old=new Map(K.map(k=>[k.id,k])),ghosts=new Map(K.filter(k=>k.ghost&&k.id<0).map(k=>[k.ghost,k]));
  const next=s.K.slice(0,60).filter(a=>!claimed.has(a[0])).map(a=>{const f=a[4]|0,st=f&1?'fly':'floor',x=num(a[1],0,W),y=num(a[2],0,H0);let k=old.get(a[0]);
    if(!k&&a[8]===myJ&&ghosts.has(a[7])){k=ghosts.get(a[7]);ghosts.delete(a[7]);k.id=a[0]}
    if(!k||k.st!==st)k={id:a[0],x,y,t:0,st};
    const far=Math.hypot(k.x-x,k.y-y)>(k.ghost?260:70),e=k.ghost?.04:.2;k.x=far?x:k.x+(x-k.x)*e;k.y=far?y:k.y+(y-k.y)*e;
    k.z=num(a[3],.5,3);k.spoon=!!(f&2);k.side=f&4?1:0;k.vx=st==='fly'?num(a[5],-1500,1500):0;k.vy=st==='fly'?num(a[6],-1500,1500):0;return k});
  if(s.S&&phase==='between'){const k=JSON.stringify(s.S);if(!shown||shown.key!==k){const c=readCard(s.S);if(c){c.key=k;showCard(c,me)}}}else if(shown)hideCard();
  K=[...next,...[...ghosts.values()].filter(k=>k.t<1.2)];
  rain=arr(s.R).slice(0,20).map(a=>({x:num(a[0],0,W),y:num(a[1],0,H0),t:num(a[2],0,115)/100}));
  for(const e of arr(s.E)){if(!(e[0]>seenEv))continue;seenEv=e[0];const[,t,a,b,c,d,f]=e;
    if(t==='s'&&Object.hasOwn(sfx,a))sfx[a]();else if(t==='p')pop(num(a,0,W),num(b,0,H0),str(c,48),d==='#ffd83d'?d:'#fff',num(f,10,30));
    else if(t==='b'&&COLS.has(c))bits(num(a,0,W),num(b,0,H0),c,num(d,0,70),num(f,0,300));
    else if(t==='d'&&COLS.has(d))splat(num(a,0,W),num(b,0,H0),num(c,10,130),d);
    else if(t==='m'){if(a===me)hitMark(0,!!b)}else if(t==='B')banner(str(a,30),str(b,90),num(c,.5,3));else if(t==='D')D=[]}
  hud()}
const H0=760;
function claim(type,k){claimed.add(k.id);if(claimed.size>300)claimed.clear();k.gone=1;cl=[...cl.slice(-5),[++sq,type,k.id,myJ]];urgent=true}
function clientKnives(dt){const j=you();
  for(const k of K){k.t+=dt;if(k.st!=='fly'||k.gone)continue;k.x=clamp(k.x+k.vx*dt,6,W-6);k.y=clamp(k.y+k.vy*dt,110,714);
    if(!j||j.side===k.side||k.id<0||phase!=='play')continue;const d=gap(k,j),hit=reach(k,j);
    if(j.ct>0&&d<hit+20){claim('c',k);j.ct=0;j.cc=.15;j.inv=.15;j.sv+=5}
    else if(d<hit&&j.inv<=0){claim('h',k);stung(j,k);j.sv-=8;j.inv=.9;j.kick=1;if(k.spoon)bonk(j,k)}}
  K=K.filter(k=>!k.gone);for(const r of rain)r.t=Math.min(1.15,r.t+dt)}
function onPeers(){if(role==='host'&&mode==='net')readPlayers();if(role==='in')readHost();render()}
function netTick(now){
  if(role==='in'&&now-hostSeen>5000){quit('The host left, so that game is over.');return}
  if(mode!=='net')return;
  if(role==='host')for(const j of[...J])if(j.remote){if(!alive.has(j.peer))alive.set(j.peer,now);if(now-alive.get(j.peer)<5000)continue;
      j.dead=1;J=J.filter(q=>q!==j);pop(j.x,j.y,j.name+' left the table');check()}
  if(role==='in'&&now-snapAt>2500&&bt<=0)banner('Waiting for the host','Their phone may be asleep.',1);
  if(!urgent&&now-lastPub<SEND_MS)return;lastPub=now;
  if(role==='host')pubHost();else{const j=you();say(j?{x:Math.round(j.x),y:Math.round(j.y),a:Math.round(j.yaw*100)/100,j:j.id,c:j.ct>0?1:0,th,cl}:{j:0,th,cl},urgent);urgent=false}
  const p=room?.ping();$('ping').textContent=p?`Ping ${p} ms`:''}
function render(){
  if(nv!=='list'&&nv!=='room')return;const ps=peers(),on=!!room&&!!mine();
  const games=ps.filter(p=>p.presence.role==='host'&&!p.sameTab).slice(0,20),mates=nv==='room'?crew(hostPeer):[];
  const s=JSON.stringify([nv,on,roomDead,note,side,role,ps.length,games.map(p=>[p.peer,nameOf(p),p.presence.gp,crew(p.peer).length]),mates.map(p=>[p.peer,nameOf(p),p.presence.sd])]);
  if(s===sig)return;sig=s;
  $('nl').hidden=nv!=='list';$('nr').hidden=nv!=='room';$('nn').textContent=note;$('nn').hidden=!note;$('host').disabled=!on;
  $('ns').textContent=roomDead?'Can’t reach the game relay. Check your connection, then reload the page.':!on?'Connecting…':games.length?'Open games':ps.length>1?`${ps.length-1} other ${ps.length>2?'people are':'person is'} here. Host a game and they can join.`:'Nobody else is here right now. Host a game and send friends this page’s address.';
  $('gl').replaceChildren(...games.map(p=>{const b=document.createElement('button'),n=crew(p.peer).length;b.textContent=`Join ${nameOf(p)} (${n} of 8${p.presence.gp==='play'?', playing now':''})`;b.disabled=n>=8;b.onclick=()=>joinGame(p.peer);return b}));
  if(nv==='room'){for(const t of[0,1])$('t'+t).replaceChildren(...mates.filter(p=>(p.sameTab?side:p.presence.sd|0)===t).map(p=>{const l=document.createElement('li');l.textContent=nameOf(p)+(p.sameTab?' (you)':'');return l}));
    $('go').hidden=role!=='host';const h=ps.find(p=>p.peer===hostPeer);
    $('nw').textContent=role==='host'?'Bots fill any empty spots. Keep this page open, since your device runs the match.':`Waiting for ${h?nameOf(h):'the host'}. If a match is on, you drop in next round.`}}
