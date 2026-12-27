import * as THREE from 'three';
const $=id=>document.getElementById(id), rnd=(a,b)=>a+Math.random()*(b-a), V=(x,z)=>new THREE.Vector2(x,z);
const touch=matchMedia('(pointer:coarse)').matches; $('q').value=touch?'med':'high';

/* ---------- audio ---------- */
let ac,out,noise,muted=false;
function initAudio(){
  if(ac)return ac.resume();
  ac=new AudioContext(); out=ac.createGain(); const comp=ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
  noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate); const d=noise.getChannelData(0); let b=0;
  for(let i=0;i<d.length;i++){b=(b+.02*(Math.random()*2-1))/1.02;d[i]=b*3+(Math.random()*2-1)*.08}
  const bed=(type,f,vol,rate)=>{const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();
    s.buffer=noise;s.loop=true;fl.type=type;fl.frequency.value=f;g.gain.value=vol;l.frequency.value=rate;lg.gain.value=vol*.7;
    l.connect(lg).connect(g.gain);s.connect(fl).connect(g).connect(out);s.start();l.start()};
  bed('lowpass',420,.5,.13);bed('bandpass',900,.12,.07);
}
function env(src,vol,dur,pan=0,delay=0){const g=ac.createGain(),p=ac.createStereoPanner(),t=ac.currentTime+delay;p.pan.value=pan;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(vol,.001),t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  src.connect(g).connect(p).connect(out);src.start(t);src.stop(t+dur)}
function hiss(f,vol,dur,pan,delay){if(!ac)return;const s=ac.createBufferSource(),fl=ac.createBiquadFilter();s.buffer=noise;fl.frequency.value=f;s.connect(fl);
  const g={connect:n=>fl.connect(n),start:t=>s.start(t,Math.random()),stop:t=>s.stop(t)};env(g,vol,dur,pan,delay)}
function tone(f,vol,dur,type='sine',delay,pan){if(!ac)return;const o=ac.createOscillator();o.type=type;o.frequency.value=f;env(o,vol,dur,pan,delay)}

/* ---------- renderer and textures ---------- */
const R=new THREE.WebGLRenderer({antialias:!touch});document.body.prepend(R.domElement);
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.15;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x07111a);scene.fog=new THREE.FogExp2(0x07111a,.035);
const cam=new THREE.PerspectiveCamera(72,1,.1,200);cam.rotation.order='YXZ';
const resize=()=>{R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};
function quality(){R.setPixelRatio(Math.min(devicePixelRatio,{low:.85,med:1.25,high:1.75}[$('q').value]));resize()}
addEventListener('resize',resize);$('q').onchange=quality;quality();

function mat(kind,base,rx,ry,rough){
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,512,512);
  for(let i=0;i<5000;i++){g.fillStyle=`rgba(${Math.random()<.5?'0,0,0':'170,190,180'},${rnd(.02,.14)})`;g.fillRect(rnd(0,512),rnd(0,512),rnd(1,9),rnd(1,9))}
  g.strokeStyle='#050606';g.lineWidth=4;
  if(kind==='stone')for(let y=0;y<512;y+=64){g.strokeRect(-9,y,540,64);for(let x=(y/64%2)*64;x<512;x+=128)g.strokeRect(x,y,128,64)}
  if(kind==='wood')for(let x=0;x<512;x+=64)g.strokeRect(x,rnd(-300,0),64,rnd(400,800));
  if(kind==='marble'){g.strokeRect(0,0,256,256);g.strokeRect(256,256,256,256);g.lineWidth=1;g.strokeStyle='#aab8';
    for(let i=0;i<14;i++){let x=rnd(0,512),y=rnd(0,512);g.beginPath();g.moveTo(x,y);for(let j=0;j<8;j++)g.lineTo(x+=rnd(-40,60),y+=rnd(-30,30));g.stroke()}}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;
  const map=t.clone();map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map,bumpMap:t,bumpScale:2,roughness:rough});
}
const stone=mat('stone','#4b5351',3,2,.75),wood=mat('wood','#3a281c',2,2,.6),marble=mat('marble','#58625f',5,4,.18),rock=mat('rock','#222826',3,3,.6),iron=mat('rock','#3d2a20',1,1,.5);

/* ---------- world ---------- */
const walls=[];
function box(w,h,d,x,y,z,m,solid){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);scene.add(o);if(solid)walls.push({x,z,w:w/2,d:d/2,o});return o}
box(9,.4,20,-9.5,-.2,0,wood);box(10,.4,13,0,-.2,3.5,marble);box(10,.4,7,0,-.2,-6.5,wood);box(9,.4,20,9.5,-.2,0,rock);box(3,.4,10,0,-.2,15,wood);
const water=box(9,.02,19.6,9.5,.06,0,new THREE.MeshStandardMaterial({color:0x061416,roughness:.04,metalness:.6,transparent:true,opacity:.75}));
const wall=(w,d,x,z,m=stone)=>box(w,4,d,x,2,z,m,true);
wall(.4,20,-14,0);wall(.4,20,14,0);wall(12.8,.4,-7.6,10);wall(12.8,.4,7.6,10);
for(const x of[-5,5]){wall(.4,8.8,x,-5.6);wall(.4,8.8,x,5.6);box(.4,1,2.4,x,3.5,0,stone)}
wall(3.8,.4,-3.1,-3);wall(3.8,.4,3.1,-3);
for(let x=-14;x<=14;x+=3.5)wall(.7,.7,x,-10);
for(let x=-14;x<=14;x+=.5)box(.07,1.1,.07,x,.55,-10,iron);
box(28,.1,.12,0,1.1,-10,iron);walls.push({x:0,z:-10,w:14,d:.2});
for(const x of[-1.5,1.5])walls.push({x,z:15,w:.1,d:5});walls.push({x:0,z:20,w:2,d:.1});
const gate=box(2.4,3,.2,0,1.5,10,iron,true);
for(let i=0;i<70;i++){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(1,3)),rock);r.position.set(rnd(-22,22),rnd(-6,-3),rnd(-16,-11.5));r.rotation.set(rnd(0,3),rnd(0,3),0);scene.add(r)}
for(const[x,z]of[[-13.4,-6],[-13.4,5],[-10,9.4]])box(1,2.8,2.4,x,1.4,z,wood,true);
const boat=new THREE.Group();boat.add(new THREE.Mesh(new THREE.BoxGeometry(2,.8,3.5),wood),new THREE.Mesh(new THREE.SphereGeometry(.15),new THREE.MeshBasicMaterial({color:0xffb45a})));boat.children[1].position.y=1.4;boat.position.set(0,-.4,22.5);scene.add(boat);
const glow=c=>new THREE.MeshBasicMaterial({color:c});
const relays=[[-9,-9,'Study'],[13,6,'Basement']].map(([x,z,n])=>{box(.8,1.3,.4,x,1,z,iron,true);return{x,z,n,on:false,led:box(.2,.2,.1,x,1.4,z+.25,glow(0xff2a1a))}});
box(1.6,.9,.8,0,.45,-8,iron,true);const crt=box(.9,.6,.1,0,1.25,-7.9,glow(0x1d8a48));
const hides=[[-6,9],[4,8.8],[6,-8.8]].map(([x,z])=>{box(1.2,2.4,.9,x,1.2,z,wood,true);return{x,z}});

scene.add(new THREE.HemisphereLight(0x38566b,0x0b0806,.8));
const moon=new THREE.DirectionalLight(0x8fb3e0,.9);moon.position.set(-6,12,-18);scene.add(moon);
for(const[x,z,c,i]of[[-9,2,0xffa050,9],[9,-2,0xff1a10,8],[0,-7,0x30ff80,5]]){const l=new THREE.PointLight(c,i,12);l.position.set(x,2.6,z);scene.add(l)}
const torch=new THREE.SpotLight(0xffefd0,60,24,.45,.6,1.4);torch.position.set(.25,-.2,0);torch.target.position.set(0,0,-5);cam.add(torch,torch.target);scene.add(cam);

const house=new THREE.Group();house.position.set(14,3,-55);scene.add(house);
const beam=new THREE.Mesh(new THREE.ConeGeometry(5,60,20,1,true).translate(0,-30,0).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xbfd8ff,transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
house.add(beam);const sweep=new THREE.SpotLight(0xcfe0ff,4000,90,.09,.7,1.6);sweep.position.copy(house.position);scene.add(sweep,sweep.target);

const sea=new THREE.PlaneGeometry(180,90,90,50).rotateX(-Math.PI/2);
const ocean=new THREE.Mesh(sea,new THREE.MeshStandardMaterial({color:0x0a222b,roughness:.22,metalness:.55,flatShading:true}));ocean.position.set(0,-6,-56);scene.add(ocean);
const drops=new Float32Array(2400*3);for(let i=0;i<drops.length;i+=3)drops.set([rnd(-20,20),rnd(0,12),rnd(-28,-10.5)],i);
const rainG=new THREE.BufferGeometry();rainG.setAttribute('position',new THREE.BufferAttribute(drops,3));
scene.add(new THREE.Points(rainG,new THREE.PointsMaterial({color:0x9ab4c8,size:.05,transparent:true,opacity:.6})));

/* ---------- the Drowned Warden ---------- */
const warden=new THREE.Group(),coat=mat('rock','#101917',1,2,.25),skin=mat('rock','#78867c',1,1,.5);
function part(geo,m,x,y,z,rz=0){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.z=rz;warden.add(o);return o}
part(new THREE.CylinderGeometry(.18,.55,1.9,9),coat,0,1.15,0);part(new THREE.SphereGeometry(.23,12,10),skin,.1,2.3,.05).scale.y=1.4;
part(new THREE.CylinderGeometry(.07,.04,1.7,6),skin,-.42,1.15,0,-.15);part(new THREE.CylinderGeometry(.08,.05,1.35,6),coat,.45,1.35,0,.3);
for(const x of[.03,.19])part(new THREE.SphereGeometry(.03),glow(0xbfeee0),x,2.34,.26);
scene.add(warden);

/* ---------- state ---------- */
const P={pos:V(0,7),yaw:0,pitch:0,crouch:false,hidden:null,light:true,batt:100};
const E={pos:V(-10,0),state:'PATROL',goal:V(-9,5),t:0,seen:0};
let mode='menu',stage=0,open=false,time=0,flash=0,nextFlash=5,step=0,estep=0,beat=0,wet=[];
const hint=()=>{const n=relays.filter(r=>r.on).length;$('hint').textContent=!gate.visible?'The gate is open. Run to the boat.':n<2?`Power relays ${n}/2: study (west), basement (east)`:`Terminal is live, in the radio room. Stage ${stage+1} of 3`};
function room(p){return p.y>10?'P':p.x<-5?'W':p.x>5?'E':p.y<-3?'R':'F'}
const doors={W:[V(-5,0),V(1,0)],E:[V(5,0),V(-1,0)],R:[V(0,-3),V(0,1)],P:[V(0,10),V(0,-1)]};
function route(t){const a=room(E.pos),b=room(t);if(a===b)return t;const[d,n]=doors[a==='F'?b:a],dir=a==='F'?-1:1;
  const off=Math.abs((E.pos.x-d.x)*n.y-(E.pos.y-d.y)*n.x);return d.clone().addScaledVector(n,off>.4?dir*1.2:-dir*1.5)}
function collide(p,r){for(const w of walls){if(w.o&&!w.o.visible)continue;const dx=p.x-w.x,dz=p.y-w.z,ox=w.w+r-Math.abs(dx),oz=w.d+r-Math.abs(dz);
  if(ox>0&&oz>0){if(ox<oz)p.x+=Math.sign(dx)*ox;else p.y+=Math.sign(dz)*oz}}}
function sight(a,b){const n=Math.ceil(a.distanceTo(b)/.2),p=V();for(let i=1;i<n;i++){p.lerpVectors(a,b,i/n);
  if(walls.some(w=>w.o&&w.o.visible&&Math.abs(p.x-w.x)<w.w&&Math.abs(p.y-w.z)<w.d))return false}return true}
function alert(state,at){E.state=state;E.goal.copy(at);E.t=8}
const panTo=p=>{const dx=p.x-P.pos.x,dz=p.y-P.pos.y,d=Math.hypot(dx,dz)||1;return(dx*Math.cos(P.yaw)-dz*Math.sin(P.yaw))/d};

/* ---------- terminal ---------- */
const hex=()=>Math.floor(rnd(0,256)).toString(16).toUpperCase().padStart(2,'0');
function fail(){tone(110,.6,.8,'square');alert('INVESTIGATE',V(0,-6.5));render()}
function pass(){tone(880,.2,.15,'square');stage++;hint();if(stage<3)return render();
  closeTerm();gate.visible=false;hint();tone(70,.8,3,'sawtooth');for(let i=0;i<8;i++)tone(520,.15,.5,'triangle',i);alert('CHASE',P.pos)}
function button(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=()=>{tone(600,.1,.08,'square');fn()};$('stage').append(b);return b}
function text(s){const p=document.createElement('p');p.textContent=s;$('stage').append(p);return p}
function render(){const s=$('stage');s.textContent='';
  if(stage===0){const goal=Math.round(rnd(10,90));const p=text(`Tune the carrier to ${88+goal/5} MHz`);
    const r=document.createElement('input');r.type='range';r.value=0;s.append(r);const q=text('88 MHz');r.oninput=()=>q.textContent=`${88+r.value/5} MHz`;
    button('Lock frequency',()=>Math.abs(r.value-goal)<=2?pass():fail())}
  else if(stage===1){const goal=Math.floor(rnd(1,15));let v=0;text(`Route node 0x${goal.toString(16).toUpperCase()} (switches read 8 4 2 1)`);
    for(const bit of[8,4,2,1]){const b=button('0',()=>{v^=bit;b.textContent=v&bit?'1':'0'})}button('Send',()=>v===goal?pass():fail())}
  else{const code=[hex(),hex(),hex()].join('-');text(`Match signal ${code}`);const all=[code,...[0,1,2].map(i=>{const a=code.split('-');a[i]=[...a[i]].reverse().join('');if(a.join('-')===code)a[i]=hex();return a.join('-')})];
    all.sort(()=>Math.random()-.5).forEach(c=>button(c,()=>c===code?pass():fail()))}}
function openTerm(){open=true;$('term').hidden=false;document.exitPointerLock?.();render()}
function closeTerm(){open=false;$('term').hidden=true;lock()}
$('abort').onclick=closeTerm;

/* ---------- input ---------- */
const keys={};let joy=V(),drag={};
const lock=()=>{if(!touch)R.domElement.requestPointerLock?.()?.catch?.(()=>{})};
function action(){
  if(P.hidden){P.hidden=null;return}
  const near=(o,d=1.9)=>Math.hypot(P.pos.x-o.x,P.pos.y-o.z)<d;
  const r=relays.find(r=>!r.on&&near(r));if(r){r.on=true;r.led.material=glow(0x35ff70);tone(90,.8,.4,'square');hiss(900,.7,.3);alert('INVESTIGATE',P.pos);return hint()}
  if(near({x:0,z:-8})&&gate.visible){if(relays.every(r=>r.on))openTerm();return}
  const h=hides.find(h=>near(h));if(h){P.hidden=h;hiss(300,.4,.6);if(E.state==='CHASE'&&sight(E.pos,P.pos)&&E.pos.distanceTo(P.pos)<5)die()}
}
function press(k){if(mode!=='play')return;
  if(open){if(k==='KeyQ'||k==='Escape')closeTerm();return}
  if(k==='KeyF'){P.light=!P.light;tone(1800,.15,.04,'square')}if(k==='KeyC')P.crouch=!P.crouch;if(k==='KeyE')action();if(k==='Escape')pause()}
addEventListener('keydown',e=>{keys[e.code]=true;if(!e.repeat)press(e.code)});addEventListener('keyup',e=>keys[e.code]=false);
const look=(x,y,s)=>{P.yaw-=x*s;P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-y*s))};
addEventListener('mousemove',e=>{if(document.pointerLockElement)look(e.movementX,e.movementY,.0022)});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&mode==='play'&&!open&&!touch)pause()});
R.domElement.addEventListener('pointerdown',e=>{if(!touch)return lock();drag[e.pointerId]={x:e.clientX,y:e.clientY,move:e.clientX<innerWidth/2}});
addEventListener('pointermove',e=>{const d=drag[e.pointerId];if(!d)return;
  if(d.move)joy.set((e.clientX-d.x)/55,(e.clientY-d.y)/55).clampLength(0,1);
  else{look(e.clientX-d.x,e.clientY-d.y,.005);d.x=e.clientX;d.y=e.clientY}});
for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(drag[e.pointerId]?.move)joy.set(0,0);delete drag[e.pointerId]});
for(const b of document.querySelectorAll('[data-k]'))b.onpointerdown=()=>press(b.dataset.k);

/* ---------- flow ---------- */
function menu(msg,label){$('menu').hidden=false;$('msg').textContent=msg;$('go').textContent=label;$('hud').hidden=$('touch').hidden=$('slats').hidden=true;document.exitPointerLock?.()}
function pause(){mode='pause';ac?.suspend();menu('Paused','Resume')}
function die(){mode='dead';open=false;$('term').hidden=true;P.hidden=null;
  for(const f of[180,191,740,1130])tone(f,.5,1.2,'sawtooth');tone(40,1,1.5);setTimeout(()=>menu('The tide took you.','Retry'),1300)}
function reset(){P.pos.set(0,7);P.yaw=P.pitch=0;P.batt=100;P.light=true;P.crouch=false;P.hidden=null;E.pos.set(-10,0);E.state='PATROL';E.goal.set(-9,5);E.seen=0;
  stage=0;gate.visible=true;boat.position.set(0,-.4,22.5);for(const r of relays){r.on=false;r.led.material=glow(0xff2a1a)}}
$('go').onclick=()=>{initAudio();quality();if(mode!=='pause')reset();mode='play';$('menu').hidden=true;$('hud').hidden=false;$('touch').hidden=!touch;hint();lock()};
$('mute').onclick=()=>{muted=!muted;if(out)out.gain.value=muted?0:1;$('mute').textContent=muted?'Sound off':'Sound on'};

/* ---------- loop ---------- */
function updatePlayer(dt){
  let mx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x,my=(keys.KeyW?1:0)-(keys.KeyS?1:0)-joy.y;
  const len=Math.hypot(mx,my),run=!P.crouch&&(keys.ShiftLeft||joy.length()>.92);
  if(len>.1&&!open&&!P.hidden){const s=(P.crouch?1.6:run?4.6:2.7)*dt/Math.max(1,len),c=Math.cos(P.yaw),n=Math.sin(P.yaw);
    P.pos.x+=(c*mx-n*my)*s;P.pos.y+=(-n*mx-c*my)*s;collide(P.pos,.35);
    if((step-=dt)<0){step=run?.3:.55;const r=room(P.pos);hiss(r==='E'?2500:r==='F'?900:350,P.crouch?.15:run?.8:.4,r==='E'?.35:.15);
      if(run&&E.state!=='CHASE')alert('INVESTIGATE',P.pos)}}
  const at=P.hidden?V(P.hidden.x,P.hidden.z):P.pos;
  cam.position.set(at.x,P.crouch||P.hidden?1:1.65,at.y);cam.rotation.set(P.pitch,P.yaw,0);$('slats').hidden=!P.hidden;
  if(P.pos.y>18.5&&!gate.visible){mode='won';$('hud').hidden=$('touch').hidden=true;document.exitPointerLock?.();tone(75,.7,4,'sawtooth');setTimeout(()=>menu('The boat pulls away. You escaped Blackwater Manor.','Play again'),9000)}
}
function updateWarden(dt){
  const d=E.pos.distanceTo(P.pos),see=!P.hidden&&sight(E.pos,P.pos);
  const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),lit=see&&P.light&&d<12&&((E.pos.x-P.pos.x)*fx+(E.pos.y-P.pos.y)*fz)/d>.9;
  E.seen=lit?E.seen+dt:Math.max(0,E.seen-dt);
  if(see&&(E.seen>1.2||d<(P.crouch?2.5:P.light?6:3.5))){if(E.state!=='CHASE')tone(55,.9,2,'sawtooth');alert('CHASE',P.pos)}
  else if(E.state==='CHASE'){E.state='SEARCH';E.t=7}
  E.t-=dt;const to=route(E.goal),v=to.clone().sub(E.pos),far=v.length();
  const speed=E.state==='CHASE'?(gate.visible?3.5:3.9):E.state==='PATROL'?1.1:2;
  if(far>.15){E.pos.addScaledVector(v,Math.min(speed*dt/far,1));collide(E.pos,.4);warden.rotation.y=Math.atan2(v.x,v.y);
    if((estep-=dt)<0){estep=1.4/speed;hiss(500,Math.min(.9,3/(d+1)),.3,panTo(E.pos));
      const m=new THREE.Mesh(new THREE.CircleGeometry(.2,8).rotateX(-Math.PI/2),water.material);m.position.set(E.pos.x,.08,E.pos.y);scene.add(m);wet.push(m);
      if(wet.length>12){const o=wet.shift();scene.remove(o);o.geometry.dispose()}}}
  if(E.state!=='CHASE'&&(E.goal.distanceTo(E.pos)<.8||(E.state==='PATROL'&&E.t<-20))){
    const spots=[V(-9,5),V(-9,-6),V(0,2),V(9,-5),V(9,6),V(0,-6)];E.state='PATROL';E.t=0;E.goal.copy(spots[Math.floor(rnd(0,6))])}
  if(d<.9&&!P.hidden)die();
  warden.position.set(E.pos.x,Math.sin(time*3)*.04,E.pos.y);
}
let last=0;
R.setAnimationLoop(ms=>{
  const dt=Math.min((ms-last)/1000,.05);last=ms;if(mode==='pause')return R.render(scene,cam);time+=dt;
  const a=sea.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i);a.setY(i,Math.sin(x*.18+time*1.4)*1.1+Math.sin(z*.31+time*1.9)*.8+Math.sin((x+z)*.6+time*3)*.25)}a.needsUpdate=true;
  for(let i=1;i<drops.length;i+=3){drops[i]-=14*dt;if(drops[i]<-4)drops[i]=12}rainG.attributes.position.needsUpdate=true;
  house.rotation.y=time*.45;sweep.target.position.set(house.position.x+Math.sin(time*.45)*55,0,house.position.z+Math.cos(time*.45)*55);
  if((nextFlash-=dt)<0){nextFlash=rnd(8,20);flash=.25;const late=rnd(.6,2.5);hiss(160,1,4,rnd(-.5,.5),late)}
  flash-=dt;moon.intensity=flash>0?(Math.random()<.7?7:1):.9;scene.background.set(flash>0?0x4a5f78:0x07111a);
  let fear=0;
  if(mode==='play'){updatePlayer(dt);if(mode==='play')updateWarden(dt);
    const d=E.pos.distanceTo(P.pos);fear=E.state==='CHASE'?1:Math.max(0,1-d/12);
    P.batt=Math.max(0,Math.min(100,P.batt+(P.light?-.6:3)*dt));
    torch.intensity=P.light&&!P.hidden&&P.batt>0?(d<6&&Math.random()<.15?8:60):0;$('batt').style.width=P.batt*.4+'vw';
    if((beat-=dt)<0){beat=60/(60+95*fear);tone(52,.15+fear*.7,.18);tone(45,.1+fear*.5,.16,'sine',.18)}
    if(fear>.4&&Math.random()<dt*.3)hiss(1800,.12,1.5,rnd(-1,1));
    if(fear>.7){cam.position.x+=rnd(-.012,.012);cam.position.y+=rnd(-.012,.012)}
    const near=(x,z)=>Math.hypot(P.pos.x-x,P.pos.y-z)<1.9;
    $('prompt').textContent=P.hidden?'Use: leave wardrobe':relays.some(r=>!r.on&&near(r.x,r.z))?'Use: throw relay lever':near(0,-8)&&gate.visible?(relays.every(r=>r.on)?'Use: hack terminal':'No power'):hides.some(h=>near(h.x,h.z))?'Use: hide':'';
  }else if(mode==='menu'){cam.position.set(Math.sin(time*.1)*9,8,-27);cam.lookAt(0,0,0)}
  else if(mode==='won'){boat.position.z+=2*dt;cam.position.set(7,4,boat.position.z+8);cam.lookAt(0,1,2)}
  $('vig').style.boxShadow=`inset 0 0 ${80+fear*220}px #000`;
  R.render(scene,cam);
});
