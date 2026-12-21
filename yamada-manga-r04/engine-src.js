import * as THREE from 'three';
import {PANELS} from './meta.js';
const $=id=>document.getElementById(id),W=1024,FILMH=490,FULLH=1536,stage=$('stage'),shot=$('shot');
const P1={id:1,y:0,h:475,clip:'none',pageClip:'polygon(0% 0%,100% 0%,100% 73%,0% 98.3%)',layers:[
 {id:'city',x:0,y:0,w:1024,h:475,z:0,order:0,anim:'bg'},
 {id:'smoke',x:790,y:228,w:219,h:72,z:0,order:1,anim:'smoke'},
 {id:'balcony',x:0,y:0,w:1024,h:475,z:170,order:2,anim:'scene'},
 {id:'frame',x:0,y:0,w:1024,h:475,z:null,order:3,anim:'static'},
 {id:'gesture',x:497,y:232,w:47,h:67,z:260,order:4,anim:'gesture'},
 {id:'handkerchief',x:536,y:168,w:150,h:190,z:260,order:5,anim:'cloth'},
 {id:'yamada',x:155,y:105,w:478,h:343,z:260,order:6,anim:'figure'},
 {id:'frame-lip',x:0,y:0,w:1024,h:475,z:null,order:7,anim:'static'}
]};
const beats=[
 {name:'Morning',camera:'Slow drift · cloth in wind',duration:5.5,thumb:'reference'},
 {name:'Inspection',camera:'Lateral tracking · conveyor',duration:5.5,thumb:'p2-print'},
 {name:'Rejected',camera:'Snap push-in · impact',duration:3.2,thumb:'p3-print'},
 {name:'Mirror',camera:'Slow pull-back · quiet hold',duration:7,thumb:'p4-print'}
];
let end=0;const panels=[P1,...PANELS].map((p,i)=>{let start=end;end+=beats[i].duration;return {...p,...beats[i],start,end,layers:p.layers.map((s,j)=>({...s,order:s.order??(s.z==null?999:j===0?0:s.z),mesh:null}))}});
const TOTAL=end;let mode='film',time=0,active=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,looping=false,depth=.65,micro=.85,last=performance.now(),ready=false,lastDraw=-1,renderer=null,scene=null,camera=null,cpu=null,ctx=null,holder=null;
const images=new Map(),groups=[],meshSizes={cloth:[14,18],smoke:[14,5]},clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},TAU=Math.PI*2;
const fmt=t=>{let s=Math.floor(t+1e-7);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const load=id=>new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>{images.set(id,im);resolve(im)};im.onerror=()=>reject(Error(id));im.src='assets/'+id+'.webp'});
function portion(){let i=panels.findIndex(p=>time<p.end-1e-6);if(i<0)i=3;return [i,clamp(time-panels[i].start,0,panels[i].duration)]}
function buildUI(){
 $('seek').max=TOTAL;
 panels.forEach((p,i)=>{let seg=document.createElement('button');seg.className='segment';seg.style.flex=String(p.duration);seg.id='seg'+i;seg.setAttribute('aria-label','Jump to '+p.name);seg.innerHTML='<span class="fill"></span>';seg.onclick=()=>jump(i);$('timeline').append(seg);
 let b=document.createElement('button');b.className='card';b.id='card'+i;b.setAttribute('aria-label',p.name+' panel, '+p.duration+' seconds');b.innerHTML='<img class="thumb" src="assets/'+p.thumb+'.webp" alt=""><span class="cardText"><b>'+String(i+1).padStart(2,'0')+' · '+p.name+'</b><small>'+p.duration.toFixed(1)+'s</small></span>';b.onclick=()=>jump(i);$('story').append(b);
 });
}
function jump(i){i=clamp(i,0,3);if(mode==='original')setMode('film');time=panels[i].start;if(!ready)return;sync(true);draw();}
function setMode(m){mode=m;for(const k of ['film','page','original'])$(k).setAttribute('aria-pressed',String(m===k));if(m==='original')playing=false;stage.classList.toggle('page',m!=='film');stage.classList.toggle('original',m==='original');layout();sync(true);draw();}
function layersUI(p){$('layers').replaceChildren();for(const s of p.layers){if(s.id==='frame-lip')continue;let el=document.createElement('div');el.className='layer';let img=document.createElement('img');img.src='assets/'+s.id+'.webp';img.alt='';let cell=document.createElement('small');cell.textContent=s.id.replace(/^p\d-/,'').replace(/-/g,' ')+' · '+(s.z===null?'locked':'Z '+s.z);el.append(img,cell);$('layers').append(el);}}
function layout(){
 const p=panels[active];const pageMode=mode==='page';shot.style.top=(pageMode?p.y/FULLH*100:(FILMH-p.h)/2/FILMH*100)+'%';shot.style.height=(pageMode?p.h/FULLH*100:p.h/FILMH*100)+'%';
 $('still').src='assets/'+p.thumb+'.webp';
 if(holder)holder.style.clipPath=pageMode?(p.pageClip||p.clip):p.clip;
 fit();
}
function fit(){if(!holder||mode==='original')return;const r=shot.getBoundingClientRect();if(!r.width||!r.height)return;
 if(renderer){renderer.setSize(r.width,r.height,false);} else if(cpu){let pr=Math.min(devicePixelRatio||1,1.8);cpu.width=Math.round(r.width*pr);cpu.height=Math.round(r.height*pr);}
}
function sync(force=false){const [i,t]=portion();if(i!==active||force){active=i;const p=panels[i];$('panelNo').textContent=String(i+1).padStart(2,'0')+' / 04';$('sceneName').textContent=p.name;$('cameraName').textContent=p.camera;for(let j=0;j<4;j++)for(const k of ['seg','card'])$(k+j).setAttribute('aria-current',String(j===i));$('prev').disabled=i===0;$('next').disabled=i===3;layout();layersUI(p);}
 $('seek').value=time;$('time').textContent=fmt(time)+' / '+fmt(TOTAL);$('play').textContent=playing?'Ⅱ':'▶︎';$('play').setAttribute('aria-label',playing?'Pause':'Play');for(let j=0;j<4;j++){let p=panels[j];$('seg'+j).firstChild.style.width=clamp((time-p.start)/p.duration*100,0,100)+'%';}
}
function texture(im){let tex=new THREE.Texture(im);tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;return tex}
function makeMesh(s,g){const [nx,ny]=meshSizes[s.anim]||[1,1],pts=[],uv=[],idx=[];
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){pts.push(s.w*x/nx,-s.h*y/ny,0);uv.push(x/nx,1-y/ny);}
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){let a=y*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;idx.push(a,c,b,b,c,d)}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);
 const mat=new THREE.MeshBasicMaterial({map:texture(images.get(s.id)),transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const mesh=new THREE.Mesh(geo,mat);mesh.renderOrder=Math.round(s.order*10);mesh.frustumCulled=false;g.add(mesh);s.mesh=mesh;s.nx=nx;s.ny=ny;
}
function webgl(){try{
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.8));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0xf2e6ca,1);
 holder=renderer.domElement;holder.setAttribute('aria-label','Motion manga animation, Three.js');shot.append(holder);scene=new THREE.Scene();camera=new THREE.OrthographicCamera(0,W,0,-475,.1,100);camera.position.z=10;
 for(const p of panels){let g=new THREE.Group();scene.add(g);groups.push(g);for(const s of p.layers)makeMesh(s,g)}
 holder.addEventListener('webglcontextlost',e=>{e.preventDefault();startCPU();layout();draw()});$('status').textContent='THREE.JS / WEBGL';
 }catch(e){console.warn('WebGL unavailable',e);startCPU()}}
function startCPU(){if(holder)holder.remove();renderer=null;cpu=document.createElement('canvas');holder=cpu;ctx=cpu.getContext('2d');holder.setAttribute('aria-label','Layered canvas animation');shot.append(holder);$('status').textContent='CANVAS / LAYERED';fit();}
function cam(p,t){const u=clamp(t/p.duration,0,1),k=ease(u),d=depth,m=micro;
 let pan=0,lift=0,dolly=0;
 if(p.id===1){pan=lerp(-11,15,k)+3*Math.sin(u*Math.PI);lift=3*Math.sin(u*Math.PI);dolly=lerp(8,19,k)}
 if(p.id===2){pan=lerp(-20,22,k);lift=lerp(-1,3,k);dolly=lerp(15,25,k)}
 if(p.id===3){let punch=ease((t-.52)/.19),settle=ease((t-.76)/1.1),ring=t>.7?Math.exp(-(t-.7)*7)*Math.sin((t-.7)*34):0;pan=7+10*punch-4*settle;lift=-1-4*punch+2*settle+2*ring*m;dolly=8+33*punch-8*settle+3*ring*m}
 if(p.id===4){pan=lerp(11,-5,k);lift=lerp(-1,2,k);dolly=lerp(26,7,k)}
 return{pan:pan*d,lift:lift*d,dolly:dolly*d,u,k}
}
// Every plate is reconstructed from the original ink, then projected at a different virtual distance.
function qstate(p,s,t){const c=cam(p,t),d=s.z;let sc=1,x=s.x,y=s.y,alpha=1,rot=0,sx=1,sy=1;
 const project=(xx,yy,z)=>{if(z===null)return[xx,yy,1];let denom=800-z-c.dolly,scale=(800-z)/denom;return[W*.5+(xx-W*.5)*scale-c.pan*800/denom,p.h*.5+(yy-p.h*.5)*scale-c.lift*800/denom,scale]};
 [x,y,sc]=project(x,y,d);
 const osc=Math.sin(t*TAU/3.4),u=c.u,m=micro;
 let ax=s.w/2,ay=s.h*.9,dx=0,dy=0;
 if(s.anim==='figure'||s.anim==='cloth'||s.anim==='gesture'){// R03 character & handkerchief share the same subtle breathing pivot
   const br=1+.003*m*Math.sin(t*TAU/3.9);const a=project(320,425,260);
   x=a[0]+(x-a[0])*br;y=a[1]+(y-a[1])*br;sc*=br;
 }
 if(s.anim==='worker'){ax=s.w*.42;ay=s.h*.93;rot=.0055*m*osc;sy=1+.004*m*osc;dy=-.35*m}
 if(s.anim==='cloud'){let dist=(s.z/252),travel=lerp(0,9,c.k)*dist*m;dx=-travel;dy=travel*.09;sy=1+.006*m*Math.sin(t*TAU/2.2+s.z*.04);ax=s.w*.5;ay=s.h*.94}
 if(s.anim==='strikebody'){ax=s.w*.65;ay=s.h*.93;let hit=ease((t-.50)/.2)*(1-ease((t-.75)/.8));rot=.009*m*hit;sy=1-.007*m*hit;}
 if(s.anim==='stamp'){
   // Keep the arm attached to Yamada at the shoulder although its stamp has greater depth.
   const attach=[410,258],a=project(...attach,200),b=project(...attach,285);x+=a[0]-b[0];y+=a[1]-b[1];
   ax=10;ay=210;const up=ease(t/.52),hit=ease((t-.52)/.16),release=ease((t-.8)/.9);dy=m*(-6*up+13*hit-7*release);dx=m*(1.2*hit-1.2*release);rot=m*(-.006*up+.013*hit-.007*release);
 }
 if(s.anim==='squash'){let hit=ease((t-.60)/.15)*(1-ease((t-.8)/.65));sx=1+.018*m*hit;sy=1-.043*m*hit;ay=s.h*.95}
 if(s.anim==='reflect'){ax=s.w*.48;ay=s.h*.965;sy=1+.0085*m*Math.sin(t*TAU/3.8);sx=1+.0035*m*Math.sin(t*TAU/3.8+.4)}
 if(s.anim==='puff'){dy=m*(2.4*Math.sin(t*TAU/3.3+s.z*.08));dx=m*(1.6*Math.sin(t*TAU/4.6+s.z));}
 if(s.anim==='foreground'){ax=s.w*.48;ay=s.h;rot=m*.009*Math.sin(t*TAU/5.7+.3);sy=1+.004*m*osc;}
 if(s.anim==='gesture')alpha=.7+.22*m*Math.sin(t*TAU/4)**2;
 if(s.anim==='smoke')alpha=.96+.04*Math.sin(t*TAU/4);
 // Affine transform around layer-specific feet/hand anchor.
 const a=Math.cos(rot)*sc*sx,bb=Math.sin(rot)*sc*sx,cc=-Math.sin(rot)*sc*sy,dd=Math.cos(rot)*sc*sy;
 const e=x+ax*sc-a*ax-cc*ay+dx,f=y+ay*sc-bb*ax-dd*ay+dy;
 return{a,b:bb,c:cc,d:dd,e,f,alpha,sc,rot,sx,sy};
}
function deform(s,x,y,t){
 if(s.anim==='cloth'){let px=56,py=6,dx=x-px,dy=y-py,w=micro,theta=w*(.07*Math.sin(t*TAU/3.9)+.035*Math.sin(t*TAU/2-.35)+.018*Math.sin(t*TAU/1.32)),f=clamp(dy/160,0,1);return[px+dx*Math.cos(theta)-dy*Math.sin(theta)+w*5*f*f*Math.sin(t*3.9-dy*.040+dx*.027),py+dx*Math.sin(theta)+dy*Math.cos(theta)+w*2.6*f*f*Math.sin(t*3.14-dy*.05+dx*.054)]}
 if(s.anim==='smoke'){let a=micro*clamp((70-y)/68,0,1)**2;return[x+a*3.8*Math.sin(t*TAU/4+x*.029),y+a*2.8*Math.sin(t*TAU/4+x*.025)]}
 return[x,y]
}
function renderGL(p,t){camera.top=0;camera.bottom=-p.h;camera.updateProjectionMatrix();groups.forEach((g,i)=>g.visible=i===active);
 for(const s of p.layers){let v=qstate(p,s,t),m=s.mesh;m.position.set(v.e,-v.f,0);m.rotation.z=-v.rot;m.scale.set(v.sc*v.sx,v.sc*v.sy,1);m.material.opacity=v.alpha;
 if(meshSizes[s.anim]){const attr=m.geometry.attributes.position;let j=0;for(let y=0;y<=s.ny;y++)for(let x=0;x<=s.nx;x++){let q=deform(s,s.w*x/s.nx,s.h*y/s.ny,t);attr.setXYZ(j++,q[0],-q[1],0)}attr.needsUpdate=true;}
 }
 renderer.render(scene,camera);
}
function tri(ctx,img,s0,s1,s2,d0,d1,d2){const ax=s1[0]-s0[0],ay=s1[1]-s0[1],bx=s2[0]-s0[0],by=s2[1]-s0[1],det=ax*by-ay*bx,ux=d1[0]-d0[0],uy=d1[1]-d0[1],vx=d2[0]-d0[0],vy=d2[1]-d0[1];const a=(ux*by-vx*ay)/det,b=(uy*by-vy*ay)/det,c=(vx*ax-ux*bx)/det,d=(vy*ax-uy*bx)/det,e=d0[0]-a*s0[0]-c*s0[1],f=d0[1]-b*s0[0]-d*s0[1];ctx.save();ctx.beginPath();let mx=(d0[0]+d1[0]+d2[0])/3,my=(d0[1]+d1[1]+d2[1])/3;const ext=p=>{let dx=p[0]-mx,dy=p[1]-my,l=Math.hypot(dx,dy)||1;return[p[0]+dx/l*.31,p[1]+dy/l*.31]};ctx.moveTo(...ext(d0));ctx.lineTo(...ext(d1));ctx.lineTo(...ext(d2));ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(img,0,0);ctx.restore();}
function renderCPU(p,t){const pr=cpu.width/W;ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#f2e6ca';ctx.fillRect(0,0,cpu.width,cpu.height);ctx.setTransform(pr,0,0,cpu.height/p.h,0,0);ctx.imageSmoothingEnabled=true;
 for(const s of [...p.layers].sort((a,b)=>a.order-b.order)){const im=images.get(s.id),v=qstate(p,s,t);ctx.save();ctx.globalAlpha=v.alpha;ctx.transform(v.a,v.b,v.c,v.d,v.e,v.f);
 if(meshSizes[s.anim]&&micro>.001){const[nx,ny]=s.anim==='smoke'?[10,4]:[8,12];for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=[s.w*x/nx,s.h*y/ny],b=[s.w*(x+1)/nx,s.h*y/ny],c=[s.w*x/nx,s.h*(y+1)/ny],d=[s.w*(x+1)/nx,s.h*(y+1)/ny],dp=q=>deform(s,...q,t);tri(ctx,im,a,b,c,dp(a),dp(b),dp(c));tri(ctx,im,b,d,c,dp(b),dp(d),dp(c))}}
 else ctx.drawImage(im,0,0,s.w,s.h);ctx.restore();
 }}
function draw(){if(!ready||mode==='original')return;const p=panels[active],t=clamp(time-p.start,0,p.duration);if(renderer)renderGL(p,t);else if(cpu)renderCPU(p,t);}
function tick(now){let dt=Math.min(.25,(now-last)/1000);last=now;if(ready&&playing&&mode!=='original'){time+=dt;if(time>=TOTAL){if(looping)time%=TOTAL;else{time=TOTAL;playing=false}}sync();if(renderer||now-lastDraw>43||!playing){draw();lastDraw=now}}requestAnimationFrame(tick)}
for(const k of ['film','page','original'])$(k).onclick=()=>setMode(k);
$('play').onclick=()=>{if(mode==='original'){setMode('film');playing=true}else{if(time>=TOTAL)time=0;playing=!playing}sync();draw()};
$('restart').onclick=()=>{if(mode==='original')setMode('film');time=0;playing=true;sync(true);draw()};
$('prev').onclick=()=>jump(active-1);$('next').onclick=()=>jump(active+1);
$('seek').oninput=e=>{if(mode==='original')setMode('film');playing=false;time=+e.target.value;sync();draw()};
$('depth').oninput=e=>{depth=+e.target.value/100;$('depthVal').value=e.target.value+'%';draw()};
$('motion').oninput=e=>{micro=+e.target.value/100;$('motionVal').value=e.target.value+'%';draw()};
$('loop').onclick=()=>{looping=!looping;$('loop').textContent=looping?'Loop on':'Loop off';$('loop').setAttribute('aria-pressed',String(looping))};
stage.addEventListener('click',ev=>{if(mode!=='page')return;const b=stage.getBoundingClientRect(),x=clamp((ev.clientX-b.left)/b.width,0,1),y=(ev.clientY-b.top)/b.height*1536;const id=y<465-121*x?0:y<763-103*x?1:y<1085+63*x?2:3;jump(id)});
document.addEventListener('visibilitychange',()=>{last=performance.now()});
new ResizeObserver(()=>{fit();draw()}).observe(stage);
buildUI();sync(true);
(async()=>{try{await Promise.all([...new Set(panels.flatMap(p=>p.layers.map(s=>s.id)))].map(load));webgl();ready=true;$('loading').classList.add('hidden');sync(true);draw();last=performance.now();requestAnimationFrame(tick)}catch(e){$('loading').textContent='Artwork failed to load. Reload to retry.';console.error(e)}})();
