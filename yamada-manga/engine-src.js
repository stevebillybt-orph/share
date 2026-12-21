import * as THREE from 'three';
const $=id=>document.getElementById(id), stage=$('stage'), img=$('fallback'), imageURL=window.MANGA_IMAGE;
img.src=imageURL;document.documentElement.style.setProperty('--art','url("'+imageURL+'")');
const chapterEls=[...document.querySelectorAll('.chapter')], starts=[0,5,10,14], stops=[5,10,14,20];
const labels=['01 / WHITE HANDKERCHIEF','02 / CLOUD FACTORY','03 / REJECTED','04 / IT’S ALL RIGHT'];
let t=0, playing=!matchMedia('(prefers-reduced-motion: reduce)').matches, page=false, strength=1, last=performance.now(), renderer, material, scene, camera, tex, imgReady=false, lastChap=-1, sound=false, audio, hum, volume, noise;
let vw=1,vh=1, prevT=0, scrollCam=0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const chapterAt=x=>x>=14?3:x>=10?2:x>=5?1:0;
const frag=`
precision highp float;
uniform sampler2D art;
uniform vec2 frame;
uniform vec2 center;
uniform float scale;
uniform float clock;
uniform float localTime;
uniform float shot;
uniform float power;
uniform float fullPage;
varying vec2 vUv;
float ell(vec2 p,vec2 c,vec2 r){return 1.-smoothstep(.62,1.,length((p-c)/r));}
float boxMask(vec2 p,vec2 c,vec2 r,vec2 f){vec2 d=abs(p-c);return (1.-smoothstep(r.x-f.x,r.x,d.x))*(1.-smoothstep(r.y-f.y,r.y,d.y));}
float blink(float t,float at){return exp(-pow((t-at)/.13,2.));}
void main(){
 vec2 p=center+(vec2(vUv.x,1.-vUv.y)-.5)*frame/scale;
 if(p.x<0.||p.x>1024.||p.y<0.||p.y>1536.){gl_FragColor=vec4(.016,.013,.010,1.);return;}
 vec2 q=p;float s=power*(1.-fullPage);float tt=floor(localTime*12.)/12.;
 if(shot<.5){
  // Cloth: fixed at fingertips, increasing amplitude down to hem.
  float cloth=ell(p,vec2(612.,250.),vec2(95.,91.))*smoothstep(176.,319.,p.y);
  q.x-=s*cloth*(sin(tt*3.3+(p.y-182.)*.026)*16.+sin(tt*1.7)*5.);
  q.y-=s*cloth*sin(tt*3.1+(p.x-560.)*.035)*4.;
  // Existing smoke texture, flowing along original diagonal plume.
  float plume=ell(p,vec2(910.,267.),vec2(117.,38.));
  q.x-=s*plume*sin(tt*1.9+p.x*.038)*9.;
  q.y-=s*plume*sin(tt*2.2+p.x*.031)*5.;
  float b=blink(localTime,2.7);
  q.y+=s*b*(p.y-202.)*1.9*ell(p,vec2(332.,202.),vec2(31.,20.));
 }else if(shot<1.5){
  // Rollers & clouds: a restrained cyclical flow across the existing ink.
  float belt=boxMask(p,vec2(716.,629.),vec2(286.,62.),vec2(45.,17.));
  float diagonal=1.-smoothstep(40.,82.,abs(p.y-(705.-.27*(p.x-430.))));
  q.x+=s*belt*diagonal*sin(tt*2.9)*13.;
  q.y-=s*belt*diagonal*sin(tt*2.9)*3.;
  float cloud=ell(p,vec2(533.,638.),vec2(112.,62.));
  q.x+=s*cloud*sin(tt*2.4)*13.;q.y-=s*cloud*sin(tt*2.4)*2.8;
  float b=blink(localTime,2.8);q.y+=s*b*(p.y-569.)*1.8*ell(p,vec2(429.,568.),vec2(30.,22.));
 }else if(shot<2.5){
  // Big stamp, one quick anticipation + slam, with original speed lines.
  float rise=sin(clamp(tt/.86,0.,1.)*3.14159265)*17.;
  float impact=exp(-pow((tt-1.02)/.13,2.))*9.;
  float stamper=ell(p,vec2(639.,926.),vec2(192.,116.));
  q.y+=s*stamper*(rise-impact);
  q.x+=s*stamper*rise*.16;
  float ink=1.-abs(sin(tt*35.));
  q.x+=s*exp(-pow((tt-1.03)/.18,2.))*sin(tt*72.)*2.*ell(p,vec2(588.,1053.),vec2(185.,90.))*ink;
 }else{
  // Two tiny clouds in the mirror float; original cap and main head stay still.
  float a=ell(p,vec2(563.,1176.),vec2(24.,25.)),b=ell(p,vec2(539.,1222.),vec2(34.,33.));
  q.y+=s*(a*(sin(tt*2.5)*8.)+b*(sin(tt*2.5+1.)*11.));
  q.x-=s*(a*sin(tt*1.9)*4.+b*sin(tt*1.6)*3.);
  float bl=max(blink(localTime,2.0),blink(localTime,4.8));
  q.y+=s*bl*(p.y-1270.)*2.6*ell(p,vec2(658.,1270.),vec2(38.,34.));
 }
 vec4 col=texture2D(art,vec2(q.x/1024.,1.-q.y/1536.));
 gl_FragColor=col;
 #include <colorspace_fragment>
}
`;
function resize(){const r=stage.getBoundingClientRect();vw=r.width;vh=r.height;if(renderer){renderer.setSize(vw,vh,false);material.uniforms.frame.value.set(vw,vh);}}
function init(){try{
 renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.domElement.setAttribute('aria-label','Animated original manga');stage.prepend(renderer.domElement);
 scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);camera.position.z=1;
 tex=new THREE.Texture();tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=false;
 material=new THREE.ShaderMaterial({uniforms:{art:{value:tex},frame:{value:new THREE.Vector2(1,1)},center:{value:new THREE.Vector2(512,768)},scale:{value:1},clock:{value:0},localTime:{value:0},shot:{value:0},power:{value:1},fullPage:{value:0}},vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:frag,depthTest:false,depthWrite:false});
 scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),material));
 const loaded=()=>{tex.image=img;tex.needsUpdate=true;imgReady=true;img.classList.add('hidden');resize();};
 if(img.complete&&img.naturalWidth)loaded();else img.addEventListener('load',loaded,{once:true});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();img.classList.remove('hidden');$('status').textContent='ORIGINAL PAGE · GRAPHICS PAUSED';playing=false;});
 }catch(e){console.warn(e);renderer=null;$('status').textContent='2D PREVIEW';}
 resize();if(window.ResizeObserver)new ResizeObserver(resize).observe(stage);else addEventListener('resize',resize);
}
function viewAt(t){
 const c=chapterAt(t),lc=t-starts[c],d=stops[c]-starts[c];const centers=[280,559,906,1313], prev=[280,280,559,906];
 // Show a complete manga panel, with a brief downward camera move between them.
 const transition=c===0?1:smooth(lc/.66);
 let cy=prev[c]+(centers[c]-prev[c])*transition;
 let zoom=1+(.028*Math.sin(Math.PI*clamp(lc/d,0,1)))*strength;
 const base=vw/1024, nativeH=vh/base;
 // Keep panels framed rather than crop a character on narrow devices.
 let sc=base*zoom, cx=512;
 cy=clamp(cy, vh/(2*sc),1536-vh/(2*sc));
 if(c===2){const impact=Math.exp(-Math.pow((lc-1.05)/.16,2))*strength;cx+=Math.sin(lc*95)*6*impact;cy+=Math.sin(lc*68)*6*impact;sc*=1+impact*.022;}
 return {cx,cy,sc,c,lc};
}
function render(){
 const v=viewAt(t);if(renderer&&imgReady){
 let {cx,cy,sc}=v;if(page){cx=512;cy=768;sc=Math.min(vw/1024,vh/1536);}
 material.uniforms.center.value.set(cx,cy);material.uniforms.scale.value=sc;material.uniforms.clock.value=t;material.uniforms.localTime.value=v.lc;material.uniforms.shot.value=v.c;material.uniforms.power.value=strength;material.uniforms.fullPage.value=page?1:0;renderer.render(scene,camera);
 }else if(!page){img.style.objectFit='cover';img.style.objectPosition='50% '+[15,38,64,96][v.c]+'%';}else{img.style.objectFit='contain';img.style.objectPosition='center';}
 if(v.c!==lastChap){chapterEls.forEach((el,i)=>{el.classList.toggle('active',i===v.c);el.setAttribute('aria-current',i===v.c?'true':'false')});$('filmLabel').textContent=labels[v.c];lastChap=v.c;}
 $('seek').value=t;$('time').textContent='00:'+String(Math.floor(t)).padStart(2,'0')+' / 00:20';
 $('play').textContent=playing?'Ⅱ':'▶︎';$('play').setAttribute('aria-label',playing?'Pause':'Play');
 if(audio&&volume){volume.gain.setTargetAtTime(sound&&playing&&!page?.035:0,audio.currentTime,.08);if(sound&&playing&&!page&&prevT<11.02&&t>=11.02&&t-prevT<.2)thump();}
 prevT=t;
}
function loop(now){let dt=Math.min(.1,(now-last)/1000);last=now;if(playing&&!page){t=Math.min(20,t+dt);if(t>=20)playing=false;}render();requestAnimationFrame(loop);}
function setMode(p){page=p;stage.classList.toggle('page',p);$('page').setAttribute('aria-pressed',String(p));$('film').setAttribute('aria-pressed',String(!p));if(p)playing=false;resize();}
$('film').onclick=()=>{setMode(false);playing=t<20;};$('page').onclick=()=>setMode(true);
$('play').onclick=()=>{if(page)setMode(false);if(t>=20)t=0;playing=!playing;};
$('replay').onclick=()=>{setMode(false);t=0;playing=true;};
$('seek').oninput=e=>{if(page)setMode(false);t=+e.target.value;playing=false;};
chapterEls.forEach(el=>el.onclick=()=>{setMode(false);t=+el.dataset.time+.7;playing=true;});
$('strength').oninput=e=>{strength=+e.target.value/100;$('strengthValue').value=e.target.value+'%';};
stage.onclick=e=>{if(page){const s=Math.min(vw/1024,vh/1536), y=(e.clientY-stage.getBoundingClientRect().top-(vh-1536*s)/2)/s;const c=y<420?0:y<720?1:y<1130?2:3;t=starts[c]+.7;setMode(false);playing=true;}else{$('play').click();}};
function initAudio(){audio=new (window.AudioContext||window.webkitAudioContext)();volume=audio.createGain();volume.gain.value=0;volume.connect(audio.destination);hum=audio.createOscillator();hum.frequency.value=55;hum.type='sine';hum.connect(volume);hum.start();const buf=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);let a=0;for(let i=0;i<buf.length;i++){a=.94*a+.06*(Math.random()*2-1);buf.getChannelData(0)[i]=a*1.8;}noise=audio.createBufferSource();noise.buffer=buf;noise.loop=true;noise.connect(volume);noise.start();}
function thump(){const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(125,audio.currentTime);o.frequency.exponentialRampToValueAtTime(34,audio.currentTime+.13);g.gain.setValueAtTime(.22,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.20);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.21);}
$('sound').onclick=async()=>{try{if(!audio)initAudio();await audio.resume();sound=!sound;$('sound').textContent=sound?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',String(sound));}catch(e){$('sound').textContent='Sound unavailable';}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)playing=false;last=performance.now();});
init();render();requestAnimationFrame(loop);
