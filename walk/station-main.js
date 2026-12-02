import * as THREE from 'three/webgpu';
import {create as createTrain} from '@mod/train';
import {create as createStructures} from '@mod/structures';
import {create as createVegetation} from '@mod/vegetation';
import {create as createWater} from '@mod/water';
import {create as createEffects} from '@mod/effects';
import {create as createAudio} from '@mod/audio';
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
import {SEED,START_Z} from './world/config.js';
import {planTown} from './world/town.js';
import {createConsist,CAMERA_COACH,COACH} from './train/consist.js';
import {createService,advance,board,leave} from './station-service.js';
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const keys=new Set();
let locked=false,lookYaw=0,lookPitch=0,targetYaw=0,targetPitch=0,lockAt=0,notice='',noticeUntil=0;
function tell(s){notice=s;noticeUntil=performance.now()+2400;}
async function boot(){
 const status=$('status'),start=$('start');
 status.textContent='Uruchamianie WebGPU…';
 const renderer=await createRenderer(),canvas=renderer.domElement;
 document.body.prepend(canvas);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,.08,14000);
 camera.rotation.order='YXZ';camera.layers.enable(LAYER.NO_REFLECT);
 function resize(){renderer.setPixelRatio(pixelRatioFor(innerWidth,innerHeight));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
 resize();
 const textures=createNoiseTextures(),atmosphere=createAtmosphere({renderer,scene,textures}),lighting=createLighting({scene,camera,renderer,atmosphere}),post=createPipeline({renderer,scene,camera});
 addEventListener('resize',()=>{resize();lighting.cameraChanged();});
 const tod=createTimeOfDay({start:.1,speed:.32});atmosphere.apply(tod.params);lighting.apply(tod.params);
 const world=createWorld(SEED),{track,layout}=world,consist=createConsist(track);
 const coach=consist.vehicles[CAMERA_COACH],origin=createOrigin(),streamer=createStreamer(world);
 const terrain=createTerrainChunks({scene,origin,material:createTerrainMaterial({textures,atmosphere}),trackY:track.Y});streamer.onChunk(terrain);
 const ctx={THREE,renderer,scene,camera,post,world,consist,origin,streamer,atmosphere,lighting,textures,tod,LAYER,g,horizonVisibility,params:new URLSearchParams(location.search)};
 const modules={},trainRoots=[];
 for(const [name,label,factory] of [['structures','Stacje i zabudowania',createStructures],['train','Oryginalny skład',createTrain],['vegetation','Lasy i pola',createVegetation],['water','Woda',createWater],['effects','Para i ptaki',createEffects],['audio','Dźwięk',createAudio]]){
   status.textContent=label+'…';await sleep(16);
   const before=new Set(scene.children),m=await factory(ctx);modules[name]=m||{};
   if(name==='train')trainRoots.push(...scene.children.filter(o=>!before.has(o)));
   if(m?.addChunk)streamer.onChunk({add:d=>m.addChunk(d),remove:i=>m.removeChunk(i)});
   if(m?.addSegment)streamer.onSegment({add:(s,w)=>m.addSegment(s,w),remove:s=>m.removeSegment(s)});
 }
 const mods=Object.values(modules),audio=modules.audio;
 let station=layout.nextOfType('town',START_Z),plan=planTown(station),st=plan.station;
 function stopFor(s){return track.sOfZ(planTown(s).station.zc)+coach.centre;}
 const train=createService(stopFor(station));
 let nextStation=null,elapsed=0,focus=Infinity,dirty=true,cut=0,jump=true;
 const player={d:st.side*(st.platformInner+1.05),z:st.zc-8};
 const inside={x:0,z:-5.5,seated:false};
 const cameraTrue=new THREE.Vector3(),q=new THREE.Quaternion(),localQ=new THREE.Quaternion(),euler=new THREE.Euler(0,0,0,'YXZ');
 function faceRail(){lookYaw=targetYaw=st.side>0?Math.PI/2:-Math.PI/2;lookPitch=targetPitch=-.025;}
 faceRail();
 const frame={dt:0,time:0,sFront:train.s,speed:train.speed,originZ:0,camera,cameraTrue,shotId:'walk',interior:false,tunnelFactor:0,trainInTunnel:false,params:tod.params,director:false,jumped:false,cut:0,clearPoles:null,dazzle:0};
 function setStation(s){station=s;plan=planTown(s);st=plan.station;player.d=st.side*(st.platformInner+1.05);player.z=st.zc-8;}
 function doorDistance(){const p=consist.localToWorld(CAMERA_COACH,st.side*1.4,COACH.floorY,-8.2);return Math.hypot(track.X(player.z)+player.d-p.x,player.z-p.z);}
 function interact(){
   if(train.phase!=='dwell'){tell('Poczekaj, aż pociąg zatrzyma się na stacji.');return;}
   if(train.aboard){leave(train);if(nextStation){setStation(nextStation);nextStation=null;}else setStation(station);faceRail();tell('Jesteś na peronie.');}
   else{
     if(doorDistance()>4.5){tell('Podejdź do wejścia do wagonu (E).');return;}
     board(train);inside.x=0;inside.z=-5.5;inside.seated=false;lookYaw=targetYaw=Math.PI;lookPitch=targetPitch=0;tell('W wagonie. WASD: przejście, V: miejsce przy oknie.');
   }
   keys.clear();jump=true;
 }
 function move(dt){
   if(!locked)return;
   const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),s=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),n=Math.max(1,Math.hypot(f,s));
   const speed=train.aboard?1.6:keys.has('ShiftLeft')||keys.has('ShiftRight')?4.6:2.1;
   const dx=(-Math.sin(lookYaw)*f+Math.cos(lookYaw)*s)*speed*dt/n,dz=(-Math.cos(lookYaw)*f-Math.sin(lookYaw)*s)*speed*dt/n;
   if(train.aboard){if(!inside.seated){inside.x=clamp(inside.x+dx,-.28,.28);inside.z=clamp(inside.z+dz,-6.9,6.9);}}
   else {player.d=st.side*clamp(st.side*(player.d+dx),st.platformInner+.65,st.platformOuter-.65);player.z=clamp(player.z+dz,st.zc-st.platformLen/2+1,st.zc+st.platformLen/2-1);}
 }
 const hidden=new Map();
 function restoreTrain(){for(const [o,v] of hidden)o.visible=v;hidden.clear();}
 function hideTrain(){for(const o of trainRoots){if(o.isLight){hidden.set(o,o.visible);o.visible=false;}else{hidden.set(o,o.visible);o.visible=false;}}const smoke=modules.effects?.debug?.mesh;if(smoke){hidden.set(smoke,smoke.visible);smoke.visible=false;}}
 function step(dt){
   elapsed+=dt;
   const k=1-Math.exp(-dt/.04);lookYaw=wrap(lookYaw+wrap(targetYaw-lookYaw)*k);lookPitch=clamp(lookPitch+(targetPitch-lookPitch)*k,-1.45,1.45);
   move(dt);
   advance(train,dt,()=>{nextStation=layout.nextOfType('town',(nextStation||station).zc);return stopFor(nextStation);});
   if(train.jump)jump=true;
   consist.update(train.s,elapsed,train.speed);
   if(train.aboard){
     const x=inside.seated?st.side*.86:inside.x,y=COACH.floorY+(inside.seated?1.18:1.55),z=inside.seated?-.75:inside.z;
     consist.localToWorld(CAMERA_COACH,x,y,z,cameraTrue);
     q.copy(coach.quaternion);localQ.setFromEuler(euler.set(lookPitch,lookYaw,0,'YXZ'));camera.quaternion.copy(q.multiply(localQ));
   }else{
     cameraTrue.set(track.X(player.z)+player.d,track.Y(player.z)+.92+1.69,player.z);
     camera.rotation.set(lookPitch,lookYaw,0,'YXZ');
   }
   const shifted=origin.update(cameraTrue.z);
   if(Math.abs(cameraTrue.z-focus)>40||jump){focus=cameraTrue.z;streamer.setFocus(focus);}
   streamer.apply(jump?8:2);
   camera.position.set(cameraTrue.x,cameraTrue.y,cameraTrue.z-origin.z);camera.updateMatrixWorld(true);lighting.cameraChanged();
   tod.update(dt);if(tod.wantsNewDay){tod.newDay();dirty=true;}atmosphere.apply(tod.params);lighting.apply(tod.params);
   const tunnel=world.terrain.lineStateAt(cameraTrue.z).tunnel&&Math.abs(cameraTrue.x-track.X(cameraTrue.z))<4;
   atmosphere.uniforms.valleyBase.value=track.Y(cameraTrue.z)-33;atmosphere.uniforms.hazeScale.value=tunnel?.12:1;
   renderer.toneMappingExposure=tod.params.exposure*(train.aboard?1.06*(tunnel?3.2:1):tunnel?2.1:1);post.setGlare(tunnel&&!train.aboard?.35:0,0);
   terrain.follow(cameraTrue.z,origin.z);
   Object.assign(frame,{dt,time:elapsed,sFront:train.s,speed:train.speed,originZ:origin.z,shotId:train.aboard?'interior':'walk',interior:train.aboard,tunnelFactor:tunnel?1:0,trainInTunnel:world.terrain.lineStateAt(consist.vehicles[0].position.z).tunnel,params:tod.params,jumped:jump,cut:jump?++cut:cut});
   restoreTrain();
   if(jump){for(const m of mods)m.onJump?.(frame);dirty=true;}
   for(const m of mods)m.update?.(frame);
   if(train.phase==='wait')hideTrain();
   atmosphere.follow(cameraTrue,camera,canvas.height);atmosphere.update(dt,tod.params,dirty||shifted);dirty=false;jump=false;
 }
 status.textContent='Generowanie oryginalnej stacji…';
 origin.update(st.zc);streamer.setFocus(st.zc);focus=st.zc;
 const deadline=performance.now()+60000;
 while(!streamer.isReady(st.zc,600,1500)){streamer.apply(6);if(performance.now()>deadline)throw Error('Przekroczono czas generowania świata');await sleep(16);}
 step(0);
 function render(){lighting.beforeRender();post.render();}
 function once(){return new Promise((resolve,reject)=>renderer.setAnimationLoop(()=>{renderer.setAnimationLoop(null);try{render();resolve();}catch(e){reject(e);}}));}
 status.textContent='Kompilowanie oryginalnych shaderów…';await post.scenePass.compileAsync(renderer);
 for(const m of mods)m.warmup?.(true);
 const saved=[];scene.traverse(o=>{if(o.isLight)return;saved.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;});
 await once();for(const [o,v,c] of saved){o.visible=v;o.frustumCulled=c;}for(const m of mods)m.warmup?.(false);
 atmosphere.refreshEnvironment();await once();await renderer.backend.device.queue.onSubmittedWorkDone();
 status.textContent='Stacja '+plan.name+'. Poczekaj na przyjazd. Kliknij, aby rozpocząć.';start.disabled=false;
 async function capture(){audio.start?.();try{await canvas.requestPointerLock({unadjustedMovement:true});}catch{try{await canvas.requestPointerLock();}catch(e){status.textContent=e.message;}}}
 start.onclick=capture;
 document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;lockAt=performance.now();keys.clear();targetYaw=lookYaw;targetPitch=lookPitch;$('overlay').hidden=locked;if(!locked){start.textContent='Wróć';status.textContent='Pauza';}});
 document.addEventListener('mousemove',e=>{if(!locked||performance.now()-lockAt<100||Math.abs(e.movementX)>1000||Math.abs(e.movementY)>1000)return;targetYaw=wrap(targetYaw-e.movementX*.0012);targetPitch=clamp(targetPitch-e.movementY*.0012,-1.45,1.45);});
 addEventListener('keydown',e=>{if(!locked)return;if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(e.code)){keys.add(e.code);e.preventDefault();}if(e.repeat)return;if(e.code==='KeyE')interact();if(e.code==='KeyV'&&train.aboard){inside.seated=!inside.seated;lookYaw=targetYaw=inside.seated?(st.side>0?-Math.PI/2:Math.PI/2):Math.PI;lookPitch=targetPitch=0;jump=true;}if(e.code==='KeyT'){tod.set(tod.t<.4?.62:tod.t<.85?1:.1);dirty=true;}if(e.code==='KeyM')audio.toggleMute?.();if(e.code==='KeyH')$('hud').hidden=!$('hud').hidden;});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
 let last=performance.now(),display=0;
 renderer.setAnimationLoop(()=>{const now=performance.now(),dt=Math.min(.12,Math.max(0,(now-last)/1000));last=now;if(locked){step(dt);render();}if(now-display>150){display=now;
   const name=nextStation?nextStation.town.name:station.town.name;
   $('location').textContent=train.aboard?'Wagon pasażerski | Następna stacja: '+name:'Stacja '+station.town.name;
   const phase=train.phase;
   $('trainStatus').textContent=phase==='dwell'?'Postój | Odjazd za '+Math.ceil(Math.max(0,train.remaining))+' s':phase==='wait'?'Następny skład za chwilę':train.aboard?'Podróż | '+Math.round(train.speed*3.6)+' km/h':phase==='depart'?'Pociąg odjeżdża':'Pociąg nadjeżdża | '+Math.round(Math.max(0,train.stop-train.s))+' m';
   $('prompt').textContent=now<noticeUntil?notice:phase==='dwell'?(train.aboard?'E: wysiądź':doorDistance()<=4.5?'E: wejdź do wagonu':'Podejdź do wejścia do środkowego wagonu'):train.aboard?'V: usiądź przy oknie / wstań':'WASD: spacer po peronie';
 }});
 window.__myworld={world,consist,train,player,renderer,camera,ready:true};
}
boot().catch(e=>{console.error(e);$('status').textContent='Błąd uruchamiania: '+e.message;$('start').disabled=true;});
