'use strict';
/* Round stats. The device running the match counts; online, the host sends the finished card to everyone. */
const ZERO=()=>({t:0,h:0,g:0,d:0,s:0,k:0}); // thrown, hits, grabbed from the air, dodged, stabbed, knockouts
let ST=new Map(),roundAt=0,scoreAt=0,runAt=0,cardAt=0;
function stat(j){const key=j.peer||(j.human?'h'+j.human:'b'+j.side+j.name);let r=ST.get(key);if(!r){r={p:j.peer||'',bot:!j.human,r:ZERO(),a:ZERO()};ST.set(key,r)}r.n=j.name;r.c=j.col;r.sd=j.side;r.on=true;return r}
function tally(j,k,n=1){if(!j||mode==='menu'||phase!=='play'||client()||(mode==='solo'&&!j.human))return;const r=stat(j);r.r[k]+=n;r.a[k]+=n}
function newRound(){for(const r of ST.values()){r.r=ZERO();r.on=false}for(const j of J)if(mode!=='solo'||j.human)stat(j);roundAt=clock;scoreAt=score}
function newGame(){ST=new Map();runAt=clock}
/* a knife that brushed past someone without hitting them counts as a dodge */
function brush(k,j){(k.br||(k.br=new Set())).add(j)}
function brushed(k){if(k.br&&!k.hit)for(const j of k.br)if(!j.dead){tally(j,'d');(k.dg||(k.dg=new Set())).add(j)}k.br=null}
const pct=r=>r.t?Math.min(100,Math.round(r.h/r.t*100)):0,clockText=s=>s<60?`${Math.round(s)}s`:`${Math.floor(s/60)}m ${String(Math.round(s%60)).padStart(2,'0')}s`;
function award(R,solo){const o=[],top=(k,min)=>{const b=[...R].sort((a,b)=>b[k]-a[k])[0];return b&&b[k]>=min?b:null},say=(r,you,them)=>o.push(solo?you:them.replace('NAME',r.n));let r;
  if(r=top('s',2))say(r,`You are now ${r.s} knives heavier.`,`NAME is now ${r.s} knives heavier.`);
  if(r=top('g',1))say(r,'Catching knives by hand. Your mother is worried.','NAME is catching knives by hand. Somebody call their mother.');
  if(r=top('d',2))say(r,`Slippery. ${r.d} knives missed you by a wobble.`,`NAME is slippery: ${r.d} knives missed by a wobble.`);
  if(r=R.find(r=>r.t>=3&&r.h>=r.t*.7))say(r,'Frankly, alarming accuracy.','NAME has alarming accuracy. Do not share a kitchen.');
  if(r=R.find(r=>r.t>=4&&!r.h))say(r,`You threw ${r.t} knives at nothing. Nothing is scared of you.`,`NAME threw ${r.t} knives at nothing.`);
  if(r=R.find(r=>!r.t))say(r,'You threw no knives. A bold strategy.','NAME threw no knives. A bold strategy.');
  return o.length?pick(o):'A tidy performance. The crowd remains hungry.'}
function card(title,sub,all){const R=[...ST.values()].filter(r=>all?!r.bot:r.on).map(r=>({n:r.n,c:r.c,sd:r.sd,p:r.p,...(all?r.a:r.r)})).sort((a,b)=>a.sd-b.sd||b.k-a.k||b.h-a.h);
  return{t:title,u:sub,s:Math.round(clock-(all?runAt:roundAt)),a:award(R,mode==='solo'),pts:mode==='solo'?(all?score:score-scoreAt):null,R}}
/* compact form for sending, and a careful reader for what arrives */
const packCard=c=>[c.t,c.u,c.s,c.a,c.R.map(r=>[r.n,CK.indexOf(r.c),r.sd,r.p,r.t,r.h,r.g,r.d,r.s,r.k])];
const readCard=a=>Array.isArray(a)&&Array.isArray(a[4])?{t:str(a[0],40),u:str(a[1],90),s:num(a[2],0,9999),a:str(a[3],120),pts:null,R:a[4].slice(0,8).filter(Array.isArray).map(r=>({n:str(r[0],24),c:CK[r[1]]||'red',sd:r[2]?1:0,p:str(r[3],20),t:num(r[4],0,999),h:num(r[5],0,999),g:num(r[6],0,999),d:num(r[7],0,999),s:num(r[8],0,999),k:num(r[9],0,999)}))}:null;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function drawCard(box,c,me){box.replaceChildren();if(!c)return;
  if(c.t)box.append(el('h3','',c.t));if(c.u)box.append(el('p','sub',c.u));
  if(c.pts!==null&&c.pts!==undefined&&c.R[0]){const r=c.R[0],g=el('div','tiles');for(const[v,l]of[[`${r.h} of ${r.t}`,'Throws that hit'],[pct(r)+'%','Accuracy'],[r.k,'Knockouts'],[r.g,'Caught'],[r.d,'Dodged'],[r.s,'Times stabbed'],['+'+c.pts,'Points'],[clockText(c.s),'Time']]){const t=el('div');t.append(el('b','',v),el('span','',l));g.append(t)}box.append(g)}
  else{const t=el('table'),h=el('tr');for(const x of['Player','Hits','Catch','Dodge','Hurt','KO'])h.append(el('th','',x));const th=el('thead');th.append(h);const b=el('tbody');
    for(const r of c.R){const q=el('tr',r.sd?'lime':'red');q.append(el('td','',r.n.replace(' (bot)','')));if(me&&me===r.p)q.classList.add('me');for(const x of[`${r.h}/${r.t}`,r.g,r.d,r.s,r.k])q.append(el('td','',x));b.append(q)}t.append(th,b);box.append(t);box.append(el('p','sub','Time '+clockText(c.s)))}
  box.append(el('p','award',c.a))}
let shown=null;
function showCard(c,me){shown=c;cardAt=clock;hush();drawCard($('card'),c,me);$('stats').hidden=false;$('next').hidden=mode==='net';tickCard()}
function hideCard(){shown=null;$('stats').hidden=true}
function tickCard(){if(!shown||mode==='net')return;const s=`Next ${mode==='solo'?'wave':'round'} (${Math.max(1,Math.ceil(wait))})`;if($('next').textContent!==s)$('next').textContent=s}
function skipCard(){if(shown&&mode!=='net'&&phase==='between'&&clock-cardAt>1)wait=0}
