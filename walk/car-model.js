import * as THREE from 'three/webgpu';
import {WHEEL_RADIUS} from './vehicle-physics.js';
// Original geometric compact sedan, dimensions in metres; local front is -Z.
export function createCarModel(){
  const root=new THREE.Group();root.name='MyWorld sedan';
  const mat=(color,roughness=.7,metalness=0)=>new THREE.MeshStandardNodeMaterial({color,roughness,metalness});
  const paint=mat(0x687a42,.38,.28),trim=mat(0x252825,.8),glass=mat(0x263e48,.24,.18),rubber=mat(0x161719,.96),metal=mat(0xa6a7a0,.42,.65),lamp=mat(0xffe6ad,.35),red=mat(0x9a201a,.4),seat=mat(0x665144,.95);
  const box=(parent,w,h,d,x,y,z,m)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
    mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  box(root,1.76,.46,4.1,0,.60,0,paint);
  box(root,1.77,.16,1.42,0,.88,-1.30,paint);
  box(root,1.76,.15,.85,0,.88,1.55,paint);
  box(root,1.85,.13,.15,0,.47,-2.10,metal);box(root,1.85,.13,.15,0,.47,2.10,metal);
  box(root,1.05,.26,.06,0,.68,-2.065,trim);
  for(const s of [-1,1]){
    box(root,.36,.19,.075,s*.66,.74,-2.07,lamp);
    box(root,.34,.17,.075,s*.66,.73,2.07,red);
    box(root,.08,.08,.18,s*.89,.90,-.30,metal);
    box(root,.045,.10,2.6,s*.891,.55,.04,trim);
  }
  const cabin=new THREE.Group();root.add(cabin);
  // Sloped glass and slender pillars are separate from the hood so first-person view can hide them.
  box(cabin,1.51,.10,1.42,0,1.56,.23,paint);
  const windshield=box(cabin,1.48,.65,.045,0,1.23,-.67,glass);windshield.rotation.x=-.48;
  const back=box(cabin,1.48,.64,.045,0,1.23,1.10,glass);back.rotation.x=.48;
  for(const s of [-1,1]){
    box(cabin,.045,.59,1.47,s*.76,1.22,.23,glass);
    for(const z of [-.54,.23,1.0])box(cabin,.065,.63,.075,s*.765,1.23,z,paint);
    box(cabin,.10,.10,1.55,s*.74,1.53,.23,paint);
  }
  const interior=new THREE.Group();root.add(interior);
  box(interior,1.44,.15,.40,0,.93,-.62,trim);
  box(interior,.56,.47,.12,-.39,.99,.43,seat);box(interior,.56,.47,.12,.39,.99,.43,seat);
  const steering=new THREE.Mesh(new THREE.TorusGeometry(.17,.025,8,24),trim);
  steering.rotation.x=-.45;steering.position.set(-.42,1.12,-.47);interior.add(steering);
  const wheels=[];
  for(const z of [-1.25,1.23])for(const x of [-.88,.88]){
    const pivot=new THREE.Group();pivot.position.set(x,WHEEL_RADIUS,z);root.add(pivot);
    const spin=new THREE.Group();pivot.add(spin);
    for(const [radius,width,m] of [[WHEEL_RADIUS,.21,rubber],[.19,.224,metal],[.08,.24,trim]]){
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,width,20),m);
      mesh.rotation.z=Math.PI/2;mesh.castShadow=true;spin.add(mesh);
    }
    wheels.push({pivot,spin,front:z<0});
  }
  return {root,update(car,originZ,firstPerson){
    root.position.set(car.x,car.y+.03,car.z-originZ);
    root.rotation.y=car.heading;
    cabin.visible=!firstPerson;interior.visible=firstPerson;
    for(const w of wheels){w.pivot.rotation.y=w.front?car.steer:0;w.spin.rotation.x=-car.wheelAngle;}
    steering.rotation.z=-car.steer*2.8;
  }};
}
