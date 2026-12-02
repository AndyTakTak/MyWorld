import * as THREE from 'three/webgpu';
import {create as createStructures} from './structures/index.js';
import {create as createVegetation} from './vegetation/index.js';
import {create as createWater} from './water/index.js';
import {createRenderer,createPipeline,pixelRatioFor} from './render/pipeline.js';
import {createNoiseTextures} from './render/noise-textures.js';
import {createAtmosphere} from './render/atmosphere.js';
import {createLighting} from './render/lighting.js';
import {createTimeOfDay} from './render/timeofday.js';
import {createOrigin} from './render/origin.js';
import {createTerrainMaterial,horizonVisibility} from './render/terrain-material.js';
import {createTerrainChunks} from './render/terrain-chunks.js';
import {LAYER,g} from './render/globals.js';
import {createWorld} from './world/world.js';
import {createStreamer} from './world/streamer.js';
import {SEED,START_Z,LAYOUT_BEGIN_Z} from './world/config.js';
import {clamp} from './core/math.js';
import {createCarModel} from './car-model.js';
import {driveStep} from './vehicle-physics.js';
import {flightStep,FLY_SPEED,BOOST_SPEED} from './free-camera.js';
import {newEconomy,consume,service,validEconomy} from './economy.js';
import {createRoad,createServiceModel} from './road.js';
import {createRoadNetwork,ROAD_HALF} from './road-network.js';
import {createConsist} from './train/consist.js';
import {create as createTrain} from './train/index.js';
import {create as createEffects} from './effects/index.js';
import {createWorldMap} from './world-map.js';

const ui=Object.fromEntries(['overlay','status','start','hud','readout','reticle'].map(id=>[id,document.getElementById(id)]));
const keys=new Set();
let locked=false, yaw=Math.PI, pitch=-0.03, showHud=true;
let targetYaw=yaw,targetPitch=pitch, lockAt=0;
const lookLimit=Math.PI/2-0.09;
let sensitivity=0.0012;
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
function updateLook(dt){
  const k=1-Math.exp(-dt/0.04);
  yaw=wrapAngle(yaw+wrapAngle(targetYaw-yaw)*k);
  pitch=clamp(pitch+(targetPitch-pitch)*k,-lookLimit,lookLimit);
}
const eye=1.69, walkSpeed=2.1, runSpeed=5.8;
const world=createWorld(SEED), {track,terrain:land}=world;
const player={x:track.X(START_Z)+25,z:START_Z,y:0,vy:0,grounded:true,distance:0};
const minZ=LAYOUT_BEGIN_Z+1200;
const roads=createRoadNetwork(world,minZ);
const consist=createConsist(track);
let trainS=track.sOfZ(START_Z+180),trainTime=0;
const trainSpeed=14;
const economy=newEconomy();
function makeSite(name,z){
  // Deterministically choose a safe, non-bridge/non-tunnel section.
  for(let i=0;i<60;i++,z+=15){
    const st=land.lineStateAt(z), x=roads.roadX(0,z)+9;
    if(!st.bridge&&!st.tunnel&&land.waterLevelAt(x,z)===null&&Math.abs(land.height(x,z,true)-roads.laneY(0,z))<2)return {name,z,x,y:land.height(x,z,true)};
  }
  return {name,z,x:roads.roadX(0,z)+9,y:land.height(roads.roadX(0,z)+9,z,true)};
}
const sites=[makeSite('Brzeziny',START_Z),makeSite('Kamienica',START_Z+1200)];
const nearSite=()=>sites.findIndex(s=>Math.hypot(player.x-s.x,player.z-s.z)<20);
function interact(action){
  if(flying)return;
  const n=nearSite();
  if(n<0){tell('Podejdź lub podjedź do punktu obsługi');return;}
  if(Math.abs(car.speed)>.8){tell('Zatrzymaj samochód');return;}
  if(Math.hypot(car.x-sites[n].x,car.z-sites[n].z)>25){tell('Podjedź samochodem do punktu obsługi');return;}
  tell(service(economy,n,action));
}
const saveKey='myworld-borderroads-classic-v3';
function snapshot(){return {version:3,seed:SEED,player:{...player},car:{...car,speed:0},economy:{...economy},driving,yaw,pitch};}
function applySave(s){
  if(!s||s.version!==3||s.seed!==SEED||!validEconomy(s.economy))throw Error('Nieprawidłowy zapis świata');
  for(const [obj,fields] of [[s.player,['x','y','z','distance']],[s.car,['x','y','z','heading','steer','wheelAngle']]]){
    if(!obj||!fields.every(k=>Number.isFinite(obj[k]))||obj.z<minZ||obj.z>1e8||Math.abs(obj.x-track.X(obj.z))>1100)throw Error('Nieprawidłowa pozycja');
  }
  Object.assign(player,s.player,{vy:0,grounded:true});Object.assign(car,s.car,{speed:0,steer:0,yawRate:0,pitchVelocity:0,rollVelocity:0,wheelTravel:[0,0,0,0]});car.y=floorAt(car.x,car.z);player.y=floorAt(player.x,player.z);
  Object.assign(economy,s.economy);driving=s.driving===true;chase=true;flying=false;previousLook=null;
  if(driving)Object.assign(player,{x:car.x,y:car.y,z:car.z});
  yaw=targetYaw=Number.isFinite(s.yaw)?wrapAngle(s.yaw):car.heading;
  pitch=targetPitch=Number.isFinite(s.pitch)?clamp(s.pitch,-lookLimit,lookLimit):0;
}
function saveLocal(){try{localStorage.setItem(saveKey,JSON.stringify(snapshot()));tell('Zapisano grę');}catch{tell('Zapis lokalny niedostępny: użyj eksportu JSON w menu');}}

const car={x:0,y:0,z:0,heading:Math.PI,speed:0,steer:0,wheelAngle:0};
let driving=false,chase=true,notice='',noticeUntil=0;
let flying=false, previousLook=null;
const fly={x:0,y:0,z:0};
function tell(message){notice=message;noticeUntil=clock()+2200;}
function driveGround(x,z,previousY){
  if(z<minZ||Math.abs(x-track.X(z))>1098)return NaN;
  const y=floorAt(x,z,previousY);
  const water=land.waterLevelAt(x,z);
  if(water!==null&&y<water-.10)return NaN;
  if(Math.abs(land.perpendicularD(x,z))<2.2)return NaN;
  return y;
}
function resetCar(){
  driving=false;chase=true;
  car.z=sites[0].z+3;car.x=roads.roadX(0,car.z)+1.4;
  car.y=floorAt(car.x,car.z);car.heading=Math.PI;car.speed=car.steer=car.wheelAngle=car.yawRate=car.pitch=car.roll=car.pitchVelocity=car.rollVelocity=0;car.gear=1;car.wheelTravel=[0,0,0,0];
}
function toggleCar(){
  if(driving){
    if(Math.abs(car.speed)>.8){tell('Stop the car before exiting');return;}
    for(const s of [-1,1]){
      const x=car.x+s*Math.cos(car.heading)*1.8,z=car.z-s*Math.sin(car.heading)*1.8;
      const y=driveGround(x,z,car.y);
      if(!Number.isFinite(y)||Math.abs(y-car.y)>1.2)continue;
      player.x=x;player.y=y;player.z=z;player.vy=0;player.grounded=true;
      driving=false;car.speed=0;targetYaw=yaw=car.heading;targetPitch=pitch=0;
      tell('On foot');return;
    }
    tell('No safe place to exit');return;
  }
  if(Math.hypot(player.x-car.x,player.z-car.z)>4.5){tell('Walk closer to the car (E)');return;}
  driving=true;chase=true;player.x=car.x;player.y=car.y;player.z=car.z;player.vy=0;
  targetYaw=yaw=car.heading;targetPitch=pitch=-.12;keys.clear();
  tell('Driving: WASD, Space brake, C camera');
}
function tickCar(dt){
  if(!locked)return;
  const dx=car.x,dz=car.z;
  if(economy.fuel<=0||economy.wear>=100){car.speed=0;return;}
  const delta=driveStep(car,{forward:keys.has('KeyW'),reverse:keys.has('KeyS'),steer:Number(keys.has('KeyA'))-Number(keys.has('KeyD')),brake:keys.has('Space'),grip:roads.onRoad(car.x,car.z)?.95:.48},dt,driveGround);
  yaw=wrapAngle(yaw+delta);targetYaw=wrapAngle(targetYaw+delta);
  player.x=car.x;player.y=car.y;player.z=car.z;
  const metres=Math.hypot(car.x-dx,car.z-dz);player.distance+=metres;consume(economy,metres,!roads.onRoad(car.x,car.z));
}
const clock=()=>performance.now();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function floorAt(x,z,previousY=Infinity){
  if(roads.nearest(x,z).distance<ROAD_HALF+1.3)return roads.surface(x,z);
  const natural=land.height(x,z,true),d=Math.abs(land.perpendicularD(x,z)),state=land.lineStateAt(z);
  if(d<1.6&&(state.bridge||state.tunnel)&&Math.abs(previousY-track.Y(z))<3)return track.Y(z);
  if(d<1.6&&!state.bridge&&!state.tunnel)return Math.max(natural,track.Y(z)-.17);
  return natural;
}
function reset(){
  player.z=sites[0].z;player.x=roads.roadX(0,player.z)-1.4;
  player.y=floorAt(player.x,player.z);player.vy=0;player.grounded=true;player.distance=0;
  yaw=targetYaw=Math.PI;pitch=targetPitch=-0.03;
}
reset();resetCar();
function tickPlayer(dt){
  if(!locked){keys.clear();return;}
  const f=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);
  const s=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
  const norm=Math.hypot(f,s)||1;
  const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight'))?runSpeed:walkSpeed;
  const dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed*dt/norm;
  const dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed*dt/norm;
  // Sliding along blocked axes rather than entering deep water or steep cliffs.
  for(const [a,b] of [[dx,0],[0,dz]]){
    const x=player.x+a,z=Math.max(minZ,player.z+b);
    if(Math.abs(x-track.X(z))>1100) continue;
    if(Math.hypot(x-car.x,z-car.z)<1.15 && Math.hypot(x-car.x,z-car.z)<Math.hypot(player.x-car.x,player.z-car.z))continue;
    const floor=floorAt(x,z,player.y), old=floorAt(player.x,player.z,player.y);
    const water=land.waterLevelAt(x,z);
    if(water!==null&&floor<water-0.18) continue;
    if(floor-old>Math.max(0.18,Math.hypot(a,b)*1.25)) continue;
    player.distance+=Math.hypot(x-player.x,z-player.z);player.x=x;player.z=z;
  }
  const floor=floorAt(player.x,player.z,player.y);
  if(player.grounded&&keys.has('Space')){player.vy=4.5;player.grounded=false;keys.delete('Space');}
  player.vy-=9.81*dt;player.y+=player.vy*dt;
  if(player.y<=floor){player.y=floor;player.vy=0;player.grounded=true;}else player.grounded=false;
}
async function boot(){
  ui.status.textContent='Initializing WebGPU…';
  const renderer=await createRenderer();
  const canvas=renderer.domElement;document.body.prepend(canvas);
  const scene=new THREE.Scene();
  const carModel=createCarModel();scene.add(carModel.root);
  const camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,0.12,14000);
  camera.rotation.order='YXZ';camera.layers.enable(LAYER.NO_REFLECT);
  function resize(){renderer.setPixelRatio(pixelRatioFor(innerWidth,innerHeight));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
  resize();
  const textures=createNoiseTextures();
  const atmosphere=createAtmosphere({renderer,scene,textures});
  const lighting=createLighting({scene,camera,renderer,atmosphere});
  const post=createPipeline({renderer,scene,camera});
  addEventListener('resize',()=>{resize();lighting.cameraChanged();});
  const tod=createTimeOfDay({start:0.1,speed:0.32});
  atmosphere.apply(tod.params);lighting.apply(tod.params);
  const origin=createOrigin(),streamer=createStreamer(world);
  const terrain=createTerrainChunks({scene,origin,material:createTerrainMaterial({textures,atmosphere}),trackY:track.Y});
  streamer.onChunk({add:d=>roads.clearPlants(d),remove(){}});
  streamer.onChunk(terrain);
  streamer.onChunk(createRoad(scene,origin,roads,world));
  const serviceModels=sites.map(site=>{const m=createServiceModel(site);scene.add(m);return m;});
  const ctx={THREE,renderer,scene,camera,post,world,consist,origin,streamer,atmosphere,lighting,textures,tod,LAYER,g,horizonVisibility,params:new URLSearchParams(location.search)};
  const mods=[];
  for(const [label,factory] of [['Buildings and bridges',createStructures],['Original train',createTrain],['Trees and fields',createVegetation],['Lakes and rivers',createWater],['Steam and birds',createEffects]]){
    ui.status.textContent='Preparing '+label.toLowerCase()+'…';await sleep(20);
    const m=await factory(ctx);mods.push(m);
    if(m.addChunk)streamer.onChunk({add:d=>m.addChunk(d),remove:i=>m.removeChunk(i)});
    if(m.addSegment)streamer.onSegment({add:(s,w)=>m.addSegment(s,w),remove:s=>m.removeSegment(s)});
  }
  const cameraTrue=new THREE.Vector3();
  const frame={dt:0,time:0,sFront:0,speed:0,originZ:0,camera,cameraTrue,shotId:'walk',interior:false,tunnelFactor:0,trainInTunnel:false,params:tod.params,director:false,jumped:false,cut:0,clearPoles:null,dazzle:0};
  let focus=Infinity, dirty=true, resetRequested=false;
  function toggleFlight(){
    if(!flying){
      previousLook={yaw,pitch,targetYaw,targetPitch};
      fly.x=cameraTrue.x;fly.y=cameraTrue.y;fly.z=cameraTrue.z;
      // Preserve the actual camera direction, including third-person view.
      const euler=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');
      yaw=targetYaw=wrapAngle(euler.y);pitch=targetPitch=clamp(euler.x,-lookLimit,lookLimit);
      if(driving)car.speed=car.steer=0;
      flying=true;tell('Free camera: WASD, Space/Ctrl, Shift boost, F return');
    }else{
      flying=false;
      ({yaw,pitch,targetYaw,targetPitch}=previousLook);
      previousLook=null;
      resetRequested=true;
      tell(driving?'Back in the car':'Back on foot');
    }
    keys.clear();
  }
  function tickFlight(dt){
    if(!locked)return;
    const boost=keys.has('ShiftLeft')||keys.has('ShiftRight');
    const next=flightStep(fly,yaw,pitch,{
      forward:Number(keys.has('KeyW'))-Number(keys.has('KeyS')),
      strafe:Number(keys.has('KeyD'))-Number(keys.has('KeyA')),
      vertical:Number(keys.has('Space'))-Number(keys.has('ControlLeft')||keys.has('ControlRight')),
      boost
    },dt);
    next.z=Math.max(minZ,next.z);
    const center=track.X(next.z);
    next.x=clamp(next.x,center-2200,center+2200);
    const ground=land.height(next.x,next.z,true);
    next.y=clamp(next.y,ground+.45,ground+1800);
    Object.assign(fly,next);
  }
  function step(dt, jump=false){
    // Real elapsed time, with small physics substeps: speed does not change with view-dependent GPU load.
    updateLook(dt);
    const steps=Math.max(1,Math.ceil(dt/(1/120)));
    for(let i=0;i<steps;i++){if(flying)tickFlight(dt/steps);else if(driving)tickCar(dt/steps);else tickPlayer(dt/steps);}
    frame.time+=dt;
    const viewZ=flying?fly.z:player.z;
    trainTime+=dt;
    const phase=track.sOfZ(START_Z+180)+trainTime*trainSpeed,viewS=track.sOfZ(viewZ);
    trainS=phase+Math.round((viewS-phase)/3200)*3200;
    if(trainS<200)trainS+=Math.ceil((200-trainS)/3200)*3200;
    consist.update(trainS,trainTime,trainSpeed);
    const shifted=origin.update(viewZ);
    if(Math.abs(viewZ-focus)>40||jump){focus=viewZ;streamer.setFocus(focus);}
    streamer.apply(jump?12:flying?5:2);
    carModel.update(car,origin.z,driving&&!chase&&!flying);
    serviceModels.forEach((m,i)=>{const s=sites[i];m.position.set(s.x,s.y,s.z-origin.z);m.visible=Math.abs(s.z-viewZ)<3000;});
    if(flying){
      cameraTrue.set(fly.x,fly.y,fly.z);
      camera.position.set(fly.x,fly.y,fly.z-origin.z);
      camera.rotation.set(pitch,yaw,0,'YXZ');
    }else if(driving&&chase){
      const distance=6.4, tilt=clamp(-pitch+.30,.12,1.18);
      const horizontal=distance*Math.cos(tilt);
      const x=car.x+Math.sin(yaw)*horizontal,z=car.z+Math.cos(yaw)*horizontal;
      const y=Math.max(car.y+1.05+distance*Math.sin(tilt),floorAt(x,z)+.55);
      cameraTrue.set(x,y,z);
      camera.position.set(x,y,z-origin.z);
      camera.lookAt(car.x,car.y+.9,car.z-origin.z);
    }else{
      const seatX=driving?-.40:0, seatZ=driving?-.18:0;
      const x=player.x+seatX*Math.cos(car.heading)+seatZ*Math.sin(car.heading);
      const z=player.z-seatX*Math.sin(car.heading)+seatZ*Math.cos(car.heading);
      cameraTrue.set(x,player.y+(driving?1.39:eye),z);
      camera.position.set(x,cameraTrue.y,z-origin.z);
      camera.rotation.set(pitch,yaw,0,'YXZ');
    }
    camera.updateMatrixWorld(true);
    lighting.cameraChanged();
    tod.update(dt);if(tod.wantsNewDay){tod.newDay();dirty=true;}
    atmosphere.apply(tod.params);lighting.apply(tod.params);
    atmosphere.uniforms.valleyBase.value=track.Y(viewZ)-33;
    const st=land.lineStateAt(cameraTrue.z);
    const inTunnel=st.tunnel&&Math.abs(land.perpendicularD(cameraTrue.x,cameraTrue.z))<4&&cameraTrue.y<track.Y(cameraTrue.z)+3;
    frame.tunnelFactor=inTunnel?1:0;
    atmosphere.uniforms.hazeScale.value=inTunnel?0.12:1;
    renderer.toneMappingExposure=tod.params.exposure*(inTunnel?2.1:1);
    post.setGlare(inTunnel?0.35:0,0);
    terrain.follow(viewZ,origin.z);
    Object.assign(frame,{dt,originZ:origin.z,sFront:trainS,speed:trainSpeed,time:trainTime,trainInTunnel:land.lineStateAt(consist.vehicles[0].position.z).tunnel,jumped:jump,params:tod.params});
    if(jump){frame.cut++;for(const m of mods)m.onJump?.(frame);dirty=true;}
    for(const m of mods)m.update?.(frame);
    atmosphere.follow(cameraTrue,camera,canvas.height);
    atmosphere.update(dt,tod.params,dirty||shifted);dirty=false;
  }
  ui.status.textContent='Streaming the countryside…';
  origin.update(player.z);focus=player.z;streamer.setFocus(focus);
  const deadline=clock()+40000;
  while(!streamer.isReady(player.z,600,1300)){
    streamer.apply(6);
    if(clock()>deadline)throw Error('World generation timed out');
    await sleep(16);
  }
  step(0,true);
  ui.status.textContent='Compiling landscape shaders…';
  await post.scenePass.compileAsync(renderer);
  for(const m of mods)m.warmup?.(true);
  const saved=[];
  scene.traverse(o=>{if(o.isLight)return;saved.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;});
  function render(){lighting.beforeRender();post.render();}
  async function once(){return new Promise((resolve,reject)=>renderer.setAnimationLoop(()=>{renderer.setAnimationLoop(null);try{render();resolve();}catch(e){reject(e);}}));}
  await once();
  for(const [o,v,c] of saved){o.visible=v;o.frustumCulled=c;}
  for(const m of mods)m.warmup?.(false);
  atmosphere.refreshEnvironment();
  await once();await renderer.backend.device.queue.onSubmittedWorkDone();
  ui.status.textContent='Oryginalny krajobraz Golden Line, osobna kolej i nowe drogi. E: samochód, M: mapa, J: transport. Zapis wcześniejszej wersji nie pasuje do tej mapy.';
  document.getElementById('exportSave').onclick=()=>{
    const blob=new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='drogi-pogranicza.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  document.getElementById('importSave').onchange=async e=>{
    try{const file=e.target.files[0];if(!file)return;applySave(JSON.parse(await file.text()));resetRequested=true;ui.status.textContent='Wczytano zapis. Kliknij, aby kontynuować.';}
    catch(err){ui.status.textContent=err.message;}e.target.value='';
  };
  document.getElementById('loadSave').onclick=()=>{
    try{const raw=localStorage.getItem(saveKey);if(!raw)throw Error('Brak lokalnego zapisu');applySave(JSON.parse(raw));resetRequested=true;ui.status.textContent='Wczytano zapis.';}catch(err){ui.status.textContent=err.message;}
  };
  ui.start.disabled=false;
  const slider=document.getElementById('sensitivity');
  slider.addEventListener('input',()=>{sensitivity=Number(slider.value)*0.0001;document.getElementById('sensitivityValue').textContent=slider.value;});
  let mapOpen=false;
  async function captureMouse(){
    try{await canvas.requestPointerLock({unadjustedMovement:true});}
    catch(e){try{await canvas.requestPointerLock();}catch(err){ui.status.textContent='Mouse capture failed: '+err.message;ui.overlay.hidden=false;}}
  }
  const worldMap=createWorldMap({world,sites,player,car,fly,economy,isFlying:()=>flying,minZ,onClose:closeMap,roads,trainAt:()=>consist.vehicles[0].position});
  function openMap(){
    if(mapOpen)return;
    mapOpen=true;locked=false;keys.clear();ui.overlay.hidden=true;ui.reticle.hidden=true;
    worldMap.show();
    if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  function closeMap(resume){
    if(!mapOpen)return;
    mapOpen=false;worldMap.hide();keys.clear();ui.overlay.hidden=false;ui.reticle.hidden=true;
    ui.status.textContent='Pauza. Kliknij, aby kontynuować.';ui.start.textContent='Wróć do gry';
    if(resume)captureMouse();
  }
  ui.start.addEventListener('click',captureMouse);
  document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;lockAt=clock();targetYaw=yaw;targetPitch=pitch;keys.clear();ui.overlay.hidden=locked||mapOpen;ui.reticle.hidden=!locked||!showHud||mapOpen;if(!locked&&!mapOpen){ui.start.textContent='Resume exploring';ui.status.textContent='Paused. Click to continue.';}});
  document.addEventListener('mousemove',e=>{
    if(!locked||clock()-lockAt<100)return;
    const dx=e.movementX,dy=e.movementY;
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    // Ignore pointer-lock discontinuities, not ordinary mouse motion.
    if(Math.abs(dx)>1000||Math.abs(dy)>1000)return;
    targetYaw=wrapAngle(targetYaw-dx*sensitivity);
    targetPitch=clamp(targetPitch-dy*sensitivity,-lookLimit,lookLimit);
  });
  addEventListener('keydown',e=>{if(mapOpen){if(e.code==='KeyM'&&!e.repeat){e.preventDefault();closeMap(true);}else if(e.code==='Escape'&&!e.repeat){e.preventDefault();closeMap(false);}return;}if(!locked)return;if(e.code==='KeyM'&&!e.repeat){e.preventDefault();openMap();return;}if(['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight'].includes(e.code)){keys.add(e.code);e.preventDefault();}if(e.repeat)return;if(e.code==='KeyJ')interact('job');if(e.code==='KeyB')interact('fuel');if(e.code==='KeyN')interact('repair');if(e.code==='Digit1')interact('buy');if(e.code==='Digit2')interact('sell');if(e.code==='KeyK')saveLocal();if(e.code==='KeyF'){toggleFlight();}if(e.code==='KeyE'&&!flying){toggleCar();}if(e.code==='KeyC'&&driving&&!flying){chase=!chase;targetYaw=yaw=car.heading;targetPitch=pitch=-.12;}if(e.code==='KeyR'){flying=false;previousLook=null;reset();resetCar();resetRequested=true;if(economy.fuel<=0)economy.fuel=.5;if(economy.wear>=100)economy.wear=95;}if(e.code==='KeyT'){tod.set(tod.t<.4?.62:tod.t<.85?1:.1);dirty=true;}if(e.code==='KeyH'){showHud=!showHud;ui.hud.hidden=!showHud;ui.reticle.hidden=!showHud;}});
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  let last=clock(),fps=60,display=0;
  renderer.setAnimationLoop(()=>{
    const now=clock(),raw=Math.max(0.001,(now-last)/1000);last=now;
    if(mapOpen)return;
    fps=fps*.95+(.05/raw);
    const jump=resetRequested;resetRequested=false;
    step(Math.min(raw,0.25),jump);render();
    if(now-display>250){display=now;ui.readout.textContent=(flying?'FREE CAMERA | '+Math.round((keys.has('ShiftLeft')||keys.has('ShiftRight')?BOOST_SPEED:FLY_SPEED)*3.6)+' km/h max | '+Math.round(fly.y-land.height(fly.x,fly.z,true))+' m AGL | F return':driving?Math.round(Math.abs(car.speed)*3.6)+' km/h · '+(car.gear<0?'R':car.gear||1)+' · '+Math.round(car.rpm||850)+' rpm'+' | E exit · C camera':Math.round(player.distance)+' m explored | '+(Math.hypot(player.x-car.x,player.z-car.z)<4.5?'E enter car':'On foot'))+' | '+Math.round(fps)+' FPS | '+(tod.t<.4?'Golden hour':tod.t<.8?'Sunset':'Blue hour');document.getElementById('notice').textContent=clock()<noticeUntil?notice:'';
      const n=nearSite(),dest=economy.job?sites[economy.job.to]:sites[n===0?1:0];
      const distance=Math.hypot(player.x-dest.x,player.z-dest.z);
      const bearing=dest.z>=player.z?'na północ (+Z)':'na południe (-Z)';
      document.getElementById('economy').textContent=economy.money.toFixed(0)+' kor. | Paliwo '+economy.fuel.toFixed(1)+' l | Zużycie '+economy.wear.toFixed(0)+'% | Towar '+economy.goods+'/4 | Dostawy '+economy.deliveries;
      document.getElementById('mission').textContent=(economy.job?'Ładunek: '+dest.name+' / '+economy.job.pay+' kor.':'Cel: '+dest.name)+' · '+Math.round(distance)+' m '+bearing;
      document.getElementById('services').textContent=n>=0&&!flying?sites[n].name+' | J transport · B paliwo (3 kor./l) · N naprawa (12 kor.) · 1 kup ('+(n===0?5:11)+') · 2 sprzedaj ('+(n===0?4:9)+')':economy.fuel<=0?'Brak paliwa - R powrót awaryjny do Brzezin':'M mapa · F kamera · K zapis · E samochód';}
  });
  window.__myworld={player,car,economy,sites,world,roads,consist,renderer,camera,get driving(){return driving;},get flying(){return flying;},fly,ready:true};
}
boot().catch(e=>{console.error(e);ui.status.textContent='Unable to start: '+e.message+' — use Chrome or Edge with WebGPU enabled.';ui.start.disabled=true;});
