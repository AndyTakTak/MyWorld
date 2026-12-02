import * as THREE from 'three/webgpu';
import {TILE,STEP,ROAD_HALF,RAIL_X,RAIL_Y,wantedTiles,hash,crossingClosed} from './world2d.js';
export function createWorldRender({scene,world,origin}){
 const mat=(color,extra={})=>new THREE.MeshStandardNodeMaterial({color,roughness:.95,...extra});
 const groundMat=mat(0xffffff,{vertexColors:true}),roadMat=mat(0x56514a),lineMat=mat(0xd0c3a2),ballastMat=mat(0x81796a),railMat=mat(0x9b9b93,{metalness:.65,roughness:.45}),sleeperMat=mat(0x54453a);
 const waterMat=mat(0x477e91,{roughness:.22,metalness:.24,transparent:true,opacity:.83});
 const trunkMat=mat(0x67523d),pineMat=mat(0x3e5b35),leafMat=mat(0x63804a);
 const trunkGeo=new THREE.CylinderGeometry(.13,.25,1,7),pineGeo=new THREE.ConeGeometry(1,1,8),leafGeo=new THREE.IcosahedronGeometry(1,1),sleepGeo=new THREE.BoxGeometry(2.4,.15,.25);
 // Tiled procedural grain, in world metres, with mipmaps for distant surfaces.
 function grain(seed,contrast){
   const n=128,data=new Uint8Array(n*n*4);
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     const v=Math.round(255-contrast*(hash(x,y,seed)*.72+hash(x>>2,y>>2,seed+7)*.28)),i=(y*n+x)*4;
     data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
   }
   const t=new THREE.DataTexture(data,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t;
 }
 groundMat.map=grain(81,48);roadMat.map=grain(95,65);
 const grassMat=mat(0x77864a),bushMat=mat(0x657a43);
 const grassGeo=new THREE.BufferGeometry();grassGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.12,0,0,.12,0,0,0,.55,0,0,0,-.12,0,0,.12,0,.55,0],3));grassGeo.computeVertexNormals();grassMat.side=THREE.DoubleSide;
 const barrierMat=mat(0xe4d9bd),warningMat=mat(0xb13827),poleMat=mat(0x5c5b51),lampMat=mat(0x4f1814,{emissive:0x9c1009,emissiveIntensity:0});
 const poleGeo=new THREE.CylinderGeometry(.065,.09,2.1,8),barGeo=new THREE.BoxGeometry(4.5,.12,.12),markGeo=new THREE.BoxGeometry(.4,.13,.13),lampGeo=new THREE.SphereGeometry(.12,12,8),signGeo=new THREE.BoxGeometry(.65,.12,.10);
 const sharedGeos=[trunkGeo,pineGeo,leafGeo,sleepGeo,grassGeo,poleGeo,barGeo,markGeo,lampGeo,signGeo];
 const tiles=new Map(),crossings=new Map(),tmp=new THREE.Object3D(),color=new THREE.Color();
 let queue=[],lastKey='';
 const mesh=(group,geo,m)=>{const o=new THREE.Mesh(geo,m);o.receiveShadow=true;group.add(o);return o;};
 function strip(group,x0,z0,point,length,width,m,lift,rail=false){
   const positions=[],indices=[],uv=[],n=Math.ceil(length/2);
   for(let k=0;k<=n;k++){const t=length*k/n,p=point(t),a=point(t-.1),b=point(t+.1),dx=b.x-a.x,dz=b.z-a.z,norm=Math.hypot(dx,dz)||1;
     for(const s of [-1,1]){const x=p.x+s*dz/norm*width/2,z=p.z-s*dx/norm*width/2;positions.push(x-x0,(rail?RAIL_Y:world.roadSurface(x,z))+lift,z-z0);uv.push(x/4,z/4);}
     if(k<n){const j=k*2;indices.push(j,j+2,j+1,j+1,j+2,j+3);}
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
   // East-west strip may have reverse winding: both sides are rendered.
   m.side=THREE.DoubleSide;return mesh(group,g,m);
 }
 function build(i,j){
   const x0=i*TILE,z0=j*TILE,group=new THREE.Group(),n=TILE/STEP;
   group.position.x=x0;origin.anchor(group,z0);scene.add(group);
   const p=[],colors=[],indices=[],uv=[],normals=[];let wet=false;
   for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){
     const wx=x0+x*STEP,wz=z0+z*STEP,h=world.height(wx,wz);wet||=h<0;
     const shade=world.noise(wx,wz,130,6),fine=world.noise(wx,wz,22,9);
     const field=world.noise(wx,wz,175,48);
     color.setHSL(.19+shade*.09,.24+fine*.17,.25+shade*.19);
     if(field>.69&&world.roadDistance(wx,wz)>13)color.setHSL(.135,.32,.38+fine*.055);
     if(h<.8)color.setHex(0x827d63);
     p.push(x*STEP,h,z*STEP);colors.push(color.r,color.g,color.b);uv.push(wx/6,wz/6);
     const nx=world.height(wx-STEP,wz)-world.height(wx+STEP,wz),nz=world.height(wx,wz-STEP)-world.height(wx,wz+STEP),nl=Math.hypot(nx,STEP*2,nz);normals.push(nx/nl,STEP*2/nl,nz/nl);
     if(x<n&&z<n){const k=z*(n+1)+x;indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);}
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setIndex(indices);mesh(group,g,groundMat);
   if(wet){const water=mesh(group,new THREE.PlaneGeometry(TILE,TILE),waterMat);water.rotation.x=-Math.PI/2;water.position.set(TILE/2,0,TILE/2);}
   const points=[t=>({x:world.roadX(i,z0+t),z:z0+t}),t=>({x:x0+t,z:world.roadZ(j,x0+t)})];
   for(let axis=0;axis<points.length;axis++){const fn=points[axis];
     strip(group,x0,z0,fn,TILE,ROAD_HALF*2+1,ballastMat,-.045+axis*.008);
     strip(group,x0,z0,fn,TILE,ROAD_HALF*2,roadMat,axis*.008);
     // Centre marking, sparse dashes merged in a single buffer.
     const p=[],idx=[];
     for(let t=0;t<TILE;t+=14){
       const mid=fn(Math.min(t+2.5,TILE));if(Math.abs(mid.x-RAIL_X)<7|| (axis===0?Math.abs(mid.z-world.roadZ(Math.round(mid.z/TILE),mid.x)):Math.abs(mid.x-world.roadX(Math.round(mid.x/TILE),mid.z)))<8)continue;
       const k=p.length/3;
       for(const u of [t,Math.min(t+5,TILE)]){const a=fn(u-.2),b=fn(u+.2),q=fn(u),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;for(const s of [-1,1]){const x=q.x+s*dz/l*.065,z=q.z-s*dx/l*.065;p.push(x-x0,world.roadSurface(x,z)+.018+axis*.008,z-z0);}}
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
   // Animated barriers at every rail/road crossing, with a red warning lamp.
   if(RAIL_X>=x0&&RAIL_X<x0+TILE){
     for(let jx=j-1;jx<=j+1;jx++){
       const z=world.crossingZ(jx);if(z<z0||z>=z0+TILE)continue;
       const arms=[],lamps=[];
       for(const side of [-1,1]){
         const x=RAIL_X+side*6.1,pz=z+side*4.6,y=world.surface(x,pz);
         const pole=mesh(group,poleGeo,poleMat);pole.position.set(x-x0,y+1.05,pz-z0);
         const sign=mesh(group,signGeo,barrierMat);sign.position.set(x-x0,y+2.25,pz-z0);sign.rotation.z=.75;
         const sign2=mesh(group,signGeo,warningMat);sign2.position.copy(sign.position);sign2.rotation.z=-.75;
         const pivot=new THREE.Group();pivot.position.set(x-x0,y+1.15,pz-z0);group.add(pivot);
         const bar=mesh(pivot,barGeo,barrierMat);bar.position.x=side*0;bar.position.z=-side*2.15;bar.rotation.y=Math.PI/2;
         for(let k=0;k<4;k++){const m=mesh(pivot,markGeo,warningMat);m.position.z=-side*(.6+k*1.05);m.rotation.y=Math.PI/2;}
         const red=mesh(group,lampGeo,lampMat.clone());red.position.set(x-x0,y+1.8,pz-z0);lamps.push(red);arms.push({pivot,side});
       }
       crossings.set(i+','+j+':'+jx,{z,arms,lamps});
     }
   }
   const trees=world.treesAt(i,j);
   function instances(list,geo,m,position,scale){const o=new THREE.InstancedMesh(geo,m,list.length);o.castShadow=true;o.receiveShadow=true;list.forEach((t,k)=>{tmp.position.set(t.x-x0,t.y,t.z-z0);tmp.rotation.set(0,hash(k,i+j)*6.28,0);tmp.scale.set(1,1,1);position(tmp,t);scale(tmp,t);tmp.updateMatrix();o.setMatrixAt(k,tmp.matrix);});group.add(o);}
   instances(trees,trunkGeo,trunkMat,(o,t)=>o.position.y+=t.size*.31,(o,t)=>o.scale.set(1,t.size*.62,1));
   const pines=trees.filter(t=>t.type==='pine'),leaves=trees.filter(t=>t.type==='leaf');
   for(const q of [.44,.68])instances(pines,pineGeo,pineMat,(o,t)=>o.position.y+=t.size*q,(o,t)=>o.scale.set(t.size*(q===.44?.25:.18),t.size*.57,t.size*(q===.44?.25:.18)));
   instances(leaves,leafGeo,leafMat,(o,t)=>o.position.y+=t.size*.72,(o,t)=>o.scale.set(t.size*.29,t.size*.37,t.size*.29));
   // Shrubs and tufts are separate visual detail, with deterministic placement.
   const shrubs=[],grass=[];
   for(let k=0;k<1400;k++){
     const x=x0+hash(i*1601+k,j,117)*TILE,z=z0+hash(i,j*1601+k,121)*TILE,y=world.surface(x,z),d=world.roadDistance(x,z);
     if(y<.3||d<5.4||Math.abs(x-RAIL_X)<5||Math.hypot(x-(world.roadX(0,8)+12),z-8)<8||Math.hypot(x-(world.roadX(0,1024)+12),z-1024)<8)continue;
     const r=hash(k,i+j,127),t={x,z,y,size:.4+r*.8};
     if(k<95&&world.noise(x,z,100,51)>.5)shrubs.push(t);else grass.push(t);
   }
   instances(shrubs,leafGeo,bushMat,(o,t)=>o.position.y+=t.size*.35,(o,t)=>o.scale.set(t.size,t.size*.65,t.size));
   instances(grass,grassGeo,grassMat,()=>{},(o,t)=>o.scale.set(t.size,t.size,t.size));
   const last=group.children[group.children.length-1];last.castShadow=false;last.name='grass-detail';
   tiles.set(i+','+j,group);
 }
 function remove(key){const o=tiles.get(key);if(!o)return;scene.remove(o);origin.release(o);o.traverse(m=>{if(m.isMesh&&!sharedGeos.includes(m.geometry))m.geometry.dispose();if(m.isInstancedMesh)m.dispose();});tiles.delete(key);for(const [k,c] of crossings)if(k.startsWith(key+':')){for(const lamp of c.lamps)lamp.material.dispose();crossings.delete(k);}}
 function focus(x,z,force=false){const key=Math.floor(x/TILE)+','+Math.floor(z/TILE);if(key===lastKey&&!force)return;lastKey=key;const wanted=wantedTiles(x,z,3),keys=new Set(wanted.map(t=>t.key));for(const key of tiles.keys())if(!keys.has(key))remove(key);queue=wanted.filter(t=>!tiles.has(t.key));}
 function apply(count=1){while(count--&&queue.length){const t=queue.shift();if(!tiles.has(t.key))build(t.i,t.j);}}
 function update(x,z,time,dt){
   for(const [key,group] of tiles){const [i,j]=key.split(',').map(Number),distance=Math.hypot((i+.5)*TILE-x,(j+.5)*TILE-z);const grass=group.getObjectByName('grass-detail');if(grass)grass.visible=distance<850;}
   for(const c of crossings.values()){const closed=crossingClosed(c.z,time);for(const {pivot,side} of c.arms){const angle=closed?0:side*1.35;pivot.rotation.x+=(angle-pivot.rotation.x)*(1-Math.exp(-dt*3));}for(const lamp of c.lamps)lamp.material.emissiveIntensity=closed&&Math.floor(time*2)%2===0?4:0;}
 }
 return {focus,apply,update,get pending(){return queue.length;},get count(){return tiles.size;}};
}
