'use strict';
/* Draws the match in 3D from inside your jello. Knives, bits, crowd and floor markers are instanced, so the
   whole scene is a few dozen draw calls. Resolution drops by itself if the device can't keep up. */
const cv=$('c'),V=THREE.Vector3,C3=s=>new THREE.Color(s);
let gl=null;try{gl=new THREE.WebGLRenderer({canvas:cv,antialias:(devicePixelRatio||1)<2,powerPreference:'high-performance'})}catch(e){}
let pr=Math.min(devicePixelRatio||1,1.6),vw=0,vh=0,vt=0,slowFor=0,ema=16;
const touch=matchMedia('(hover:none),(pointer:coarse)').matches;
const scene=new THREE.Scene(),hand=new THREE.Scene(),cams=[0,1].map(()=>new THREE.PerspectiveCamera(75,1,3,1500)),hcam=new THREE.PerspectiveCamera(60,1,.1,50);
scene.background=C3('#122a78');scene.fog=new THREE.Fog('#122a78',500,1250);
for(const s of[scene,hand]){s.add(new THREE.HemisphereLight('#ffffff','#5f7ee8',2.1));const d=new THREE.DirectionalLight('#fff6e0',2);d.position.set(-.5,1,.45);s.add(d)}
const X=x=>x-W/2,Z=y=>y-MID,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Eu=new THREE.Euler(),p0=new V,s0=new V,tmpC=new THREE.Color();

/* ---------- small geometry helpers ---------- */
function paint(geo,color){const g=geo.index?geo.toNonIndexed():geo,n=g.attributes.position.count,c=C3(color),a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
function join(list){const o=new THREE.BufferGeometry();for(const k of['position','normal','color']){const L=list.map(g=>g.attributes[k].array),a=new Float32Array(L.reduce((s,x)=>s+x.length,0));let i=0;for(const x of L){a.set(x,i);i+=x.length}o.setAttribute(k,new THREE.BufferAttribute(a,3))}return o}
const inst=(geo,mat,n)=>{const m=new THREE.InstancedMesh(geo,mat,n);m.frustumCulled=false;m.count=0;m.setColorAt(0,C3('#fff'));scene.add(m);return m};
const vcol=new THREE.MeshLambertMaterial({vertexColors:true});

/* knife: 40 units long, blade along +x, centred so it tumbles around the middle */
const bl=new THREE.Shape();bl.moveTo(-3,-5);bl.lineTo(15,-5);bl.quadraticCurveTo(21,-4,24,4.5);bl.lineTo(-3,4.5);
const slab=(sh,d)=>{const g=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g};
const box=(w,h,d,x=0,y=0,z=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);return g};
const knifeG=join([paint(slab(bl,1.2),'#f4f8ff'),paint(box(20,1.6,.7,7,-5.4),'#9db2dc'),paint(box(16,6.4,3.4,-11,1),'#2a1420'),paint(box(2.2,2.2,3.9,-7,1),'#ffd83d'),paint(box(2.2,2.2,3.9,-14,1),'#ffd83d')]);
const sb=new THREE.SphereGeometry(1,10,6);sb.scale(8,5.5,2);sb.translate(17,0,0);
const spoonG=join([paint(sb,'#e4ebf8'),paint(box(28,2.6,1.6,-4),'#b9c6e2')]);
const knives=inst(knifeG,vcol,150),spoons=inst(spoonG,vcol,40);
const flat=(geo)=>{geo.rotateX(-Math.PI/2);return geo};
const shade=inst(flat(new THREE.CircleGeometry(1,16)),new THREE.MeshBasicMaterial({color:'#071446',transparent:true,opacity:.4,depthWrite:false}),110);
const marks=inst(flat(new THREE.RingGeometry(.72,1,20)),new THREE.MeshBasicMaterial({transparent:true,opacity:.95,depthWrite:false}),60);
const cubes=inst(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial(),140);
const goos=inst(flat(new THREE.CircleGeometry(1,20)),new THREE.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}),40);

/* ---------- the gym ---------- */
const gravy=new THREE.Mesh(flat(new THREE.PlaneGeometry(W,560)),new THREE.MeshBasicMaterial({color:'#8a4b1f',transparent:true,opacity:.6,depthWrite:false}));gravy.position.y=.4;scene.add(gravy);
{
  const c=document.createElement('canvas');c.width=512;c.height=1024;const g=c.getContext('2d'),px=x=>(x+100)/600*512,py=y=>(y-12)/800*1024;
  g.fillStyle='#1c45b4';g.fillRect(0,0,512,1024);g.fillStyle='#2352cf';g.fillRect(px(0),py(112),px(W)-px(0),py(MID)-py(112));g.fillStyle='#2f66ee';g.fillRect(px(0),py(MID),px(W)-px(0),py(712)-py(MID));
  g.fillStyle='#ffffff10';for(let i=0;i<8;i+=2)g.fillRect(px(i*50),py(112),px(50)-px(0),py(712)-py(112));
  g.strokeStyle='#fff';g.lineWidth=6;g.strokeRect(px(0),py(112),px(W)-px(0),py(712)-py(112));g.beginPath();g.moveTo(px(0),py(MID));g.lineTo(px(W),py(MID));g.stroke();
  g.beginPath();g.ellipse(px(200),py(MID),px(62)-px(0),py(62)-py(0),0,0,TAU);g.stroke();g.lineWidth=4;g.setLineDash([18,14]);for(const y of[262,562]){g.beginPath();g.moveTo(px(0),py(y));g.lineTo(px(W),py(y));g.stroke()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  const f=new THREE.Mesh(flat(new THREE.PlaneGeometry(600,800)),new THREE.MeshBasicMaterial({map:t}));scene.add(f);
  const B=[];const add=(w,h,d,x,y,z,col)=>B.push(paint(box(w,h,d,x,y,z),col));
  for(const s of[-1,1]){add(8,26,612,s*208,13,0,'#ff2f56');add(8,4,612,s*208,28,0,'#ffffff');
    for(let i=0;i<3;i++)add(34,24+i*26,640,s*(236+i*34),(24+i*26)/2,0,i%2?'#1a3a9c':'#2148b8');
    add(420,60,8,0,30,s*308,'#ff2f56');add(420,5,9,0,62,s*308,'#ffffff');add(900,330,10,0,165,s*430,'#1b3ca6');add(10,330,900,s*350,165,0,'#1b3ca6')}
  for(let i=-1;i<=1;i++)for(let k=-2;k<=2;k++)add(60,5,16,i*150,268,k*130,'#fff6d8');
  scene.add(new THREE.Mesh(join(B),vcol));
}
let signs=[];
function sign(){const c=document.createElement('canvas');c.width=512;c.height=160;const g=c.getContext('2d');g.fillStyle='#ffd83d';g.fillRect(0,0,512,160);g.fillStyle='#122a78';g.textAlign='center';g.textBaseline='middle';g.font='66px Chango,"Arial Black",sans-serif';g.fillText('Dodge Knife',256,84,480);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(!signs.length)for(const s of[-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(260,81),new THREE.MeshBasicMaterial({fog:false}));m.position.set(0,140,s*424);if(s>0)m.rotation.y=Math.PI;scene.add(m);signs.push(m)}
  for(const m of signs){m.material.map=t;m.material.needsUpdate=true}}
sign();document.fonts?.load?.('66px Chango').then(sign).catch(()=>{});
/* crowd of dessert cups, bouncing in two groups */
const crowd=[0,1].map(()=>{const g=new THREE.Group();scene.add(g);return g});
{
  const cup=new THREE.CylinderGeometry(8,5,14,8);cup.translate(0,7,0);const dome=new THREE.SphereGeometry(8,8,5,0,TAU,0,Math.PI/2);dome.scale(1,1.1,1);dome.translate(0,14,0);
  const eye=x=>{const g=new THREE.SphereGeometry(1.5,5,4);g.translate(x,18.5,6.4);return g},eyes=join([paint(eye(-2.8),'#1a0f2a'),paint(eye(2.8),'#1a0f2a')]);
  const cs=Object.values(COL).slice(0,6).map(c=>c[1]);
  for(const n of[0,1]){const spots=[];for(const s of[-1,1])for(let row=0;row<3;row++)for(let i=0;i<17;i++)if((i+row)%2===n)spots.push([s*(236+row*34)+rnd(-3,3),24+row*26,-300+i*37+rnd(-5,5),-s*Math.PI/2]);
    const a=[new THREE.InstancedMesh(cup,new THREE.MeshLambertMaterial({color:'#e8eeff'}),spots.length),new THREE.InstancedMesh(dome,new THREE.MeshLambertMaterial(),spots.length),new THREE.InstancedMesh(eyes,new THREE.MeshBasicMaterial({color:'#1a0f2a'}),spots.length)];
    spots.forEach(([x,y,z,r],i)=>{Q.setFromEuler(Eu.set(0,r,0));M.compose(p0.set(x,y,z),Q,s0.setScalar(rnd(.95,1.25)));for(const m of a)m.setMatrixAt(i,M);a[1].setColorAt(i,C3(cs[(i*5+n)%6]))});for(const m of a){m.frustumCulled=false;crowd[n].add(m)}}
}

/* ---------- jellos ---------- */
const HT=1.75,mold=(()=>{const pts=[[0,0],[1,0],[1.03,.12],[.98,.5],[.86,1.05],[.74,1.45],[.62,1.68],[.4,1.75],[0,1.62]].map(p=>new THREE.Vector2(...p)),g=new THREE.LatheGeometry(pts,40),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+Math.cos(a*9)*(.02+.055*y/HT);p.setXYZ(i,x*k,y+(y>1.4?Math.cos(a*9)*.05*Math.hypot(x,z)/.6:0),z*k)}g.computeVertexNormals();return g})();
const ball=new THREE.SphereGeometry(1,12,8),pair=(dx,r)=>{const L=[-dx,dx].map(x=>{const g=ball.clone();g.scale(r,r*1.08,r*.6);g.translate(x,0,0);return paint(g,'#fff')});return join(L)};
const whites=pair(.33,.27),pupils=pair(.33,.13),brows=join([-1,1].map(s=>{const g=new THREE.BoxGeometry(.42,.09,.09);g.rotateZ(s*.42);g.translate(s*.35,.36,.12);return paint(g,'#1a0f2a')}));
const mWhite=new THREE.MeshLambertMaterial({color:'#fff'}),mDark=new THREE.MeshBasicMaterial({color:'#1a0f2a'}),plateG=new THREE.CylinderGeometry(1.32,1.1,.1,24),plateM=new THREE.MeshLambertMaterial({color:'#fff'}),olive=new THREE.SphereGeometry(.13,8,6),oliveM=new THREE.MeshLambertMaterial({color:'#5f7a14'});
const Pool=Array.from({length:9},()=>{
  const g=new THREE.Group(),u={uL:{value:new THREE.Vector3},uS:{value:0}},mat=new THREE.MeshPhongMaterial({transparent:true,opacity:.86,shininess:110,specular:'#ffffff'});
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader='uniform vec3 uL;uniform float uS;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat jt=position.y/1.75;transformed.xz*=1.-uS*.55*(.4+jt*.6);transformed.y*=1.+uS;transformed.x+=uL.x*jt*jt+uL.z*sin(jt*6.);transformed.z+=uL.y*jt*jt;')};mat.customProgramCacheKey=()=>'jello';
  const b=new THREE.Mesh(mold,mat),pl=new THREE.Mesh(plateG,plateM),face=new THREE.Group(),w=new THREE.Mesh(whites,mWhite),d=new THREE.Mesh(pupils,mDark),m=new THREE.Mesh(ball,mDark),br=new THREE.Mesh(brows,mDark),ol=new THREE.Group();
  d.position.z=.13;face.add(w,d,m,br);for(let i=0;i<9;i++){const o=new THREE.Mesh(olive,oliveM),a=i*2.4;o.position.set(Math.cos(a)*.8,.3+i*.13,Math.sin(a)*.8);ol.add(o)}
  const c=document.createElement('canvas');c.width=256;c.height=80;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;
  const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false}));
  const ringM=new THREE.Mesh(new THREE.TorusGeometry(1.35,.06,6,28),new THREE.MeshBasicMaterial({color:'#ffd83d'}));ringM.position.y=.9;
  pl.position.y=.03;b.position.y=.06;g.add(pl,b,face,ol,tag,ringM);g.visible=false;scene.add(g);return{g,u,mat,face,m,br,ol,tag,ringM,c,t,sig:'',id:0}});
function label(o,j){const s=j.name+j.hp+'/'+j.max;if(s===o.sig)return;o.sig=s;const g=o.c.getContext('2d'),n=Math.ceil(j.max),q=Math.min(30,230/n);g.clearRect(0,0,256,80);
  g.font='700 30px Rubik,system-ui,sans-serif';g.textAlign='center';g.lineWidth=7;g.lineJoin='round';g.strokeStyle='#122a78';g.fillStyle='#fff';g.strokeText(j.name,128,32,245);g.fillText(j.name,128,32,245);
  for(let i=0;i<n;i++){const x=128+(i-n/2)*q;g.fillStyle='#122a78';g.fillRect(x,48,q,22);g.fillStyle=i<j.hp?'#fff':'#3a55a8';g.fillRect(x+3,51,q-6,16)}o.t.needsUpdate=true}
function drawJello(o,j){
  const r=j.r,L=j.lean/r,h=HT*(1+j.sq);o.g.visible=true;o.g.position.set(X(j.x),0,Z(j.y));o.g.scale.setScalar(r);
  if(o.id!==j.id){o.id=j.id;const c=COL[j.col];o.mat.color.set(c[1]);o.mat.emissive.set(c[2]).multiplyScalar(.45);o.sig=''}
  o.mat.opacity=j.inv>0&&j.human&&(clock*14|0)%2?.4:.86;o.u.uL.value.set(L,clamp(-j.vy*.0011,-.25,.25),calm?0:Math.sin(clock*17+j.id)*Math.min(.06,Math.abs(j.sq)*.3+Math.abs(j.lv)*.0002));o.u.uS.value=j.sq;
  const[fx,fz]=heading(j.yaw),near=K.some(k=>k.st==='fly'&&k.side!==j.side&&Math.abs(k.x-j.x)+Math.abs(k.y-j.y)<190);
  o.face.position.set(fx*.8+L*.42,h*.64,fz*.8);o.face.rotation.set(-.16,j.yaw+Math.PI,0,'YXZ');
  if(near)o.m.scale.set(.13,.19,.08);else if(j.wind>0)o.m.scale.set(.26,.13,.08);else o.m.scale.set(.2,.05,.07);o.m.position.set(0,-.46,.02);
  o.br.visible=j.wind>0||!!j.boss||j.col==='aspic';o.ol.visible=j.col==='aspic';o.ringM.visible=j.ct>0;o.ringM.rotation.set(Math.PI/2,0,0);
  label(o,j);o.tag.visible=mode!=='menu';o.tag.position.set(0,2.35,0);o.tag.scale.set(2.5,.78,1)}

/* ---------- per-frame instances ---------- */
let nK=0,nS=0;
function putKnife(x,h,z,ry,rz,s,spoon,tint){const m=spoon?spoons:knives,i=spoon?nS++:nK++;if(i>=m.instanceMatrix.count)return;Q.setFromEuler(Eu.set(0,ry,rz,'YXZ'));M.compose(p0.set(x,h,z),Q,s0.setScalar(s));m.setMatrixAt(i,M);m.setColorAt(i,tmpC.set(tint||'#ffffff'))}
function spot(m,i,x,h,z,s,col){M.makeScale(s,1,s).setPosition(x,h,z);m.setMatrixAt(i,M);if(col)m.setColorAt(i,tmpC.set(col))}
const flush=(m,n)=>{m.count=Math.min(n,m.instanceMatrix.count);m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true};
function world(){
  nK=nS=0;let a=0,b=0,c=0,d=0;const me=mode==='duo'?null:you();gravy.visible=!!mod.slip;
  for(const k of K){const x=X(k.x),z=Z(k.y);
    if(k.st==='fly'){spot(shade,a++,x,.6,z,13*k.z);putKnife(x,27,z,Math.atan2(-k.vy,k.vx),-(k.t*15),1.15*k.z,k.spoon,me&&k.side!==me.side?'#ff9d8a':'')}
    else{const q=Math.abs(k.id)*1.7;spot(shade,a++,x,.6,z,9*k.z);putKnife(x,17*k.z,z,q,-1.75+Math.sin(q)*.2,.95*k.z);if(mode!=='menu'&&(!me||sideOf(k.y)===me.side))spot(marks,b++,x,.9,z,17+Math.sin(clock*5+q)*2,'#ffd83d')}}
  for(const r of rain){spot(marks,b++,X(r.x),1,Z(r.y),44-r.t*18,r.t>.6?'#ff2f56':'#ffffff');spot(shade,a++,X(r.x),.7,Z(r.y),8+r.t*16);if(r.t>.45)putKnife(X(r.x),20+(1.15-r.t)*620,Z(r.y),1,-1.57,1.2)}
  J.forEach((j,i)=>{const o=Pool[i];if(!o)return;drawJello(o,j);spot(shade,a++,X(j.x)+4,.5,Z(j.y)+4,j.r*1.45);
    const h=HT*j.r*(1+j.sq);for(const s of j.stuck){const cx=Math.cos(s.a),cz=Math.sin(s.a);putKnife(X(j.x)+cx*j.r*.95+j.lean*s.h*s.h,h*s.h,Z(j.y)+cz*j.r*.95,Math.atan2(cz,-cx),Math.sin(clock*22+s.a)*j.sq*.6-.12,.8)}
    if(j.ammo>0||j.swing>0){const[fx,fy]=heading(j.yaw),w=j.wind>0?1:0,sx=-fy,sy=fx;putKnife(X(j.x)+sx*j.r*1.25+fx*8,h*(.5+w*.45)+Math.sin(clock*6+j.hop)*1.5,Z(j.y)+sy*j.r*1.25+fy*8,Math.atan2(-fy,fx),w?1.9+Math.sin(clock*50)*.12:.7-j.swing*1.8,j.boss?1.3:.8)}});
  for(let i=J.length;i<Pool.length;i++)Pool[i].g.visible=false;
  for(const p of P){Q.setFromEuler(Eu.set(p.r,p.r*.7,0));M.compose(p0.set(X(p.x),p.h,Z(p.y)),Q,s0.setScalar(p.s*(1-p.t/p.l*.6)));cubes.setMatrixAt(c,M);cubes.setColorAt(c++,tmpC.set(p.c));if(c>=140)break}
  for(const q of D)for(const[u,v,s]of[[0,0,1],[-.8,.4,.45],[.75,-.3,.5],[.3,.8,.5]])if(d<40)spot(goos,d++,X(q.x+u*q.r),.7+d*.01,Z(q.y+v*q.r),q.r*s,q.c);
  flush(knives,nK);flush(spoons,nS);flush(shade,Math.min(a,110));flush(marks,Math.min(b,60));flush(cubes,c);flush(goos,d);
  if(!calm){const f=phase==='between',t=clock*(f?11:3.2);crowd[0].position.y=Math.abs(Math.sin(t))*(f?12:3);crowd[1].position.y=Math.abs(Math.sin(t+1.2))*(f?12:3)}}

/* ---------- your own hands ---------- */
const held=new THREE.Mesh(knifeG,vcol),armM=new THREE.MeshPhongMaterial({transparent:true,opacity:.9,shininess:100}),arm=new THREE.Mesh(ball,armM),arm2=new THREE.Mesh(ball,armM),poke=Array.from({length:4},()=>new THREE.Mesh(knifeG,vcol));
hand.add(held,arm,arm2,...poke);held.rotation.order='YXZ';
function hands(j,asp){
  const w=Math.min(1.5,asp)*.62,bob=calm?0:Math.sin(clock*9)*Math.min(1,Math.hypot(j.vx,j.vy)/200)*.05,s=j.swing,c=clamp(j.ct/.32,0,1),y=-1.02+bob-j.sq*.5,x=w*(1-c*.65)+j.lean*.004;
  armM.color.set(COL[j.col][1]);armM.emissive.set(COL[j.col][2]).multiplyScalar(.4);
  held.visible=j.ammo>0&&c<=0;held.scale.setScalar(asp<1?.023:.03);held.position.set(x-.04-s*.35,y+(asp<1?.42:.5)+s*.25,-2.35-s*.7);held.rotation.set(0,1.95+s*.5,1.05-s*1.5);
  arm.scale.set(asp<1?.19:.25,asp<1?.19:.25,.45);arm.position.set(x-s*.25,y+.06+c*.6+s*.15,-2.2-s*.6);arm2.visible=c>0;arm2.scale.copy(arm.scale);arm2.position.set(-x,y+.06+c*.6,-2.2);
  poke.forEach((m,i)=>{m.visible=i<j.stuck.length;if(!m.visible)return;const k=i%2?1:-1;m.scale.setScalar(asp<1?.017:.024);m.position.set(k*(Math.min(2.4,asp)*1.21+(asp<1?.02:.1)),(asp<1?-.25:-.35)-(i>1?.3:0)+j.sq*.4,-2.1);m.rotation.set(0,k>0?Math.PI*.86:.44,(k>0?-.35:-.35)+Math.sin(clock*20+i)*j.sq*.5)})}

/* ---------- frame ---------- */
const VE=[0,1].map(n=>{const e=$('v'+n),q=s=>e.querySelector(s);return{e,goo:q('.goo'),ouch:q('.ouch'),ring:q('.ring'),st:q('.st'),sig:'',hurt:false}});
function layout(){
  vw=innerWidth||400;vh=innerHeight||700;const duo=mode==='duo',h=duo?vh/2:vh;gl?.setPixelRatio(pr);gl?.setSize(vw,vh,false);
  VE[0].e.style.cssText=`top:${duo?h:0}px;height:${h}px`;VE[1].e.style.cssText=`top:0;height:${h}px;${touch?'rotate:180deg;':''}`;
  const a=vw/h;for(const c of cams){c.aspect=a;c.fov=clamp(2*Math.atan(Math.tan(.58)/a)*180/Math.PI,58,92);c.updateProjectionMatrix()}hcam.aspect=a;hcam.updateProjectionMatrix()}
function look(n){ // place camera n; returns the jello it looks out of, if alive
  const c=cams[n],j=mode==='menu'||phase==='over'?null:local(n);c.rotation.order='YXZ';
  if(!j){const t=calm?.7:clock*.16,s=mode==='menu'?1:.8;c.position.set(Math.sin(t)*330*s,170*s,Math.cos(t)*430*s);c.lookAt(0,mode==='menu'?-10:20,0);return null}
  const p=pads[n],k=calm?0:j.kick,[fx,fz]=heading(p.yaw);
  c.position.set(X(j.x)+fx*4+j.lean*.35,j.r*1.42*(1+j.sq*.55)+(calm?0:Math.sin(clock*10)*Math.min(1,Math.hypot(j.vx,j.vy)/200)*1.1),Z(j.y)+fz*4);
  c.rotation.set(p.pitch+rnd(-k,k)*.05,p.yaw+rnd(-k,k)*.05,-j.lean/j.r*.1+rnd(-k,k)*.05);return j}
const pv=new V;
function overlay(n,j){const v=VE[n];if(!j){v.e.style.visibility='hidden';v.sig='';return}v.e.style.visibility='';
  let soon=9;for(const k of K){if(k.st!=='fly'||k.side===j.side)continue;const dx=j.x-k.x,dy=j.y-k.y,s=Math.hypot(k.vx,k.vy)||1,al=(dx*k.vx+dy*k.vy)/s;if(al<0)continue;if(Math.abs(dx*k.vy-dy*k.vx)/s<reach(k,j)+6)soon=Math.min(soon,Math.max(0,al-reach(k,j)-10)/s)}
  v.ring.style.opacity=soon<.85?1:0;if(soon<.85){v.ring.style.transform=`scale(${(.45+soon*2.6).toFixed(2)})`;v.ring.classList.toggle('now',soon<.27)}
  v.goo.style.transform=`translate(${(-j.lean*.5).toFixed(1)}px,${(j.sq*26).toFixed(1)}px)`;
  const h=j.kick>.75;if(h!==v.hurt){v.hurt=h;v.ouch.classList.toggle('on',h)}
  const s=[j.hp,j.max,j.ammo,j.col].join();if(s!==v.sig){v.sig=s;v.goo.style.background=COL[j.col][1];const a=document.createElement('div'),b=document.createElement('div');for(let i=0;i<j.max;i++){const u=document.createElement('u');if(i>=j.hp)u.className='off';u.style.setProperty('--red',COL[j.col][1]);a.append(u)}for(let i=0;i<j.ammo;i++)b.append(document.createElement('s'));v.st.replaceChildren(a,b)}}
const PE=Array.from({length:8},()=>{const d=document.createElement('div');$('pops').append(d);return{d,t:null}});
function pops(j){const c=cams[0],duo=mode==='duo',h=duo?vh/2:vh,top=duo?vh/2:0,show=mode!=='menu'&&phase!=='over';
  PE.forEach((e,i)=>{const t=show?T[i]:null;if(!t){if(e.t){e.t=null;e.d.style.opacity=0}return}
    if(e.t!==t){e.t=t;e.d.textContent=t.s;e.d.style.color=t.c;e.d.style.fontSize=t.z+'px';e.w=Math.min(vw-16,e.d.offsetWidth)}
    let x=vw/2,y=top+h*.66;if(!j||Math.hypot(t.x-j.x,t.y-j.y)>45){pv.set(X(t.x),72,Z(t.y)).project(c);if(pv.z>1){e.d.style.opacity=0;return}x=(pv.x+1)/2*vw;y=top+(1-pv.y)/2*h}
    e.d.style.transform=`translate(${clamp(x-e.w/2,8,vw-e.w-8).toFixed(1)}px,${clamp(y-t.t*34,top+70,top+h-40).toFixed(1)}px)`;e.d.style.opacity=clamp((1.3-t.t)*3,0,1).toFixed(2)})}
const mc=$('map').getContext('2d');
function map(j){if(!j)return;const f=j.side?-1:1,q=.34,g=mc,at=(x,y)=>[72+(x-W/2)*q*f,98+(y-MID)*q*f];g.clearRect(0,0,144,196);g.fillStyle='#0b1c5ad0';g.fillRect(0,0,144,196);g.fillStyle='#2f66ee';g.fillRect(4,98,136,94);g.fillStyle='#fff';g.fillRect(0,97,144,3);
  for(const k of K){const[x,y]=at(k.x,k.y);if(k.st==='fly'){g.fillStyle=k.side===j.side?'#fff':'#ff5a5a';g.fillRect(x-3,y-6,6,12)}else{g.fillStyle='#ffd83d';g.fillRect(x-3,y-3,6,6)}}
  for(const r of rain){const[x,y]=at(r.x,r.y);g.strokeStyle='#ff5a5a';g.lineWidth=3;g.strokeRect(x-8,y-8,16,16)}
  for(const o of J){const[x,y]=at(o.x,o.y);g.fillStyle=COL[o.col][1];g.beginPath();g.arc(x,y,o===j?9:8,0,TAU);g.fill();if(o===j){const[a,b]=heading(j.yaw);g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.moveTo(x,y);g.lineTo(x+a*f*18,y+b*f*18);g.stroke()}}}
function draw(ms){
  if(!gl)return;vt++;world();const duo=mode==='duo'&&phase!=='over',h=duo?vh/2:vh;gl.setScissorTest(duo);let j0=null;
  for(let n=0;n<(duo?2:1);n++){const j=look(n),c=cams[n];if(!n)j0=j;if(duo&&n&&touch)c.rotateZ(Math.PI);
    if(duo){gl.setViewport(0,n?h:0,vw,h);gl.setScissor(0,n?h:0,vw,h)}else gl.setViewport(0,0,vw,vh);
    const mineI=j?J.indexOf(j):-1;if(mineI>=0&&Pool[mineI])Pool[mineI].g.visible=false;
    gl.autoClear=true;gl.render(scene,c);if(mineI>=0&&Pool[mineI])Pool[mineI].g.visible=true;
    if(j){hands(j,vw/h);hcam.rotation.z=duo&&n&&touch?Math.PI:0;gl.autoClear=false;gl.clearDepth();gl.render(hand,hcam)}
    if(mode!=='menu')overlay(n,j)}
  pops(j0);if(!$('map').hidden&&vt%5===0)map(j0);
  if(ms<120){ema+=(ms-ema)*.05;if(ema>23&&pr>.7){slowFor+=ms;if(slowFor>1200){pr=Math.max(.7,pr*.8);slowFor=0;ema=17;layout()}}else slowFor=0}}
