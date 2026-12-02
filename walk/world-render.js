import * as THREE from 'three/webgpu';
import {TILE,STEP,ROAD_HALF,RAIL_X,RAIL_Y,wantedTiles,hash} from './world2d.js';
export function createWorldRender({scene,world,origin}){
 const mat=(color,extra={})=>new THREE.MeshStandardNodeMaterial({color,roughness:.95,...extra});
 const groundMat=mat(0xffffff,{vertexColors:true}),roadMat=mat(0x56514a),lineMat=mat(0xd0c3a2),ballastMat=mat(0x81796a),railMat=mat(0x9b9b93,{metalness:.65,roughness:.45}),sleeperMat=mat(0x54453a);
 const waterMat=mat(0x477e91,{roughness:.22,metalness:.24,transparent:true,opacity:.83});
 const trunkMat=mat(0x67523d),pineMat=mat(0x3e5b35),leafMat=mat(0x63804a);
 const trunkGeo=new THREE.CylinderGeometry(.13,.25,1,7),pineGeo=new THREE.ConeGeometry(1,1,8),leafGeo=new THREE.IcosahedronGeometry(1,1),sleepGeo=new THREE.BoxGeometry(2.4,.15,.25);
 const tiles=new Map(),tmp=new THREE.Object3D(),color=new THREE.Color();
 let queue=[],lastKey='';
 const mesh=(group,geo,m)=>{const o=new THREE.Mesh(geo,m);o.receiveShadow=true;group.add(o);return o;};
 function strip(group,x0,z0,point,length,width,m,lift,rail=false){
   const positions=[],indices=[],n=Math.ceil(length/4);
   for(let k=0;k<=n;k++){const t=length*k/n,p=point(t),a=point(t-.1),b=point(t+.1),dx=b.x-a.x,dz=b.z-a.z,norm=Math.hypot(dx,dz)||1;
     for(const s of [-1,1]){const x=p.x+s*dz/norm*width/2,z=p.z-s*dx/norm*width/2;positions.push(x-x0,(rail?RAIL_Y:world.surface(x,z))+lift,z-z0);}
     if(k<n){const j=k*2;indices.push(j,j+2,j+1,j+1,j+2,j+3);}
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
   // East-west strip may have reverse winding: both sides are rendered.
   m.side=THREE.DoubleSide;return mesh(group,g,m);
 }
 function build(i,j){
   const x0=i*TILE,z0=j*TILE,group=new THREE.Group(),n=TILE/STEP;
   group.position.x=x0;origin.anchor(group,z0);scene.add(group);
   const p=[],colors=[],indices=[];let wet=false;
   for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){
     const wx=x0+x*STEP,wz=z0+z*STEP,h=world.height(wx,wz);wet||=h<0;
     const shade=world.noise(wx,wz,130,6),fine=world.noise(wx,wz,22,9);
     color.setHSL(.23+shade*.045,.23+fine*.15,.28+shade*.16);
     if(h<.8)color.setHex(0x827d63);
     p.push(x*STEP,h,z*STEP);colors.push(color.r,color.g,color.b);
     if(x<n&&z<n){const k=z*(n+1)+x;indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);}
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();mesh(group,g,groundMat);
   if(wet){const water=mesh(group,new THREE.PlaneGeometry(TILE,TILE),waterMat);water.rotation.x=-Math.PI/2;water.position.set(TILE/2,0,TILE/2);}
   const points=[t=>({x:world.roadX(i,z0+t),z:z0+t}),t=>({x:x0+t,z:world.roadZ(j,x0+t)})];
   for(const fn of points){
     strip(group,x0,z0,fn,TILE,ROAD_HALF*2+1,ballastMat,.065);
     strip(group,x0,z0,fn,TILE,ROAD_HALF*2,roadMat,.11);
     // Centre marking, sparse dashes merged in a single buffer.
     const p=[],idx=[];
     for(let t=0;t<TILE;t+=14){
       const k=p.length/3;
       for(const u of [t,Math.min(t+5,TILE)]){const a=fn(u-.2),b=fn(u+.2),q=fn(u),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;for(const s of [-1,1]){const x=q.x+s*dz/l*.065,z=q.z-s*dx/l*.065;p.push(x-x0,world.surface(x,z)+.135,z-z0);}}
       idx.push(k,k+2,k+1,k+1,k+2,k+3);
     }
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();lineMat.side=THREE.DoubleSide;mesh(group,g,lineMat);
   }
   if(RAIL_X>=x0&&RAIL_X<x0+TILE){
     strip(group,x0,z0,t=>({x:RAIL_X,z:z0+t}),TILE,4.2,ballastMat,-.35,true);
     for(const d of [-.718,.718])strip(group,x0,z0,t=>({x:RAIL_X+d,z:z0+t}),TILE,.09,railMat,0,true);
     const sleepers=new THREE.InstancedMesh(sleepGeo,sleeperMat,Math.ceil(TILE/.72));sleepers.receiveShadow=true;
     for(let k=0;k<sleepers.count;k++){tmp.position.set(RAIL_X-x0,RAIL_Y-.25,k*.72);tmp.rotation.set(0,0,0);tmp.scale.set(1,1,1);tmp.updateMatrix();sleepers.setMatrixAt(k,tmp.matrix);}
     group.add(sleepers);
   }
   const trees=world.treesAt(i,j);
   function instances(list,geo,m,position,scale){const o=new THREE.InstancedMesh(geo,m,list.length);o.castShadow=true;o.receiveShadow=true;list.forEach((t,k)=>{tmp.position.set(t.x-x0,t.y,t.z-z0);tmp.rotation.set(0,hash(k,i+j)*6.28,0);tmp.scale.set(1,1,1);position(tmp,t);scale(tmp,t);tmp.updateMatrix();o.setMatrixAt(k,tmp.matrix);});group.add(o);}
   instances(trees,trunkGeo,trunkMat,(o,t)=>o.position.y+=t.size*.31,(o,t)=>o.scale.set(1,t.size*.62,1));
   const pines=trees.filter(t=>t.type==='pine'),leaves=trees.filter(t=>t.type==='leaf');
   for(const q of [.44,.68])instances(pines,pineGeo,pineMat,(o,t)=>o.position.y+=t.size*q,(o,t)=>o.scale.set(t.size*(q===.44?.25:.18),t.size*.57,t.size*(q===.44?.25:.18)));
   instances(leaves,leafGeo,leafMat,(o,t)=>o.position.y+=t.size*.72,(o,t)=>o.scale.set(t.size*.29,t.size*.37,t.size*.29));
   tiles.set(i+','+j,group);
 }
 function remove(key){const o=tiles.get(key);if(!o)return;scene.remove(o);origin.release(o);o.traverse(m=>{if(m.isMesh&&![trunkGeo,pineGeo,leafGeo,sleepGeo].includes(m.geometry))m.geometry.dispose();if(m.isInstancedMesh)m.dispose();});tiles.delete(key);}
 function focus(x,z,force=false){const key=Math.floor(x/TILE)+','+Math.floor(z/TILE);if(key===lastKey&&!force)return;lastKey=key;const wanted=wantedTiles(x,z,3),keys=new Set(wanted.map(t=>t.key));for(const key of tiles.keys())if(!keys.has(key))remove(key);queue=wanted.filter(t=>!tiles.has(t.key));}
 function apply(count=1){while(count--&&queue.length){const t=queue.shift();if(!tiles.has(t.key))build(t.i,t.j);}}
 return {focus,apply,get pending(){return queue.length;},get count(){return tiles.size;}};
}
