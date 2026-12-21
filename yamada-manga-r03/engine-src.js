import * as THREE from 'three';
const $=id=>document.getElementById(id), stage=$('stage');
const W=1024,H=475,paper=0xf2e6ca;
const specs=[
 {id:'city',label:'Distant city',type:'Far plane · Z 0',thumb:'city-preview',x:0,y:0,w:W,h:H,z:0,d:0},
 {id:'balcony',label:'Balcony',type:'Near scene · Z 170',x:0,y:0,w:W,h:H,z:2,d:170},
 {id:'smoke',label:'Smoke',type:'Distant ink · Z 0',x:790,y:228,w:219,h:72,z:1,d:0},
 {id:'frame',label:'Printed frame',type:'Screen-locked',x:0,y:0,w:W,h:H,z:3,d:null},
 {id:'yamada',label:'Yamada',type:'Near figure · Z 260',x:155,y:105,w:478,h:343,z:6,d:260,figure:true},
 {id:'handkerchief',label:'Handkerchief',type:'Pinned cloth · Z 260',x:536,y:168,w:150,h:190,z:5,d:260,figure:true},
 {id:'gesture',label:'Motion lines',type:'Original ink · Z 260',x:497,y:232,w:47,h:67,z:4,d:260,figure:true}
];
const frontLip={id:'frame-lip',x:0,y:0,w:W,h:H,z:7,d:null,hiddenLayer:true};
const allSpecs=[...specs,frontLip];
const loaded=new Map(),obj=new Map(),visible=Object.fromEntries(specs.map(s=>[s.id,true]));

let cameraPath='drift',manualX=0,manualY=0,aimX=0,aimY=0,drag=null; const FOCAL=800, OMEGA=Math.PI/4;
let renderer,scene,camera,group,cpu,cx, mode='motion',solo=null,spread=0,wind=.85,depth=.65,detail=false,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,t=0,last=performance.now(),vw=0,vh=0,ready=false,frameCounter=0,lastCpuTime=-1;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const load=(url)=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url;});
function fit(){const r=stage.getBoundingClientRect();vw=r.width;vh=r.height;if(renderer)renderer.setSize(vw,vh,false);if(cpu){let pr=Math.min(devicePixelRatio||1,1.75);cpu.width=Math.round(vw*pr);cpu.height=Math.round(vh*pr);}lastCpuTime=-1;}
const meshSettings={handkerchief:[14,18],smoke:[14,5]};
function makeTex(im){let tx=new THREE.Texture(im);tx.colorSpace=THREE.SRGBColorSpace;tx.needsUpdate=true;tx.minFilter=THREE.LinearFilter;tx.magFilter=THREE.LinearFilter;tx.generateMipmaps=false;return tx;}
function makeMesh(s){
 const tx=makeTex(loaded.get(s.id));
 const [nx,ny]=meshSettings[s.id]||[1,1],positions=[],uvs=[],indices=[];
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){positions.push(s.w*x/nx,-s.h*y/ny,0);uvs.push(x/nx,1-y/ny);}
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){let a=y*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;indices.push(a,c,b,b,c,d);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.setIndex(indices);
 const mat=new THREE.MeshBasicMaterial({map:tx,transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const mesh=new THREE.Mesh(geo,mat);mesh.renderOrder=Math.round(s.z*10);mesh.frustumCulled=false;group.add(mesh);obj.set(s.id,{mesh,nx,ny,s,tx,preview:s.id==='city'?makeTex(loaded.get('city-preview')):null});
}
function webgl(){
 try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(paper,1);
 renderer.domElement.setAttribute('aria-label','Layered manga animation');stage.prepend(renderer.domElement);scene=new THREE.Scene();camera=new THREE.OrthographicCamera(0,W,0,-H,.1,100);camera.position.z=10;group=new THREE.Group();scene.add(group);
 for(const s of allSpecs)makeMesh(s);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();startCPU();});$('status').textContent='THREE.JS / WEBGL';
 }catch(e){console.warn(e);startCPU();}
}
function startCPU(){if(renderer?.domElement)renderer.domElement.remove();renderer=null;cpu=document.createElement('canvas');cpu.setAttribute('aria-label','Layered manga animation, Canvas fallback');cx=cpu.getContext('2d');stage.prepend(cpu);$('status').textContent='CANVAS / LAYERED';fit();}
// Calibrated perspective projection of the separate image planes.
// At the neutral camera every plate aligns to the source artwork. Near planes move faster.
function cameraAt(time){
 const u=depth, phase=time*OMEGA;
 let pan=0,lift=0,dolly=0;
 if(cameraPath==='drift'){pan=20*u*Math.sin(phase);lift=4*u*Math.sin(phase*2);dolly=u*(9+7*(1-Math.cos(phase)));}
 if(cameraPath==='push'){pan=4*u*Math.sin(phase);lift=2*u*Math.sin(phase);dolly=u*(4+42*(1-Math.cos(phase))*.5);}
 if(cameraPath==='still'){pan=lift=dolly=0;}
 pan+=manualX*u;lift+=manualY*u;
 // A small overscan keeps the panel covered even when the user drags sideways.
 if(Math.abs(manualX)+Math.abs(manualY)>0.1)dolly+=u*(3+Math.abs(manualX)*.24);
 return {pan,lift,dolly};
}
function state(s,time){
 const active=mode==='layers';const hidden=s.hiddenLayer;
 let show=mode!=='original'&&(hidden?(mode==='motion'&&visible.frame):(visible[s.id]&&(!solo||solo===s.id)));
 let x=s.x,y=s.y,opacity=1,scale=1;
 if(active){if(spread>0&&!solo){const d=s.z-3;x+=d*spread*26;y-=d*spread*14;scale=1-spread*.12;}}
 else if(mode==='motion'){
  if(s.d!==null){
   const {pan,lift,dolly}=cameraAt(time),d=s.d;
   const denom=FOCAL-d-dolly;
   scale=(FOCAL-d)/denom;
   x=W/2+(s.x-W/2)*scale-pan*FOCAL/denom;
   y=H/2+(s.y-H/2)*scale-lift*FOCAL/denom;
   // A restrained figure depth breath, applied equally to the character and held cloth.
   if(s.figure&&cameraPath!=='still'){
    const br=1+depth*.0025*Math.sin(time*2*OMEGA),ax=W/2+(320-W/2)*scale-pan*FOCAL/denom,ay=H/2+(425-H/2)*scale-lift*FOCAL/denom;
    x=ax+(x-ax)*br;y=ay+(y-ay)*br;scale*=br;
   }
  }
  if(s.id==='smoke')opacity=.94+.06*Math.sin(time*Math.PI/2);
  if(s.id==='gesture')opacity=.64+Math.min(.27,wind*.18)*Math.sin(time*Math.PI/2)**2;
 }
 return {x,y,show,opacity,scale};
}
// Independent cloth geometry: all vertex motions are relative to the fixed upper corner.
// A damped periodic wind force drives the hanging shape, with zero displacement at the pinch.
function deform(id,x,y,time,amount){
 if(id==='handkerchief'){
  const px=592-536,py=174-168,dx=x-px,dy=y-py,w=amount;
  const omega=Math.PI/4;const theta=w*(.072*Math.sin(time*2*omega)+.035*Math.sin(time*4*omega-.35)+.018*Math.sin(time*6*omega));
  const f=clamp(dy/160,0,1),r=Math.hypot(dx,dy),edge=clamp(r/155,0,1);
  let rx=dx*Math.cos(theta)-dy*Math.sin(theta),ry=dx*Math.sin(theta)+dy*Math.cos(theta);
  // Traveling folds get stronger toward the hem, never displace the fixed corner.
  rx+=w*5.0*f*f*Math.sin(time*5*omega-dy*.040+dx*.027);
  ry+=w*2.6*f*f*Math.sin(time*4*omega-dy*.05+dx*.054);
  return [px+rx,py+ry];
 }
 if(id==='smoke'){
  const f=clamp((70-y)/68,0,1);
  const a=amount*f*f;
  return [x+a*(3.8*Math.sin(time*Math.PI/2+x*.029)+1.4*Math.sin(time*3*Math.PI/4+x*.047)),y+a*(2.8*Math.sin(time*Math.PI/2+x*.025))];
 }
 return [x,y];
}
function view(){if(mode==='motion'&&detail)return {scale:1.64,cx:647,cy:241};if(mode==='layers'&&solo){const s=specs.find(q=>q.id===solo);return {scale:Math.min(4.2,Math.min(W/s.w,H/s.h)*.78),cx:s.x+s.w/2,cy:s.y+s.h/2};}if(mode==='layers'&&spread>0&&!solo)return {scale:1-spread*.16,cx:W/2,cy:H/2};return {scale:1,cx:W/2,cy:H/2};}
function renderGL(){
 let v=view();camera.left=v.cx-W/(2*v.scale);camera.right=v.cx+W/(2*v.scale);camera.top=-v.cy+H/(2*v.scale);camera.bottom=-v.cy-H/(2*v.scale);camera.updateProjectionMatrix();
 renderer.setClearColor(paper,mode==='layers'?0:1);
 for(const {mesh,nx,ny,s,tx,preview} of obj.values()){
  const q=state(s,t);if(preview)mesh.material.map=mode==='layers'?preview:tx;mesh.visible=q.show;mesh.position.set(q.x,-q.y,0);mesh.scale.set(q.scale,q.scale,1);mesh.material.opacity=q.opacity;
  if(meshSettings[s.id]){
   const pos=mesh.geometry.attributes.position,amount=mode==='motion'?wind:0;let j=0;
   for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){const p=deform(s.id,s.w*x/nx,s.h*y/ny,t,amount);pos.setXYZ(j++,p[0],-p[1],0);}
   pos.needsUpdate=true;
  }
 }
 renderer.render(scene,camera);
}
// A triangle compositor uses the same mesh coordinates when WebGL isn't available.
function tri(ctx,img,s0,s1,s2,d0,d1,d2){
 const ax=s1[0]-s0[0],ay=s1[1]-s0[1],bx=s2[0]-s0[0],by=s2[1]-s0[1],det=ax*by-ay*bx;
 const ux=d1[0]-d0[0],uy=d1[1]-d0[1],vx=d2[0]-d0[0],vy=d2[1]-d0[1];
 const a=(ux*by-vx*ay)/det,b=(uy*by-vy*ay)/det,c=(vx*ax-ux*bx)/det,d=(vy*ax-uy*bx)/det;
 const e=d0[0]-a*s0[0]-c*s0[1],f=d0[1]-b*s0[0]-d*s0[1];
 ctx.save();ctx.beginPath();let mx=(d0[0]+d1[0]+d2[0])/3,my=(d0[1]+d1[1]+d2[1])/3;
 const ext=p=>{let dx=p[0]-mx,dy=p[1]-my,len=Math.hypot(dx,dy)||1;return[p[0]+dx/len*.32,p[1]+dy/len*.32];};
 const A=ext(d0),B=ext(d1),C=ext(d2);ctx.moveTo(...A);ctx.lineTo(...B);ctx.lineTo(...C);ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(img,0,0);ctx.restore();
}
function renderCPU(){
 const v=view(),p=cpu.width/W,scale=p*v.scale;
 cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cpu.width,cpu.height);if(mode!=='layers'){cx.fillStyle='#f2e6ca';cx.fillRect(0,0,cpu.width,cpu.height);}
 cx.setTransform(scale,0,0,scale,cpu.width/2-v.cx*scale,cpu.height/2-v.cy*scale);cx.imageSmoothingEnabled=true;
 for(const s of [...allSpecs].sort((a,b)=>a.z-b.z)){
  const q=state(s,t);if(!q.show)continue;const img=loaded.get(s.id==='city'&&mode==='layers'?'city-preview':s.id);cx.save();cx.globalAlpha=q.opacity;cx.translate(q.x,q.y);cx.scale(q.scale,q.scale);
  if(meshSettings[s.id]&&mode==='motion'&&wind>.001){
   const [nx,ny]=s.id==='smoke'?[10,4]:[8,12];
   for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const a=[s.w*x/nx,s.h*y/ny],b=[s.w*(x+1)/nx,s.h*y/ny],c=[s.w*x/nx,s.h*(y+1)/ny],d=[s.w*(x+1)/nx,s.h*(y+1)/ny];
    const dp=q=>deform(s.id,...q,t,wind);
    tri(cx,img,a,b,c,dp(a),dp(b),dp(c));tri(cx,img,b,d,c,dp(b),dp(d),dp(c));
   }
  }else cx.drawImage(img,0,0);
  cx.restore();
 }
}
function render(force=false){if(!ready)return;if(mode==='original'){if(renderer)renderer.domElement.classList.add('hidden');if(cpu)cpu.classList.add('hidden');return;}if(renderer){renderer.domElement.classList.remove('hidden');renderGL();}else if(cpu){cpu.classList.remove('hidden');renderCPU();}}
function setMode(m){mode=m;solo=null;spread=0;manualX=manualY=aimX=aimY=0;$('spread').value=0;$('spreadVal').value='0%';for(const s of specs)visible[s.id]=true;for(const k of ['motion','layers','original'])$(k).setAttribute('aria-pressed',String(k===m));$('motionControls').classList.toggle('hidden',m!=='motion');$('layerControls').classList.toggle('hidden',m!=='layers');$('originalControls').classList.toggle('hidden',m!=='original');$('reference').classList.toggle('hidden',m!=='original');stage.classList.toggle('checkered',m==='layers');$('tag').textContent=m==='layers'?'LAYER INSPECTION':m==='original'?'ORIGINAL ART':'DEPTH STUDY · 01';updateCards();render(true);}
function updateCards(){for(const s of specs){let card=$('card-'+s.id),toggle=$('toggle-'+s.id);if(!card)continue;card.classList.toggle('solo',solo===s.id);toggle.classList.toggle('off',!visible[s.id]);toggle.textContent=visible[s.id]?'On':'Off';toggle.setAttribute('aria-pressed',String(visible[s.id]));}}
function buildCards(){for(const s of specs){const el=document.createElement('div');el.className='layer';el.id='card-'+s.id;el.innerHTML='<button class="soloBtn" type="button"><div class="thumb"><img src="assets/'+(s.thumb||s.id)+'.webp" alt=""></div></button><div class="info"><b>'+s.label+'</b><button class="toggle" id="toggle-'+s.id+'" aria-label="Toggle '+s.label+'">On</button></div><small>'+s.type+'</small>';
 el.querySelector('.soloBtn').setAttribute('aria-label','Inspect '+s.label);el.querySelector('.soloBtn').onclick=()=>{if(mode!=='layers')setMode('layers');solo=solo===s.id?null:s.id;visible[s.id]=true;updateCards();render(true);};el.querySelector('.toggle').onclick=()=>{if(mode!=='layers')setMode('layers');solo=null;visible[s.id]=!visible[s.id];updateCards();render(true);};$('layerCards').append(el);}
 updateCards();}
function fmt(x){return '00:'+String(Math.floor(x)).padStart(2,'0');}
function sync(){ $('seek').value=t;$('time').textContent=fmt(t)+' / 00:08';$('play').textContent=playing?'Ⅱ':'▶︎';$('play').setAttribute('aria-label',playing?'Pause':'Play');}
function loop(now){let delta=Math.min(.07,(now-last)/1000);last=now;const dragMotion=Math.abs(aimX-manualX)+Math.abs(aimY-manualY)>.02;
 if(dragMotion){const k=1-Math.exp(-delta*8);manualX=lerp(manualX,aimX,k);manualY=lerp(manualY,aimY,k);}
 if(mode==='motion'&&(playing||dragMotion)){if(playing){t=(t+delta)%8;sync();}if(renderer||now-lastCpuTime>65){render();lastCpuTime=now;}}requestAnimationFrame(loop);}
$('motion').onclick=()=>setMode('motion');$('layers').onclick=()=>setMode('layers');$('original').onclick=()=>setMode('original');$('compareMotion').onclick=()=>setMode('motion');
$('play').onclick=()=>{playing=!playing;sync();render(true);};$('replay').onclick=()=>{t=0;playing=true;sync();render(true);};
$('seek').oninput=e=>{t=+e.target.value;playing=false;sync();render(true);};
$('wind').oninput=e=>{wind=+e.target.value/100;$('windVal').value=e.target.value+'%';render(true);};
$('depth').oninput=e=>{depth=+e.target.value/100;$('depthVal').value=e.target.value+'%';render(true);};
for(const id of ['drift','push','still'])$(id).onclick=()=>{cameraPath=id;for(const k of ['drift','push','still'])$(k).setAttribute('aria-pressed',String(k===id));render(true);};
stage.addEventListener('pointerdown',e=>{if(mode!=='motion')return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};stage.setPointerCapture?.(e.pointerId);stage.classList.add('dragging');});
stage.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;aimX=clamp(-(e.clientX-drag.x)*W/Math.max(1,vw)*.24,-35,35);aimY=clamp(-(e.clientY-drag.y)*H/Math.max(1,vh)*.16,-12,12);});
function release(e){if(!drag||e.pointerId!==drag.id)return;drag=null;aimX=aimY=0;stage.classList.remove('dragging');}
stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
$('detail').onclick=()=>{detail=!detail;$('detail').setAttribute('aria-pressed',String(detail));$('detail').textContent=detail?'Full panel':'Detail';render(true);};
$('spread').oninput=e=>{spread=+e.target.value/100;solo=null;for(const s of specs)visible[s.id]=true;$('spreadVal').value=e.target.value+'%';updateCards();render(true);};
$('all').onclick=()=>{solo=null;for(const s of specs)visible[s.id]=true;spread=0;$('spread').value=0;$('spreadVal').value='0%';updateCards();render(true);};
document.addEventListener('visibilitychange',()=>{last=performance.now();});new ResizeObserver(()=>{fit();render(true);}).observe(stage);
buildCards();
(async()=>{try{await Promise.all([...allSpecs,{id:'city-preview'}].map(async s=>loaded.set(s.id,await load('assets/'+s.id+'.webp'))));webgl();ready=true;fit();$('loading').classList.add('hidden');sync();render(true);requestAnimationFrame(loop);}catch(e){$('loading').textContent='Could not load artwork. Please reload.';console.error(e);}})();
