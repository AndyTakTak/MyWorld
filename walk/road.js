import * as THREE from 'three/webgpu';
import {ROAD_HALF} from './road-network.js';
export function createRoad(scene,origin,network,world){
 const mat=(color,roughness=.95)=>new THREE.MeshStandardNodeMaterial({color,roughness,side:THREE.DoubleSide});
 const asphalt=mat(0x55514b),shoulder=mat(0x847760),mark=mat(0xd0c3a2),edge=mat(0x655e52);
 const chunks=new Map();
 function ribbon(z0,point,length,width,m,offset=0,dashed=false){
   const p=[],indices=[];
   function strip(start,end){
     const n=Math.max(1,Math.ceil((end-start)/2)),base=p.length/3;
     for(let k=0;k<=n;k++){const t=start+(end-start)*k/n,q=point(t),a=point(t-.1),b=point(t+.1),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;
       for(const s of [-1,1])p.push(q.x+s*dz/l*width/2,q.y+offset,q.z-z0-s*dx/l*width/2);
       if(k<n){const i=base+k*2;indices.push(i,i+2,i+1,i+1,i+2,i+3);}
     }
   }
   if(dashed){for(let t=0;t<length;t+=12){const q=point(t+2);if(network.nearest(q.x,q.z).distance<.5)strip(t,Math.min(t+5,length));}}
   else strip(0,length);
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();
   const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;mesh.name='road-overlay';origin.anchor(mesh,z0);scene.add(mesh);return mesh;
 }
 function skirt(z0,point,length){
   const p=[],idx=[],n=Math.ceil(length/4);
   for(const side of [-1,1])for(let i=0;i<n;i++){
     const a=point(i*length/n),b=point((i+1)*length/n),d=side*(ROAD_HALF+.6);
     const x=a.x+d,x2=b.x+d,ha=world.terrain.height(x,a.z,true),hb=world.terrain.height(x2,b.z,true);
     if(a.y-ha<.35&&b.y-hb<.35)continue;
     const j=p.length/3;p.push(x,a.y-.02,a.z-z0,x,ha,a.z-z0,x2,b.y-.02,b.z-z0,x2,hb,b.z-z0);idx.push(j,j+1,j+2,j+2,j+1,j+3);
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,edge);m.receiveShadow=true;origin.anchor(m,z0);scene.add(m);return m;
 }
 return {add(data){
   const z0=data.z0,meshes=[];
   for(let lane=0;lane<2;lane++){
     const fn=t=>{const z=z0+t;return {x:network.roadX(lane,z),z,y:network.laneY(lane,z)};};
     meshes.push(ribbon(z0,fn,200,ROAD_HALF*2+1.2,shoulder,-.045),ribbon(z0,fn,200,ROAD_HALF*2,asphalt),ribbon(z0,fn,200,.11,mark,.019,true),skirt(z0,fn,200));
   }
   for(const i of network.branches(z0,z0+200)){
     const z=network.branchZ(i),x=network.roadX(0,z),length=network.roadX(1,z)-x;
     const fn=t=>({x:x+t,z,y:network.branchY(i,x+t)});
     meshes.push(ribbon(z0,fn,length,ROAD_HALF*2+1.2,shoulder,-.038),ribbon(z0,fn,length,ROAD_HALF*2,asphalt,.008));
   }
   chunks.set(data.index,meshes);
 },remove(index){for(const m of chunks.get(index)||[]){scene.remove(m);origin.release(m);m.geometry.dispose();}chunks.delete(index);}};
}
export function createServiceModel(site){
  const group=new THREE.Group(),make=(w,h,d,x,y,z,color)=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardNodeMaterial({color,roughness:.9}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
  };
  make(3.2,2.1,2.5,0,1.05,0,0xa49a80);make(3.5,.20,2.8,0,2.2,0,0x6f3e32);
  make(.80,1.75,.05,.6,.88,-1.27,0x55452f);make(1,.7,.05,-.65,1.25,-1.27,0x263e48);
  make(.55,1.25,.45,-2.1,.625,0,0xb65d32);make(.45,.30,.05,-2.1,1.05,-.24,0xe5d6af);
  make(.12,3,.12,0,1.5,-1.8,0x55534c);make(2.7,.48,.12,0,2.75,-1.8,0xd7bd77);
  // Canvas label on a simple mesh, no network assets.
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#d7bd77';ctx.fillRect(0,0,512,96);ctx.fillStyle='#2d3025';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 54px sans-serif';ctx.fillText(site.name.toUpperCase(),256,48);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.Mesh(new THREE.PlaneGeometry(2.68,.46),new THREE.MeshBasicNodeMaterial({map:texture,side:THREE.DoubleSide}));label.position.set(0,2.75,-1.865);label.rotation.y=Math.PI;group.add(label);
  return group;
}
