'use strict';
/* Draws the match in 3D from inside your jello. Knives, bits, crowd and floor markers are instanced, so the
   whole scene is a few dozen draw calls. Resolution, then shadows, drop by themselves if the device can't keep up. */
const cv=$('c'),V=THREE.Vector3,C3=s=>new THREE.Color(s);
/* detail level: 3 everything, 2 no floor mirror, 1 no camera effects, 0 no shadows. Auto starts high and steps down. */
let fastG=false;try{fastG=localStorage.getItem('dk-fast')==='1'}catch(e){}
const saved=(()=>{try{const l=JSON.parse(localStorage.getItem('dk-level')||'null');return l&&l.v===9?l:null}catch(e){return null}})();
/* the full look smooths edges in the final camera pass, so only the light look asks the screen to */
let gl=null;try{gl=new THREE.WebGLRenderer({canvas:cv,antialias:fastG||(saved&&saved.d<2),stencil:false,powerPreference:'high-performance'})}catch(e){}
let detail=3,pr=Math.min(devicePixelRatio||1,1.6),vw=0,vh=0,vt=0,slowFor=0,ema=16;
const touch=matchMedia('(hover:none),(pointer:coarse)').matches;
const scene=new THREE.Scene(),hand=new THREE.Scene(),cams=[0,1].map(()=>new THREE.PerspectiveCamera(75,1,3,2500)),hcam=new THREE.PerspectiveCamera(60,1,.1,50);
if(gl){gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=.95;gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFShadowMap;gl.shadowMap.autoUpdate=false}
const sun=new THREE.DirectionalLight('#fff6ea',1.5);sun.position.set(-190,430,70);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0006;sun.shadow.normalBias=1.2;sun.shadow.radius=3;
Object.assign(sun.shadow.camera,{left:-260,right:260,top:330,bottom:-330,near:50,far:900});scene.add(sun);
{const d=new THREE.DirectionalLight('#fff6ea',1.3);d.position.set(-.5,1,.6);hand.add(d)}
const dim=[scene,hand].map(s=>{const l=new THREE.HemisphereLight('#fff6e6','#6b5a44',2);s.add(l);return l});
const X=x=>x-W/2,Z=y=>y-MID,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Eu=new THREE.Euler(),p0=new V,s0=new V,tmpC=new THREE.Color();

/* You are standing in a real photograph (Poly Haven "Dancing Hall", CC0). room.bin is a small high-range copy
   that lights everything; hall.jpg is the sharp copy you see, wrapped onto a floor and dome so you can walk in it. */
const TL=new THREE.TextureLoader(),HALL=-1.4;let hallShade;
if(gl)fetch('room.bin?v=5').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>{
  const a=new Uint8Array(b),n=a.length/4,o=new Uint16Array(n*4),h=THREE.DataUtils.toHalfFloat;for(let i=0;i<n;i++){const f=a[i*4+3]?2**(a[i*4+3]-128)/255:0;for(let k=0;k<3;k++)o[i*4+k]=h(Math.min(120,a[i*4+k]*f));o[i*4+3]=h(1)}
  const t=new THREE.DataTexture(o,512,256,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
  const g=new THREE.PMREMGenerator(gl),e=g.fromEquirectangular(t).texture;g.dispose();scene.environment=hand.environment=e;for(const l of dim)l.intensity=.12;warm()}).catch(()=>{});
{
  const h=125,g=new THREE.SphereGeometry(1100,128,96);g.scale(1,1,-1);const p=g.attributes.position,y1=-h*1.5;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<0){const f=y<y1?-h/y:1-y*y/(3*y1*y1);p.setXYZ(i,p.getX(i)*f,y*f,p.getZ(i)*f)}}
  const m=new THREE.MeshBasicMaterial({color:'#2a2826',depthWrite:false});m.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor.rgb=min(diffuseColor.rgb/max(1.-diffuseColor.rgb,.04),vec3(14.));\n#endif')};
  const o=new THREE.Mesh(g,m);o.position.y=h+HALL;o.renderOrder=1;o.frustumCulled=false;scene.add(o);
  TL.load('hall.jpg?v=5',t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;m.map=t;m.color.set('#fff');m.needsUpdate=true});
  const f=new THREE.Mesh(new THREE.PlaneGeometry(900,1000).rotateX(-Math.PI/2),new THREE.ShadowMaterial({opacity:.42}));f.position.y=HALL+.2;f.receiveShadow=true;scene.add(f);hallShade=f;
}
const photo=(f,rx,ry,srgb)=>{const t=TL.load(f+'?v=5');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t};

/* ---------- small geometry helpers ---------- */
function paint(geo,color){const g=geo.index?geo.toNonIndexed():geo,n=g.attributes.position.count,c=C3(color),a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
function join(list){const o=new THREE.BufferGeometry();for(const k of['position','normal','color']){const L=list.map(g=>g.attributes[k].array),a=new Float32Array(L.reduce((s,x)=>s+x.length,0));let i=0;for(const x of L){a.set(x,i);i+=x.length}o.setAttribute(k,new THREE.BufferAttribute(a,3))}return o}
const inst=(geo,mat,n,sh)=>{const m=new THREE.InstancedMesh(geo,mat,n);m.frustumCulled=false;m.count=0;m.setColorAt(0,C3('#fff'));m.castShadow=!!sh;scene.add(m);return m};
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const std=o=>new THREE.MeshStandardMaterial(o),flat=geo=>{geo.rotateX(-Math.PI/2);return geo};
const box=(w,h,d,x=0,y=0,z=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);return g};

/* knife: about 45 units long, blade along +x. The blade is ground thin toward its edge. */
const bl=new THREE.Shape();bl.moveTo(-3.5,-4.2);bl.quadraticCurveTo(10,-5.6,17,-2.6);bl.quadraticCurveTo(22,0,25,4.2);bl.lineTo(-3.5,4.5);
const bladeG=(()=>{const g=new THREE.ExtrudeGeometry(bl,{depth:1.5,bevelEnabled:false,curveSegments:14}).toNonIndexed(),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,(p.getZ(i)-.75)*(.04+.96*clamp((p.getY(i)+5)/7,0,1)));g.computeVertexNormals();
  const riv=x=>{const c=new THREE.CylinderGeometry(1,1,4.3,12);c.rotateX(Math.PI/2);c.translate(x,.9,0);return paint(c,'#e6e2d8')};return join([paint(g,'#dfe5ee'),paint(box(2.2,8.2,2.6,-3.4,.2),'#c9ced8'),riv(-8),riv(-13),riv(-18)])})();
const hs=new THREE.Shape();hs.moveTo(-4,-2.2);hs.quadraticCurveTo(-9,-3.4,-13,-2);hs.quadraticCurveTo(-18,-1.4,-20,-3.6);hs.quadraticCurveTo(-23,-3.6,-22.4,.5);hs.quadraticCurveTo(-22,4,-18,3.8);hs.lineTo(-4,3.6);
const handleG=(()=>{const g=new THREE.ExtrudeGeometry(hs,{depth:1.8,bevelEnabled:true,bevelThickness:1.1,bevelSize:.7,bevelSegments:3,curveSegments:8});g.translate(0,0,-.9);return g})();
const steel=std({vertexColors:true,metalness:1,roughness:.2,envMapIntensity:1.55});
steel.onBeforeCompile=q=>{q.vertexShader='varying vec3 vK;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvK=position;');q.fragmentShader='varying vec3 vK;float kh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}\n'+q.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
float ks=kh(floor(vec2(vK.x*9.,vK.y*1.3+vK.x*.4))),kl=smoothstep(.985,1.,kh(floor(vec2(vK.x*.35+vK.y*2.,vK.y*13.))));roughnessFactor+=ks*.09+kl*.25-(vK.y<-3.1&&vK.x>-2.?.12:0.);roughnessFactor=clamp(roughnessFactor,.06,1.);diffuseColor.rgb*=.94+.06*ks;`)};
const grain=k=>{const t=TL.load('wood-color.jpg?v=5');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(.05,.05);t.colorSpace=THREE.SRGBColorSpace;return std({map:t,color:k,roughness:.42})},grip=grain('#fff');
const blades=inst(bladeG,steel,150,true),grips=inst(handleG,grip,150,true);grips.instanceMatrix=blades.instanceMatrix;
const spoonG=(()=>{const b=new THREE.SphereGeometry(1,20,12),p=b.attributes.position;for(let i=0;i<p.count;i++)if(p.getZ(i)>0)p.setZ(i,-p.getZ(i)*.55);b.computeVertexNormals();b.scale(8,5.4,3);b.translate(17,0,1);const h=new THREE.CapsuleGeometry(1.2,28,4,8);h.rotateZ(Math.PI/2);h.scale(1,1.2,.6);h.translate(-5,0,0);return join([paint(b,'#e8ebf0'),paint(h,'#e8ebf0')])})();
const spoons=inst(spoonG,std({vertexColors:true,metalness:1,roughness:.12,envMapIntensity:1.5,side:THREE.DoubleSide}),40,true);

/* soft contact shadows, and the coloured light that shines through jello onto the floor */
const soft=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'#fff');q.addColorStop(.45,'#999');q.addColorStop(1,'#000');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const caustic=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),q=g.createRadialGradient(128,128,10,128,128,126);q.addColorStop(0,'#777');q.addColorStop(.5,'#666');q.addColorStop(.8,'#2a2a2a');q.addColorStop(1,'#000');g.fillStyle=q;g.fillRect(0,0,256,256);g.globalCompositeOperation='lighter';g.filter='blur(3px)';
  for(let i=0;i<9;i++){const a=i*TAU/9;for(const w of[-.13,.13]){g.strokeStyle='#8a8a8a';g.lineWidth=5;g.beginPath();g.moveTo(128+Math.cos(a)*30,128+Math.sin(a)*30);g.quadraticCurveTo(128+Math.cos(a+w)*70,128+Math.sin(a+w)*70,128+Math.cos(a)*112,128+Math.sin(a)*112);g.stroke()}}return new THREE.CanvasTexture(c)})();
const quad=flat(new THREE.PlaneGeometry(2,2));
const shade=inst(quad,new THREE.MeshBasicMaterial({color:'#120a04',alphaMap:soft,transparent:true,opacity:.7,depthWrite:false,fog:false}),110);
const glow=inst(quad,new THREE.MeshBasicMaterial({alphaMap:caustic,transparent:true,opacity:.5,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}),12);
const marks=inst(flat(new THREE.RingGeometry(.84,1,40)),new THREE.MeshBasicMaterial({transparent:true,opacity:.85,depthWrite:false,toneMapped:false,fog:false}),60);
const cubes=inst(new THREE.IcosahedronGeometry(.62,1),jelly({flatShading:true}),140,true);
const goos=inst(new THREE.SphereGeometry(1,24,10),jelly({transparent:true,opacity:.93}),40);

/* ---------- the court: scanned wood laid over the hall floor, with a real mirror image in the varnish ---------- */
const gravy=new THREE.Mesh(flat(new THREE.PlaneGeometry(W,600)),std({color:'#2c1206',roughness:.05,transparent:true,opacity:.86,envMapIntensity:1.2}));gravy.position.y=.5;gravy.receiveShadow=true;scene.add(gravy);
const mir={uT:{value:null},uTM:{value:new THREE.Matrix4},uR:{value:0}};
const varnish=(m,k)=>{m.onBeforeCompile=q=>{Object.assign(q.uniforms,mir);q.vertexShader='uniform mat4 uTM;varying vec4 vM;\n'+q.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\nvM=uTM*modelMatrix*vec4(position,1.);');
  q.fragmentShader='uniform sampler2D uT;uniform float uR;varying vec4 vM;\n'+q.fragmentShader.replace('vec3 totalDiffuse =',`if(uR>.5){vec2 mu=vM.xy/vM.w+(normal.xy-normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz).xy)*.05;float mf=pow(1.-saturate(dot(normal,normalize(vViewPosition))),4.);
vec3 mc=texture2D(uT,mu,1.).rgb*.5+texture2D(uT,mu,2.6).rgb*.5;reflectedLight.indirectSpecular=mc*(.045+.62*mf)*${k};}\nvec3 totalDiffuse =`)};m.customProgramCacheKey=()=>'varnish'+k;return m};
let courtLook=()=>{};const mirrored=[]; // things that must not show up in their own reflection
{
  const g=new THREE.PlaneGeometry(440,640);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,v*3.4,u*4.7)}flat(g);
  const wood=varnish(std({map:photo('wood-color.jpg',1,1,true),normalMap:photo('wood-normal.jpg',1,1),roughnessMap:photo('wood-roughness.jpg',1,1),roughness:.5,normalScale:new THREE.Vector2(.55,.55),envMapIntensity:.95}),'(1.-roughnessFactor*.55)');wood.color.setRGB(2.5,2.1,1.55);const woodLite=std({map:wood.map,roughness:.36,envMapIntensity:.95});woodLite.color.copy(wood.color);
  const f=new THREE.Mesh(g,wood);f.receiveShadow=true;scene.add(f);courtLook=lite=>{f.material=lite?woodLite:wood};
  /* painted lines, scuffed by the same wood grain */
  const line=(geo,c)=>{const m=varnish(std({color:c,roughness:.42,transparent:true,opacity:.93,alphaMap:worn,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,depthWrite:false}),'.8'),o=new THREE.Mesh(geo,m);o.position.y=.12;o.receiveShadow=true;scene.add(o);mirrored.push(o)};
  const worn=new THREE.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=c.height=512;const q=c.getContext('2d');q.fillStyle='#fff';q.fillRect(0,0,512,512);for(let i=0;i<900;i++){q.strokeStyle=`rgba(0,0,0,${rnd(.05,.4)})`;q.lineWidth=rnd(.4,1.6);const x=rnd(0,512),y=rnd(0,512),l=rnd(3,60);q.beginPath();q.moveTo(x,y);q.lineTo(x+rnd(-3,3),y+l);q.stroke()}return c})());worn.wrapS=worn.wrapT=THREE.RepeatWrapping;
  const bar=(w,d,x,z)=>{const q=new THREE.PlaneGeometry(w,d);q.rotateX(-Math.PI/2);q.translate(x,0,z);const u=q.attributes.uv,p=q.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/130,p.getZ(i)/130);return q},merge=L=>{const o=new THREE.BufferGeometry();for(const k of['position','normal','uv']){const A=L.map(q=>q.toNonIndexed().attributes[k]);o.setAttribute(k,new THREE.BufferAttribute(Float32Array.from(A.flatMap(a=>[...a.array])),A[0].itemSize))}return o};
  line(merge([bar(6,600,-200,0),bar(6,600,200,0),bar(406,6,0,-300),bar(406,6,0,300)]),'#efece4');
  const ring=flat(new THREE.RingGeometry(58,63,96)),ru=ring.attributes.uv,rp=ring.attributes.position;for(let i=0;i<ru.count;i++)ru.setXY(i,rp.getX(i)/130,rp.getZ(i)/130);line(merge([bar(394,7,0,0),ring]),'#17409f');
  line(merge([bar(394,3.5,0,-150),bar(394,3.5,0,150)]),'#b3202d');
  const rim=[];for(const q of[-1,1])rim.push(box(6,2.6,652,q*223,-.4,0),box(440,2.6,6,0,-.4,q*323));const t=new THREE.Mesh(join(rim.map(q=>paint(q,'#1b1b1d'))),std({vertexColors:true,roughness:.6}));t.castShadow=t.receiveShadow=true;scene.add(t);mirrored.push(f);
  /* benches */
  const plank=std({map:photo('wood-color.jpg',1.5,.12,true),normalMap:photo('wood-normal.jpg',1.5,.12),roughness:.55});plank.color.setRGB(1.5,1.2,.95);const legs=[];
  for(const q of[-1,1]){const seats=[];for(let row=0;row<2;row++)for(let i=0;i<4;i++){const z=-231+i*154,x=q*(252+row*44),y=24+row*24;for(const k of[-8,8])seats.push(box(14.5,3,146,x+k,y-1.5+HALL,z))
    for(const k of[-58,58])legs.push(box(28,2,3,x,y-4+HALL,z+k),box(2.4,y-4,3,x-11,(y-4)/2+HALL,z+k),box(2.4,y-4,3,x+11,(y-4)/2+HALL,z+k))}
    const o=new THREE.Mesh(merge(seats),plank);o.receiveShadow=true;scene.add(o)}
  const L=new THREE.Mesh(join(legs.map(q=>paint(q,'#2a2b2e'))),std({vertexColors:true,metalness:.85,roughness:.4}));scene.add(L);
}
/* the mirror camera sits below the floor, looking up through it */
const mirRT=new THREE.WebGLRenderTarget(512,512,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),mcam=new THREE.PerspectiveCamera(),mp=new THREE.Plane(),mq=new THREE.Vector4(),mv=new THREE.Vector4();mir.uT.value=mirRT.texture;
function mirror(c){
  c.updateMatrixWorld();const e=c.matrixWorld.elements;mcam.position.set(e[12],-e[13],e[14]);mcam.up.set(e[4],-e[5],e[6]);p0.set(e[12]-e[8],-(e[13]-e[9]),e[14]-e[10]);mcam.lookAt(p0);mcam.updateMatrixWorld();mcam.projectionMatrix.copy(c.projectionMatrix);
  mir.uTM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
  mp.set(s0.set(0,1,0),-.3).applyMatrix4(mcam.matrixWorldInverse);mq.set(mp.normal.x,mp.normal.y,mp.normal.z,mp.constant);const P=mcam.projectionMatrix.elements;mv.set((Math.sign(mq.x)+P[8])/P[0],(Math.sign(mq.y)+P[9])/P[5],-1,(1+P[10])/P[14]);mq.multiplyScalar(2/mq.dot(mv));P[2]=mq.x;P[6]=mq.y;P[10]=mq.z+1;P[14]=mq.w;
  const hide=[...mirrored,shade,glow,marks,gravy],was=hide.map(o=>o.visible),tags=Pool.map(o=>o.tag.visible),brow=Pool.map(o=>o.br.visible);for(const o of hide)o.visible=false;for(const o of Pool){o.tag.visible=false;o.m.visible=o.br.visible=false}
  mir.uR.value=0;gl.setRenderTarget(mirRT);gl.autoClear=true;gl.render(scene,mcam);gl.setRenderTarget(null);hide.forEach((o,i)=>o.visible=was[i]);Pool.forEach((o,i)=>{o.tag.visible=tags[i];o.m.visible=true;o.br.visible=brow[i]});mir.uR.value=1}
/* crowd of dessert cups, bouncing in two groups */
const crowd=[0,1].map(()=>{const g=new THREE.Group();scene.add(g);return g});
{
  const cup=new THREE.LatheGeometry([[0,0],[5,0],[5.4,1],[8,12],[8.4,14],[7.6,14],[7.2,12]].map(p=>new THREE.Vector2(...p)),16),dome=new THREE.SphereGeometry(7.6,16,9,0,TAU,0,Math.PI/2);dome.scale(1,1.15,1);dome.translate(0,13,0);
  const eye=(x,r,z,c)=>{const g=new THREE.SphereGeometry(r,8,6);g.translate(x,18.5,z);return paint(g,c)},eyes=join([eye(-2.8,1.9,5.6,'#fff'),eye(2.8,1.9,5.6,'#fff'),eye(-2.8,1,7,'#0c0808'),eye(2.8,1,7,'#0c0808')]);
  const cs=Object.values(COL).slice(0,6).map(c=>c[1]);
  for(const n of[0,1])for(const s of[-1,1]){const spots=[];for(let row=0;row<2;row++)for(let i=0;i<20;i++)if((i+row)%2===n)spots.push([s*(250+row*44)+rnd(-3,3),22.4+row*24,-290+i*30.5+rnd(-4,4),-s*Math.PI/2+rnd(-.3,.3)]);
    const a=[new THREE.InstancedMesh(cup,std({color:'#f3efe6',roughness:.2}),spots.length),new THREE.InstancedMesh(dome,jelly(),spots.length),new THREE.InstancedMesh(eyes,std({vertexColors:true,roughness:.1}),spots.length)];
    spots.forEach(([x,y,z,r],i)=>{Q.setFromEuler(Eu.set(0,r,0));M.compose(p0.set(x,y,z),Q,s0.setScalar(rnd(1,1.3)));for(const m of a)m.setMatrixAt(i,M);a[1].setColorAt(i,C3(cs[(i*5+n)%6]))});for(const m of a){m.computeBoundingSphere();m.boundingSphere.radius+=20;m.matrixAutoUpdate=false;crowd[n].add(m)}}
}

scene.updateMatrixWorld(true);for(const o of scene.children)if(o.isMesh&&!o.isInstancedMesh){o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false}else if(o.isInstancedMesh){o.matrixAutoUpdate=false}

/* ---------- jellos ---------- */
const HT=1.75,makeMold=(N,K)=>{const pts=new THREE.SplineCurve([[1.0,.0],[1.05,.07],[1.04,.25],[.985,.6],[.93,.92],[.885,1.04],[.79,1.1],[.755,1.17],[.72,1.38],[.655,1.6],[.54,1.72],[.38,1.735],[.24,1.66],[.12,1.58],[.001,1.56]].map(p=>new THREE.Vector2(...p))).getPoints(K);
  const g=new THREE.LatheGeometry(pts,N),p=g.attributes.position,L=pts.length;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=Math.hypot(x,z),a=Math.atan2(z,x),f=Math.pow(Math.abs(Math.cos(a*4.5)),.62)*2-1,k=1+f*(.03+.03*y/HT)*Math.min(1,q*2.2);p.setXYZ(i,x*k,y+(y>1.4?f*.04*Math.min(1,q*2):0),z*k)}
  g.computeVertexNormals();const n=g.attributes.normal;for(let j=0;j<L;j++){const a=j,b=N*L+j;p0.set(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();n.setXYZ(a,p0.x,p0.y,p0.z);n.setXYZ(b,p0.x,p0.y,p0.z)}return g},mold=makeMold(108,34),moldFar=makeMold(54,20);
/* Gelatin. For each pixel, follow the light: bend into the mold, travel to the far wall, the plate or the top,
   bend out again, and pick up the plate, the floor or the room. Colour deepens with the distance travelled. */
const fine3={uB:{value:1},uT:{value:0}};
function gelatin(u){const m=std({transparent:true,opacity:1,roughness:.045,envMapIntensity:1.15});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,fine3);
    s.vertexShader='uniform vec3 uL;uniform float uS;varying vec3 vO,vC,vD;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;float jt=position.y/1.75;transformed.xz*=1.-uS*.55*(.4+jt*.6);transformed.y*=1.+uS;transformed.x+=uL.x*jt*jt+uL.z*sin(jt*6.);transformed.z+=uL.y*jt*jt;vD=transformed;');
    s.fragmentShader='uniform float uB,uT,uF;uniform vec3 uMc,uMr;uniform vec2 uMs;varying vec3 vO,vC,vD;\n'+s.fragmentShader.replace('void main() {',`void main() {
/* the open mouth is a real hole */
vec3 mh=vD-uMc;vec2 me=vec2(dot(mh,uMr),mh.y)/uMs;if(dot(me,me)<1.&&dot(mh,vec3(-uMr.z,0.,uMr.x))>-.6)discard;`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
vec3 rq=vO*vec3(6.,5.,6.);normal=normalize(normal+(viewMatrix*vec4(sin(rq.y*1.7+rq.x)+.5*sin(rq.z*3.1),sin(rq.x*1.3+rq.z*1.9),sin(rq.z*1.5-rq.y)+.5*sin(rq.x*2.7),0.)).xyz*.013);
if(uB>.5&&vViewPosition.z<210.){for(int k=0;k<2;k++){float ks=k==0?9.:19.;vec2 dp=vec2(atan(vO.z,vO.x)*1.2,vO.y*1.1-uT*(k==0?.006:.0))*ks,dc=floor(dp);vec2 dh=fract(sin(vec2(dot(dc,vec2(127.1,311.7)),dot(dc,vec2(269.5,183.3))))*43758.5);
if(dh.x>(k==0?.72:.6)){vec2 dq=dp-dc-(.3+.4*dh.yx);float dr=.12+.16*dh.y,dl=length(dq);if(dl<dr){vec3 tx=normalize(vec3(-vO.z,0.,vO.x));normal=normalize(normal+(viewMatrix*vec4(tx*dq.x+vec3(0.,1.,0.)*dq.y,0.)).xyz/dr*.85*smoothstep(dr,dr*.55,dl));}}}}`)
    .replace('#include <opaque_fragment>',`vec3 body=diffuse*.5;float gf=1.-saturate(dot(normal,normalize(vViewPosition)));
#ifdef ENVMAP_TYPE_CUBE_UV
vec3 jn=inverseTransformDirection(normal,viewMatrix),jv=normalize(vO-vC),jd=refract(jv,jn,.74),jo=vO*vec3(.985,1.,.985);
vec3 E=textureCubeUV(envMap,vec3(0.,1.,0.),1.).rgb*1.25,plate=vec3(.86,.84,.8),ab=-log(max(diffuse,vec3(.012)));
float ra=1.-.22*jo.y,A=dot(jd.xz,jd.xz)-.0484*jd.y*jd.y,B=dot(jo.xz,jd.xz)+.22*jd.y*ra,C=dot(jo.xz,jo.xz)-ra*ra,t=A>.0001?(-B+sqrt(max(B*B-A*C,0.)))/A:3.;
t=clamp(t,.02,2.6);float tb=jd.y<-.001?-jo.y/jd.y:9.,tt=jd.y>.001?(1.62-jo.y)/jd.y:9.;vec3 seen;
if(tb<t){t=tb;vec2 q=(jo+jd*t).xz;seen=plate*E*mix(diffuse,vec3(1.),.22)*(.42+.55*smoothstep(.2,1.05,length(q)));}
else{vec3 nb;vec3 q;if(tt<t){t=max(tt,.02);q=jo+jd*t;nb=normalize(vec3(sin(q.x*9.)*.12,1.,sin(q.z*9.)*.12));}
 else{q=jo+jd*t;float an=atan(q.z,q.x);an-=.42*sin(an*9.);nb=normalize(vec3(cos(an),.22,sin(an)));}
 vec3 ot=refract(jd,-nb,1.36);bool tir=dot(ot,ot)<.01;if(tir)ot=reflect(jd,-nb);
 if(ot.y<-.03){vec2 f=q.xz+ot.xz*(q.y/-ot.y);float l=length(f);seen=E*(l<1.42?plate*(tir?mix(diffuse,vec3(1.),.35):vec3(.95)):vec3(.34,.17,.06))*(l<1.42?1.:.75);if(tir)t+=min(q.y/-ot.y,1.5);}
 else seen=min(textureCubeUV(envMap,ot,.06).rgb,vec3(5.));}
/* fruit hanging inside */
float fr=9.;vec3 fn=vec3(0.),fc=vec3(0.);for(int i=0;i<4;i++){float fi=float(i);vec3 fp=vec3(cos(fi*2.1+.6)*.5,.3+fi*.29,sin(fi*2.1+.6)*.5);float rr=.17-.012*fi;vec3 oc=jo-fp;float b=dot(oc,jd),c=dot(oc,oc)-rr*rr,h=b*b-c;if(h>0.){float th=-b-sqrt(h);if(th>0.&&th<min(fr,t)){fr=th;fn=(jo+jd*th-fp)/rr;fc=mix(mix(vec3(.32,.012,.02),vec3(.5,.3,.04),step(1.5,mod(fi,3.))),diffuse,.3);}}}
if(fr<8.){t=fr;float sp=pow(max(dot(reflect(jd,fn),normalize(vec3(-.4,1.,.2))),0.),40.);seen=fc*E*(.35+.75*max(fn.y,0.))+E*sp*.6;}
/* a few trapped air bubbles */
float bub=0.;if(uB>.5&&vViewPosition.z<260.)for(int i=0;i<2;i++){vec3 bp=(jo+jd*t*(.22+.3*float(i)))*6.5,c=floor(bp),h=fract(sin(vec3(dot(c,vec3(12.9,78.2,37.7)),dot(c,vec3(39.3,11.1,83.1)),dot(c,vec3(73.1,52.2,9.1))))*4375.5);if(h.x>.86){vec3 w=bp-c-(.3+.4*h);float d=length(w-jd*dot(w,jd)),br=.07+.1*h.y;bub+=smoothstep(br,br*.75,d)*(.25+1.1*smoothstep(br*.45,br*.95,d));}}
vec3 T=exp(-ab*(t*.85+.22));body=seen*T+diffuse*E*(1.-exp(-t*.55))*.3+bub*E*mix(diffuse,vec3(1.),.35)*exp(-ab*t*.25)*.4;
#endif
outgoingLight=totalSpecular+body*(1.-.8*pow(gf,5.))+totalDiffuse*.1+uF*vec3(1.1);diffuseColor.a*=mix(.93,1.,gf);
#include <opaque_fragment>`)};m.customProgramCacheKey=()=>'gel3';return m}
/* the same idea in miniature for small or far-away jello: the crowd, splats, bits, and your hand */
function jelly(o){const m=std({roughness:.05,envMapIntensity:1.2,...o});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`vec3 dc=diffuseColor.rgb;float gf=1.-saturate(dot(normal,normalize(vViewPosition)));vec3 body=dc*.5;
#ifdef ENVMAP_TYPE_CUBE_UV
vec3 rd=refract(-normalize(vViewPosition),normal,.74);rd=inverseTransformDirection(rd,viewMatrix);float th=1.-gf;vec3 ab=-log(max(dc,vec3(.012)));
vec3 E=textureCubeUV(envMap,vec3(0.,1.,0.),1.).rgb;rd.y=abs(rd.y)*.7+.1;body=min(textureCubeUV(envMap,rd,.12).rgb*.55+E*.6,vec3(3.))*exp(-ab*(.62+.8*th))+dc*E*.24;
#endif
outgoingLight=totalSpecular+body+totalDiffuse*.12;
#include <opaque_fragment>`)};m.customProgramCacheKey=()=>'jelly3';return m}
const ball=new THREE.SphereGeometry(1,28,18),ballFar=new THREE.SphereGeometry(1,14,10),brows=(()=>{const L=[-1,1].map(s=>{const g=new THREE.PlaneGeometry(.62,.26,10,1),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setY(i,p.getY(i)-x*x*.5);p.setZ(i,-x*x*.45);if(s<0)u.setX(i,1-u.getX(i))}g.rotateZ(s*.4);g.translate(s*.35,.37,.16);return g.toNonIndexed()}),o=new THREE.BufferGeometry();for(const k of['position','normal','uv'])o.setAttribute(k,new THREE.BufferAttribute(Float32Array.from(L.flatMap(g=>[...g.attributes[k].array])),k==='uv'?2:3));return o})();
const hair=canvas(256,108,g=>{for(let i=0;i<520;i++){const x=rnd(10,246),e=Math.sin((x-6)/250*Math.PI),y=rnd(54-26*e,58+30*e),l=rnd(16,34);g.strokeStyle=`rgba(${rnd(22,62)|0},${rnd(12,36)|0},${rnd(6,20)|0},.95)`;g.lineWidth=rnd(.8,2);g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+l*.5,y-l*.45,x+l,y-l*.25);g.stroke()}});
const iris=canvas(2048,1024,g=>{const X0=512,Y0=512;g.fillStyle='#efe6da';g.fillRect(0,0,2048,1024);let q=g.createRadialGradient(X0,Y0,150,X0,Y0,520);q.addColorStop(0,'#f7f2ea');q.addColorStop(.45,'#f0e2d6');q.addColorStop(.75,'#dba79a');q.addColorStop(1,'#a9554c');g.fillStyle=q;g.fillRect(0,0,1100,1024);
  for(let i=0;i<120;i++){g.strokeStyle=`rgba(176,28,30,${rnd(.1,.42)})`;let a=R()*TAU,d=rnd(330,470),w=rnd(1,3.4);while(d>rnd(190,250)){g.lineWidth=w;g.beginPath();g.moveTo(X0+Math.cos(a)*d,Y0+Math.sin(a)*d);d-=rnd(10,26);a+=rnd(-.05,.05);g.lineTo(X0+Math.cos(a)*d,Y0+Math.sin(a)*d);g.stroke();w*=.93}}
  q=g.createRadialGradient(X0,Y0,70,X0,Y0,192);q.addColorStop(0,'#b9803a');q.addColorStop(.3,'#8c5a26');q.addColorStop(.72,'#5a3413');q.addColorStop(.9,'#1d0f07');q.addColorStop(1,'rgba(40,24,16,0)');g.fillStyle=q;g.beginPath();g.arc(X0,Y0,192,0,TAU);g.fill();
  for(let i=0;i<620;i++){const a=R()*TAU,b=a+rnd(-.05,.05),u=rnd(74,110),v=rnd(120,172);g.strokeStyle=R()<.55?`rgba(240,190,110,${rnd(.12,.5)})`:`rgba(38,18,6,${rnd(.15,.5)})`;g.lineWidth=rnd(.7,2.4);g.beginPath();g.moveTo(X0+Math.cos(a)*u,Y0+Math.sin(a)*u);g.lineTo(X0+Math.cos(b)*v,Y0+Math.sin(b)*v);g.stroke()}
  q=g.createRadialGradient(X0,Y0,70,X0,Y0,88);q.addColorStop(0,'#030202');q.addColorStop(1,'rgba(3,2,2,0)');g.fillStyle=q;g.beginPath();g.arc(X0,Y0,88,0,TAU);g.fill()});
/* a real mouth: gums, teeth, tongue. upper and lower halves are separate so it can open */
const gumG=(up)=>{const L=[],n=up?8:8;for(let i=0;i<n;i++){const a=(i-(n-1)/2)*(up?.2:.18),w=[.062,.05,.052,.045][Math.floor(Math.abs(i-(n-1)/2))],h=[.125,.108,.128,.095][Math.floor(Math.abs(i-(n-1)/2))]*(up?1:.82),g=new THREE.SphereGeometry(1,12,10),q=g.attributes.position;
    for(let k=0;k<q.count;k++){let x=q.getX(k),y=q.getY(k),z=q.getZ(k);const f=v=>Math.sign(v)*Math.pow(Math.abs(v),.55);q.setXYZ(k,f(x)*(1-.12*(up?y:-y)),f(y),f(z)*.75)}
    g.scale(w*.98,h/1.6,.045);g.computeVertexNormals();g.rotateZ(rnd(-.05,.05));g.rotateY(a*.9);g.translate(Math.sin(a)*.33,(up?1:-1)*(h/2-.012)+rnd(-.006,.006),Math.cos(a)*.33-.33);L.push(paint(g,['#e9dcbc','#e2d3ae','#eee3c8','#dccb9f'][(i*3)%4]));
    const m=new THREE.SphereGeometry(1,12,8);m.scale(w*1.18,.062,.06);m.rotateY(a*.9);m.translate(Math.sin(a)*.33,(up?1:-1)*(h+.012),Math.cos(a)*.33-.345);L.push(paint(m,'#b8434c'))}
  if(!up){const t=new THREE.SphereGeometry(1,18,12);t.scale(.17,.05,.2);t.translate(0,.0,-.13);L.push(paint(t,'#c4525b'))}return join(L)};
const upG=gumG(true),lowG=gumG(false),mTeeth=std({vertexColors:true,roughness:.16,envMapIntensity:1.1}),lipG=(()=>{const g=new THREE.TorusGeometry(1,.2,16,56),q=g.attributes.position;for(let i=0;i<q.count;i++){const a=Math.atan2(q.getY(i),q.getX(i));q.setY(i,q.getY(i)-(a>0?Math.exp(-(q.getX(i)**2)*14)*.13:0));q.setZ(i,q.getZ(i)*(.9)-q.getX(i)**2*.16)}g.computeVertexNormals();return g})();
/* wet eyelids; both eyes share one hinge, so one mesh does both */
const lidG=(up)=>{const L=[-1,1].map(s=>{const g=new THREE.SphereGeometry(.312,28,12,0,TAU,0,Math.PI*.5);const q=g.attributes.position;for(let i=0;i<q.count;i++)if(q.getY(i)<.03){const k=1.055;q.setXYZ(i,q.getX(i)*k,q.getY(i),q.getZ(i)*k)}g.computeVertexNormals();if(!up)g.rotateX(Math.PI);g.translate(s*.33,0,0);return paint(g,'#fff')});return join(L)},lidU=lidG(true),lidL=lidG(false);
const pupil={value:1},mCave=std({color:'#3a0608',roughness:.2,side:THREE.BackSide,envMapIntensity:.25});
const mEye=std({map:iris,roughness:.045,envMapIntensity:1.1}),mDark=std({color:'#1d0504',roughness:.12}),mHair=std({map:hair,alphaTest:.35,side:THREE.DoubleSide,roughness:.6}),plateG=new THREE.LatheGeometry([[0,.05],[.95,.05],[1.12,.09],[1.42,.2],[1.45,.19],[1.42,.15],[1.1,.02],[.9,0],[0,0]].map(p=>new THREE.Vector2(...p)),56),plateM=std({color:'#f3efe7',roughness:.1,side:THREE.DoubleSide}),olive=new THREE.SphereGeometry(.13,14,10),oliveM=std({color:'#59661a',roughness:.25});
mEye.onBeforeCompile=q=>{q.uniforms.uP=pupil;q.fragmentShader='uniform float uP;\n'+q.fragmentShader.replace('#include <map_fragment>',`vec2 ed=(vMapUv-vec2(.25,.5))*vec2(2.,1.);float er=length(ed);vec2 eu=vMapUv;if(er<.185){float pe=.084*uP,nr=er<pe?er/pe*.084:.084+(er-pe)/(.185-pe)*.101;eu=vec2(.25,.5)+ed/max(er,.0001)*nr*vec2(.5,1.);}
diffuseColor*=texture2D(map,eu);diffuseColor.rgb*=1.-.35*smoothstep(.2,.42,er);`)};
const Pool=Array.from({length:9},()=>{
  const g=new THREE.Group(),u={uL:{value:new THREE.Vector3},uS:{value:0},uF:{value:0},uMc:{value:new THREE.Vector3},uMr:{value:new THREE.Vector3(1,0,0)},uMs:{value:new THREE.Vector2(.01,.01)}},mat=gelatin(u);
  const b=new THREE.Mesh(mold,mat),pl=new THREE.Mesh(plateG,plateM),face=new THREE.Group(),eye=[-1,1].map(s=>{const e=new THREE.Mesh(ball,mEye);e.position.x=s*.33;e.scale.setScalar(.29);face.add(e);return e}),m=new THREE.Group(),lidM=jelly(),cav=new THREE.Mesh(ball,mCave),tu=new THREE.Mesh(upG,mTeeth),tl=new THREE.Mesh(lowG,mTeeth),lip=new THREE.Mesh(lipG,lidM),lu=new THREE.Mesh(lidU,lidM),ll=new THREE.Mesh(lidL,lidM),br=new THREE.Mesh(brows,mHair),ol=new THREE.Group();
  cav.position.z=-.06;m.add(cav,tu,tl,lip);m.position.set(0,-.47,.2);m.rotation.x=.02;face.add(m,br,lu,ll);b.castShadow=pl.receiveShadow=true;for(let i=0;i<9;i++){const o=new THREE.Mesh(olive,oliveM),a=i*2.4;o.position.set(Math.cos(a)*.8,.3+i*.13,Math.sin(a)*.8);ol.add(o)}
  const c=document.createElement('canvas');c.width=256;c.height=80;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;
  const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false,toneMapped:false}));
  const ringM=new THREE.Mesh(new THREE.TorusGeometry(1.35,.05,8,40),new THREE.MeshBasicMaterial({color:'#ffd83d',toneMapped:false}));ringM.position.y=.9;
  b.position.y=.09;g.add(pl,b,face,ol,tag,ringM);g.visible=false;scene.add(g);return{g,u,mat,b,lod:0,lidM,cav,tu,tl,lip,lu,ll,open:.3,bl:0,nb:rnd(1,4),gx:0,gy:0,ex:0,ey:0,face,eye,m,br,ol,tag,ringM,c,t,sig:'',id:0}});
function label(o,j){const s=j.name+j.hp+'/'+j.max;if(s===o.sig)return;o.sig=s;const g=o.c.getContext('2d'),n=Math.ceil(j.max),q=Math.min(30,230/n);g.clearRect(0,0,256,80);
  g.font='700 30px Rubik,system-ui,sans-serif';g.textAlign='center';g.lineWidth=7;g.lineJoin='round';g.strokeStyle='#122a78';g.fillStyle='#fff';g.strokeText(j.name,128,32,245);g.fillText(j.name,128,32,245);
  for(let i=0;i<n;i++){const x=128+(i-n/2)*q;g.fillStyle='#122a78';g.fillRect(x,48,q,22);g.fillStyle=i<j.hp?'#fff':'#3a55a8';g.fillRect(x+3,51,q-6,16)}o.t.needsUpdate=true}
function drawJello(o,j){
  const r=j.r,L=j.lean/r,h=HT*(1+j.sq);o.g.visible=true;o.g.position.set(X(j.x),0,Z(j.y));o.g.scale.setScalar(r);
  if(o.id!==j.id){o.id=j.id;const c=COL[j.col];o.mat.color.set(c[1]);o.lidM.color.set(c[1]).lerp(tmpC.set(c[2]),.35);o.sig=''}
  o.mat.opacity=j.inv>0&&j.human&&(clock*14|0)%2?.55:1;o.u.uL.value.set(L,clamp(-j.vy*.0011,-.25,.25),calm?0:Math.sin(clock*17+j.id)*Math.min(.06,Math.abs(j.sq)*.3+Math.abs(j.lv)*.0002));o.u.uF.value=j.flash>.02?j.flash*j.flash:0;j.flash=(j.flash||0)*.8;o.u.uS.value=j.sq+(calm?0:Math.sin(clock*1.7+j.id)*.016);
  const[fx,fz]=heading(j.yaw),near=K.some(k=>k.st==='fly'&&k.side!==j.side&&Math.abs(k.x-j.x)+Math.abs(k.y-j.y)<190);
  /* eyes track the camera with small nervous jumps, and blink */
  if(clock>o.nb){o.bl=1;o.nb=clock+(R()<.2?.25:rnd(1.6,5))}o.bl=Math.max(0,o.bl-.11);if(clock>(o.ns||0)||clock<(o.ns||0)-9){o.ns=clock+rnd(.25,1.6);o.gx=rnd(-.05,.05);o.gy=rnd(-.035,.035)}if(clock<o.nb-9)o.nb=clock+2;
  const c0=cams[0].position,dx=c0.x-X(j.x),dz=c0.z-Z(j.y),dw=Math.hypot(dx,dz)||1,ax=clamp(turnTo(j.yaw,Math.atan2(-dx,-dz)),-.6,.6),ay=clamp(-(c0.y-h*.62*r)/dw,-.45,.45);
  o.ex+=(ax+o.gx-o.ex)*.45;o.ey+=(ay+o.gy+.16-o.ey)*.45;for(const e of o.eye)e.rotation.set(o.ey,o.ex+clamp(j.lv*-.0009,-.35,.35)-e.position.x*Math.min(.5,24/dw),0);
  const far=dw>(detail>1?250:150)?1:0;if(far!==o.lod){o.lod=far;o.b.geometry=far?moldFar:mold;for(const e of o.eye)e.geometry=far?ballFar:ball}
  const wide=near?.95:j.wind>0?.42:.66,shut=Math.max(j.kick>.3?1:0,Math.sin(o.bl*Math.PI));o.lu.rotation.x=-(1.12*wide)*(1-shut)+shut*.24+o.ey*.35*(1-shut);o.ll.rotation.x=(.62*wide+.12)*(1-shut)-shut*.02;
  const op=near?1:j.wind>0?.72:.2+.1*Math.sin(clock*1.7+j.id);o.open+=(op-o.open)*.3;const q0=o.open,mw=near?.23:j.wind>0?.31:.29;const mh=.06+q0*.185;o.cav.scale.set(mw*1.02,mh*1.12,.42);o.lip.scale.set(mw,mh,.3);o.tu.position.set(0,mh*.62-.1,-.1);o.tl.position.set(0,-mh*.74+.075,-.12);o.tu.scale.setScalar(mw/.31);o.tl.scale.setScalar(mw/.33);o.mw=mw;o.mh=mh;
  o.face.position.set(fx*.76+L*.4,h*.62,fz*.76);o.face.rotation.set(-.16,j.yaw+Math.PI,0,'YXZ');
  p0.set(0,-.47,.2).applyEuler(o.face.rotation).add(o.face.position);o.u.uMc.value.set(p0.x,p0.y-.09,p0.z);o.u.uMr.value.set(Math.cos(o.face.rotation.y),0,-Math.sin(o.face.rotation.y));o.u.uMs.value.set(o.mw*.97,o.mh*.86);
  o.br.visible=j.wind>0||!!j.boss||j.col==='aspic';o.ol.visible=j.col==='aspic';o.ringM.visible=j.ct>0;o.ringM.rotation.set(Math.PI/2,0,0);
  label(o,j);o.tag.visible=mode!=='menu';o.tag.position.set(0,2.35,0);o.tag.scale.set(2.5,.78,1)}

/* ---------- per-frame instances ---------- */
let nK=0,nS=0;const GRIP=new THREE.Color(1.1,.8,.62),FOE=new THREE.Color(5,.22,.2);
function putKnife(x,h,z,ry,rz,s,spoon,tint,roll=0){const m=spoon?spoons:blades,i=spoon?nS++:nK++;if(i>=m.instanceMatrix.count)return;Q.setFromEuler(Eu.set(roll,ry,rz,'YXZ'));M.compose(p0.set(x,h,z),Q,s0.setScalar(s));m.setMatrixAt(i,M);if(!spoon)grips.setColorAt(i,tint?FOE:GRIP)}
function spot(m,i,x,h,z,s,col){M.makeScale(s,1,s).setPosition(x,h,z);m.setMatrixAt(i,M);if(col)m.setColorAt(i,tmpC.set(col))}
const flush=(m,n)=>{n=m.count=Math.min(n,m.instanceMatrix.count);m.visible=n>0;if(!n)return;m.instanceMatrix.updateRange.count=n*16;m.instanceMatrix.needsUpdate=true;if(m.instanceColor){m.instanceColor.updateRange.count=n*3;m.instanceColor.needsUpdate=true}};
function world(){
  nK=nS=0;let a=0,b=0,c=0,d=0,e=0;const me=mode==='duo'?null:you();gravy.visible=!!mod.slip;
  for(const k of K){const x=X(k.x),z=Z(k.y);
    if(k.st==='fly'){spot(shade,a++,x,.6,z,17*k.z);putKnife(x,27,z,Math.atan2(-k.vy,k.vx),-(k.t*15),1.15*k.z,k.spoon,me&&k.side!==me.side?1:0,k.id%2?.6:-.6)}
    else{const q=Math.abs(k.id)*1.7;spot(shade,a++,x,.6,z,9*k.z);putKnife(x,17*k.z,z,q,-1.75+Math.sin(q)*.2,.95*k.z);if(mode!=='menu'&&(!me||sideOf(k.y)===me.side))spot(marks,b++,x,.9,z,17+Math.sin(clock*5+q)*2,'#ffd83d')}}
  for(const r of rain){spot(marks,b++,X(r.x),1,Z(r.y),44-r.t*18,r.t>.6?'#ff2f56':'#ffffff');spot(shade,a++,X(r.x),.7,Z(r.y),8+r.t*16);if(r.t>.45)putKnife(X(r.x),20+(1.15-r.t)*620,Z(r.y),1,-1.57,1.2)}
  J.forEach((j,i)=>{const o=Pool[i];if(!o)return;drawJello(o,j);spot(shade,a++,X(j.x),.6,Z(j.y),j.r*1.9);spot(glow,e++,X(j.x)+j.r*.85,.8,Z(j.y)-j.r*.3,j.r*2.1,COL[j.col][1]);
    const h=HT*j.r*(1+j.sq);for(const s of j.stuck){const cx=Math.cos(s.a),cz=Math.sin(s.a);putKnife(X(j.x)+cx*j.r*.95+j.lean*s.h*s.h,h*s.h,Z(j.y)+cz*j.r*.95,Math.atan2(cz,-cx),Math.sin(clock*22+s.a)*j.sq*.6-.12,.8)}
    if(j.ammo>0||j.swing>0){const[fx,fy]=heading(j.yaw),w=j.wind>0?1:0,sx=-fy,sy=fx;putKnife(X(j.x)+sx*j.r*1.25+fx*8,h*(.5+w*.45)+Math.sin(clock*6+j.hop)*1.5,Z(j.y)+sy*j.r*1.25+fy*8,Math.atan2(-fy,fx),w?1.9+Math.sin(clock*50)*.12:.7-j.swing*1.8,j.boss?1.3:.8)}});
  for(let i=J.length;i<Pool.length;i++)Pool[i].g.visible=false;
  for(const p of P){if(me&&Math.hypot(p.x-me.x,p.y-me.y)<46)continue;Q.setFromEuler(Eu.set(p.r,p.r*.7,0));M.compose(p0.set(X(p.x),p.h,Z(p.y)),Q,s0.setScalar(p.s*(1-p.t/p.l*.6)));cubes.setMatrixAt(c,M);cubes.setColorAt(c++,tmpC.set(p.c));if(c>=140)break}
  for(const q of D)for(const[u,v,s]of[[0,0,1],[-.8,.4,.45],[.75,-.3,.5],[.3,.8,.5]])if(d<40){const z=q.r*s;M.makeScale(z,z*.09,z*.92).setPosition(X(q.x+u*q.r),.5,Z(q.y+v*q.r));goos.setMatrixAt(d,M);goos.setColorAt(d++,tmpC.set(q.c))}
  flush(blades,nK);flush(grips,nK);flush(glow,e);flush(spoons,nS);flush(shade,Math.min(a,110));flush(marks,Math.min(b,60));flush(cubes,c);flush(goos,d);
  if(!calm){const f=phase==='between',t=clock*(f?11:3.2);crowd[0].position.y=Math.abs(Math.sin(t))*(f?12:3);crowd[1].position.y=Math.abs(Math.sin(t+1.2))*(f?12:3)}}

/* ---------- your own hands ---------- */
const tool=()=>{const g=new THREE.Group();g.add(new THREE.Mesh(bladeG,steel),new THREE.Mesh(handleG,gripM));return g},gripM=grain('#fff');gripM.color.copy(GRIP);
const armM=jelly({transparent:true,opacity:.95}),held=tool(),arm=new THREE.Mesh(ball,armM),arm2=new THREE.Mesh(ball,armM),poke=Array.from({length:4},tool);
hand.add(held,arm,arm2,...poke);held.rotation.order='YXZ';
function hands(j,asp){
  const w=Math.min(1.5,asp)*.62,bob=calm?0:Math.sin(clock*9)*Math.min(1,Math.hypot(j.vx,j.vy)/200)*.05,s=j.swing,c=clamp(j.ct/.32,0,1),y=-1.02+bob-j.sq*.5,x=w*(1-c*.65)+j.lean*.004;
  armM.color.set(COL[j.col][1]);
  held.visible=j.ammo>0&&c<=0;held.scale.setScalar(asp<1?.023:.03);held.position.set(x-.04-s*.35,y+(asp<1?.42:.5)+s*.25,-2.35-s*.7);held.rotation.set(0,1.95+s*.5,1.05-s*1.5);
  arm.scale.set(asp<1?.19:.25,asp<1?.19:.25,.45);arm.position.set(x-s*.25,y+.06+c*.6+s*.15,-2.2-s*.6);arm2.visible=c>0;arm2.scale.copy(arm.scale);arm2.position.set(-x,y+.06+c*.6,-2.2);
  poke.forEach((m,i)=>{m.visible=i<j.stuck.length;if(!m.visible)return;const k=i%2?1:-1;m.scale.setScalar(asp<1?.017:.024);m.position.set(k*(Math.min(2.4,asp)*1.21+(asp<1?.02:.1)),(asp<1?-.25:-.35)-(i>1?.3:0)+j.sq*.4,-2.1);m.rotation.set(0,k>0?Math.PI*.86:.44,(k>0?-.35:-.35)+Math.sin(clock*20+i)*j.sq*.5)})}

/* ---------- frame ---------- */
const VE=[0,1].map(n=>{const e=$('v'+n),q=s=>e.querySelector(s);return{e,goo:q('.goo'),ouch:q('.ouch'),ring:q('.ring'),st:q('.st'),hm:q('.hm'),dir:q('.dir'),sig:'',hurt:false}});
function layout(){
  vw=cv.clientWidth||innerWidth||400;vh=cv.clientHeight||innerHeight||700;const duo=mode==='duo',h=duo?vh/2:vh;gl?.setPixelRatio(pr);gl?.setSize(vw,vh,false);if(gl&&detail>1){const w=Math.round(vw*pr),h=Math.round(vh*pr);film.setSize(w,h);b1.setSize(w>>2,h>>2);b2.setSize(w>>2,h>>2);mirRT.setSize(Math.max(64,w*.4|0),Math.max(64,h*.4|0))}
  VE[0].e.style.cssText=`top:${duo?h:0}px;height:${h}px`;VE[1].e.style.cssText=`top:0;height:${h}px;${touch?'rotate:180deg;':''}`;
  const a=vw/h;for(const c of cams){c.aspect=a;c.fov=clamp(2*Math.atan(Math.tan(.58)/a)*180/Math.PI,58,92);c.updateProjectionMatrix()}hcam.aspect=a;hcam.updateProjectionMatrix()}
function look(n){ // place camera n; returns the jello it looks out of, if alive
  const c=cams[n],j=mode==='menu'||phase==='over'?null:local(n);c.rotation.order='YXZ';
  if(!j){const t=calm?.7:clock*.16,s=mode==='menu'?1:.8;c.position.set(Math.sin(t)*200*s,128,Math.cos(t)*285*s);c.lookAt(0,mode==='menu'?0:20,0);return null}
  const p=pads[n],k=calm?0:j.kick,[fx,fz]=heading(p.yaw);
  c.position.set(X(j.x)+fx*4+j.lean*.35,j.r*1.42*(1+j.sq*.55)+(calm?0:Math.sin(clock*10)*Math.min(1,Math.hypot(j.vx,j.vy)/200)*1.1),Z(j.y)+fz*4);
  c.rotation.set(p.pitch+rnd(-k,k)*.05,p.yaw+rnd(-k,k)*.05,-j.lean/j.r*.1+rnd(-k,k)*.05);return j}
const pv=new V;
function overlay(n,j){const v=VE[n];if(!j){v.e.style.visibility='hidden';v.sig='';return}v.e.style.visibility='';
  let soon=9;for(const k of K){if(k.st!=='fly'||k.side===j.side)continue;const dx=j.x-k.x,dy=j.y-k.y,s=Math.hypot(k.vx,k.vy)||1,al=(dx*k.vx+dy*k.vy)/s;if(al<0)continue;if(Math.abs(dx*k.vy-dy*k.vx)/s<reach(k,j)+6)soon=Math.min(soon,Math.max(0,al-reach(k,j)-10)/s)}
  const on=soon<.85;if(on!==v.on){v.on=on;v.ring.style.opacity=on?1:0}if(on){v.ring.style.transform=`scale(${(.45+soon*2.6).toFixed(2)})`;v.ring.classList.toggle('now',soon<.27)}
  const gx=Math.round(-j.lean*.5),gy=Math.round(j.sq*26);if(gx!==v.gx||gy!==v.gy){v.gx=gx;v.gy=gy;v.goo.style.transform=`translate(${gx}px,${gy}px)`}
  const h=j.kick>.75;if(h!==v.hurt){v.hurt=h;v.ouch.classList.toggle('on',h)}
  const s=[j.hp,j.max,j.ammo,j.col].join();if(s!==v.sig){v.sig=s;v.goo.style.background=COL[j.col][1];const a=document.createElement('div'),b=document.createElement('div');for(let i=0;i<j.max;i++){const u=document.createElement('u');if(i>=j.hp)u.className='off';u.style.setProperty('--red',COL[j.col][1]);a.append(u)}for(let i=0;i<j.ammo;i++)b.append(document.createElement('s'));v.st.replaceChildren(a,b)}}
/* hit markers: a cross snaps onto the crosshair when your knife lands, red and bigger for a knockout */
function hitMark(n,ko){const v=VE[n];ko?sfx.ko():sfx.tick();buzz(ko?[25,30,45]:18);v.hm.classList.toggle('ko',ko);v.hm.getAnimations().forEach(a=>a.cancel());
  v.hm.animate([{opacity:1,transform:`scale(${ko?1.9:1.5})`},{opacity:1,transform:'scale(1)',offset:.25},{opacity:1,transform:'scale(1)',offset:.6},{opacity:0,transform:'scale(1.15)'}],{duration:ko?700:380,easing:'ease-out'})}
/* and an arc shows which way the knife that got you came from */
function stung(j,k){if(!k.vx&&!k.vy)return;const v=VE[j.human-1];if(!v)return;const a=turnTo(j.yaw,toYaw(-k.vx,-k.vy));buzz(60);v.dir.getAnimations().forEach(x=>x.cancel());v.dir.animate([{opacity:1,transform:`rotate(${-a}rad) scale(1.15)`},{opacity:1,transform:`rotate(${-a}rad) scale(1)`,offset:.2},{opacity:0,transform:`rotate(${-a}rad) scale(1)`}],{duration:1100})}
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
let stale=false;
/* ---------- the "camera": soft glow, lens softness, film grain, motion smear ---------- */
const rt=(w,h,o)=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,...o}),film=rt(4,4),b1=rt(4,4,{depthBuffer:false}),b2=rt(4,4,{depthBuffer:false}),fcam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),fquad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),fs=new THREE.Scene();fquad.frustumCulled=false;fs.add(fquad);
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',sm=(u,f)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:'varying vec2 v;'+f,depthTest:false,depthWrite:false});
const mBright=sm({t:{value:film.texture},p:{value:new THREE.Vector2}},'uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=min(texture2D(t,v+o*p).rgb,vec3(9.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.,3.,l),1.);}');
const mBlur=sm({t:{value:null},d:{value:new THREE.Vector2}},'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.2;c+=(texture2D(t,v+d*1.4).rgb+texture2D(t,v-d*1.4).rgb)*.2;c+=(texture2D(t,v+d*3.3).rgb+texture2D(t,v-d*3.3).rgb)*.13;c+=(texture2D(t,v+d*5.3).rgb+texture2D(t,v-d*5.3).rgb)*.07;gl_FragColor=vec4(c,1.);}');
const mFilm=sm({t:{value:film.texture},b:{value:b1.texture},m:{value:new THREE.Vector2},n:{value:0},a:{value:1},p:{value:new THREE.Vector2}},`uniform sampler2D t,b;uniform vec2 m,p;uniform float n,a;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float lu(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(1.+l);}
/* smooth jagged edges by blending along them */
vec3 aa(vec2 u){vec3 m0=texture2D(t,u).rgb;float a1=lu(texture2D(t,u+vec2(-p.x,-p.y)*.75).rgb),b2=lu(texture2D(t,u+vec2(p.x,-p.y)*.75).rgb),c3=lu(texture2D(t,u+vec2(-p.x,p.y)*.75).rgb),d4=lu(texture2D(t,u+p*.75).rgb),e=lu(m0);
float lo=min(e,min(min(a1,b2),min(c3,d4))),hi=max(e,max(max(a1,b2),max(c3,d4)));if(hi-lo<max(.022,hi*.1))return m0;
vec2 g=vec2(-((a1+b2)-(c3+d4)),(a1+c3)-(b2+d4));g*=1./(min(abs(g.x),abs(g.y))+max((a1+b2+c3+d4)*.03,.002));g=clamp(g,-6.,6.)*p;
vec3 x=.5*(texture2D(t,u-g*.1667).rgb+texture2D(t,u+g*.1667).rgb),y=x*.5+.25*(texture2D(t,u-g*.5).rgb+texture2D(t,u+g*.5).rgb);float l=lu(y);return l<lo||l>hi?x:y;}
void main(){vec2 d=v-.5;float r=dot(d*vec2(min(a,1.),1.),d*vec2(min(a,1.),1.));vec2 ca=d*r*.006;vec3 c=vec3(0.);
if(abs(m.x)+abs(m.y)>.0012){for(int i=0;i<7;i++){vec2 o=m*(float(i)/6.-.5);c+=vec3(texture2D(t,v+o+ca).r,texture2D(t,v+o).g,texture2D(t,v+o-ca).b);}c/=7.;}else{c=aa(v);if(r>.16){c.r=mix(c.r,texture2D(t,v+ca).r,.7);c.b=mix(c.b,texture2D(t,v-ca).b,.7);}}
c+=texture2D(b,v).rgb*.16;c*=1.-r*.75;float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.06);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(h(gl_FragCoord.xy+n)-.5)*.045*(1.-.6*l);}`);
function pass(m,to){fquad.material=m;gl.setRenderTarget(to);gl.render(fs,fcam)}
let py=0,pp=0,hold=3000,first=null,capped=false;
function develop(ms){const a=vw/vh,w=b1.width,h=b1.height,p=pads[0],k=calm?0:clamp(16/Math.max(8,ms),.3,1)*.5;
  mBright.uniforms.p.value.set(1/film.width,1/film.height);pass(mBright,b1);for(const s of detail>2?[1,2.4]:[1.7]){mBlur.uniforms.t.value=b1.texture;mBlur.uniforms.d.value.set(s/w,0);pass(mBlur,b2);mBlur.uniforms.t.value=b2.texture;mBlur.uniforms.d.value.set(0,s/h);pass(mBlur,b1)}
  const f=cams[0].fov*Math.PI/180;mFilm.uniforms.m.value.set(clamp(turnTo(py,p.yaw)/(f*a)*k,-.05,.05),clamp((pp-p.pitch)/f*k,-.05,.05));py=p.yaw;pp=p.pitch;mFilm.uniforms.n.value=(vt*17.3)%997;mFilm.uniforms.a.value=a;mFilm.uniforms.p.value.set(1/film.width,1/film.height);gl.autoClear=true;pass(mFilm,null)}
/* no shadow maps below level 2: soft blobs stand in */
function look2(){sun.castShadow=detail>1;courtLook(detail<2)}
function setDetail(){detail=fastG?1:3;first=null;pr=Math.min(devicePixelRatio||1,fastG?1.1:1.6);ema=16;slowFor=0;hold=3000;first=null;try{if(saved&&!fastG){detail=clamp(saved.d|0,0,3);pr=Math.min(pr,clamp(+saved.p||1,.7,2))}}catch(e){}look2();$('gfx').textContent=fastG?'Graphics: fast':'Graphics: realistic';layout()}

/* build every shader up front so nothing stutters mid-match */
function warm(){hold=3000;gl.setRenderTarget(detail>1?film:null);const on=[gravy,...Pool.map(o=>o.g)],was=on.map(o=>o.visible);for(const o of on)o.visible=true;gl.compile(scene,cams[0]);gl.compile(hand,hcam);on.forEach((o,i)=>o.visible=was[i]);gl.setRenderTarget(null)}
function draw(ms){
  if(!gl)return;if(stale){stale=false;layout()}vt++;world();const duo=mode==='duo'&&phase!=='over',h=duo?vh/2:vh,fx=detail>1&&!duo;let j0=null;fine3.uB.value=fx?1:0;fine3.uT.value=clock;hallShade.visible=fx;pupil.value+=((K.some(k=>k.st==='fly')?1.28:.92)+Math.sin(clock*.9)*.05-pupil.value)*.06;
  gl.setRenderTarget(null);gl.setScissorTest(duo);
  for(let n=0;n<(duo?2:1);n++){const j=look(n),c=cams[n];if(!n)j0=j;if(duo&&n&&touch)c.rotateZ(Math.PI);
    /* the mirror and the shadows take turns, so no frame pays for both */
    if(fx&&detail>2){if(vt%2||!mir.uR.value)mirror(c)}else mir.uR.value=0;if(!n)gl.shadowMap.needsUpdate=detail>1&&!(vt%2);
    if(duo){gl.setViewport(0,n?h:0,vw,h);gl.setScissor(0,n?h:0,vw,h)}else gl.setViewport(0,0,vw,vh);
    const own=Pool[j?J.indexOf(j):-1];if(own)own.g.visible=false;
    gl.setRenderTarget(fx?film:null);gl.autoClear=true;gl.render(scene,c);if(own)own.g.visible=true;
    if(j){hands(j,vw/h);hcam.rotation.z=duo&&n&&touch?Math.PI:0;gl.autoClear=false;gl.clearDepth();gl.render(hand,hcam)}
    if(mode!=='menu')overlay(n,j)}
  if(fx)develop(ms);
  pops(j0);if(vt%6===0&&!$('map').hidden)map(j0);
  pace(ms)}
/* Aim for a steady 60 frames a second: when frames run long, trim sharpness first, then effects, and remember
   what worked for next time. A phone in low-power mode is locked to 30, where trimming can't help, so put it back. */
function pace(ms){
  if(ms>150||paused)return;if(hold>0){hold-=ms;ema=16;return}
  ema+=(ms-ema)*.06;if(ema<(capped?38:19.5)){slowFor=0;return}slowFor+=ms;if(slowFor<700)return;slowFor=0;
  if(!first)first={d:detail,p:pr,n:0,e:ema};
  if(first.n===3&&!capped&&ema>31&&ema<35.5&&first.e<35.5){capped=true;detail=first.d;pr=first.p}
  else{first.n++;if(pr>1.2)pr*=.87;else if(detail>0){detail--;}else if(pr>.7)pr=Math.max(.7,pr*.87);else return}
  look2();hold=900;stale=true;try{localStorage.setItem('dk-level',JSON.stringify({v:9,d:detail,p:pr}))}catch(e){}}
