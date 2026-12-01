import * as THREE from 'three/webgpu';
export const ROAD_HALF=2.95;
export const roadY=(track,z)=>track.Y(z)-.12;
export function createRoad(scene,origin,track){
  const roadMat=new THREE.MeshStandardNodeMaterial({color:0x55514b,roughness:.98});
  const stripeMat=new THREE.MeshStandardNodeMaterial({color:0xbdb7a1,roughness:1});
  const chunks=new Map();
  function strip(z0,z1,a,b,height,material){
    const p=[],indices=[];
    const count=Math.ceil((z1-z0)/2);
    for(let i=0;i<=count;i++){
      const z=z0+(z1-z0)*i/count;
      const slope=track.slopeX(z), scale=1/Math.sqrt(1+slope*slope);
      for(const d of [a,b])p.push(track.X(z)+d*scale,roadY(track,z)+height,z-z0-d*slope*scale);
      if(i<count){const n=i*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(indices);geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,material);mesh.receiveShadow=true;mesh.name='road';origin.anchor(mesh,z0);scene.add(mesh);return mesh;
  }
  return {add(data){
    const z0=data.z0,z1=z0+200;
    const meshes=[strip(z0,z1,-ROAD_HALF,ROAD_HALF,0,roadMat)];
    // Broken centre line, merged into one geometry per chunk for low draw-call cost.
    const positions=[],indices=[];
    for(let z=z0;z<z1;z+=12){
      const offset=positions.length/3;
      for(const zz of [z,Math.min(z+5,z1)]){
        const slope=track.slopeX(zz),s=1/Math.sqrt(1+slope*slope);
        for(const d of [-.055,.055])positions.push(track.X(zz)+d*s,roadY(track,zz)+.013,zz-z0-d*slope*s);
      }
      indices.push(offset,offset+2,offset+1,offset+1,offset+2,offset+3);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,stripeMat);m.receiveShadow=true;origin.anchor(m,z0);scene.add(m);meshes.push(m);chunks.set(data.index,meshes);
  },remove(index){for(const m of chunks.get(index)||[]){scene.remove(m);origin.release?.(m);m.geometry.dispose();}chunks.delete(index);}};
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
